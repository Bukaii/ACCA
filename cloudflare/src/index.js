import puppeteer from "@cloudflare/puppeteer";
import { discordPublicKeyMatches, verified } from "./discord-signature.mjs";
import { normalizeMatchId } from "./match-id.mjs";
import { normalizeMatchJobs } from "./pending-matches.mjs";
import { resolveDiscordUserId } from "./discord-user.mjs";
import { canControlMatches } from "./match-control.mjs";
import { riotAccountLookupError } from "./riot-api-errors.mjs";
import { normalizeRiotId } from "./riot-id.mjs";
import { uniqueAccountAliases } from "./riot-account-links.mjs";
import { recordAudit } from "./audit-log.mjs";
import {
  clearGuildCommands,
  clearGuildCommandsForInteraction,
  discoverBotGuildIds
} from "./discord-command-sync.mjs";
import {
  ACCA_COMMANDS,
  createDashboardResponse,
  createHelpResponse,
  createErrorResponse,
  createFollowupPayload,
  createOperationResponse,
  createPlayerListResponse,
  handleNavigationInteraction
} from "./discord-ui.mjs";
// ACCA Discord ingress + asynchronous Riot archiver.
// Secrets: DISCORD_PUBLIC_KEY, RIOT_API_KEY, SUPABASE_SECRET_KEY.
// Variables: SUPABASE_URL.
const BUCKET = "acca-riot-json";
const ROUTES = { LA2: "americas", NA1: "americas", BR1: "americas", EUW1: "europe", EUN1: "europe", TR1: "europe", RU: "europe", KR: "asia", JP1: "asia", OC1: "sea", SG2: "sea", TW2: "sea", VN2: "sea", PH2: "sea", TH2: "sea" };
const PROFILE_TTL_MS = 24 * 60 * 60 * 1000;
const PLATFORM_REGIONS = new Set(Object.keys(ROUTES));
const json = (body, status=200) => Response.json(body, {status});
export function validateAccaRoster(match,accounts) {
  const byPuuid=uniqueAccountAliases(accounts);
  const teams=new Map([[100,new Set()],[200,new Set()]]);
  for(const p of match.info?.participants||[]) {
    const alias=byPuuid.get(p.puuid);
    if(alias) teams.get(p.teamId)?.add(alias);
  }
  const counts=[...teams].map(([team,aliases])=>({team,count:aliases.size}));
  const complete=counts.filter(x=>x.count===5);
  if(complete.length===1) return {valid:true,teamId:complete[0].team,count:5};
  if(complete.length>1) return {valid:false,count:5,reason:"Ambos equipos tienen 5 jugadores ACCA; no se puede determinar el equipo oficial."};
  const max=Math.max(...counts.map(x=>x.count));
  return {valid:false,count:max,reason:"Faltan "+(5-max)+" jugadores ACCA registrados en el mismo equipo ("+max+"/5). Registralos con /jugador."};
}
function headers(env,extra={}) {
  return {apikey:env.SUPABASE_SECRET_KEY,Authorization:"Bearer "+env.SUPABASE_SECRET_KEY,...extra};
}
async function supa(env,path,options={}) {
  const response=await fetch(env.SUPABASE_URL.replace(/\/$/,"")+path,{...options,headers:headers(env,options.headers)});
  if (!response.ok) throw new Error("Supabase "+response.status+" "+(await response.text()).slice(0,180));
  return response;
}
async function getJob(env,id) {
  const response=await supa(env,"/rest/v1/acca_match_jobs?select=match_id,status,error_message,archived_at,match_type,is_enabled&match_id=eq."+encodeURIComponent(id));
  return (await response.json())[0]||null;
}
async function getArchive(env,id) {
  const response=await supa(env,"/rest/v1/acca_match_archives?select=match_id,match_path,match_type,is_enabled&match_id=eq."+encodeURIComponent(id));
  return (await response.json())[0]||null;
}
async function setMatchEnabled(env,id,isEnabled,actor) {
  const response=await supa(env,"/rest/v1/rpc/set_match_enabled",{
    method:"POST",
    headers:{"Content-Type":"application/json"},
    body:JSON.stringify({p_match_id:id,p_is_enabled:isEnabled})
  });
  const result=(await response.json())[0];
  if(!result) return null;
  const changed=result.previous_is_enabled!==result.is_enabled;
  if(changed) {
    await recordAudit(env,supa,{
      eventType:"MATCH_ENABLED_CHANGED",
      category:"partidas",
      actor,
      guildId:actor.guildId,
      entityType:"match",
      entityId:id,
      summary:"Se "+(isEnabled?"activó":"desactivó")+" la contabilización de "+id,
      details:{
        previous_is_enabled:result.previous_is_enabled,
        is_enabled:result.is_enabled,
        match_type:result.match_type||"flex"
      }
    });
  }
  return {...result,changed};
}
async function setJob(env,id,values,actor={}) {
  const previous=await getJob(env,id);
  await supa(env,"/rest/v1/acca_match_jobs?on_conflict=match_id",{
    method:"POST",headers:{"Content-Type":"application/json",Prefer:"resolution=merge-duplicates"},
    body:JSON.stringify({match_id:id,updated_at:new Date().toISOString(),...values})
  });
  const statusChanged=values.status && values.status!==previous?.status;
  const errorChanged=Object.hasOwn(values,"error_message") && values.error_message!==previous?.error_message;
  const typeChanged=values.match_type && values.match_type!==previous?.match_type;
  if(statusChanged||errorChanged||typeChanged||values.archived_at&&values.archived_at!==previous?.archived_at) {
    await recordAudit(env,supa,{
      eventType:statusChanged?"MATCH_STATUS_CHANGED":"MATCH_UPDATED",
      category:"partidas",
      actor,
      guildId:actor.guildId,
      entityType:"match",
      entityId:id,
      summary:statusChanged
        ?"Partida "+id+": "+(previous?.status||"SIN REGISTRO")+" → "+values.status
        :typeChanged
          ?"Se clasificó la partida "+id+" como "+values.match_type
          :"Se actualizó el registro de la partida "+id,
      details:{
        previous_status:previous?.status||null,
        status:values.status||previous?.status||null,
        match_type:values.match_type||previous?.match_type||"flex",
        previous_match_type:previous?.match_type||"flex",
        error_message:values.error_message??previous?.error_message??null,
        archived_at:values.archived_at??previous?.archived_at??null
      }
    });
  }
}
async function riot(env,route,id,kind) {
  const endpoint="https://"+route+".api.riotgames.com/lol/match/v5/matches/"+encodeURIComponent(id)+(kind==="timeline"?"/timeline":"");
  const res=await fetch(endpoint,{headers:{"X-Riot-Token":env.RIOT_API_KEY}});
  if (!res.ok) {
    const err=new Error("Riot "+res.status+" ("+kind+")");
    err.status=res.status;
    err.retryAfter=Number(res.headers.get("Retry-After")||0);
    throw err;
  }
  return res.json();
}
async function riotSummonerProfile(env, platform, puuid) {
  if (!PLATFORM_REGIONS.has(platform)) return null;
  const endpoint = "https://" + platform.toLowerCase()
    + ".api.riotgames.com/lol/summoner/v4/summoners/by-puuid/"
    + encodeURIComponent(puuid);
  const response = await fetch(endpoint, {
    headers: { "X-Riot-Token": env.RIOT_API_KEY }
  });
  if (response.status === 404) return null;
  if (!response.ok) {
    const error = new Error("Riot " + response.status + " (summoner profile)");
    error.status = response.status;
    error.retryAfter = Number(response.headers.get("Retry-After") || 0);
    throw error;
  }
  const profile = await response.json();
  const profileIconId = Number(profile.profileIconId);
  const summonerLevel = Number(profile.summonerLevel);
  if (!Number.isInteger(profileIconId) || profileIconId < 0
      || !Number.isInteger(summonerLevel) || summonerLevel < 0) return null;
  return { profile_icon_id: profileIconId, summoner_level: summonerLevel };
}

