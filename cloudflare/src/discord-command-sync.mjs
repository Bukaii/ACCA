const API = "https://discord.com/api/v10";

const cleanedGuilds = new Map();
const CLEANUP_CACHE_MS = 5 * 60 * 1000;

function authHeaders(botToken) {
  return {
    Authorization: "Bot " + botToken,
    "Content-Type": "application/json"
  };
}

export async function discoverBotGuildIds(botToken, fallbackGuildIds = []) {
  const configuredGuildIds = Array.isArray(fallbackGuildIds)
    ? fallbackGuildIds
    : fallbackGuildIds
      ? [fallbackGuildIds]
      : [];
  const guildIds = new Set(configuredGuildIds.filter(Boolean));
  let after = "";
  let available = false;

  for (let page = 0; page < 100; page++) {
    const url = new URL(API + "/users/@me/guilds");
    url.searchParams.set("limit", "200");
    if (after) url.searchParams.set("after", after);

    const response = await fetch(url, { headers: authHeaders(botToken) });
    if (!response.ok) {
      return {
        guildIds: [...guildIds],
        available,
        status: response.status
      };
    }

    const guilds = await response.json();
    if (!Array.isArray(guilds)) {
      return {
        guildIds: [...guildIds],
        available: false,
        status: response.status
      };
    }

    available = true;
    for (const guild of guilds) {
      if (guild?.id) guildIds.add(guild.id);
    }

    if (guilds.length < 200) break;
    after = guilds[guilds.length - 1]?.id || "";
    if (!after) break;
  }

  return { guildIds: [...guildIds], available, status: 200 };
}

export async function clearGuildCommands(applicationId, botToken, guildId) {
  if (!applicationId || !botToken || !guildId) {
    throw new Error("Discord application, bot token and guild ID are required");
  }

  const url = API + "/applications/" + applicationId + "/guilds/" + guildId + "/commands";
  const headers = authHeaders(botToken);
  const lookup = await fetch(url, { headers });
  const existing = await lookup.json().catch(() => null);

  if (!lookup.ok || !Array.isArray(existing)) {
    throw new Error("Discord guild command lookup HTTP " + lookup.status);
  }

  if (existing.length) {
    const cleared = await fetch(url, {
      method: "PUT",
      headers,
      body: "[]"
    });
    const result = await cleared.json().catch(() => null);
    if (!cleared.ok || !Array.isArray(result) || result.length !== 0) {
      throw new Error("Discord guild command cleanup HTTP " + cleared.status);
    }
  }

  const verification = await fetch(url, { headers });
  const remaining = await verification.json().catch(() => null);
  if (!verification.ok || !Array.isArray(remaining) || remaining.length !== 0) {
    throw new Error("Discord guild commands remain after cleanup for guild " + guildId);
  }

  cleanedGuilds.set(guildId, Date.now());
  return {
    guildId,
    removed: existing.map(command => command.name),
    verified: true
  };
}

export async function clearGuildCommandsForInteraction(env, guildId) {
  if (!guildId) return null;

  const lastCleanup = cleanedGuilds.get(guildId) || 0;
  if (Date.now() - lastCleanup < CLEANUP_CACHE_MS) return { guildId, cached: true };

  return clearGuildCommands(
    env.DISCORD_APPLICATION_ID,
    env.DISCORD_BOT_TOKEN,
    guildId
  );
}