async function saveSummonerProfile(env, account, platform) {
  const profile = await riotSummonerProfile(env, platform, account.puuid);
  const values = {
    platform_region: platform,
    profile_updated_at: new Date().toISOString()
  };
  if (profile) Object.assign(values, profile);
  else {
    values.profile_icon_id = null;
    values.summoner_level = null;
  }
  await supa(env,
    "/rest/v1/acca_player_accounts?puuid=eq." + encodeURIComponent(account.puuid)
      + "&alias_key=eq." + encodeURIComponent(account.alias_key),
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values)
    }
  );
  const profileChanged=account.profile_icon_id!==values.profile_icon_id
    ||account.summoner_level!==values.summoner_level
    ||account.platform_region!==values.platform_region;
  if(profileChanged) {
    await recordAudit(env,supa,{
      eventType:"ACCOUNT_PROFILE_UPDATED",
      category:"jugadores",
      entityType:"player_account",
      entityId:account.alias_key,
      summary:"Se sincronizó el perfil de Riot de "+account.alias_key,
      details:{
        platform_region:platform,
        profile_icon_id:values.profile_icon_id,
        summoner_level:values.summoner_level
      }
    });
  }
  Object.assign(account, values);
  return profile;
}

function profileNeedsRefresh(account, platform, now = Date.now()) {
  if (account.platform_region !== platform) return true;
  const checkedAt = Date.parse(account.profile_updated_at || "");
  return !Number.isFinite(checkedAt) || now - checkedAt >= PROFILE_TTL_MS;
}

async function syncRegisteredProfiles(env) {
  const accounts = await rosterAccounts(env);
  for (const account of accounts) {
    const platform = account.platform_region || "LA2";
    if (!profileNeedsRefresh(account, platform)) continue;
    try {
      await saveSummonerProfile(env, account, platform);
    } catch (error) {
      console.warn("Riot summoner profile refresh failed", platform, error.status || "network");
    }
  }
}

async function syncMatchProfiles(env, match, matchId, accounts) {
  const platform = String(matchId).split("_")[0];
  if (!PLATFORM_REGIONS.has(platform)) return;
  const byPuuid = new Map();
  for (const account of accounts) {
    const linked = byPuuid.get(account.puuid) || [];
    linked.push(account);
    byPuuid.set(account.puuid, linked);
  }
  const seen = new Set();
  for (const participant of match.info?.participants || []) {
    const puuid = participant.puuid;
    const linkedAccounts = byPuuid.get(puuid) || [];
    if (!linkedAccounts.length || seen.has(puuid)) continue;
    seen.add(puuid);
    for (const account of linkedAccounts) {
      if (!profileNeedsRefresh(account, platform)) continue;
      try {
        await saveSummonerProfile(env, account, platform);
      } catch (error) {
        console.warn("Riot summoner profile refresh failed", platform, error.status || "network");
      }
    }
  }
}

async function gzip(value) {
  const bytes=new TextEncoder().encode(JSON.stringify(value));
  const stream=new Blob([bytes]).stream().pipeThrough(new CompressionStream("gzip"));
  return {compressed:new Uint8Array(await new Response(stream).arrayBuffer()),raw:bytes};
}
async function sha256(bytes) {
  return [...new Uint8Array(await crypto.subtle.digest("SHA-256",bytes))]
    .map(x=>x.toString(16).padStart(2,"0")).join("");
}
async function upload(env,path,data) {
  const res=await supa(env,"/storage/v1/object/"+BUCKET+"/"+path,{
    method:"POST",headers:{"Content-Type":"application/gzip","x-upsert":"true"},
    body:data
  });
  return res;
}
async function archive(env,id,match,timeline,matchType="flex") {
  const m=await gzip(match),t=await gzip(timeline);
  const mp=id+"/match.json.gz",tp=id+"/timeline.json.gz";
  await upload(env,mp,m.compressed);
  await upload(env,tp,t.compressed);
  // Verify both objects before inserting the durable index.
  for (const [path,expected] of [[mp,match],[tp,timeline]]) {
    const res=await supa(env,"/storage/v1/object/"+BUCKET+"/"+path);
    const stream=res.body.pipeThrough(new DecompressionStream("gzip"));
    const actual=JSON.parse(await new Response(stream).text());
    if (JSON.stringify(actual)!==JSON.stringify(expected)) throw new Error("Supabase readback mismatch: "+path);
  }
  await supa(env,"/rest/v1/acca_match_archives?on_conflict=match_id",{
    method:"POST",headers:{"Content-Type":"application/json",Prefer:"resolution=merge-duplicates"},
    body:JSON.stringify({match_id:id,match_path:mp,timeline_path:tp,match_sha256:await sha256(m.raw),timeline_sha256:await sha256(t.raw),match_type:matchType})
  });
}
async function updateArchiveMatchType(env,id,matchType) {
  await supa(env,"/rest/v1/acca_match_archives?match_id=eq."+encodeURIComponent(id),{
    method:"PATCH",
    headers:{"Content-Type":"application/json",Prefer:"return=minimal"},
    body:JSON.stringify({match_type:matchType})
  });
}
async function archivedMatch(env,id,entry=null) {
  const archive=entry||await getArchive(env,id);
  if(!archive) return null;
  const res=await supa(env,"/storage/v1/object/"+BUCKET+"/"+archive.match_path);
  return JSON.parse(await new Response(res.body.pipeThrough(new DecompressionStream("gzip"))).text());
}
async function rosterAccounts(env) {
  const response=await supa(env,"/rest/v1/acca_player_accounts?select=puuid,alias_key,platform_region,profile_icon_id,summoner_level,profile_updated_at");
  return response.json();
}
async function retryPending(env) {
  const response=await supa(env,"/rest/v1/acca_match_jobs?select=match_id,match_type&status=eq.PENDIENTE&is_enabled=eq.true&archived_at=not.is.null&limit=100");
  const jobs=await response.json();
  for(const job of jobs) await env.ACCA_QUEUE.send({id:job.match_id,type:"recheck",matchType:job.match_type||"flex"});
}
async function unlinkPlayerAccount(env,aliasInput,riotInput,guildId,actor={}) {
  const alias=String(aliasInput||"").trim();
  const riotId=normalizeRiotId(riotInput);
  if (!alias || alias.length>48 || !/^[\\p{L}\\p{N} _.-]+$/u.test(alias)) {
    throw new Error("Alias inválido (máximo 48 caracteres).");
  }
  const separator=riotId.lastIndexOf("#");
  if (separator<1 || separator===riotId.length-1 || riotId.length>100) {
    throw new Error("Riot ID inválido. Usá Nombre#TAG.");
  }
  if (!env.RIOT_API_KEY) {
    throw new Error("Falta configurar RIOT_API_KEY en los secretos del Worker de Cloudflare.");
  }

  const gameName=riotId.slice(0,separator);
  const tag=riotId.slice(separator+1);
  let account=null;
  for (const region of ["americas","europe","asia","sea"]) {
    const url="https://"+region+".api.riotgames.com/riot/account/v1/accounts/by-riot-id/"
      +encodeURIComponent(gameName)+"/"+encodeURIComponent(tag);
    const response=await fetch(url,{headers:{"X-Riot-Token":env.RIOT_API_KEY}});
    if (response.ok) {
      account=await response.json();
      break;
    }
    if (response.status===404) continue;
    if (response.status===429) throw new Error("Riot limitó las consultas. Intentá más tarde.");
    if (response.status===401||response.status===403) {
      const requestId=response.headers.get("X-Riot-Request-Id");
      console.error("Riot account lookup rejected", {region,status:response.status,requestId});
      throw new Error(riotAccountLookupError(response.status));
    }
    console.error("Riot account lookup failed", {
      region,
      status:response.status,
      requestId:response.headers.get("X-Riot-Request-Id")
    });
    throw new Error("Riot respondió HTTP "+response.status+" al buscar la cuenta.");
  }
  if (!account?.puuid) throw new Error("No se encontró ese Riot ID.");

  const aliasKey=alias.toLocaleLowerCase("es");
  const playerRes=await supa(env,
    "/rest/v1/acca_players?select=alias&alias_key=eq."+encodeURIComponent(aliasKey)
  );
  const player=(await playerRes.json())[0];
  if (!player) throw new Error("No existe un perfil ACCA con ese alias.");

  const accountRes=await supa(env,
    "/rest/v1/acca_player_accounts?select=puuid,alias_key,riot_id&puuid=eq."
      +encodeURIComponent(account.puuid)+"&alias_key=eq."+encodeURIComponent(aliasKey)
  );
  const existing=(await accountRes.json())[0];
  if (!existing) {
    throw new Error("Ese Riot ID no está vinculado al alias "+player.alias+".");
  }

  const deletedRes=await supa(env,
    "/rest/v1/acca_player_accounts?puuid=eq."+encodeURIComponent(account.puuid)
      +"&alias_key=eq."+encodeURIComponent(aliasKey),
    {
      method:"DELETE",
      headers:{Prefer:"return=representation"}
    }
  );
  const deleted=await deletedRes.json();
  if (!deleted.length) throw new Error("La cuenta ya no estaba vinculada a ese alias.");

  const remainingRes=await supa(env,
    "/rest/v1/acca_player_accounts?select=puuid&alias_key=eq."+encodeURIComponent(aliasKey)
  );
  const remainingAccounts=(await remainingRes.json()).length;
  const canonical=account.gameName&&account.tagLine
    ?account.gameName+"#"+account.tagLine
    :existing.riot_id||riotId;

  await recordAudit(env,supa,{
    eventType:"ACCOUNT_UNLINKED",
    category:"jugadores",
    actor,
    guildId,
    entityType:"player_account",
    entityId:aliasKey,
    summary:"Cuenta Riot desvinculada de "+player.alias,
    details:{alias:player.alias,riot_id:canonical,change:"desvinculacion"}
  });

  return {alias:player.alias,riotId:canonical,remainingAccounts};
}

async function registerPlayer(env,aliasInput,riotInput,discordInput,guildId,actor={}) {
  const alias=String(aliasInput||"").trim(), riotId=normalizeRiotId(riotInput);
  const discordId = discordInput
    ? await resolveDiscordUserId(discordInput,guildId,env.DISCORD_BOT_TOKEN)
    : null;
  if (!alias || alias.length>48 || !/^[\p{L}\p{N} _.-]+$/u.test(alias)) throw new Error("Alias inválido (máximo 48 caracteres).");
  const separator=riotId.lastIndexOf("#");
  if (separator<1 || separator===riotId.length-1 || riotId.length>100) throw new Error("Riot ID inválido. Usá Nombre#TAG.");
  const gameName=riotId.slice(0,separator),tag=riotId.slice(separator+1);
  if (!env.RIOT_API_KEY) {
    throw new Error("Falta configurar RIOT_API_KEY en los secretos del Worker de Cloudflare.");
  }
  let account=null;
  for (const region of ["americas","europe","asia","sea"]) {
    const url="https://"+region+".api.riotgames.com/riot/account/v1/accounts/by-riot-id/"+encodeURIComponent(gameName)+"/"+encodeURIComponent(tag);
    const response=await fetch(url,{headers:{"X-Riot-Token":env.RIOT_API_KEY}});
    if (response.ok) { account=await response.json(); break; }
    if (response.status===404) continue;
    if (response.status===429) throw new Error("Riot limitó las consultas. Intentá más tarde.");
    if (response.status===401||response.status===403) {
      const requestId=response.headers.get("X-Riot-Request-Id");
      console.error("Riot account lookup rejected", {
        region,
        status:response.status,
        requestId
      });
      throw new Error(riotAccountLookupError(response.status));
    }
    console.error("Riot account lookup failed", {
      region,
      status:response.status,
      requestId:response.headers.get("X-Riot-Request-Id")
    });
    throw new Error("Riot respondió HTTP "+response.status+" al buscar la cuenta.");
  }
  if (!account?.puuid) throw new Error("No se encontró ese Riot ID.");
  const aliasKey=alias.toLocaleLowerCase("es");
  const existingRes=await supa(env,"/rest/v1/acca_player_accounts?select=puuid,alias_key,riot_id,riot_ids,platform_region,profile_icon_id,summoner_level,profile_updated_at&puuid=eq."+encodeURIComponent(account.puuid)+"&alias_key=eq."+encodeURIComponent(aliasKey));
  const existing=(await existingRes.json())[0];
  const playerRes=await supa(env,"/rest/v1/acca_players?select=alias,discord_user_id&alias_key=eq."+encodeURIComponent(aliasKey));
  const player=(await playerRes.json())[0];
  if (!player) {
    await supa(env,"/rest/v1/acca_players?on_conflict=alias_key",{
      method:"POST",headers:{"Content-Type":"application/json",Prefer:"resolution=ignore-duplicates"},
      body:JSON.stringify({alias_key:aliasKey,alias,...(discordId?{discord_user_id:discordId}:{})})
    });
  } else if (discordId) {
    await supa(env,"/rest/v1/acca_players?alias_key=eq."+encodeURIComponent(aliasKey),{
      method:"PATCH",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({discord_user_id:discordId})
    });
  }
  const canonical=account.gameName&&account.tagLine?account.gameName+"#"+account.tagLine:riotId;
  const ids=[...new Set([...(existing?.riot_ids||[]),...(existing?.riot_id?[existing.riot_id]:[]),canonical])];
  const platform = existing?.platform_region || "LA2";
  let profile = null;
  let profileChecked = false;
  try {
    profile = await riotSummonerProfile(env, platform, account.puuid);
    profileChecked = true;
  } catch (error) {
    console.warn("Riot summoner profile lookup failed", platform, error.status || "network");
  }
  const accountValues = {
    puuid:account.puuid,alias_key:aliasKey,riot_id:canonical,riot_ids:ids,
    updated_at:new Date().toISOString()
  };
  if (profileChecked) {
    Object.assign(accountValues, {
      platform_region:platform,
      profile_updated_at:new Date().toISOString()
    });
    if (profile) {
      Object.assign(accountValues, {
        profile_icon_id:profile.profile_icon_id,
        summoner_level:profile.summoner_level
      });
    } else {
      accountValues.profile_icon_id = null;
      accountValues.summoner_level = null;
    }
  }
  await supa(env,"/rest/v1/acca_player_accounts",{
    method:"POST",headers:{"Content-Type":"application/json",Prefer:"resolution=merge-duplicates"},
    body:JSON.stringify(accountValues)
  });
  const accountsRes=await supa(env,"/rest/v1/acca_player_accounts?select=puuid&alias_key=eq."+encodeURIComponent(aliasKey));
  const count=(await accountsRes.json()).length;
  const registeredAlias=player?.alias||alias;
  if(!player) {
    await recordAudit(env,supa,{
      eventType:"PLAYER_REGISTERED",category:"jugadores",actor,guildId,
      entityType:"player",entityId:aliasKey,
      summary:"Jugador registrado: "+registeredAlias,
      details:{alias:registeredAlias}
    });
  }
  await recordAudit(env,supa,{
    eventType:existing?"ACCOUNT_UPDATED":"ACCOUNT_LINKED",category:"jugadores",actor,guildId,
    entityType:"player_account",entityId:aliasKey,
    summary:(existing?"Cuenta Riot actualizada para ":"Cuenta Riot vinculada a ")+registeredAlias,
    details:{alias:registeredAlias,riot_id:canonical,riot_ids:ids,change:existing?"actualizacion":"alta"}
  });
  if(discordId && discordId!==player?.discord_user_id) {
    await recordAudit(env,supa,{
      eventType:"DISCORD_LINKED",category:"jugadores",actor,guildId,
      entityType:"player",entityId:aliasKey,
      summary:"Discord vinculado o actualizado para "+registeredAlias,
      details:{alias:registeredAlias,discord_user_id:discordId}
    });
  }
  return {
    message:(existing?"Cuenta actualizada":player?"Cuenta agregada":"Jugador creado")+": "+(player?.alias||alias)+" — "+canonical+". Cuentas vinculadas: "+count+"."+(discordId?" Discord vinculado: <@"+discordId+">.":"")+(profile?" Perfil Riot sincronizado.":" Perfil Riot pendiente de sincronización."),
    alias:player?.alias||alias,
    profileUrl:"https://acca-8k9.pages.dev/players.html?jugador="+encodeURIComponent(player?.alias||alias)
  };
}
async function sendProfileImage(env, interaction, alias, testMode = false) {
  const appId = interaction.application_id;
  const token = interaction.token;
  const filename = "acca-perfil-" + alias.replace(/[^\p{L}\p{N}._-]/gu, "-").slice(0, 48) + ".png";
  let browser;
  try {
    browser = await puppeteer.launch(env.BROWSER);
    const page = await browser.newPage();
    await page.setViewport({ width: 1240, height: 800, deviceScaleFactor: 1 });
    const profileUrl = "https://acca-8k9.pages.dev/players.html?jugador="
      + encodeURIComponent(alias) + "&captura=1" + (testMode ? "&test=1" : "");
    await page.goto(profileUrl, { waitUntil: "networkidle2", timeout: 60000 });
    await page.waitForSelector("#player-profile-view:not([hidden])", { timeout: 30000 });
    await page.waitForFunction(
      () => document.documentElement.dataset.profileReady === "true",
      { timeout: 30000 }
    );
    await page.addStyleTag({ content: [
      "html,body{width:1240px!important;min-width:1240px!important;min-height:0!important;height:auto!important;background:#07090D!important;}",
      ".site-header,.page-footer,.player-tabs,#player-directory-back,#page-status{display:none!important;}",
      ".page-shell{width:100%!important;max-width:none!important;min-height:0!important;height:auto!important;margin:0!important;padding:16px 20px!important;gap:14px!important;}",
      "#player-profile-view{display:flex!important;flex-direction:column!important;align-items:stretch!important;gap:22px!important;}",
      "#player-profile-view>.player-hero{margin:0 auto!important;}",
      "#player-profile-content{margin:0 auto!important;}",
      ".test-mode-banner{display:none!important;}",
      ".player-hero{width:100%!important;max-width:1200px!important;box-sizing:border-box!important;margin:0 auto!important;padding:10px 14px!important;min-height:0!important;}",
      ".player-identity{gap:12px!important;align-items:center!important;}",
      ".player-identity .identity-mark{width:44px!important;height:44px!important;border-radius:9px!important;font-size:18px!important;}",
      ".player-identity h1{font-size:20px!important;margin:1px 0 2px!important;}",
      ".player-identity .eyebrow{font-size:9px!important;margin:0!important;}",
      ".player-identity .muted{font-size:11px!important;line-height:1.35!important;}",
      "#player-profile-content{display:block!important;}",
      "#player-profile-content .player-profile-grid{max-width:none!important;width:100%!important;grid-template-columns:minmax(0,1fr) minmax(0,1.15fr)!important;gap:12px!important;}",
      "#player-profile-content .profile-left{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:12px!important;}",
      "#player-profile-content .profile-left>.profile-performance{grid-column:1/-1!important;}",
      "#player-profile-content .profile-right{display:grid!important;grid-template-columns:minmax(0,1fr)!important;align-content:start!important;gap:12px!important;}",
      "#player-profile-content .profile-chart-wrap,#player-profile-content .profile-chart-wrap canvas{height:190px!important;max-height:190px!important;}",
      "#player-profile-content .profile-chart-panel .panel-body{padding:10px 16px!important;}",
      "#player-profile-content .profile-card-footer,#player-profile-content .section-link{display:none!important;}",
      "#player-profile-content .match-row{min-height:0!important;}",
      "#player-profile-content [data-capture-mode=summary]{width:100%!important;}",
      "*{-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important;}"
    ].join("\n") });
    await page.evaluate(async () => {
      await document.fonts.ready;
      const images = Array.from(document.images);
      images.forEach(image => { image.loading = "eager"; });
      await Promise.all(images.map(image => {
        if (image.complete) return Promise.resolve();
        return new Promise(resolve => {
          image.addEventListener("load", resolve, { once: true });
          image.addEventListener("error", resolve, { once: true });
        });
      }));
    });
    const image = await page.screenshot({ type: "png", fullPage: true });
    const form = new FormData();
    form.append("payload_json", JSON.stringify({
      content: "Perfil ACCA de **" + alias + "**.",
      attachments: [{ id: 0, filename }]
    }));
    form.append("files[0]", new Blob([image], { type: "image/png" }), filename);
    const response = await fetch(
      "https://discord.com/api/v10/webhooks/" + appId + "/" + token + "/messages/@original",
      { method: "PATCH", body: form }
    );
    if (!response.ok) {
      throw new Error("Discord attachment upload HTTP " + response.status);
    }
  } catch (error) {
    console.error("ACCA profile image generation failed", String(error));
    await fetch(
      "https://discord.com/api/v10/webhooks/" + appId + "/" + token + "/messages/@original",
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: "No se pudo generar la imagen del perfil de **" + alias + "**. Revisá que el alias exista y volvé a intentar."
        })
      }
    );
  } finally {
    if (browser) await browser.close().catch(() => {});
  }
}
async function listPlayers(env) {
  const [playersRes,accountsRes]=await Promise.all([
    supa(env,"/rest/v1/acca_players?select=alias_key,alias,discord_user_id&order=alias.asc"),
    supa(env,"/rest/v1/acca_player_accounts?select=alias_key,riot_id")
  ]);
  const players=await playersRes.json(),accounts=await accountsRes.json();
  const byAlias=new Map(players.map(p=>[p.alias_key,{alias:p.alias,discordUserId:p.discord_user_id||"",ids:new Set()}]));
  for(const account of accounts) {
    const entry=byAlias.get(account.alias_key);
    if(entry && account.riot_id) entry.ids.add(account.riot_id);
  }
  return Array.from(byAlias.values()).map(({alias,discordUserId,ids})=>({alias,discordUserId,ids:[...ids]}));
}
async function followup(env,appId,token,{title,status,description,detail="",color=0x00d4ff,ephemeral=false}) {
  if (!appId||!token) return;
  const res=await fetch("https://discord.com/api/v10/webhooks/"+appId+"/"+token,{
    method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify(createFollowupPayload({title,status,description,detail,color,ephemeral}))
  });
  if (!res.ok) console.error("Discord followup HTTP",res.status);
}
function commandDefinition(command) {
  const value={
    name:command.name,
    description:command.description,
    type:command.type||1,
    default_member_permissions:command.default_member_permissions??null,
    default_permission:command.default_permission??true,
    integration_types:command.integration_types??null,
    contexts:command.contexts??null
  };
  if(command.options?.length) value.options=command.options.map(option=>({
    type:option.type,
    name:option.name,
    description:option.description,
    required:option.required===true,
    ...(option.options?.length?{options:option.options.map(nested=>commandDefinition(nested))}:{})
  }));
  return value;
}
const ACCA_GUILD_IDS = ["1454946959835271203", "1035666734717349958"];
async function registerCommands(env) {
  if (!env.DISCORD_BOT_TOKEN||!env.DISCORD_APPLICATION_ID) throw new Error("Discord Bot Token/Application ID missing");
  const commands=ACCA_COMMANDS;
  const auth={"Authorization":"Bot "+env.DISCORD_BOT_TOKEN,"Content-Type":"application/json"};
  const root="https://discord.com/api/v10/applications/"+env.DISCORD_APPLICATION_ID;
  const getCommands=async()=>{
    const response=await fetch(root+"/commands",{headers:auth});
    const actual=await response.json().catch(()=>null);
    if(!response.ok) throw new Error("Discord command lookup HTTP "+response.status+": "+JSON.stringify(actual).slice(0,220));
    if(!Array.isArray(actual)) throw new Error("Discord returned an invalid global command list");
    return actual;
  };
  let actual=await getCommands();
  const globalCommandsBeforeCleanup=actual.map(command=>command.name);
  const matches=()=>{
    if(actual.length!==commands.length) return false;
    return commands.every(expected=>{
      const found=actual.find(item=>item.name===expected.name);
      return found&&JSON.stringify(commandDefinition(found))===JSON.stringify(commandDefinition(expected));
    });
  };

  // Remove legacy guild-scoped commands from every server the bot can enumerate.
  // Discord permits a global and a guild command with the same name, so stale
  // guild registrations can otherwise appear beside the current global command.
  const discoveredGuilds=await discoverBotGuildIds(env.DISCORD_BOT_TOKEN,ACCA_GUILD_IDS);
  const guildCleanupResults=[];
  for(const guildId of discoveredGuilds.guildIds) {
    guildCleanupResults.push(await clearGuildCommands(
      env.DISCORD_APPLICATION_ID,
      env.DISCORD_BOT_TOKEN,
      guildId
    ));
  }
  const guildCommandsBeforeCleanup=guildCleanupResults.flatMap(result=>result.removed);
  const verifiedGuildCommands=[];
  const globalCommandIdsBeforeCleanup=actual.map(command=>command.id);
  let changed=guildCommandsBeforeCleanup.length>0;
  // Force-refresh the global command IDs instead of only overwriting definitions.
  // Discord can retain stale command versions in a guild's command picker when IDs
  // survive an overwrite; deleting the complete global set first removes that state.
  const clearGlobalResponse=await fetch(root+"/commands",{
    method:"PUT",
    headers:auth,
    body:"[]"
  });
  const clearedGlobalCommands=await clearGlobalResponse.json().catch(()=>null);
  if(!clearGlobalResponse.ok || !Array.isArray(clearedGlobalCommands) || clearedGlobalCommands.length!==0) {
    throw new Error("Discord global command cleanup HTTP "+clearGlobalResponse.status+": "+JSON.stringify(clearedGlobalCommands).slice(0,220));
  }
  actual=await getCommands();
  if(actual.length!==0) {
    throw new Error("Discord global commands remain after cleanup: "+JSON.stringify(actual.map(command=>command.name)));
  }
  changed=true;
  {
    let registrationResult=null;
    for(let attempt=1;attempt<=6;attempt++) {
      const response=await fetch(root+"/commands",{
        method:"PUT",
        headers:auth,
        body:JSON.stringify(commands)
      });
      registrationResult=await response.json().catch(()=>null);
      if(response.ok) break;
      if(response.status!==429||attempt===6)
        throw new Error("Discord command registration HTTP "+response.status+": "+JSON.stringify(registrationResult).slice(0,220));
      const retryAfter=Number(registrationResult?.retry_after);
      const waitMs=Number.isFinite(retryAfter)&&retryAfter>0
        ?Math.ceil(retryAfter*1000)+500
        :Math.min(1000*2**attempt,30000);
      console.warn("Discord rate limited global command registration; retrying",{
        attempt,
        retryAfterSeconds:Number.isFinite(retryAfter)?retryAfter:null,
        waitMs
      });
      await new Promise(resolve=>setTimeout(resolve,waitMs));
    }
    actual=await getCommands();
    if(!matches()) throw new Error("Discord global commands do not match the expected ACCA definitions after registration: "+JSON.stringify(registrationResult).slice(0,220));
    changed=true;
  }
  const globalCommandIdsRefreshed=actual.every(command=>!globalCommandIdsBeforeCleanup.includes(command.id));
  if(!globalCommandIdsRefreshed) {
    throw new Error("Discord retained one or more previous global command IDs after a full refresh");
  }
  const applicationResponse=await fetch("https://discord.com/api/v10/applications/@me",{headers:auth});
  const application=await applicationResponse.json().catch(()=>null);
  if(!applicationResponse.ok) throw new Error("Discord application verification HTTP "+applicationResponse.status);
  if(application.id!==env.DISCORD_APPLICATION_ID) throw new Error("Discord bot token belongs to a different application than DISCORD_APPLICATION_ID");
  return {
    changed,
    commands:actual.map(command=>({
      id:command.id,
      name:command.name,
      version:command.version,
      description:command.description,
      options:(command.options||[]).map(option=>({
        name:option.name,
        description:option.description,
        options:(option.options||[]).map(nested=>({name:nested.name,description:nested.description}))
      })),
      type:command.type||1,
      integration_types:command.integration_types||[],
      contexts:command.contexts||[]
    })),
    definitions:actual.map(commandDefinition),
    verifiedGlobalCommands:actual.map(command=>({name:command.name,description:command.description,options:(command.options||[]).map(option=>({name:option.name,description:option.description}))})),
    globalCommandsBeforeCleanup,
    globalCommandsCleared:true,
    globalCommandIdsRefreshed,
    guildCommandsBeforeCleanup,
    guildCommands:verifiedGuildCommands,
    guildsScanned:discoveredGuilds.guildIds.length,
    guildIdsScanned:discoveredGuilds.guildIds,
    guildDiscoveryAvailable:discoveredGuilds.available,
    guildDiscoveryStatus:discoveredGuilds.status,
    legacyAccaRemoved:!actual.some(command=>command.name==="acca")
      && !verifiedGuildCommands.some(command=>command.name==="acca"),
    publicKeyMatches:discordPublicKeyMatches(env.DISCORD_PUBLIC_KEY,application.verify_key),
    ...(discordPublicKeyMatches(env.DISCORD_PUBLIC_KEY,application.verify_key)?{}:{expectedPublicKey:application.verify_key||null})
  };
}
export default {
  async scheduled(event,env,ctx) {
    ctx.waitUntil(Promise.allSettled([
      retryPending(env),
      syncRegisteredProfiles(env)
    ]));
  },
  async fetch(request,env,ctx) {
    const url=new URL(request.url);
    if (request.method === "GET" && url.pathname === "/api/logs") {
      const origin=request.headers.get("Origin")||"";
      const allowedOrigins=new Set([
        "https://acca-8k9.pages.dev",
        "https://dev.acca-8k9.pages.dev"
      ]);
      if(!allowedOrigins.has(origin)) {
        return new Response("Forbidden",{status:403});
      }
      try {
        const limit=Math.min(100,Math.max(1,Number.parseInt(url.searchParams.get("limit")||"50",10)||50));
        const offset=Math.min(1000000,Math.max(0,Number.parseInt(url.searchParams.get("offset")||"0",10)||0));
        const category=url.searchParams.get("category")||"";
        const allowedCategories=new Set(["jugadores","partidas","sistema"]);
        if(category && !allowedCategories.has(category)) return json({error:"Invalid category"},400);
        const params=new URLSearchParams({
          select:"id,occurred_at,event_type,category,actor_discord_id,actor_username,guild_id,entity_type,entity_id,summary,details,source",
          order:"occurred_at.desc,id.desc",
          limit:String(limit),
          offset:String(offset)
        });
        if(category) params.set("category","eq."+category);
        const response=await supa(env,"/rest/v1/acca_audit_logs?"+params.toString(),{
          headers:{Prefer:"count=exact"}
        });
        const events=await response.json();
        const total=Number((response.headers.get("Content-Range")||"").split("/")[1])||0;
        return Response.json({events,total,limit,offset},{
          headers:{
            "Access-Control-Allow-Origin":origin,
            "Access-Control-Allow-Methods":"GET",
            "Vary":"Origin",
            "Cache-Control":"no-store, no-cache, must-revalidate",
            "CDN-Cache-Control":"no-store"
          }
        });
      } catch(error) {
        console.error("Audit log query failed",String(error));
        return Response.json({error:"Audit log unavailable"},{
          status:503,
          headers:{
            "Access-Control-Allow-Origin":origin,
            "Access-Control-Allow-Methods":"GET",
            "Vary":"Origin",
            "Cache-Control":"no-store",
            "CDN-Cache-Control":"no-store"
          }
        });
      }
    }
    if (request.method === "GET" && url.pathname === "/api/pending-matches") {
      const origin = request.headers.get("Origin") || "";
      const allowedOrigins = new Set([
        "https://acca-8k9.pages.dev",
        "https://dev.acca-8k9.pages.dev",
      ]);
      if (!allowedOrigins.has(origin)) {
        return new Response("Forbidden", { status: 403 });
      }
      try {
        const archivedSince = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
        const params = new URLSearchParams({
          select: "match_id,status,error_message,updated_at",
          is_enabled: "eq.true",
          or: `(status.in.(PENDIENTE,PROCESANDO,ERROR),and(match_type.eq.flex,status.eq.ARCHIVADA,updated_at.gte.${archivedSince}))`,
          order: "updated_at.desc",
          limit: "100",
        });
        const response = await supa(
          env,
          "/rest/v1/acca_match_jobs?" + params.toString(),
        );
        const matches = normalizeMatchJobs(await response.json());
        return Response.json({ matches }, {
          headers: {
            "Access-Control-Allow-Origin": origin,
            "Access-Control-Allow-Methods": "GET",
            "Vary": "Origin",
            "Cache-Control": "no-store, no-cache, must-revalidate",
            "CDN-Cache-Control": "no-store",
          },
        });
      } catch (error) {
        console.error("Pending match query failed", String(error));
        return Response.json({ error: "Pending matches unavailable" }, {
          status: 503,
          headers: {
            "Access-Control-Allow-Origin": origin,
            "Access-Control-Allow-Methods": "GET",
            "Vary": "Origin",
            "Cache-Control": "no-store",
            "CDN-Cache-Control": "no-store",
          },
        });
      }
    }
    if (request.method === "GET" && url.pathname === "/api/players") {
      try {
        const [playersResponse, accountsResponse] = await Promise.all([
          supa(env, "/rest/v1/acca_players?select=alias_key,alias,discord_user_id&order=alias.asc"),
          supa(env, "/rest/v1/acca_player_accounts?select=alias_key,riot_id,riot_ids,profile_icon_id,summoner_level,updated_at&order=updated_at.desc")
        ]);
        const players = await playersResponse.json();
        const accounts = await accountsResponse.json();
        const byAlias = new Map(players.map(player => [player.alias_key, {
          alias: player.alias,
          discord_user_id: player.discord_user_id,
          riot_ids: new Set()
        }]));
        for (const account of accounts) {
          const player = byAlias.get(account.alias_key);
          if (!player) continue;
          for (const riotId of [...(account.riot_ids || []), account.riot_id].filter(Boolean)) {
            player.riot_ids.add(riotId);
          }
          if (!(Number(player.profile_icon_id) > 0) && Number(account.profile_icon_id) > 0) {
            player.profile_icon_id = Number(account.profile_icon_id);
          }
          if (!(Number(player.summoner_level) > 0) && Number(account.summoner_level) > 0) {
            player.summoner_level = Number(account.summoner_level);
          }
        }
        const result = await Promise.all([...byAlias.values()].map(async player => {
          let discord = null;
          const discordId = String(player.discord_user_id || "");
          if (/^\d{17,20}$/.test(discordId)) {
            let name = "Discord";
            if (env.DISCORD_BOT_TOKEN) {
              try {
                const response = await fetch(
                  "https://discord.com/api/v10/users/" + discordId,
                  { headers: { Authorization: "Bot " + env.DISCORD_BOT_TOKEN } }
                );
                if (response.ok) {
                  const user = await response.json();
                  name = user.global_name || user.username || name;
                }
              } catch (error) {
                console.warn("Discord profile lookup failed", discordId, String(error));
              }
            }
            discord = { id: discordId, name };
          }
          return {
            alias: player.alias,
            riot_ids: [...player.riot_ids],
            profile_icon_id: player.profile_icon_id || 0,
            summoner_level: player.summoner_level || 0,
            discord
          };
        }));
        return Response.json({ players: result }, {
          headers: {
            "Access-Control-Allow-Origin": "*",
            "Cache-Control": "no-store, no-cache, must-revalidate",
            "CDN-Cache-Control": "no-store"
          }
        });
      } catch (error) {
        console.error("Public player directory failed", String(error));
        return Response.json({ error: "Player directory unavailable" }, {
          status: 503,
          headers: { "Access-Control-Allow-Origin": "*", "Cache-Control": "no-store" }
        });
      }
    }
    if (request.method==="POST" && url.pathname==="/__register-commands") {
      const token=request.headers.get("X-ACCA-Registration-Key")||"";
      if (!env.ACCA_REGISTRATION_KEY || token.length<32 || token!==env.ACCA_REGISTRATION_KEY)
        return new Response("Unauthorized",{status:401});
      try {
        const registration=await registerCommands(env);
        return json({
          ok:true,
          registered:ACCA_COMMANDS.map(command=>command.name),
          scope:"global",
          changed:registration.changed,
          commands:registration.commands,
          definitions:registration.definitions,
          verifiedGlobalCommands:registration.verifiedGlobalCommands,
          globalCommandsBeforeCleanup:registration.globalCommandsBeforeCleanup,
          globalCommandsCleared:registration.globalCommandsCleared,
          globalCommandIdsRefreshed:registration.globalCommandIdsRefreshed,
          guildCommandsBeforeCleanup:registration.guildCommandsBeforeCleanup,
          guildCommands:registration.guildCommands,
          guildsScanned:registration.guildsScanned,
          guildIdsScanned:registration.guildIdsScanned,
          guildDiscoveryAvailable:registration.guildDiscoveryAvailable,
          guildDiscoveryStatus:registration.guildDiscoveryStatus,
          legacyAccaRemoved:registration.legacyAccaRemoved,
          publicKeyMatches:registration.publicKeyMatches,
          ...(registration.publicKeyMatches?{}:{expectedPublicKey:registration.expectedPublicKey})
        });
      } catch (error) {
        console.error("Discord command registration failed",String(error));
        return new Response(JSON.stringify({ok:false,error:String(error).slice(0,300)}),{status:502,headers:{"Content-Type":"application/json"}});
      }
    }
    if (request.method!=="POST") return new Response("ACCA Discord Bot");
    const bodyBytes=new Uint8Array(await request.arrayBuffer());
    const body=new TextDecoder().decode(bodyBytes);
    if (!await verified(request,bodyBytes,env.DISCORD_PUBLIC_KEY)) {
      let candidate = {};
      try {
        const parsed = JSON.parse(body);
        candidate = {
          interactionType: Number.isInteger(parsed.type) ? parsed.type : null,
          commandName: typeof parsed.data?.name === "string" ? parsed.data.name.slice(0,32) : null
        };
      } catch {}
      console.warn("Discord interaction signature verification failed", {
        ...candidate,
        bodyBytes:bodyBytes.length,
        signaturePresent:Boolean(request.headers.get("X-Signature-Ed25519")),
        timestampPresent:Boolean(request.headers.get("X-Signature-Timestamp")),
        publicKeyConfigured:/^[a-f0-9]{64}$/i.test(env.DISCORD_PUBLIC_KEY||"")
      });
      return new Response("Unauthorized",{status:401});
    }
    let interaction;
    try { interaction=JSON.parse(body); } catch { return new Response("Invalid JSON",{status:400}); }
    console.info("Discord interaction accepted", {
      interactionType:interaction.type,
      commandName:typeof interaction.data?.name === "string" ? interaction.data.name : null
    });
    if (interaction.guild_id) {
      try {
        await clearGuildCommandsForInteraction(env,interaction.guild_id);
      } catch (error) {
        console.error("Discord guild command cleanup failed", {
          guildId:interaction.guild_id,
          error:String(error)
        });
      }
    }
    if (interaction.type===1) return json({type:1});
    if (interaction.type===3) {
      const navigation=handleNavigationInteraction(interaction);
      if(navigation) {
        await recordAudit(env,supa,{
          eventType:"HELP_NAVIGATION_USED",
          category:"sistema",
          actor:{
            id:interaction.member?.user?.id||interaction.user?.id,
            username:interaction.member?.user?.username||interaction.user?.username
          },
          guildId:interaction.guild_id,
          entityType:"discord_navigation",
          entityId:String(interaction.data?.custom_id||"").slice(0,120),
          summary:"Se utilizó una sección de navegación de la ayuda",
          details:{custom_id:interaction.data?.custom_id||null}
        });
      }
      return navigation
        ? json(navigation)
        : json({type:4,data:{content:"Esta acción no está disponible.",flags:64}});
    }
    if (interaction.type!==2||!ACCA_COMMANDS.some(command=>command.name===interaction.data?.name))
      return json({type:4,data:{content:"Comando no reconocido.",flags:64}});
    const commandName=interaction.data.name;
    await recordAudit(env,supa,{
      eventType:"DISCORD_COMMAND_USED",
      category:commandName==="partida"||commandName==="partida-control"?"partidas":commandName==="ayuda"?"sistema":"jugadores",
      actor:{
        id:interaction.member?.user?.id||interaction.user?.id,
        username:interaction.member?.user?.username||interaction.user?.username
      },
      guildId:interaction.guild_id,
      entityType:"discord_command",
      entityId:commandName,
      summary:"Se ejecutó /"+commandName,
      details:{command:commandName}
    });
    if (interaction.data.name==="ayuda") return json(createHelpResponse());
    if (interaction.data.name==="partida-control") {
      const actorId=interaction.member?.user?.id||interaction.user?.id;
      if(!canControlMatches(actorId)) {
        return json(createOperationResponse({
          title:"Acceso denegado",
          status:"SIN PERMISOS",
          description:"Solo el responsable de ACCA puede activar o desactivar partidas.",
          color:0xef4444
        }));
      }
      const rawId=interaction.data.options?.find(option=>option.name==="id")?.value;
      const id=normalizeMatchId(rawId,ROUTES);
      const state=interaction.data.options?.find(option=>option.name==="estado")?.value;
      if(!id||!["activar","desactivar"].includes(state)) {
        return json(createErrorResponse("Indicá un ID de partida válido y elegí activar o desactivar."));
      }
      try {
        const result=await setMatchEnabled(env,id,state==="activar",{
          id:actorId,
          username:interaction.member?.user?.username||interaction.user?.username,
          guildId:interaction.guild_id
        });
        if(!result) {
          return json(createErrorResponse("No se encontró esa partida en el archivo de Supabase."));
        }
        return json(createOperationResponse({
          title:state==="activar"?"Partida activada":"Partida desactivada",
          status:result.changed?"CAMBIO APLICADO":"SIN CAMBIOS",
          description:id+(state==="activar"
            ?" volverá a incluirse en las estadísticas oficiales."
            :" queda excluida de estadísticas, rankings y exportaciones."),
          detail:"El archivo original se conserva en Supabase. Podés cambiar este estado cuando quieras.",
          color:state==="activar"?0x22c55e:0xf59e0b
        }));
      } catch(error) {
        console.error("Match enable state update failed",String(error));
        return json(createErrorResponse("No se pudo cambiar el estado de la partida."));
      }
    }
    if (interaction.data.name==="perfil") {
      const options=interaction.data.options||[];
      const testMode=options.find(x=>x.name==="test")?.value===true;
      const requestedAlias=options.find(x=>x.name==="alias")?.value;
      const alias=String(requestedAlias|| (testMode ? "Bukai_" : "")).trim();
      if (!alias || (testMode && alias!=="Bukai_")) {
        return json({type:4,data:{content:testMode ? "El modo de prueba está preparado para el alias Bukai_. Usá /perfil test:true." : "Indicá un alias válido.",flags:64}});
      }
      if (!env.BROWSER) {
        return json({type:4,data:{content:"La generación de imágenes todavía no está disponible.",flags:64}});
      }
      ctx.waitUntil(sendProfileImage(env,interaction,alias,testMode));
      return json({type:5,data:{flags:64}});
    }
    if (interaction.data.name==="lista") {
      try {
        const players=await listPlayers(env);
        return json(createPlayerListResponse(players));
      } catch(error) {
        console.error("Error listando jugadores",String(error));
        return json(createOperationResponse({
          title:"Directorio no disponible",
          status:"ERROR DE CONSULTA",
          description:"No se pudo recuperar el directorio de jugadores. Intentá nuevamente.",
          color:0xef4444
        }));
      }
    }
    if (interaction.data.name==="jugador-desvincular") {
      const alias=interaction.data.options?.find(x=>x.name==="alias")?.value;
      const riotId=interaction.data.options?.find(x=>x.name==="riot_id")?.value;
      const actor={
        id:interaction.member?.user?.id||interaction.user?.id,
        username:interaction.member?.user?.username||interaction.user?.username
      };
      try {
        const result=await unlinkPlayerAccount(env,alias,riotId,interaction.guild_id,actor);
        return json(createOperationResponse({
          title:"Cuenta desvinculada",
          status:"OPERACIÓN COMPLETADA",
          description:result.riotId+" se desvinculó de "+result.alias+".",
          detail:"Cuentas Riot restantes en el perfil: "+result.remainingAccounts+".",
          color:0x22c55e
        }));
      } catch(error) {
        await recordAudit(env,supa,{
          eventType:"ACCOUNT_UNLINK_FAILED",
          category:"jugadores",
          actor,
          guildId:interaction.guild_id,
          entityType:"player",
          entityId:String(alias||riotId||"").slice(0,120),
          summary:"Falló la desvinculación de una cuenta Riot",
          details:{
            alias:alias||null,
            riot_id:riotId||null,
            error:String(error.message||error).slice(0,300)
          }
        });
        console.error("Error desvinculando cuenta Riot",String(error));
        return json(createErrorResponse(String(error.message||error).slice(0,500)));
      }
    }
    if (interaction.data.name==="jugador") {
      const alias=interaction.data.options?.find(x=>x.name==="alias")?.value;
      const riotId=interaction.data.options?.find(x=>x.name==="riot_id")?.value;
      const discord=interaction.data.options?.find(x=>x.name==="discord")?.value;
      try {
        const result=await registerPlayer(env,alias,riotId,discord,interaction.guild_id,{
          id:interaction.member?.user?.id||interaction.user?.id,
          username:interaction.member?.user?.username||interaction.user?.username
        });
        return json(createOperationResponse({
          title:"Cuenta vinculada",
          status:"OPERACIÓN COMPLETADA",
          description:result.message,
          linkUrl:result.profileUrl,
          linkLabel:"Abrir perfil de "+result.alias,
          color:0x22c55e
        }));
      } catch(error) {
        await recordAudit(env,supa,{
          eventType:"PLAYER_REGISTRATION_FAILED",category:"jugadores",
          actor:{
            id:interaction.member?.user?.id||interaction.user?.id,
            username:interaction.member?.user?.username||interaction.user?.username
          },
          guildId:interaction.guild_id,
          entityType:"player",
          entityId:String(alias||riotId||"").slice(0,120),
          summary:"Falló el registro o actualización de "+String(alias||riotId||"jugador"),
          details:{alias:alias||null,riot_id:riotId||null,error:String(error.message||error).slice(0,300)}
        });
        console.error("Error registrando jugador",String(error));
        return json(createErrorResponse(String(error.message||error).slice(0,500)));
      }
    }
    const rawMatchId=interaction.data.options?.find(x=>x.name==="id")?.value;
    const id=normalizeMatchId(rawMatchId, ROUTES);
    const requestedType=interaction.data.options?.find(x=>x.name==="tipo")?.value;
    let matchType=["flex","scrim","tournament"].includes(requestedType)?requestedType:"flex";
    const matchActor={
      id:interaction.member?.user?.id||interaction.user?.id,
      username:interaction.member?.user?.username||interaction.user?.username,
      guildId:interaction.guild_id
    };
    if (!id) {
      await recordAudit(env,supa,{
        eventType:"MATCH_REQUEST_REJECTED",category:"partidas",actor:matchActor,guildId:interaction.guild_id,
        entityType:"match",entityId:String(rawMatchId||"").slice(0,120),
        summary:"Se rechazó una solicitud de registro de partida",
        details:{input:String(rawMatchId||"").slice(0,120),reason:"ID inválido"}
      });
      return json(createErrorResponse("El ID de partida no es válido. Ejemplo: LA2_1638914973."));
    }
    await recordAudit(env,supa,{
      eventType:"MATCH_REQUESTED",category:"partidas",actor:matchActor,guildId:interaction.guild_id,
      entityType:"match",entityId:id,summary:"Solicitud de registro o revisión de partida: "+id,
      details:{match_id:id}
    });
    try {
      const current=await getJob(env,id);
      if (!requestedType && current?.match_type) matchType=current.match_type;
      if(current?.is_enabled===false) {
        return json(createOperationResponse({
          title:"Partida desactivada",
          status:"EXCLUIDA DE ESTADÍSTICAS",
          description:id+" está desactivada. Usá /partida-control para volver a activarla.",
          color:0xf59e0b
        }));
      }
      if (current?.status==="ARCHIVADA") {
        if(current.match_type!==matchType) {
          await updateArchiveMatchType(env,id,matchType);
          await setJob(env,id,{match_type:matchType},matchActor);
        }
        const stored=await archivedMatch(env,id);
        if(stored) {
          const accounts=await rosterAccounts(env);
          await syncMatchProfiles(env,stored,id,accounts);
          const check=validateAccaRoster(stored,accounts);
          if(!check.valid) {
            await setJob(env,id,{status:"PENDIENTE",error_message:check.reason},matchActor);
            await env.ACCA_QUEUE.send({id,appId:interaction.application_id,token:interaction.token,type:"recheck"});
            return json(createOperationResponse({
              title:"Partida pendiente",
              status:"VALIDACIÓN INCOMPLETA",
              description:"La partida "+id+" fue archivada, pero todavía no cumple el roster oficial de ACCA.",
              detail:check.reason,
              color:0xf59e0b
            }));
          }
        }
        return json(createOperationResponse({
          title:"Partida ya archivada",
          status:"ARCHIVO VERIFICADO",
          description:id+" ya está almacenada. Estará disponible en el dashboard tras la sincronización.",
          color:0x22c55e
        }));
      }
      if (current?.status==="PROCESANDO")
        return json(createOperationResponse({
          title:"Partida en proceso",
          status:"PROCESAMIENTO ACTIVO",
          description:id+" ya está siendo procesada.",
          color:0xf59e0b
        }));
      if (current?.status==="PENDIENTE" && current.archived_at) {
        if(current.match_type!==matchType) {
          await updateArchiveMatchType(env,id,matchType);
          await setJob(env,id,{match_type:matchType},matchActor);
        }
        await env.ACCA_QUEUE.send({id,appId:interaction.application_id,token:interaction.token,type:"recheck",matchType});
        return json(createOperationResponse({
          title:"Revisión de partida",
          status:"VALIDACIÓN EN CURSO",
          description:"Se está volviendo a verificar el roster ACCA de "+id+".",
          detail:current.error_message||"",
          color:0xf59e0b
        }));
      }
      await setJob(env,id,{status:"PENDIENTE",match_type:matchType,requested_by:interaction.member?.user?.id||null,discord_application_id:interaction.application_id,error_message:null},matchActor);
      try {
        await env.ACCA_QUEUE.send({id,appId:interaction.application_id,token:interaction.token,matchType});
      } catch (error) {
        await setJob(env,id,{status:"ERROR",error_message:"No se pudo encolar el trabajo"},matchActor);
        throw error;
      }
      return json(createOperationResponse({
        title:"Partida recibida",
        status:"DESCARGA INICIADA",
        description:id+" ingresó a la cola de procesamiento.",
        detail:"Se descargarán y archivarán los datos originales de partida y timeline.",
        color:0x00d4ff
      }));
    } catch(e) {
      console.error("Error encolando",String(e));
      return json(createErrorResponse(
        "No fue posible registrar la partida. Intentá nuevamente.",
        "El sistema no pudo enviar el trabajo a la cola de procesamiento."
      ));
    }
  },
  async queue(batch,env) {
    for(const msg of batch.messages) {
      const {id,appId,token}=msg.body;
      try {
        const previous=await getJob(env,id);
        const archiveEntry=await getArchive(env,id);
        if(previous?.is_enabled===false||archiveEntry?.is_enabled===false) {
          msg.ack();
          continue;
        }
        const matchType=["flex","scrim","tournament"].includes(msg.body.matchType)
          ?msg.body.matchType
          :previous?.match_type||"flex";
        let match=await archivedMatch(env,id,archiveEntry);
        if(!match) {
          await setJob(env,id,{status:"PROCESANDO",match_type:matchType,error_message:null});
          const route=ROUTES[id.split("_")[0]];
          const [downloaded,timeline]=await Promise.all([riot(env,route,id,"match"),riot(env,route,id,"timeline")]);
          await archive(env,id,downloaded,timeline,matchType);
          match=downloaded;
          await setJob(env,id,{status:"PENDIENTE",match_type:matchType,archived_at:new Date().toISOString(),error_message:null});
        } else {
          await updateArchiveMatchType(env,id,matchType);
          await setJob(env,id,{match_type:matchType});
        }
        const accounts=await rosterAccounts(env);
        await syncMatchProfiles(env,match,id,accounts);
        const validation=validateAccaRoster(match,accounts);
        if(!validation.valid) {
          await setJob(env,id,{status:"PENDIENTE",match_type:matchType,error_message:validation.reason});
          await followup(env,appId,token,{
            title:"Partida pendiente",
            status:"VALIDACIÓN INCOMPLETA",
            description:"La partida "+id+" todavía no cumple los requisitos para integrar las estadísticas oficiales.",
            detail:validation.reason+" Se verificará automáticamente cada 5 minutos. También podés usar /partida nuevamente.",
            color:0xf59e0b,
            ephemeral:true
          });
          msg.ack();
          continue;
        }
        await setJob(env,id,{status:"ARCHIVADA",match_type:matchType,archived_at:previous?.archived_at||new Date().toISOString(),error_message:null});
        await followup(env,appId,token,{
          title:"Partida archivada",
          status:"ARCHIVO COMPLETADO",
          description:"La partida "+id+" cumple los requisitos y fue archivada correctamente.",
          detail:"Estará disponible en el dashboard tras la próxima sincronización.",
          color:0x22c55e
        });
        msg.ack();
      } catch(e) {
        console.error("Error procesando partida",id,String(e));
        if([400,403,404].includes(e.status)) {
          await setJob(env,id,{status:"ERROR",error_message:String(e).slice(0,160)});
          await followup(env,appId,token,{
            title:"No se pudo completar la operación",
            status:"ERROR",
            description:"No se pudo descargar la partida "+id+".",
            detail:String(e),
            color:0xef4444
          });
          msg.ack();
        } else if(msg.attempts>=5) {
          await setJob(env,id,{status:"PENDIENTE",error_message:"Procesamiento pendiente: "+String(e).slice(0,120)});
          await followup(env,appId,token,{
            title:"No se pudo completar la operación",
            status:"ERROR",
            description:"No se pudo completar el procesamiento de la partida "+id+".",
            detail:"La cola volverá a intentarlo automáticamente.",
            color:0xef4444
          });
          msg.ack();
        } else {
          const delaySeconds=Math.min(120,Math.max(10,e.retryAfter||10*msg.attempts));
          await recordAudit(env,supa,{
            eventType:"MATCH_RETRY_SCHEDULED",
            category:"partidas",
            entityType:"match",
            entityId:id,
            summary:"Se programó un nuevo intento para la partida "+id,
            details:{attempt:msg.attempts,delay_seconds:delaySeconds,error:String(e).slice(0,240)}
          });
          msg.retry({delaySeconds});
        }
      }
    }
  }
};