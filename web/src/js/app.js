import { renderTimeline, renderRadar } from "./charts.js";

const TEST_MODE = new URLSearchParams(window.location.search).get("test") === "1";
document.body.dataset.testMode = String(TEST_MODE);
const DATA_ROOT = new URL(
  "../../data/" + (TEST_MODE ? "web-test" : "web") + "/",
  import.meta.url,
);
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const t = (key) => translations[key] || key;

const translations = {
  "common.empty": "Sin observaciones oficiales.",
  "common.official": "Oficiales",
  "common.groupAverage": "Media del grupo",
  "common.results": "Resultados",
  "profile.player": "Jugador",
  "profile.group": "Media grupo",
  "profile.searchDuos": "Buscar compañero o equipo",
  "profile.searchHistory": "Buscar partida, campeón o resultado",
  "rankings.sample": "Muestra",
  "common.csPerMin": "CS/m",
  "common.gold": "oro",
  "common.kdaSuffix": "KDA",
  "common.winShort": "W",
  "common.lossShort": "L",
  "common.wilsonShort": "W95",
  "common.mvp": "MVP",
  "common.ace": "ACE",
  "common.ordinal": "º",
  "common.cs": "CS",
  "common.goldPerMin": "Oro/min",
  "common.visionPerMin": "Visión/min",
  "common.kpPercent": "KP%",
  "common.kdRatio": "K / D / A",
  "common.noMatches": "No hay partidas para mostrar.",
  "common.noPlayers": "No hay jugadores para mostrar.",
  "common.noItems": "No hay objetos para este filtro.",
  "common.noChampions": "Sin campeones observados.",
  "common.noRoles": "Sin roles observados.",
  "common.noTeammates": "Sin compañeros observados.",
  "tooltip.cost": "Costo",
  "tooltip.cooldown": "Reutilización",
  "common.unknownItem": "Objeto sin datos",
  "spells.cleanse": "Limpiar",
  "spells.exhaust": "Extenuación",
  "spells.flash": "Destello",
  "spells.ghost": "Fantasma",
  "spells.heal": "Curar",
  "spells.smite": "Aplastar",
  "spells.teleport": "Teletransportación",
  "spells.clarity": "Claridad",
  "spells.ignite": "Ignición",
  "spells.barrier": "Barrera",
  "spells.snowball": "Marca",
  "tooltip.itemStats": "Atributos",
  "itemStats.attackDamage": "Daño de ataque",
  "itemStats.abilityPower": "Poder de habilidad",
  "itemStats.health": "Vida",
  "itemStats.armor": "Armadura",
  "itemStats.magicResist": "Resistencia mágica",
  "itemStats.attackSpeed": "Velocidad de ataque",
  "itemStats.movementSpeed": "Velocidad de movimiento",
  "itemStats.abilityHaste": "Aceleración de habilidad",
  "common.noData": "No hay datos para esta clasificación.",
  "common.noMatchesFilter": "No hay partidas que coincidan con los filtros.",
  "empty.matches": "No hay partidas que coincidan con los filtros.",
  "empty.ranking": "No hay datos para esta clasificación.",
  "common.noHistory": "Sin historial oficial.",
  "common.noComparison": "No hay datos comparables.",
  "empty.duos": "Sin compañeros observados.",
  "empty.teams": "Sin equipos de cinco observados.",
  "common.games": "partidas",
  "common.purchases": "compras",
  "common.matches": "partidas",
  "common.records": "registros",
  "common.visibleEntities": "Entidades visibles",
  "common.sampleMatches": "Partidas de muestra",
  "common.wins": "Victorias",
  "common.order": "Orden",
  "common.win": "Victoria",
  "common.loss": "Derrota",
  "common.blueSide": "Blue Side",
  "common.redSide": "Red Side",
  "common.account": "Cuenta",
  "common.rival": "Rival",
  "common.noIcon": "Icono no disponible",
  "common.finalItem": "Objeto final",
  "common.component": "Componente / consumible",
  "common.trinket": "Accesorio",
  "common.allRoles": "Todos los roles",
  "common.noPlayer": "El alias indicado no existe en el directorio.",
  "common.loadError": "No se pudieron cargar los datos",
  "common.profile": "Ver perfil",
  "common.partida": "Partida",
  "common.team": "Equipo",
  "common.noObservations": "Sin observaciones",
  "common.testMode": "VISTA DE PRUEBA · NO OFICIAL",
  "common.testDetails": "Datos parciales aislados de las estadísticas oficiales.",
  "stats.games": "Partidas",
  "stats.winrate": "Winrate",
  "stats.wilson": "Wilson 95%",
  "stats.kda": "KDA",
  "stats.record": "W - L",
  "stats.csPerMin": "CS/min",
  "stats.damagePerMin": "Daño/min",
  "stats.goldPerMin": "Oro/min",
  "stats.visionPerMin": "Visión/min",
  "stats.streak": "Racha",
  "stats.kills": "Kills",
  "stats.totalGold": "Oro total",
  "stats.kp": "KP",
  "stats.vision": "Visión",
  "stats.partida": "partida",
  "stats.farmEconomy": "FARM Y ECONOMÍA",
  "stats.impact": "IMPACTO",
  "stats.damage": "Daño",
  "stats.visionPlaced": "Centinelas colocados",
  "stats.controlWards": "Centinelas de control",
  "stats.wardsDestroyed": "Centinelas destruidos",
  "stats.visionScore": "Puntuación de visión",
  "stats.turrets": "Torres destruidas",
  "items.title": "Objetos utilizados",
  "items.search": "Buscar objeto por nombre",
  "items.completed": "Objetos finales",
  "items.all": "Todos",
  "items.components": "Componentes y consumibles",
  "items.object": "OBJETO",
  "items.gamesPurchases": "PARTIDAS / COMPRAS",
  "items.gamesRecord": "PARTIDAS / RÉCORD",
  "items.winrateRecord": "WINRATE / W-L",
  "items.emptyFilter": "No hay objetos para este filtro.",
  "players.emptySearch": "No hay jugadores coincidentes.",
  "matches.emptyFilter": "No hay partidas que coincidan con los filtros.",
  "rankings.empty": "No hay datos para esta clasificación.",
  "profile.noGames": "El jugador todavía no tiene partidas oficiales.",
  "profile.noChampions": "El jugador todavía no tiene partidas oficiales.",
  "profile.noRadar": "Sin muestra para radar.",
  "profile.noTeammates": "No hay compañeros con 2 o más partidas juntos.",
  "profile.noRoles": "Sin roles observados.",
  "profile.utilityGames": "PARTIDAS",
  "profile.utilityTotal": "TOTAL",
  "profile.observations": "OBSERVACIONES",
  "profile.wins": "W",
  "profile.losses": "L",
  "profile.unknown": "—",
  "sort.games": "Partidas",
  "sort.mostPlayed": "Más jugados",
  "sort.bestWinrate": "Mejor Winrate",
  "sort.bestKda": "Mejor KDA",
  "sort.winrate": "Winrate",
  "sort.wilson": "Wilson 95%",
  "nav.overview": "Resumen",
  "nav.players": "Jugadores",
  "nav.matches": "Partidas",
  "nav.rankings": "Rankings",
  "footer.group": "ACCA · Estadísticas del grupo",
  "footer.official": "Dashboard · Datos oficiales",
  "search.global": "Buscar jugador / partida...",
  "profile.performance": "Rendimiento",
  "profile.championPerformance": "Rendimiento por campeón",
  "profile.viewFullBreakdown": "VER DESGLOSE COMPLETO ▸",
  "profile.visionTotal": "VISIÓN TOTAL",
  "profile.winrateShort": "WR",
  "profile.rolePerformance": "Rendimiento por rol",
  "profile.playedWith": "Jugado con",
  "profile.visionUtility": "Visión y utilidad",
  "profile.performancePerMatch": "Performance por partida",
  "profile.recentMatches": "Últimas partidas",
  "profile.viewAll": "Ver todas →",
  "profile.metricKda": "KDA",
  "profile.metricCs": "CS/m",
  "profile.metricDamage": "Daño/m",
  "profile.metricScore": "Score",
  "profile.radar": "Radar de rendimiento",
  "profile.groupComparison": "Comparativa con el grupo",
  "profile.teamsOfFive": "Equipos de cinco",
  "profile.champion": "Campeón",
  "rankings.entity": "Jugador / entidad",
  "rankings.eyebrow": "ACCA / CLASIFICACIONES",
  "rankings.description": "Comparaciones basadas en resultados observados y tamaño de muestra.",
  "rankings.sampleSummary": "Resumen de muestra",
  "rankings.wilsonHelp":
    "Límite inferior del intervalo de confianza bilateral de Wilson al 95 %. " +
    "Reduce el peso aparente de porcentajes obtenidos con pocas partidas. " +
    "Siempre debe leerse junto al tamaño de muestra.",
  "rankings.teamsOfFive": "Equipos de 5",
  "objectives.baron": "Barones",
  "objectives.dragon": "Dragones",
  "objectives.herald": "Heraldos",
  "objectives.voidgrubs": "Larvas",
  "objectives.tower": "Torres",
  "objectives.inhibitor": "Inhibidores",
  "results.wins": "Victorias",
  "results.losses": "Derrotas",
  "filters.allResults": "Todos los resultados",
  "filters.allRoles": "Todos los roles",
  "players.search": "Buscar alias o Riot ID",
  "players.back": "← Todos los jugadores",
  "players.profile": "PERFIL ACCA",
  "players.directory": "ACCA / DIRECTORIO",
  "players.directoryDescription": "Perfiles registrados, con o sin partidas oficiales.",
  "matches.eyebrow": "ACCA / MATCH HISTORY",
  "matches.title": "Partidas oficiales",
  "matches.description": "Resultados, composiciones y rendimiento individual.",
  "matches.pendingEyebrow": "ACCA / PARTIDAS",
  "matches.pendingTitle": "Seguimiento de partidas",
  "matches.pendingDescription": "Solicitudes recientes y estado de validación. Se actualiza automáticamente.",
  "matches.pendingEmpty": "No hay partidas pendientes. Las partidas aceptadas aparecen en el historial habitual.",
  "matches.pendingLoadError": "No se pudieron consultar las partidas pendientes.",
  "matches.pendingLoading": "Consultando partidas pendientes...",
  "matches.pendingUpdated": "Actualizado:",
  "matches.pendingReason": "Detalle:",
  "matches.pendingNoReason": "Sin motivo informado.",
  "matches.pendingWaitingExport": "Partida aceptada. Esperando a que se publique en el historial.",
  "matches.pendingStatus": "Pendiente",
  "matches.processingStatus": "Procesando",
  "matches.errorStatus": "Error",
  "matches.acceptedStatus": "Aceptada",
  "matches.pendingCount": "en seguimiento",
  "matches.search": "Buscar ID, jugador o campeón",
  "overview.eyebrow": "ACCA / RESUMEN GENERAL",
  "overview.title": "Rendimiento del grupo",
  "overview.description": "Estadísticas calculadas sobre partidas oficiales con roster completo.",
  "overview.performance": "PERFORMANCE",
  "overview.timeline": "Rendimiento cronológico",
  "overview.history": "MATCH HISTORY",
  "overview.recent": "Últimas partidas",
  "overview.registry": "Registro ACCA",
  "audit.open": "Ver registros →",
  "audit.eyebrow": "ACCA / REGISTRO DE ACTIVIDAD",
  "audit.title": "Registros ACCA",
  "audit.description": "Historial de altas, actualizaciones, solicitudes y cambios de estado.",
  "audit.searchLabel": "Buscar en esta página",
  "audit.search": "Jugador, partida o acción",
  "audit.categoryLabel": "Categoría",
  "audit.allCategories": "Todas",
  "audit.players": "Jugadores",
  "audit.matches": "Partidas",
  "audit.system": "Sistema",
  "audit.refresh": "Actualizar",
  "audit.activity": "Actividad registrada",
  "audit.previous": "Anterior",
  "audit.next": "Siguiente",
  "audit.back": "← Volver al resumen",
  "audit.actor": "Actor:",
  "audit.entity": "Entidad:",
  "audit.details": "Ver detalles",
  "audit.empty": "No hay eventos registrados para este filtro.",
  "audit.noSearch": "No hay eventos que coincidan con la búsqueda.",
  "audit.loading": "Cargando registros...",
  "audit.loadError": "No se pudieron cargar los registros.",
  "audit.page": "Página",
  "audit.of": "de",
  "audit.historical": "Histórico",
  "audit.live": "En vivo",
  "overview.registryPlayers": "JUGADORES",
  "overview.registryMatches": "PARTIDAS",
  "overview.registryRecords": "REGISTROS",
  "overview.leaders": "Líderes destacados",
  "common.player": "Jugador / línea",
  "matches.rank": "Puesto",
  "matches.spellsRunes": "Hechizos / runas",
  "matches.combat": "Combate",
  "matches.participationFarm": "KP / CS",
  "matches.score": "Score",
  "common.viewAll": "Ver todas",
  "common.viewProfile": "Ver perfil →",
  "common.roles": "Roles",
  "roles.top": "Top",
  "roles.jungle": "Jungle",
  "roles.middle": "Mid",
  "roles.bottom": "Bottom",
  "roles.utility": "Support",
  "common.frequentChampions": "Campeones frecuentes",
  "common.sort": "Ordenar",
  "common.sortBy": "Ordenar por",
  "common.champion": "CAMPEÓN",
  "common.teammate": "Compañero",
  "profile.teammatesObserved": "Compañeros observados",
  "common.members": "Integrantes",
  "common.allMatches": "Todas las partidas",
  "tabs.summary": "Resumen",
  "tabs.champions": "Campeones",
  "tabs.duos": "Dúos y 5v5",
  "tabs.history": "Historial",
  "tabs.items": "Objetos",
};

function applyTranslations(root = document) {
  $$("[data-i18n]", root).forEach((node) => {
    const label = node.querySelector(":scope > span");
    if (label) label.textContent = t(node.dataset.i18n);
    else node.textContent = t(node.dataset.i18n);
  });
  $$("[data-i18n-placeholder]", root).forEach((node) => {
    node.placeholder = t(node.dataset.i18nPlaceholder);
  });
  $$("[data-i18n-title]", root).forEach((node) => {
    node.title = t(node.dataset.i18nTitle);
  });
}

function decorateInternalLinks(root = document) {
  const anchors = [];
  if (root instanceof Element && root.matches("a[href]")) anchors.push(root);
  anchors.push(...root.querySelectorAll("a[href]"));

  anchors.forEach((anchor) => {
    const url = new URL(anchor.getAttribute("href"), location.href);
    if (url.origin !== location.origin) return;

    if (TEST_MODE) url.searchParams.set("test", "1");
    else url.searchParams.delete("test");

    anchor.setAttribute("href", url.pathname + url.search + url.hash);
  });
}

function cloneTemplate(id) {
  const template = document.getElementById(id);
  if (!template) {
    throw new Error("Missing HTML template: " + id);
  }
  const fragment = template.content.cloneNode(true);
  applyTranslations(fragment);
  decorateInternalLinks(fragment);
  return fragment;
}

function field(root, name) {
  return root.querySelector('[data-field="' + name + '"]');
}

function setText(root, name, value) {
  const node = field(root, name);
  if (node) node.textContent = value == null ? "" : String(value);
}

function setImage(node, src, alt = "") {
  if (!node) return;
  node.src = src || "";
  node.alt = alt;
  node.hidden = !src;
}

function setProfileImage(node, identity, alt = "", onFailure = null) {
  if (!node || !identity?.src) return;

  const fallbacks = [identity.communityDragonSrc, identity.fallbackSrc]
    .filter((src, index, sources) => src && src !== identity.src && sources.indexOf(src) === index);
  let fallbackIndex = 0;

  node.addEventListener("error", () => {
    const fallback = fallbacks[fallbackIndex++];
    if (fallback) {
      node.src = fallback;
      return;
    }
    if (onFailure) onFailure(node);
    else node.hidden = true;
  });

  setImage(node, identity.src, alt);
}

function setAssetImage(node, asset) {
  if (!node || !asset) return;
  setImage(node, asset.src, asset.alt);
  if (asset.dataset.gameTooltip) {
    node.dataset.gameTooltip = asset.dataset.gameTooltip;
    node.tabIndex = 0;
    node.setAttribute("aria-describedby", "game-tooltip");
    node.removeAttribute("title");
  } else {
    delete node.dataset.gameTooltip;
    node.removeAttribute("tabindex");
    node.removeAttribute("aria-describedby");
    if (asset.title) node.title = asset.title;
    else node.removeAttribute("title");
  }
}

function setWidth(node, value) {
  if (node) node.style.width = Math.max(0, Math.min(100, Number(value) || 0)) + "%";
}

function number(value) {
  return new Intl.NumberFormat("es-UY", { maximumFractionDigits: 2 }).format(Number(value) || 0);
}

function compactNumber(value) {
  return new Intl.NumberFormat("es-UY", { notation: "compact", maximumFractionDigits: 1 }).format(
    Number(value) || 0,
  );
}

function compactDamage(value) {
  const amount = Math.max(0, Number(value) || 0);
  return amount >= 1000 ? Math.round(amount / 1000) + "K" : String(Math.round(amount));
}

function percent(value) {
  return Number.isFinite(Number(value)) ? number(value) + "%" : "—";
}

function date(value) {
  return value ? new Date(value).toLocaleDateString("es-UY", { timeZone: "UTC" }) : "—";
}

function duration(value) {
  const seconds = Math.max(0, Number(value) || 0);
  return Math.floor(seconds / 60) + ":" + String(Math.floor(seconds % 60)).padStart(2, "0");
}

function patchFor(value) {
  const match = String(value || "").match(/(\d+)\.(\d+)/);
  return match ? match[1] + "." + match[2] + ".1" : "16.1.1";
}

let ddragonVersions = [];

async function loadDdragonVersions() {
  try {
    const response = await fetch("https://ddragon.leagueoflegends.com/api/versions.json", {
      cache: "force-cache",
    });
    if (!response.ok) throw new Error("Data Dragon versions request failed");
    const versions = await response.json();
    ddragonVersions = Array.isArray(versions)
      ? versions.filter((version) => /^\d+\.\d+\.\d+$/.test(version))
      : [];
  } catch (error) {
    console.warn("ACCA Data Dragon versions unavailable:", error);
  }
}

function profileIconVersion(patch) {
  const requested = patchFor(patch);
  return ddragonVersions.includes(requested) ? requested : ddragonVersions[0] || requested;
}

function playerHref(alias) {
  const url = new URL("./players.html", location.href);
  url.searchParams.set("jugador", alias);
  if (TEST_MODE) url.searchParams.set("test", "1");
  return url.pathname + url.search;
}

function status(key) {
  const node = $("#page-status");
  if (node) node.textContent = t(key);
}

const Assets = (() => {
  const spellKeys = {
    1: "SummonerBoost",
    3: "SummonerExhaust",
    4: "SummonerFlash",
    6: "SummonerHaste",
    7: "SummonerHeal",
    11: "SummonerSmite",
    12: "SummonerTeleport",
    13: "SummonerMana",
    14: "SummonerDot",
    21: "SummonerBarrier",
    32: "SummonerSnowball",
  };
  const spellLabelKeys = {
    SummonerBoost: "spells.cleanse",
    SummonerExhaust: "spells.exhaust",
    SummonerFlash: "spells.flash",
    SummonerHaste: "spells.ghost",
    SummonerHeal: "spells.heal",
    SummonerSmite: "spells.smite",
    SummonerTeleport: "spells.teleport",
    SummonerMana: "spells.clarity",
    SummonerDot: "spells.ignite",
    SummonerBarrier: "spells.barrier",
    SummonerSnowball: "spells.snowball",
  };
  let runeCatalog = { styles: [], runes: new Map() };
  let spellCatalog = new Map();

  function image(src, className, alt = "", title = "") {
    const node = document.createElement("img");
    node.className = className;
    node.src = src;
    node.alt = alt;
    node.loading = "lazy";
    if (title) node.title = title;
    return node;
  }

  function emptySlot(className) {
    const node = document.createElement("span");
    node.className = "icon-empty " + (className || "");
    node.setAttribute("aria-label", t("common.noIcon"));
    return node;
  }

  function champion(name, patch, className = "champion-icon") {
    if (!name) return emptySlot(className);
    return image(
      "https://ddragon.leagueoflegends.com/cdn/" +
        patchFor(patch) +
        "/img/champion/" +
        encodeURIComponent(name) +
        ".png",
      className,
      name,
      name,
    );
  }

  function withGameTooltip(node, data) {
    node.dataset.gameTooltip = JSON.stringify(data);
    node.tabIndex = 0;
    node.setAttribute("aria-describedby", "game-tooltip");
    node.removeAttribute("title");
    return node;
  }

  function item(id, patch, catalog, className = "item-icon") {
    const itemId = Number(id) || 0;
    if (!itemId) {
      const empty = document.createElement("span");
      empty.className = "item-empty";
      empty.setAttribute("aria-label", t("common.noIcon"));
      return empty;
    }
    const meta = catalog?.[String(itemId)] || {};
    const label = meta.name || t("common.unknownItem");
    const description = String(meta.description || "");
    const gold = Number(meta.gold_total ?? meta.gold?.total) || 0;
    const node = image(
      "https://ddragon.leagueoflegends.com/cdn/" + patchFor(patch) + "/img/item/" + itemId + ".png",
      className,
      "",
    );
    return withGameTooltip(node, {
      kind: "item",
      name: label,
      description,
      gold,
      patch: patchFor(patch),
      stats: meta.stats || {},
    });
  }

  function spell(id, patch) {
    const keys = spellKeys[Number(id)];
    if (!keys) return emptySlot("spell-icon");
    const meta = spellCatalog.get(keys) || {};
    const node = image(
      "https://ddragon.leagueoflegends.com/cdn/" +
        patchFor(patch) +
        "/img/spell/" +
        keys +
        ".png",
      "spell-icon",
      meta.name || t(spellLabelKeys[keys]),
    );
    return withGameTooltip(node, {
      kind: "spell",
      name: meta.name || t(spellLabelKeys[keys]),
      description: meta.description || meta.tooltip || "",
      cooldown: meta.cooldownBurn || (Array.isArray(meta.cooldown) ? meta.cooldown.join(" / ") : ""),
    });
  }

  function rune(id) {
    const found = runeCatalog.runes.get(Number(id));
    if (!found?.icon || !found?.name) return emptySlot("rune-icon");
    const node = image(
      "https://ddragon.leagueoflegends.com/cdn/img/" + found.icon,
      "rune-icon",
      found.name,
    );
    const description = found.longDesc || found.shortDesc || found.description || found.tooltip || "";
    return withGameTooltip(node, {
      kind: "rune",
      name: found.name,
      description,
    });
  }

  function style(id) {
    const found = runeCatalog.styles.find((entry) => Number(entry.id) === Number(id));
    if (!found?.icon) return emptySlot("rune-icon");
    const description = String(found.description || "")
      .replace(/<[^>]*>/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    const node = image(
      "https://ddragon.leagueoflegends.com/cdn/img/" + found.icon,
      "rune-icon",
      found.name,
    );
    return withGameTooltip(node, { kind: "asset", name: found.name, description });
  }

  function role(roleName) {
    const key = {
      TOP: "top",
      JUNGLE: "jungle",
      MIDDLE: "middle",
      BOTTOM: "bottom",
      UTILITY: "utility",
    }[roleName];
    if (!key) return emptySlot("role-svg");
    return image(
      "https://raw.communitydragon.org/latest/plugins/rcp-fe-lol-clash/global/default/assets/images/position-selector/positions/icon-position-" +
        key +
        ".png",
      "role-svg",
      roleName,
      roleName,
    );
  }

  function objective(type, teamId) {
    const files = {
      baron: "baron",
      dragon: "dragon",
      herald: "herald",
      voidgrubs: "right_icons_grub",
      tower: "tower",
      inhibitor: "inhibitor",
    };
    const side = ["baron", "dragon", "herald", "tower", "inhibitor"].includes(type)
      ? "-" + teamId
      : "";
    return image(
      "https://raw.communitydragon.org/latest/plugins/rcp-fe-lol-match-history/global/default/" +
        files[type] +
        side +
        ".png",
      "objective-svg objective-" + type,
      "",
    );
  }

  function setRunes(data) {
    const styles = asArray(data);
    runeCatalog = {
      styles,
      runes: new Map(
        styles.filter(Boolean).flatMap((entry) =>
          asArray(entry.slots).flatMap((slot) =>
            asArray(slot?.runes)
              .filter((runeData) => runeData?.id && runeData?.icon && runeData?.name)
              .map((runeData) => [Number(runeData.id), runeData]),
          ),
        ),
      ),
    };
  }

  function setSpells(data) {
    spellCatalog = new Map(Object.entries(data || {}));
  }

  return { champion, item, spell, rune, style, role, objective, setRunes, setSpells, image, emptySlot };
})();

const GAME_STAT_ICON_ROOT =
  "https://raw.communitydragon.org/latest/game/assets/perks/statmods/";

const ITEM_STAT_DEFINITIONS = [
  ["FlatPhysicalDamageMod", "itemStats.attackDamage", "statmodsattackdamageicon.png"],
  ["FlatMagicDamageMod", "itemStats.abilityPower", "statmodsabilitypowericon.png"],
  ["FlatHPPoolMod", "itemStats.health", "statmodshealthplusicon.png"],
  ["PercentHPPoolMod", "itemStats.health", "statmodshealthscalingicon.png", true],
  ["FlatArmorMod", "itemStats.armor", "statmodsarmoricon.png"],
  ["FlatSpellBlockMod", "itemStats.magicResist", "statmodsmagicresicon.png"],
  ["PercentAttackSpeedMod", "itemStats.attackSpeed", "statmodsattackspeedicon.png", true],
  ["FlatMovementSpeed", "itemStats.movementSpeed", "statmodsmovementspeedicon.png"],
  ["PercentMovementSpeedMod", "itemStats.movementSpeed", "statmodsmovementspeedicon.png", true],
  ["FlatHasteMod", "itemStats.abilityHaste", "statmodscdrscalingicon.png"],
];

function initializeGameTooltips() {
  const tooltip = document.getElementById("game-tooltip");
  if (!tooltip) return;
  tooltip.hidden = true;

  let activeTrigger = null;

  function addText(parent, tag, className, value) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    node.textContent = value;
    parent.append(node);
    return node;
  }

  function position(event, trigger) {
    const bounds = trigger.getBoundingClientRect();
    const x = event?.clientX ?? bounds.left + bounds.width / 2;
    const y = event?.clientY ?? bounds.bottom;
    const gap = 14;
    const rect = tooltip.getBoundingClientRect();
    const left = Math.max(12, Math.min(x + gap, window.innerWidth - rect.width - 12));
    const top = y + rect.height + gap > window.innerHeight
      ? Math.max(12, y - rect.height - gap)
      : Math.max(12, y + gap);
    tooltip.style.left = left + "px";
    tooltip.style.top = top + "px";
  }

  function show(trigger, event) {
    let data;
    try {
      data = JSON.parse(trigger.dataset.gameTooltip || "{}");
    } catch {
      return;
    }
    if (!data.name) return;

    tooltip.replaceChildren();
    const header = document.createElement("div");
    header.className = "game-tooltip-header";
    const icon = document.createElement("img");
    icon.src = trigger.currentSrc || trigger.src || "";
    icon.alt = "";
    header.append(icon);
    addText(header, "strong", "game-tooltip-title", data.name);
    tooltip.append(header);

    if (data.kind === "item") {
      const gold = Number(data.gold) || 0;
      if (gold > 0) {
        addText(
          tooltip,
          "div",
          "game-tooltip-cost",
          t("tooltip.cost") + ": " + number(gold) + " " + t("common.gold"),
        );
      }

      const stats = document.createElement("div");
      stats.className = "game-tooltip-stats";
      ITEM_STAT_DEFINITIONS.forEach(([key, labelKey, iconName, isPercent]) => {
        const rawValue = Number(data.stats?.[key]) || 0;
        if (!rawValue) return;
        const stat = document.createElement("span");
        stat.className = "game-tooltip-stat game-tooltip-stat--" + key.replace(/[^a-z]/gi, "");
        const statIcon = document.createElement("img");
        statIcon.src = GAME_STAT_ICON_ROOT + iconName;
        statIcon.alt = "";
        stat.append(statIcon);
        const value = isPercent ? Math.round(rawValue * 100) + "%" : number(rawValue);
        addText(stat, "span", "", t(labelKey) + " +" + value);
        stats.append(stat);
      });
      if (stats.childElementCount) {
        addText(tooltip, "strong", "game-tooltip-section-title", t("tooltip.itemStats"));
        tooltip.append(stats);
      }
    }

    if (data.kind === "spell" && data.cooldown) {
      addText(tooltip, "div", "game-tooltip-cooldown", t("tooltip.cooldown") + ": " + data.cooldown + " s");
    }

    if (data.description) {
      const description = addText(tooltip, "p", "game-tooltip-description", "");
      const parsed = new DOMParser().parseFromString(String(data.description), "text/html");
      const classMap = {
        attention: "is-attention",
        active: "is-active",
        passive: "is-passive",
        speed: "is-speed",
        healing: "is-healing",
        physicaldamage: "is-physical",
        magicdamage: "is-magic",
        truedamage: "is-true",
        raritymythic: "is-mythic",
        keywordstealth: "is-keyword",
        keywordmajor: "is-keyword",
      };
      const appendNode = (source, target) => {
        if (source.nodeType === Node.TEXT_NODE) {
          target.append(document.createTextNode((source.textContent || "").replace(/\{\{[^}]+\}\}/g, "")));
          return;
        }
        if (source.nodeType !== Node.ELEMENT_NODE) return;
        const tag = source.tagName.toLowerCase();
        if (tag === "stats") return;
        if (tag === "br") {
          target.append(document.createElement("br"));
          return;
        }
        const span = document.createElement("span");
        if (classMap[tag]) span.className = classMap[tag];
        source.childNodes.forEach((child) => appendNode(child, span));
        target.append(span);
      };
      parsed.body.childNodes.forEach((node) => appendNode(node, description));
    }

    activeTrigger = trigger;
    tooltip.hidden = false;
    position(event, trigger);
  }

  function hide(trigger) {
    if (trigger && activeTrigger !== trigger) return;
    activeTrigger = null;
    tooltip.hidden = true;
  }

  document.addEventListener("pointerover", (event) => {
    const trigger = event.target.closest("[data-game-tooltip]");
    if (trigger) show(trigger, event);
  });
  document.addEventListener("pointermove", (event) => {
    if (activeTrigger) position(event, activeTrigger);
  });
  document.addEventListener("pointerout", (event) => {
    const trigger = event.target.closest("[data-game-tooltip]");
    if (trigger && !trigger.contains(event.relatedTarget)) hide(trigger);
  });
  document.addEventListener("focusin", (event) => {
    const trigger = event.target.closest("[data-game-tooltip]");
    if (trigger) show(trigger, null);
  });
  document.addEventListener("focusout", (event) => {
    const trigger = event.target.closest("[data-game-tooltip]");
    if (trigger) hide(trigger);
  });
}

initializeGameTooltips();

async function load(path, fallback = {}) {
  const url = new URL(path, DATA_ROOT);
  const response = await fetch(url, { cache: "no-cache" });
  if (!response.ok) {
    console.error("ACCA JSON request failed:", url.href, response.status, response.statusText);
    throw new Error(path + " (" + response.status + ")");
  }
  const data = await response.json();
  return data ?? fallback;
}

async function loadOptional(path, fallback) {
  try {
    return await load(path, fallback);
  } catch {
    return typeof fallback === "function" ? fallback() : fallback;
  }
}

function deriveTestLeaderboards(matchesData, overviewData) {
  const matches = asArray(matchesData?.matches);
  const players = new Map();
  const champions = new Map();
  const roles = new Map();
  const duos = new Map();
  const teams = new Map();
  const registered = new Map();

  matches.forEach((match) => {
    asArray(match.acca_players).filter((player) => player?.alias).forEach((player) => {
      const update = (map, key, initial) => {
        const row = map.get(key) || initial;
        row.games += 1;
        row.wins += match.result === "VICTORIA" ? 1 : 0;
        row.losses += match.result === "DERROTA" ? 1 : 0;
        if (row.averages) row.averages.kda += Number(player.kda) || 0;
        map.set(key, row);
      };
      update(players, player.alias, { alias: player.alias, games: 0, wins: 0, losses: 0, winrate_pct: 0, wilson_min_95_pct: 0, averages: { kda: 0 } });
      const champion = player.champion_name || player.champion;
      if (champion) update(champions, champion, { champion, games: 0, wins: 0, losses: 0, winrate_pct: 0, wilson_min_95_pct: 0, averages: { kda: 0 } });
      if (player.role) update(roles, player.role, { role: player.role, games: 0, wins: 0, losses: 0 });
      registered.set(player.alias, { alias: player.alias, riot_id: player.riot_id, riot_ids: player.riot_id ? [player.riot_id] : [], games: 0 });
    });
    const accaPlayers = asArray(match.acca_players).filter((player) => player?.alias);
    if (accaPlayers.length >= 2) {
      for (let index = 0; index < accaPlayers.length; index += 1) {
        for (let next = index + 1; next < accaPlayers.length; next += 1) {
          const aliases = [accaPlayers[index].alias, accaPlayers[next].alias].sort();
          const key = aliases.join(" + ");
          const row = duos.get(key) || { aliases, games: 0, wins: 0, losses: 0 };
          row.games += 1;
          row.wins += match.result === "VICTORIA" ? 1 : 0;
          row.losses += match.result === "DERROTA" ? 1 : 0;
          duos.set(key, row);
        }
      }
    }
    if (accaPlayers.length === 5) {
      const aliases = accaPlayers.map((player) => player.alias).sort();
      const key = aliases.join(" + ");
      const row = teams.get(key) || { aliases, games: 0, wins: 0, losses: 0 };
      row.games += 1;
      row.wins += match.result === "VICTORIA" ? 1 : 0;
      row.losses += match.result === "DERROTA" ? 1 : 0;
      teams.set(key, row);
    }
  });

  const finish = (map) => [...map.values()].map((row) => {
    row.winrate_pct = row.games ? (row.wins / row.games) * 100 : 0;
    if (row.averages) row.averages.kda = row.games ? row.averages.kda / row.games : 0;
    const n = row.games;
    if (n) {
      const p = row.wins / n;
      const z = 1.96;
      const denominator = 1 + (z * z) / n;
      const center = p + (z * z) / (2 * n);
      const margin = z * Math.sqrt((p * (1 - p) + (z * z) / (4 * n)) / n);
      row.wilson_min_95_pct = Math.max(0, (center - margin) / denominator) * 100;
    }
    return row;
  });
  asArray(overviewData?.registered_players).forEach((entry) => {
    if (entry?.alias && !registered.has(entry.alias)) registered.set(entry.alias, entry);
  });
  return {
    players: finish(players),
    registered_players: [...registered.values()],
    champions: finish(champions),
    roles: finish(roles),
    duos: finish(duos),
    teams_of_five: finish(teams),
    items: [],
    test_mode: true,
  };
}

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

async function cachedJson(url, key) {
  try {
    const cached = sessionStorage.getItem(key);
    if (cached) return JSON.parse(cached);
  } catch {}
  const response = await fetch(url, { cache: "force-cache" });
  if (!response.ok) throw new Error(url);
  const data = await response.json();
  try {
    sessionStorage.setItem(key, JSON.stringify(data));
  } catch {}
  return data;
}

async function loadRunes(patch) {
  const version = patchFor(patch);
  for (const locale of ["es_MX", "en_US"]) {
    try {
      const data = await cachedJson(
        "https://ddragon.leagueoflegends.com/cdn/" +
          version +
          "/data/" +
          locale +
          "/runesReforged.json",
        "acca-runes-" + version + "-" + locale,
      );
      Assets.setRunes(data);
      return;
    } catch {}
  }
  Assets.setRunes([]);
}

async function loadSpells(patch) {
  const version = patchFor(patch);
  for (const locale of ["es_MX", "en_US"]) {
    try {
      const data = await cachedJson(
        "https://ddragon.leagueoflegends.com/cdn/" +
          version +
          "/data/" +
          locale +
          "/summoner.json",
        "acca-spells-" + version + "-" + locale,
      );
      Assets.setSpells(data.data || {});
      return;
    } catch {}
  }
  Assets.setSpells({});
}

async function loadItems(patch) {
  const version = patchFor(patch);
  for (const locale of ["es_MX", "en_US"]) {
    try {
      const data = await cachedJson(
        "https://ddragon.leagueoflegends.com/cdn/" + version + "/data/" + locale + "/item.json",
        "acca-items-" + version + "-" + locale,
      );
      return data.data || {};
    } catch {}
  }
  return {};
}

function createEmpty(root, key) {
  if (!root) return;
  const fragment = cloneTemplate("tpl-empty-inline");
  const paragraph = fragment.firstElementChild;
  paragraph.textContent = t(key);
  root.replaceChildren(fragment);
}

function createBadge(result) {
  const badge = document.createElement("span");
  badge.className = "badge " + (result === "VICTORIA" ? "win" : "loss");
  badge.textContent = result === "VICTORIA" ? t("common.win") : t("common.loss");
  return badge;
}

function recordText(wins, losses) {
  return number(wins) + t("common.winShort") + " - " + number(losses) + t("common.lossShort");
}

const ROLE_TRANSLATION_KEYS = {
  TOP: "roles.top",
  JUNGLE: "roles.jungle",
  MIDDLE: "roles.middle",
  BOTTOM: "roles.bottom",
  UTILITY: "roles.utility",
};

function roleLabel(role) {
  const normalized = String(role || "").trim().toUpperCase();
  return ROLE_TRANSLATION_KEYS[normalized]
    ? t(ROLE_TRANSLATION_KEYS[normalized])
    : normalized
      ? String(role)
      : "—";
}

function primaryRole(roles = []) {
  return asArray(roles)
    .filter(Boolean)
    .sort((a, b) => (b.games || 0) - (a.games || 0))[0]?.role || "—";
}

function winrateClass(value) {
  return Number(value) >= 60 ? "positive" : Number(value) >= 50 ? "neutral" : "negative";
}

function fillDistribution(root, rows) {
  appendProfileRows(root, rows, "role", "16.1", "common.empty", 8);
}

function championMatchAverages(matches) {
  const totals = new Map();
  asArray(matches).forEach((match) => {
    const durationSeconds = Number(match.duration_seconds) || 0;
    if (durationSeconds <= 0) return;
    asArray(match.participants).filter((participant) => participant?.is_acca).forEach((participant) => {
      const champion = String(participant.champion || participant.champion_name || "").trim().toLowerCase();
      if (!champion) return;
      const current = totals.get(champion) || { kills: 0, deaths: 0, assists: 0, cs: 0, duration: 0 };
      current.kills += Number(participant.kills) || 0;
      current.deaths += Number(participant.deaths) || 0;
      current.assists += Number(participant.assists) || 0;
      current.cs += Number(participant.total_cs) ||
        ((Number(participant.total_minions_killed) || 0) + (Number(participant.neutral_minions_killed) || 0)) ||
        (Number(participant.cs_per_min) * durationSeconds / 60) || 0;
      current.duration += durationSeconds;
      totals.set(champion, current);
    });
  });
  return totals;
}

function fillChampionPerformance(root, champions, matches = []) {
  const matchAverages = championMatchAverages(matches);
  const rows = asArray(champions).filter(Boolean).map((champion) => {
    const aggregate = matchAverages.get(
      String(champion.champion || "").trim().toLowerCase(),
    );
    const calculatedKda = aggregate
      ? (aggregate.kills + aggregate.assists) / Math.max(1, aggregate.deaths)
      : null;
    const calculatedCsPerMinute = aggregate && aggregate.duration > 0
      ? aggregate.cs / (aggregate.duration / 60)
      : null;
    const kda = Number(champion.kda) > 0 ? Number(champion.kda) : calculatedKda;
    const csPerMinute = Number(champion.cs_per_min) > 0
      ? Number(champion.cs_per_min)
      : calculatedCsPerMinute;
    return {
      ...champion,
      kda,
      cs_per_min: csPerMinute,
      details:
        (kda == null ? "—" : number(kda)) +
        " " +
        t("common.kdaSuffix") +
        " · " +
        (csPerMinute == null ? "—" : number(csPerMinute)) +
        " " +
        t("common.csPerMin"),
    };
  });
  appendProfileRows(root, rows, "champion", "16.1", "common.noChampions", 8);
}
function fillKpis(root, values) {
  if (!root) return;
  $$(".kpi", root).forEach((card, index) => {
    const [value, note] = values[index] || ["—", ""];
    setText(card, "value", value);
    setText(card, "note", note);
  });
}

async function renderOverview() {
  if (TEST_MODE) $("#overview-audit-link")?.setAttribute("hidden", "");
  const [overview, matchesData] = await Promise.all([
    load("overview.json"),
    load("matches.json"),
  ]);
  const leaderboardsData = await loadOptional(
    "leaderboards.json",
    () => deriveTestLeaderboards(matchesData, overview),
  );
  const data = overview || {};
  const leaderboards = leaderboardsData || {};
  const metrics = data.metrics || {};
  const averages = metrics.averages || {};
  $("#generated-at").textContent = data.generated_at ? date(data.generated_at) : "—";
  fillKpis($("#overview-kpis"), [
    [number(metrics.games), t("common.matches")],
    [percent(metrics.winrate_pct), recordText(metrics.wins, metrics.losses)],
    [percent(metrics.wilson_min_95_pct), t("stats.winrate")],
    [
      number(averages.kda),
      number(averages.kills) + " / " + number(averages.deaths) + " / " + number(averages.assists),
    ],
  ]);
  const recentMatches = asArray(data.recent_matches).filter(Boolean);
  const timeline = normalizeTimelineSeries(recentMatches);
  $("#overview-timeline-empty").hidden = timeline.length > 0;
  let selectedOverviewMetric = "kda";
  const drawOverviewTimeline = () =>
    renderTimeline(
      $("#overview-timeline"),
      timeline,
      selectedOverviewMetric,
      $("#overview-timeline-tooltip"),
    );
  $$("[data-overview-metric]").forEach((button) => {
    button.addEventListener("click", () => {
      selectedOverviewMetric = button.dataset.overviewMetric;
      $$("[data-overview-metric]").forEach((entry) => {
        const active = entry === button;
        entry.classList.toggle("is-active", active);
        entry.setAttribute("aria-pressed", String(active));
      });
      drawOverviewTimeline();
    });
  });
  drawOverviewTimeline();
  fillDistribution($("#role-distribution"), asArray(leaderboards.roles));
  fillChampionPerformance($("#champion-distribution"), asArray(leaderboards.champions), asArray(matchesData.matches));
  const leaders = $("#overview-leaders");
  leaders.replaceChildren();
  const featured = asArray(leaderboards.players)
    .slice()
    .sort((a, b) => Number(b.wilson_min_95_pct || 0) - Number(a.wilson_min_95_pct || 0))
    .slice(0, 5);
  const featuredProfiles = await Promise.all(featured.map((player) =>
    load("players/" + encodeURIComponent(player.alias) + ".json").catch(() => null),
  ));
  featured.forEach((player, index) => {
    const fragment = cloneTemplate("tpl-overview-leader");
    const row = fragment.firstElementChild;
    row.href = playerHref(player.alias);
    setText(row, "rank", "#" + (index + 1));
    setText(row, "name", player.alias);
    setText(row, "record", recordText(player.wins, player.losses) + " · " + number(player.averages?.kda) + " KDA");
    setText(row, "value", percent(player.winrate_pct));
    setText(row, "wilson", "W95 " + percent(player.wilson_min_95_pct));
    field(row, "value")?.classList.add(winrateClass(player.winrate_pct));
    const avatar = field(row, "avatar");
    const profile = featuredProfiles[index];
    const identity = profile ? profileIdentity(profile, "16.1") : null;
    if (identity?.src) setProfileImage(avatar, identity, player.alias);
    else avatar?.remove();
    leaders.append(fragment);
  });
  if (!featured.length) createEmpty(leaders, "common.noPlayers");

  const context = $("#overview-context");
  context.replaceChildren();
  const registry = [
    ["overview.registryPlayers", data.players_count],
    ["overview.registryMatches", data.matches_count],
    ["overview.registryRecords", data.registered_players_count],
  ];
  registry.forEach(([label, value]) => {
    const fragment = cloneTemplate("tpl-overview-registry-kpi");
    const cell = fragment.firstElementChild;
    setText(cell, "value", number(value));
    setText(cell, "label", t(label));
    context.append(fragment);
  });
  const recent = $("#recent-matches");
  recent.replaceChildren();
  const fullMatches = new Map(asArray(matchesData.matches).filter(Boolean).map((match) => [String(match.match_id), match]));
  const matches = asArray(data.recent_matches).filter(Boolean).map((match) => {
    const full = fullMatches.get(String(match.match_id));
    if (!full) return null;
    return {
      ...full,
      ...match,
      participants: asArray(full.participants),
      item_catalog: full.item_catalog || {},
    };
  }).filter((match) => match && match.participants.length === 10);
  if (!matches.length) {
    createEmpty(recent, "common.noMatches");
  } else {
    await Promise.all([
      loadRunes(matches[0]?.patch || "16.1"),
      loadSpells(matches[0]?.patch || "16.1"),
    ]);
    await Promise.all(matches.slice(0, 8).map(prepareMatchCatalog));
    matches.slice(0, 8).forEach((match) => recent.append(appendMatchSummary(match)));
  }
}

let directory = [];
let activeProfile = null;
let activeProfileAlias = null;
let activeTab = "summary";
let groupAverages = {};

function latestProfileMatch(profile) {
  return asArray(profile.matches)
    .filter(Boolean)
    .slice()
    .sort((a, b) => String(b.date_utc || "").localeCompare(String(a.date_utc || "")))[0] || null;
}

function latestProfileParticipant(profile, match = latestProfileMatch(profile)) {
  const alias = profile.player?.alias;
  const riotIds = asArray(profile.player?.riot_ids);
  return asArray(match?.participants).find(
    (participant) =>
      participant.alias === alias ||
      (participant.riot_id &&
        (riotIds.includes(participant.riot_id) || participant.riot_id === profile.player?.riot_id)),
  ) || null;
}

function firstPositiveNumber(...values) {
  return values.map(Number).find((value) => Number.isFinite(value) && value > 0) || 0;
}

function profileIdentity(profile, patch) {
  const player = profile.player || {};
  const latestMatch = latestProfileMatch(profile);
  const latestParticipant = latestProfileParticipant(profile, latestMatch);
  const iconId = firstPositiveNumber(
    player.profile_icon_id,
    player.profileIconId,
    player.profileIcon,
    player.profile_icon,
    profile.profile_icon_id,
    profile.profileIconId,
    profile.profileIcon,
    profile.profile_icon,
    latestParticipant?.profileIcon,
    latestParticipant?.profileIconId,
    latestParticipant?.profile_icon_id,
    latestParticipant?.profile_icon,
  );
  const level = firstPositiveNumber(
    player.summoner_level,
    player.summonerLevel,
    player.level,
    player.account_level,
    player.accountLevel,
    profile.summoner_level,
    profile.summonerLevel,
    profile.level,
    profile.accountLevel,
    latestParticipant?.summoner_level,
    latestParticipant?.summonerLevel,
    latestParticipant?.level,
    latestParticipant?.accountLevel,
  );
  const championName =
    latestParticipant?.champion_name ||
    latestParticipant?.championName ||
    latestParticipant?.champion ||
    latestMatch?.champion_name ||
    latestMatch?.championName ||
    latestMatch?.champion ||
    "";
  const champion = championName ? Assets.champion(championName, patch) : null;
  const fallbackSrc = champion?.src || "";
  const src = iconId > 0
    ? "https://ddragon.leagueoflegends.com/cdn/" +
      profileIconVersion(patch) +
      "/img/profileicon/" +
      iconId +
      ".png"
    : fallbackSrc;
  const communityDragonSrc = iconId > 0
    ? "https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/v1/profile-icons/" +
      iconId +
      ".jpg"
    : "";
  return { iconId, level, championName, src, communityDragonSrc, fallbackSrc };
}

function profileAvatar(profile, patch) {
  const avatar = document.createElement("span");
  avatar.className = "identity-mark";
  const identity = profileIdentity(profile, patch);
  if (identity.src) {
    const image = document.createElement("img");
    image.className = "profile-avatar-image";
    image.alt = "";
    setProfileImage(image, identity, "", () => {
      const initials = document.createElement("span");
      initials.className = "identity-avatar-fallback";
      initials.textContent = String(profile.player?.alias || "?").slice(0, 2).toUpperCase();
      image.replaceWith(initials);
    });
    avatar.append(image);
  } else {
    const initials = document.createElement("span");
    initials.className = "identity-avatar-fallback";
    initials.textContent = String(profile.player?.alias || "?").slice(0, 2).toUpperCase();
    avatar.append(initials);
  }
  const level = document.createElement("i");
  level.hidden = identity.level <= 0;
  if (!level.hidden) level.textContent = number(identity.level);
  avatar.append(level);
  return avatar;
}

function fillDirectoryCard(entry) {
  const profile = entry.profile || {};
  const player = profile.player || {};
  const performance = profile.performance || {};
  const roles = asArray(profile.roles);
  const roleName = primaryRole(roles);
  const latestMatch = latestProfileMatch(profile);
  const patch = latestMatch?.patch || "16.1";
  const identity = profileIdentity(profile, patch);
  const fragment = cloneTemplate("tpl-directory-player");
  const card = fragment.firstElementChild;
  card.href = playerHref(entry.alias);
  const avatarHost = field(card, "avatarHost");
  const avatar = field(card, "avatar");
  const levelBadge = field(card, "level");
  levelBadge.hidden = identity.level <= 0;
  if (!levelBadge.hidden) levelBadge.textContent = number(identity.level);
  if (identity.src) {
    setProfileImage(avatar, identity, entry.alias, () => {
      const fallback = document.createElement("span");
      fallback.className = "identity-avatar-fallback";
      fallback.textContent = entry.alias.slice(0, 2).toUpperCase();
      avatar.replaceWith(fallback);
    });
  } else {
    const fallback = document.createElement("span");
    fallback.className = "identity-avatar-fallback";
    fallback.textContent = entry.alias.slice(0, 2).toUpperCase();
    avatar.replaceWith(fallback);
  }
  setText(card, "alias", entry.alias);
  setText(card, "riotIds", asArray(player.riot_ids).join(" · ") || "—");
  setText(card, "role", roleLabel(roleName));
  const roleAsset = Assets.role(roleName);
  setImage(field(card, "roleIcon"), roleAsset.src, roleName);
  setText(card, "games", number(performance.games) + " " + t("common.games"));
  setText(card, "record", recordText(performance.wins, performance.losses));
  setText(card, "winrate", performance.games ? percent(performance.winrate_pct) : "—");
  setText(card, "wilson", performance.games ? percent(performance.wilson_min_95_pct) : "—");
  setText(card, "kda", number(performance.averages?.kda));
  setText(
    card,
    "kdaLine",
    number(performance.averages?.kills) + "/" +
      number(performance.averages?.deaths) + "/" +
      number(performance.averages?.assists),
  );
  field(card, "winrate")?.classList.add(winrateClass(performance.winrate_pct));
  setWidth(field(card, "rateBar"), performance.games ? performance.wilson_min_95_pct : 0);
  field(card, "rateBar")?.classList.add(winrateClass(performance.winrate_pct));
  field(card, "kda")?.classList.add(
    Number(performance.averages?.kda) >= 4 ? "kda-elite" :
      Number(performance.averages?.kda) >= 3 ? "kda-strong" :
        Number(performance.averages?.kda) >= 2 ? "kda-normal" : "kda-low",
  );
  return fragment;
}

function filterDirectory() {
  const query = ($("#directory-search")?.value || $("#dashboard-search")?.value || "")
    .trim()
    .toLocaleLowerCase("es");
  const role = $("#directory-role")?.value || "";
  const rows = directory.filter((entry) => {
    const player = entry.profile?.player || {};
    const haystack = [entry.alias, ...asArray(player.riot_ids)].join(" ").toLocaleLowerCase("es");
    return (
      (!query || haystack.includes(query)) &&
      (!role || primaryRole(asArray(entry.profile?.roles)) === role)
    );
  });
  $("#directory-count").textContent =
    rows.length + " / " + directory.length + " " + t("nav.players").toLocaleLowerCase("es");
  const root = $("#directory-list");
  root.replaceChildren();
  if (!rows.length) {
    createEmpty(root, "players.emptySearch");
    return;
  }
  rows.forEach((entry) => root.append(fillDirectoryCard(entry)));
}

async function loadDirectory() {
  const [overviewData, matchesData, liveDirectory] = await Promise.all([
    load("overview.json"),
    load("matches.json"),
    fetch("https://acca-discord-bot.lyanosongbo8.workers.dev/api/players", {
      cache: "no-store",
    })
      .then(async (response) => {
        if (!response.ok) throw new Error("Live player directory HTTP " + response.status);
        return asArray((await response.json()).players);
      })
      .catch((error) => {
        console.warn("Live player directory unavailable; using exported snapshot:", error);
        return [];
      }),
  ]);
  const leaderboards = await loadOptional(
    "leaderboards.json",
    () => deriveTestLeaderboards(matchesData, overviewData),
  );
  const playerIndex = await loadOptional("players/index.json", () => ({
    players: leaderboards.registered_players,
  }));
  const snapshotPlayers = asArray(leaderboards.registered_players).length
    ? leaderboards.registered_players
    : asArray(playerIndex.players);
  const playersByAlias = new Map(
    snapshotPlayers.filter((entry) => entry?.alias).map((entry) => [entry.alias, entry]),
  );
  liveDirectory.forEach((entry) => {
    if (!entry?.alias) return;
    playersByAlias.set(entry.alias, {
      ...(playersByAlias.get(entry.alias) || {}),
      ...entry,
      riot_ids: asArray(entry.riot_ids).length
        ? entry.riot_ids
        : asArray(playersByAlias.get(entry.alias)?.riot_ids),
    });
  });
  const registeredPlayers = [...playersByAlias.values()];
  groupAverages = overviewData.metrics?.averages || {};
  await Promise.all([
    loadRunes(overviewData.recent_matches?.[0]?.patch || "16.1"),
    loadSpells(overviewData.recent_matches?.[0]?.patch || "16.1"),
  ]);
  const fullMatches = new Map(
    asArray(matchesData.matches)
      .filter(Boolean)
      .map((match) => [String(match.match_id), match]),
  );
  directory = await Promise.all(
    asArray(registeredPlayers).map(async (entry) => {
      if (!entry?.alias) return null;
      try {
        const profile = await loadOptional(
          "players/" + encodeURIComponent(entry.alias) + ".json",
          {},
        );
        profile.matches = asArray(profile.matches).map((playerMatch) => {
          const fullMatch = fullMatches.get(String(playerMatch.match_id));
          if (!fullMatch) return playerMatch;
          return {
            ...fullMatch,
            ...playerMatch,
            participants: asArray(fullMatch.participants),
            acca_players: asArray(fullMatch.acca_players),
            preferred_alias: entry.alias,
          };
        });
        const player = profile.player || (profile.player = {});
        profile.performance = profile.performance || {
          games: 0,
          wins: 0,
          losses: 0,
          winrate_pct: 0,
          wilson_min_95_pct: 0,
          averages: {},
        };
        profile.matches = asArray(profile.matches);
        profile.champions = asArray(profile.champions);
        profile.roles = asArray(profile.roles);
        profile.played_with = asArray(profile.played_with);
        profile.duos = asArray(profile.duos);
        player.alias = player.alias || entry.alias;
        player.discord_user_id = entry.discord?.id || entry.discord_user_id || player.discord_user_id || null;
        player.discord = entry.discord || player.discord || null;
        player.riot_ids = [...new Set([
          ...asArray(player.riot_ids),
          ...asArray(entry.riot_ids),
          ...(entry.riot_id ? [entry.riot_id] : []),
        ])];
        player.profile_icon_id = firstPositiveNumber(
          entry.profile_icon_id,
          entry.profileIconId,
          player.profile_icon_id,
          player.profileIconId,
          player.profile_icon,
          player.profileIcon,
          profile.profile_icon_id,
          profile.profileIconId,
          profile.profileIcon,
        );
        player.summoner_level = firstPositiveNumber(
          entry.summoner_level,
          entry.summonerLevel,
          entry.level,
          entry.account_level,
          entry.accountLevel,
          player.summoner_level,
          player.summonerLevel,
          player.level,
          player.account_level,
          player.accountLevel,
          profile.summoner_level,
          profile.summonerLevel,
          profile.level,
          profile.accountLevel,
        );
        const latestMatch = latestProfileMatch(profile);
        const latestParticipant = latestProfileParticipant(profile, latestMatch);
        if (!(player.profile_icon_id > 0) && latestParticipant) {
          player.profile_icon_id = firstPositiveNumber(
            latestParticipant.profileIcon,
            latestParticipant.profileIconId,
            latestParticipant.profile_icon_id,
            latestParticipant.profile_icon,
          );
        }
        if (!(player.summoner_level > 0) && latestParticipant) {
          player.summoner_level = firstPositiveNumber(
            latestParticipant.summoner_level,
            latestParticipant.summonerLevel,
            latestParticipant.level,
            latestParticipant.accountLevel,
          );
        }
        return { alias: entry.alias, profile };
      } catch {
        return null;
      }
    }),
  );
  directory = directory.filter(Boolean).sort((a, b) => a.alias.localeCompare(b.alias, "es"));
  filterDirectory();
  const params = new URLSearchParams(location.search);
  const initial =
    params.get("jugador") || params.get("player") || decodeURIComponent(location.hash.slice(1));
  if (initial) await selectPlayer(initial, false);
  if (new URLSearchParams(location.search).get("captura") === "1" && activeProfile) {
    await renderProfileCapture();
    document.documentElement.dataset.profileReady = "true";
  }
}

function setProfileHeader(alias, profile) {
  const player = profile.player || {};
  const roles = asArray(profile.roles);
  const patch = latestProfileMatch(profile)?.patch || "16.1";
  $("#player-name").textContent = alias;
  const avatar = profileAvatar(profile, patch);
  avatar.id = "player-avatar";
  $("#player-avatar").replaceWith(avatar);
  $("#player-riot-id").textContent = asArray(player.riot_ids).join(" · ") || "—";
  $("#player-tags").replaceChildren();
  const roleName = primaryRole(roles);
  const role = Assets.role(roleName);
  const roleTag = document.createElement("span");
  roleTag.className = "badge profile-role-tag";
  roleTag.append(role, document.createTextNode(roleName));
  $("#player-name").append(" ", roleTag);

  const discordId = String(player.discord?.id || player.discord_user_id || "");
  const discordName = String(player.discord?.name || "");
  if (/^\d{17,20}$/.test(discordId) && discordName) {
    const discordLink = document.createElement("a");
    discordLink.className = "badge profile-discord-tag";
    discordLink.href = "https://discord.com/users/" + discordId;
    discordLink.target = "_blank";
    discordLink.rel = "noopener noreferrer";

    const discordIcon = document.createElement("img");
    discordIcon.className = "profile-discord-icon";
    discordIcon.src = "https://svgl.app/library/discord.svg";
    discordIcon.alt = "";
    discordIcon.setAttribute("aria-hidden", "true");

    discordLink.append(discordIcon, document.createTextNode(discordName));
    $("#player-name").append(" ", discordLink);
  }
}

async function selectPlayer(alias, push = true) {
  const entry = directory.find((player) => player.alias === alias);
  if (!entry) {
    status("common.noPlayer");
    return;
  }
  activeProfileAlias = alias;
  activeProfile = entry.profile;
  await Promise.all(
    asArray(activeProfile.matches)
      .filter((match) => asArray(match.participants).length)
      .map(prepareMatchCatalog),
  );
  if (activeProfileAlias !== alias) return;
  $("#player-directory-view").hidden = true;
  $("#player-profile-view").hidden = false;
  setProfileHeader(alias, activeProfile);
  activeTab = "summary";
  renderProfileTab(activeTab);
  if (push) {
    const url = new URL(location.href);
    url.searchParams.set("jugador", alias);
    url.searchParams.delete("player");
    url.hash = "";
    history.pushState({ jugador: alias }, "", url);
  }
  status("");
}

function streakFor(matches) {
  if (!matches.length) return "—";
  const latest = matches[matches.length - 1].result;
  let count = 0;
  for (let index = matches.length - 1; index >= 0 && matches[index].result === latest; index -= 1)
    count += 1;
  return (latest === "VICTORIA" ? t("common.winShort") : t("common.lossShort")) + count;
}

function appendProfileRows(root, sourceRows, kind, patch, emptyKey, limit) {
  if (!root) return;
  const rows = asArray(sourceRows).filter(Boolean);
  root.replaceChildren();
  if (!rows.length) {
    createEmpty(root, emptyKey);
    return;
  }

  const maxGames = Math.max(1, ...rows.map((entry) => Number(entry.games) || 0));
  rows.slice(0, limit).forEach((entry) => {
    const fragment = cloneTemplate("tpl-profile-data-row");
    const row = fragment.firstElementChild;
    let name = "";
    let details = "";
    let icon = null;

    if (kind === "champion") {
      name = entry.champion_name || entry.champion;
      details = entry.details ||
        (number(entry.kda) + " " + t("common.kdaSuffix") +
          " · " + number(entry.cs_per_min) + " " + t("common.csPerMin"));
      icon = Assets.champion(entry.champion, patch);
    } else if (kind === "role") {
      name = roleLabel(entry.role);
      details = number(entry.games) + " " + t("common.games");
      icon = Assets.role(entry.role);
    } else {
      name = entry.alias || entry.riot_id || t("common.account");
      details = number(entry.games) + " " + t("common.games");
      icon = Assets.image(
        "https://ddragon.leagueoflegends.com/cdn/" +
          patchFor(patch) +
          "/img/profileicon/" +
          (Number(entry.profile_icon_id) || 29) +
          ".png",
        "profile-data-icon",
        name,
      );
    }

    setAssetImage(field(row, "src"), icon);
    setText(row, "name", name);
    setText(row, "details", details);
    setText(row, "winrate", percent(entry.winrate_pct));
    setText(row, "record", recordText(entry.wins, entry.losses));
    const rate = field(row, "winrate");
    rate.classList.add(
      entry.winrate_pct >= 60 ? "positive" : entry.winrate_pct >= 50 ? "neutral" : "negative",
    );
    setWidth(field(row, "bar"), (Number(entry.games) / maxGames) * 100);
    root.append(fragment);
  });
}

function formatAverage(value) {
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(Number(value) || 0);
}

function appendUtility(root, matches) {
  matches = asArray(matches).filter(Boolean);
  root.replaceChildren();
  if (!matches.length) {
    createEmpty(root, "common.noMatches");
    return;
  }

  const definitions = [
    ["stats.visionPlaced", "wards_placed", "ward"],
    ["stats.controlWards", "control_wards", "control"],
    ["stats.wardsDestroyed", "wards_killed", "destroyed"],
    ["stats.visionScore", "vision_score", "score"],
    ["stats.turrets", "turret_takedowns", "turret"],
  ];
  const total = (key) => matches.reduce((sum, match) => sum + (Number(match[key]) || 0), 0);
  const values = definitions.map(([, key]) => total(key));
  const max = Math.max(1, ...values);

  definitions.forEach(([label, key, icon], index) => {
    const value = values[index];
    const fragment = cloneTemplate("tpl-profile-utility");
    const row = fragment.firstElementChild;
    row.dataset.icon = icon;
    setText(row, "label", t(label));
    setText(row, "value", number(value));
    setText(
      row,
      "average",
      formatAverage(value / matches.length) + " / " + t("stats.partida"),
    );
    row.style.setProperty("--bar-pct", (value / max) * 100 + "%");
    root.append(fragment);
  });

  const totalVision = values[3];
  setText(
    root.closest(".profile-card"),
    "utilityTotal",
    number(totalVision) + " pts  |  " + formatAverage(totalVision / matches.length) + " / " + t("stats.partida"),
  );
}

function appendKpis(root, values) {
  $$(".kpi", root).forEach((card, index) => {
    const [value, note] = values[index] || ["—", ""];
    setText(card, "value", value);
    setText(card, "note", note);
  });
}

function appendComparison(root, profile) {
  const averages = profile.performance?.averages || {};
  const values = {
    kda: averages.kda,
    cs: averages.cs_per_min,
    gold: averages.gold_per_min,
    damage: averages.damage_per_min,
    vision: averages.vision_per_min,
    kp: averages.kill_participation_pct,
  };
  const groupKeys = {
    kda: "kda",
    cs: "cs_per_min",
    gold: "gold_per_min",
    damage: "damage_per_min",
    vision: "vision_per_min",
    kp: "kill_participation_pct",
  };
  Object.entries(values).forEach(([key, value]) => {
    const node = field(root, key);
    if (node) {
      node.textContent = number(value) + " · " + number(groupAverages[groupKeys[key]]);
    }
  });
}

function renderRunes(container, participant, patch) {
  if (!container) return;

  const spells = asArray(participant.summoner_spells);
  const runes = participant.runes || {};
  const assets = [
    ["spellOne", Assets.spell(spells[0], patch)],
    ["keystone", Assets.rune(runes.keystone)],
    ["spellTwo", Assets.spell(spells[1], patch)],
    ["secondaryStyle", Assets.style(runes.secondary_style)],
  ];

  assets.forEach(([name, asset]) => {
    setAssetImage(field(container, name), asset);
  });
}

function renderBuild(container, participant, match, patch) {
  if (!container) return;

  const items = asArray(participant.final_items);
  for (let index = 0; index < 7; index += 1) {
    const slot = container.querySelector('[data-item-slot="' + index + '"]');
    const itemId = Number(items[index]);
    if (!slot || !Number.isFinite(itemId) || itemId <= 0) continue;

    const asset = Assets.item(itemId, patch, match.item_catalog || {});
    if (asset.tagName !== "IMG") continue;

    asset.dataset.itemSlot = String(index);
    asset.addEventListener(
      "error",
      () => {
        const empty = document.createElement("div");
        empty.className = "item-slot empty";
        empty.dataset.itemSlot = String(index);
        empty.setAttribute("aria-hidden", "true");
        asset.replaceWith(empty);
      },
      { once: true },
    );
    slot.replaceWith(asset);
  }
}

function appendMatchSummary(match) {
  const fragment = cloneTemplate("tpl-match-row");
  const row = fragment.firstElementChild;
  const participants = asArray(match.participants).filter(Boolean);
  const own = participants.filter((participant) => participant?.is_acca);
  const primary =
    participants.find((participant) => participant.alias === match.preferred_alias) ||
    own[0] ||
    match.acca_players?.[0] ||
    participants[0] ||
    {};
  const positionOf = (participant) =>
    String(
      participant.role ||
      participant.teamPosition ||
      participant.individualPosition ||
      "",
    ).toUpperCase();
  const primaryPosition = positionOf(primary);
  const rival = participants.find(
    (participant) =>
      Number(participant.team_id) !== Number(primary.team_id) &&
      primaryPosition &&
      positionOf(participant) === primaryPosition,
  );
  const patch = match.patch || "16.1";
  const result = field(row, "result");
  if (result) {
    result.textContent = match.result || "—";
    result.classList.toggle("is-win", match.result === "VICTORIA");
    result.classList.toggle("is-loss", match.result === "DERROTA");
  }
  row.classList.toggle("is-win", match.result === "VICTORIA");
  row.classList.toggle("is-loss", match.result === "DERROTA");
  setText(row, "duration", duration(match.duration_seconds));
  setText(row, "date", date(match.date_utc));
  setText(row, "kills", primary.kills);
  setText(row, "deaths", primary.deaths);
  setText(row, "assists", primary.assists);
  const kdaValue = Number(primary.kda) || 0;
  setText(row, "kda", number(kdaValue) + " " + t("common.kdaSuffix"));
  const kdaNode = field(row, "kda");
  kdaNode?.classList.toggle("kda-elite", kdaValue >= 5);
  kdaNode?.classList.toggle("kda-strong", kdaValue >= 3 && kdaValue < 5);
  kdaNode?.classList.toggle("kda-low", kdaValue < 2);
  setText(row, "cs", number(primary.cs_per_min));
  setText(row, "kp", number(primary.kill_participation_pct) + "%");
  const champion = field(row, "champion");
  const championName = primary.champion_name || primary.champion || "";
  setImage(
    champion,
    Assets.champion(championName, patch).src,
    championName,
  );
  const championGroup = champion?.closest(".match-champion");
  const role = field(row, "role");
  const roleAsset = Assets.role(primary.role);
  setImage(role, roleAsset.src, primary.role || "");
  const runeContainer = field(row, "runes");
  renderRunes(runeContainer, primary, patch);
  if (runeContainer && championGroup) championGroup.append(runeContainer);
  renderBuild(field(row, "build"), primary, match, patch);
  const versus = field(row, "rival");
  if (versus) {
    setImage(
      versus,
      rival ? Assets.champion(rival.champion_name || rival.champion, patch).src : "",
      rival?.champion_name || "",
    );
    const versusGroup = versus.closest(".match-versus");
    if (versusGroup) versusGroup.hidden = !rival;
  }
  const rivalRole = field(row, "rivalRole");
  if (rivalRole) {
    const rivalRoleAsset = Assets.role(rival?.role);
    setImage(rivalRole, rivalRoleAsset.src, rival?.role || "");
  }
  row.classList.toggle("is-active-player", Boolean(activeProfileAlias && primary.alias === activeProfileAlias));
  const detailHost = $(".match-detail-host", row);
  if (detailHost) detailHost.append(renderMatchDetail(match));
  return fragment;
}

function participantScore(participant) {
  const kda = Number(participant.kda) || 0;
  const kp = Number(participant.kill_participation_pct) || 0;
  const damage = Number(participant.damage_per_min) || 0;
  const cs = Number(participant.cs_per_min) || 0;
  return Math.max(
    0,
    Math.min(
      100,
      Math.round(kda * 7 + kp * 0.25 + Math.min(damage / 100, 20) + Math.min(cs * 2, 18)),
    ),
  );
}

function renderParticipant(participant, match, maxDamage, rank) {
  const fragment = cloneTemplate("tpl-participant-row");
  const row = fragment.firstElementChild;
  row.classList.toggle("is-active-player", Boolean(activeProfileAlias && participant.alias === activeProfileAlias));
  const patch = match.patch || "16.1";
  setText(row, "rank", rank);
  const rankNode = field(row, "rank");
  rankNode.classList.toggle("mvp", rank === "MVP");
  rankNode.classList.toggle("ace", rank === "ACE");
  const champion = Assets.champion(participant.champion_name || participant.champion, patch);
  setImage(field(row, "champion"), champion.src, participant.champion_name || "");
  const name = field(row, "name");
  if (participant.alias) {
    const link = document.createElement("a");
    link.href = playerHref(participant.alias);
    link.textContent = participant.alias;
    name.replaceChildren(link);
  } else {
    name.textContent = participant.riot_id || t("common.rival");
  }
  const roleIcon = Assets.role(participant.role);
  setImage(field(row, "roleIcon"), roleIcon.src, participant.role || "");
  setText(row, "riotId", participant.riot_id || t("common.account"));
  renderRunes(field(row, "runes"), participant, patch);
  renderBuild(row.querySelector(".match-build"), participant, match, patch);
  setText(row, "kills", number(participant.kills));
  setText(row, "deaths", number(participant.deaths));
  setText(row, "assists", number(participant.assists));
  const kdaValue = Number(participant.kda) || 0;
  const kdaNode = field(row, "kda");
  setText(row, "kda", number(kdaValue) + " " + t("common.kdaSuffix"));
  kdaNode?.classList.toggle("kda-elite", kdaValue >= 5);
  kdaNode?.classList.toggle("kda-strong", kdaValue >= 3 && kdaValue < 5);
  kdaNode?.classList.toggle("kda-normal", kdaValue >= 2 && kdaValue < 3);
  kdaNode?.classList.toggle("kda-low", kdaValue < 2);
  setText(row, "kp", number(participant.kill_participation_pct) + "%");
  const utility = participant.role === "UTILITY";
  setText(row, "farm", number(utility ? participant.vision_per_min : participant.cs_per_min));
  setText(row, "farmLabel", utility ? t("stats.vision") : t("common.csPerMin"));
  const damage = Number(participant.damage_to_champions) || Number(participant.damage) || 0;
  setWidth(field(row, "damageBar"), (damage / Math.max(1, maxDamage)) * 100);
  setText(row, "damage", compactDamage(damage) + " (" + compactDamage(participant.damage_per_min) + "/m)");
  setText(row, "score", participantScore(participant));
  return fragment;
}

function renderMatchDetail(match) {
  const fragment = cloneTemplate("tpl-match-detail");
  const participants = asArray(match.participants);
  const ranked = participants.slice().sort((a, b) => participantScore(b) - participantScore(a));
  const winner = participants.find((participant) => participant.win === true)?.team_id;
  const firstWinner = ranked.find((participant) => participant.team_id === winner);
  const firstLoser = ranked.find((participant) => participant.team_id !== winner);
  const ordinal = (index) =>
    index === 1 ? "2nd" : index === 2 ? "3rd" : index + 1 + "th";
  const rankMap = new Map(
    ranked.map((participant, index) => [
      participant,
      participant === firstWinner
        ? t("common.mvp")
        : participant === firstLoser
          ? t("common.ace")
          : ordinal(index),
    ]),
  );
  [100, 200].forEach((teamId) => {
    const team = fragment.querySelector('[data-team="' + teamId + '"]');
    if (!team) return;
    const rows = participants
      .filter((participant) => participant && Number(participant.team_id) === teamId)
      .sort(
        (a, b) =>
          ["TOP", "JUNGLE", "MIDDLE", "BOTTOM", "UTILITY"].indexOf(a.role) -
          ["TOP", "JUNGLE", "MIDDLE", "BOTTOM", "UTILITY"].indexOf(b.role),
      );
    const won = rows[0]?.win === true;
    team.classList.add(won ? "team-win" : "team-loss", teamId === 100 ? "side-blue" : "side-red");
    setText(team, "result", t(won ? "common.win" : "common.loss"));
    setText(team, "side", t(teamId === 100 ? "common.blueSide" : "common.redSide"));
    const objectives = match.objectives?.["team_" + teamId] || {};
    Object.entries(objectives).forEach(([key, value]) => setText(team, key, value));
    $$("[data-objective]", team).forEach((icon) => {
      const asset = Assets.objective(icon.dataset.objective, teamId);
      setImage(icon, asset.src, "");
    });
    const kills = rows.reduce((sum, player) => sum + (Number(player.kills) || 0), 0);
    const gold = rows.reduce(
      (sum, player) => sum + (Number(player.gold_earned) || Number(player.gold) || 0),
      0,
    );
    setText(team, "kills", kills);
    setText(team, "gold", compactNumber(gold));
    const host = $(".team-participants", team);
    host?.classList.add("scoreboard-table");
    const maxDamage = Math.max(
      1,
      ...rows.map((player) => Number(player.damage_to_champions) || Number(player.damage) || 0),
    );
    rows.forEach((player) =>
      host.append(renderParticipant(player, match, maxDamage, rankMap.get(player) || "—")),
    );
  });
  return fragment;
}

function renderProfileSummary(profile) {
  const fragment = cloneTemplate("tpl-profile-summary");
  const root = fragment.firstElementChild;
  const performance = profile.performance || {};
  const averages = performance.averages || {};
  const matches = asArray(profile.matches)
    .filter(Boolean)
    .slice()
    .sort((a, b) => String(a.date_utc || "").localeCompare(String(b.date_utc || "")));
  const patch = matches[matches.length - 1]?.patch || "16.1";
  const winrate = Number(performance.winrate_pct) || 0;
  const circumference = 2 * Math.PI * 42;
  const ring = field(root, "ring");
  ring.style.strokeDasharray = String(circumference);
  ring.style.strokeDashoffset = String(circumference * (1 - winrate / 100));
  ring.style.stroke = Number(performance.losses) > 0 ? "#00D4FF" : "#10B981";
  ring.previousElementSibling.style.stroke = Number(performance.losses) > 0 ? "#EF4444" : "#1F2937";
  setText(root, "games", performance.games + " " + t("common.games").toUpperCase());
  setText(root, "winrate", percent(winrate));
  setText(root, "record", recordText(performance.wins, performance.losses));
  setText(root, "wilson", percent(performance.wilson_min_95_pct));
  setText(
    root,
    "kda",
    number(averages.kills) + "/" + number(averages.deaths) + "/" + number(averages.assists),
  );
  setText(root, "cs", number(averages.cs_per_min));
  setText(root, "damage", number(averages.damage_per_min));
  setText(root, "streak", streakFor(matches));
  const streakNode = field(root, "streak");
  streakNode.classList.toggle("positive", streakNode.textContent.startsWith(t("common.winShort")));
  streakNode.classList.toggle("negative", streakNode.textContent.startsWith(t("common.lossShort")));
  appendProfileRows(
    $('[data-list="champions"]', root),
    profile.champions,
    "champion",
    patch,
    "common.noChampions",
    5,
  );
  appendProfileRows(
    $('[data-list="roles"]', root),
    profile.roles,
    "role",
    patch,
    "common.noRoles",
    5,
  );
  appendProfileRows(
    $('[data-list="teammates"]', root),
    asArray(profile.played_with).length ? profile.played_with : profile.duos,
    "teammate",
    patch,
    "common.noTeammates",
    7,
  );
  appendUtility($('[data-list="utility"]', root), matches);
  setText(root, "utilityGames", matches.length + " " + t("profile.utilityGames"));
  setText(root, "observations", matches.length + " " + t("profile.observations"));

  const recentHistory = $('[data-list="recentHistory"]', root);
  recentHistory.replaceChildren();
  if (!matches.length) createEmpty(recentHistory, "common.noHistory");
  else
    matches
      .slice()
      .reverse()
      .slice(0, 10)
      .forEach((match) =>
        recentHistory.append(
          appendMatchSummary({ ...match, preferred_alias: profile.player?.alias }),
        ),
      );
  return fragment;
}

function appendRate(root, value) {
  const rate = document.createElement("span");
  rate.className = "rate-cell";
  const track = document.createElement("span");
  track.className = "rate-track";
  const bar = document.createElement("i");
  setWidth(bar, value);
  bar.style.background = value >= 60 ? "#10B981" : value >= 50 ? "#00D4FF" : "#F97316";
  track.append(bar);
  const amount = document.createElement("b");
  amount.className = "rate-value " + (value >= 50 ? "positive" : "negative");
  amount.textContent = percent(value);
  rate.append(track, amount);
  root.append(rate);
}

function sortChampions(rows, sort) {
  const metric =
    sort === "winrate"
      ? "winrate_pct"
      : sort === "wilson"
        ? "wilson_min_95_pct"
        : sort === "kda"
          ? "kda"
          : "games";
  return rows
    .slice()
    .sort(
      (a, b) =>
        (Number(b[metric]) || 0) - (Number(a[metric]) || 0) ||
        (Number(b.games) || 0) - (Number(a.games) || 0),
    );
}

function renderChampionsTab(profile) {
  const fragment = cloneTemplate("tpl-champions-tab");
  const root = fragment.firstElementChild;
  const host = $("#player-profile-content");
  host.replaceChildren(fragment);
  const rows = asArray(profile.champions).filter(Boolean);
  const body = $("#champion-table-body", host);
  const render = () => {
    body.replaceChildren();
    const sorted = sortChampions(rows, $("#champion-sort", host).value);
    if (!sorted.length) {
      createEmpty(body, "profile.noChampions");
      return;
    }
    sorted.forEach((champion) => {
      const rowFragment = cloneTemplate("tpl-champion-row");
      const row = rowFragment.firstElementChild;
      const patch = profile.matches?.[0]?.patch || "16.1";
      setImage(field(row, "src"), Assets.champion(champion.champion, patch).src, champion.champion);
      setText(row, "name", champion.champion_name || champion.champion);
      const roleIcon = Assets.role(champion.main_role);
      setImage(field(row, "roleIcon"), roleIcon.src, champion.main_role);
      setText(row, "role", champion.main_role || "—");
      setText(row, "record", recordText(champion.wins, champion.losses));
      setText(row, "games", champion.games + " " + t("common.games"));
      appendRate(field(row, "rate"), champion.winrate_pct);
      setText(row, "wilson", percent(champion.wilson_min_95_pct));
      setText(row, "kda", number(champion.kda) + " " + t("common.kdaSuffix"));
      field(row, "kda").classList.toggle("kda-elite", Number(champion.kda) >= 4);
      field(row, "kda").classList.toggle("kda-strong", Number(champion.kda) >= 3 && Number(champion.kda) < 4);
      field(row, "kda").classList.toggle("kda-low", Number(champion.kda) < 2);
      setText(
        row,
        "kdaDetails",
        number(champion.avg_kills) +
          " / " +
          number(champion.avg_deaths) +
          " / " +
          number(champion.avg_assists),
      );
      setText(row, "farm", number(champion.cs_per_min) + " " + t("common.csPerMin"));
      setText(row, "gold", number(champion.gold_per_min) + " " + t("stats.goldPerMin"));
      setText(row, "damage", number(champion.damage_per_min) + " " + t("stats.damagePerMin"));
      setText(row, "kp", number(champion.kill_participation_pct) + "% KP");
      body.append(rowFragment);
    });
  };
  $("#champion-sort", host).addEventListener("change", render);
  render();
}

function renderDuosTab(profile) {
  const fragment = cloneTemplate("tpl-duos-tab");
  const host = $("#player-profile-content");
  host.replaceChildren(fragment);
  const duoRows = asArray(profile.duos).filter(Boolean);
  const observedRows = asArray(profile.played_with).filter(Boolean);
  const useObservedRows = !duoRows.length && observedRows.length > 0;
  const visibleDuoRows = useObservedRows ? observedRows : duoRows;
  const teamRows = asArray(profile.teams_of_five).filter(Boolean);
  const search = $("#duos-search", host);
  if (useObservedRows) {
    setText(host, "duosTitle", t("profile.teammatesObserved"));
  }

  function render() {
    const query = search.value.trim().toLocaleLowerCase("es");
    const filteredDuos = visibleDuoRows.filter((entry) =>
      String(entry.alias || entry.riot_id || "")
        .toLocaleLowerCase("es")
        .includes(query),
    );
    const filteredTeams = teamRows.filter((entry) =>
      (entry.aliases || []).join(" ").toLocaleLowerCase("es").includes(query),
    );
    const duos = $("#duos-table-body", host);
    const teams = $("#teams-table-body", host);
    duos.replaceChildren();
    teams.replaceChildren();

    if (!filteredDuos.length) duos.append(cloneTemplate("tpl-duo-empty"));
    filteredDuos.forEach((entry) => {
      const row = cloneTemplate("tpl-duo-row");
      const tr = row.firstElementChild;
      setText(tr, "alias", entry.alias || entry.riot_id || t("common.account"));
      setText(tr, "games", number(entry.games));
      setText(tr, "record", recordText(entry.wins, entry.losses));
      appendRate(field(tr, "rate"), entry.winrate_pct);
      setText(
        tr,
        "wilson",
        entry.wilson_min_95_pct == null ? "—" : percent(entry.wilson_min_95_pct),
      );
      duos.append(row);
    });

    if (!filteredTeams.length) teams.append(cloneTemplate("tpl-team-empty"));
    filteredTeams.forEach((entry) => {
      const row = cloneTemplate("tpl-team-five-row");
      const tr = row.firstElementChild;
      setText(tr, "members", (entry.aliases || []).join(" · "));
      setText(tr, "games", entry.games);
      setText(tr, "record", entry.wins + "-" + entry.losses);
      appendRate(field(tr, "rate"), entry.winrate_pct);
      teams.append(row);
    });
  }

  search.addEventListener("input", render);
  render();
}

function renderHistoryTab(profile) {
  const fragment = cloneTemplate("tpl-history-tab");
  const host = $("#player-profile-content");
  host.replaceChildren(fragment);
  const list = $("#full-player-history", host);
  const search = $("#history-search", host);
  const matches = asArray(profile.matches).filter(Boolean).slice().reverse();

  function render() {
    const query = search.value.trim().toLocaleLowerCase("es");
    const filtered = matches.filter((match) =>
      [
        match.match_id,
        match.result,
        ...asArray(match.participants).filter(Boolean).flatMap((participant) => [
          participant.champion_name,
          participant.champion,
          participant.role,
          participant.alias,
        ]),
      ]
        .join(" ")
        .toLocaleLowerCase("es")
        .includes(query),
    );
    list.replaceChildren();
    if (!filtered.length) createEmpty(list, "common.noHistory");
    else filtered.forEach((match) => list.append(appendMatchSummary(match)));
  }

  search.addEventListener("input", render);
  render();
}

async function enrichItems(items, patch) {
  const catalog = await loadItems(patch);
  return asArray(items).filter(Boolean).map((source) => {
    const id = Number(source.id ?? source.item) || 0;
    const raw = catalog[String(id)] || {};
    const gold = raw.gold || {};
    const tags = raw.tags || [];
    const isTrinket =
      source.is_trinket ?? (tags.includes("Trinket") || [3340, 3363, 3364, 2055].includes(id));
    const isCompleted =
      source.is_completed ??
      (!!raw.name &&
        !tags.some((tag) => ["Consumable", "Trinket", "Vision"].includes(tag)) &&
        (!raw.into?.length || Number(gold.total) >= 2000));
    return {
      ...source,
      id,
      name: source.name || raw.name || "—",
      description: source.description || raw.description || raw.plaintext || "",
      stats: Object.keys(source.stats || {}).length ? source.stats : raw.stats || {},
      gold_total: Number(source.gold_total) || Number(gold.total) || 0,
      is_trinket: Boolean(isTrinket),
      is_completed: Boolean(isCompleted),
      games: Number(source.games) || 0,
      purchases: Number(source.purchases) || 0,
      winrate_pct: Number(source.winrate_pct) || 0,
      wilson_min_95_pct: Number(source.wilson_lower_pct ?? source.wilson_min_95_pct) || 0,
      kda: Number(source.kda) || 0,
    };
  });
}

async function renderItemsTab(profile) {
  const fragment = cloneTemplate("tpl-items-tab");
  const host = $("#player-profile-content");
  host.replaceChildren(fragment);
  const patch = profile.matches?.[0]?.patch || "16.1";
  const items = await enrichItems(asArray(profile.items).filter(Boolean), patch);
  const list = $("#player-items-list", host);
  const search = $("#item-search", host);
  const sort = $("#item-sort", host);
  const filters = $$("[data-item-filter]", host);
  let activeFilter = "completed";

  function render() {
    const query = search.value.trim().toLocaleLowerCase("es");
    const visible = items.filter(
      (item) =>
        (activeFilter === "all" ||
          (activeFilter === "completed" ? item.is_completed : !item.is_completed)) &&
        (!query || item.name.toLocaleLowerCase("es").includes(query)),
    );
    const sortKey = sort.value;
    visible.sort((a, b) =>
      sortKey === "winrate"
        ? b.winrate_pct - a.winrate_pct || b.games - a.games
        : sortKey === "kda"
          ? b.kda - a.kda || b.games - a.games
          : b.games - a.games || b.winrate_pct - a.winrate_pct,
    );
    list.replaceChildren();
    if (!visible.length) {
      createEmpty(list, "items.emptyFilter");
      return;
    }
    visible.forEach((item) => {
      const rowFragment = cloneTemplate("tpl-item-row");
      const row = rowFragment.firstElementChild;
      const asset = Assets.item(
        item.id,
        patch,
        item,
        "item-large",
      );
      if (asset.tagName === "IMG") setAssetImage(field(row, "src"), asset);
      else field(row, "src").classList.add("item-empty");
      setText(row, "name", item.name);
      const category = item.is_trinket
        ? t("common.trinket")
        : item.is_completed
          ? t("common.finalItem")
          : t("common.component");
      setText(row, "meta", number(item.gold_total) + " " + t("common.gold") + " · " + category);
      setText(row, "games", number(item.games) + " " + t("common.games"));
      setText(row, "purchases", number(item.purchases) + " " + t("common.purchases"));
      setWidth(field(row, "rateBar"), item.winrate_pct);
      field(row, "rateBar").style.background =
        item.winrate_pct >= 60 ? "#10B981" : item.winrate_pct >= 50 ? "#00D4FF" : "#F97316";
      const rateValue = field(row, "rate");
      rateValue.classList.remove("positive", "neutral", "negative");
      rateValue.classList.add(item.winrate_pct >= 60 ? "positive" : item.winrate_pct >= 50 ? "neutral" : "negative");
      setText(row, "rate", percent(item.winrate_pct));
      setText(row, "record", item.wins != null ? recordText(item.wins, item.losses) : "—");
      setText(row, "wilson", percent(item.wilson_min_95_pct));
      setText(row, "kda", number(item.kda));
      field(row, "kda").classList.toggle("kda-elite", Number(item.kda) >= 4);
      field(row, "kda").classList.toggle("kda-strong", Number(item.kda) >= 3 && Number(item.kda) < 4);
      field(row, "kda").classList.toggle("kda-low", Number(item.kda) < 2);
      list.append(rowFragment);
    });
  }

  search.addEventListener("input", render);
  sort.addEventListener("change", render);
  filters.forEach((button) =>
    button.addEventListener("click", () => {
      activeFilter = button.dataset.itemFilter;
      filters.forEach((entry) => entry.setAttribute("aria-pressed", String(entry === button)));
      render();
    }),
  );
  render();
}

function normalizeTimelineSeries(entries, preferredAlias = "") {
  return asArray(entries).filter(Boolean).map((entry) => {
    const participants = asArray(entry.participants);
    const participant =
      participants.find((candidate) => candidate.alias === preferredAlias) ||
      participants.find((candidate) => candidate.is_acca) ||
      participants[0] ||
      {};
    const source = entry.participants ? { ...entry, ...participant } : entry;
    const score = source.score ?? source.participant_score ?? participantScore(source);
    return {
      ...source,
      match_id: entry.match_id,
      date_utc: entry.date_utc,
      result: entry.result || (source.win === true ? "VICTORIA" : source.win === false ? "DERROTA" : "—"),
      champion_name: source.champion_name || source.champion || "—",
      score,
    };
  });
}

function renderProfileTab(tab) {
  if (!activeProfile) return;
  status("");
  $$("[data-tab]").forEach((button) => {
    const active = button.dataset.tab === tab;
    button.setAttribute("aria-selected", String(active));
    button.classList.toggle("is-active", active);
  });
  if (tab === "summary") {
    const fragment = renderProfileSummary(activeProfile);
    $("#player-profile-content").replaceChildren(fragment);
    const matches = asArray(activeProfile.matches);
    $("#profile-performance-empty").hidden = matches.length > 0;
    const metricButtons = $$("[data-chart-metric]");
    let selectedMetric = "kda";
    const drawPerformance = () =>
      renderTimeline(
        $("#profile-performance-chart"),
        normalizeTimelineSeries(matches, activeProfile.player?.alias),
        selectedMetric,
        $("#profile-performance-tooltip"),
      );
    metricButtons.forEach((button) =>
      button.addEventListener("click", () => {
        selectedMetric = button.dataset.chartMetric;
        metricButtons.forEach((entry) => {
          const selected = entry === button;
          entry.classList.toggle("is-active", selected);
          entry.setAttribute("aria-pressed", String(selected));
        });
        drawPerformance();
      }),
    );
    try {
      drawPerformance();
    } catch (error) {
      console.warn("ACCA profile chart unavailable:", error);
    }
  } else if (tab === "champions") {
    renderChampionsTab(activeProfile);
  } else if (tab === "duos") {
    renderDuosTab(activeProfile);
  } else if (tab === "history") {
    renderHistoryTab(activeProfile);
  } else {
    renderItemsTab(activeProfile);
  }
}

async function renderProfileCapture() {
  renderProfileTab("summary");

  const recentHistory = $('#player-profile-content [data-list="recentHistory"]');
  if (recentHistory) {
    Array.from(recentHistory.children).slice(3).forEach((match) => match.remove());
  }

  const content = $("#player-profile-content");
  content.dataset.captureMode = "summary";
}
async function players() {
  await loadDirectory();
}

let allMatches = [];

let pendingMatchJobs = [];
let pendingMatchesLoaded = false;
let pendingMatchesRefreshTimer = null;

function renderPendingMatches() {
  const panel = $("#pending-matches-panel");
  const list = $("#pending-matches-list");
  if (!panel || !list) return;

  panel.hidden = false;
  const query = $("#match-search")?.value.trim().toLocaleLowerCase("es") || "";
  const officialIds = new Set(allMatches.map((match) => String(match.match_id)));
  const rows = pendingMatchJobs
    .filter((job) => job.status !== "ARCHIVADA" || !officialIds.has(job.match_id))
    .filter((job) => !query || job.match_id.toLocaleLowerCase("es").includes(query));

  list.replaceChildren();
  $("#pending-matches-count").textContent = rows.length + " " + t("matches.pendingCount");
  $("#pending-matches-empty").hidden = !pendingMatchesLoaded || rows.length > 0;

  rows.forEach((job) => {
    const fragment = cloneTemplate("tpl-pending-match");
    const row = fragment.firstElementChild;
    const statusNode = field(row, "status");
    const statusKeys = {
      PENDIENTE: "matches.pendingStatus",
      PROCESANDO: "matches.processingStatus",
      ERROR: "matches.errorStatus",
      ARCHIVADA: "matches.acceptedStatus",
    };

    setText(row, "matchId", job.match_id);
    setText(row, "status", t(statusKeys[job.status] || "matches.pendingStatus"));
    if (statusNode) statusNode.dataset.status = job.status;
    setText(
      row,
      "updatedAt",
      job.updated_at
        ? new Intl.DateTimeFormat("es-UY", { dateStyle: "short", timeStyle: "short" }).format(new Date(job.updated_at))
        : "—",
    );
    setText(
      row,
      "reason",
      job.status === "ARCHIVADA"
        ? t("matches.pendingWaitingExport")
        : job.error_message || t("matches.pendingNoReason"),
    );
    list.append(fragment);
  });
}

async function refreshPublishedMatches() {
  const officialIds = new Set(allMatches.map((match) => String(match.match_id)));
  const acceptedNotPublished = pendingMatchJobs.some(
    (job) => job.status === "ARCHIVADA" && !officialIds.has(job.match_id),
  );
  if (!acceptedNotPublished) return;

  const data = await load("matches.json");
  const latestMatches = asArray(data.matches).filter(Boolean);
  const latestIds = new Set(latestMatches.map((match) => String(match.match_id)));
  if (
    latestIds.size === officialIds.size &&
    [...latestIds].every((id) => officialIds.has(id))
  ) return;

  allMatches = latestMatches;
  const patch = allMatches[0]?.patch || "16.1";
  await Promise.all([
    loadRunes(patch),
    loadSpells(patch),
    ...allMatches.map(prepareMatchCatalog),
  ]);
  $("#matches-count").textContent = allMatches.length + " " + t("common.games");
  filterMatches();
}

async function refreshPendingMatches() {
  const statusNode = $("#pending-matches-status");
  try {
    const response = await fetch(
      "https://acca-discord-bot.lyanosongbo8.workers.dev/api/pending-matches",
      { cache: "no-store" },
    );
    if (!response.ok) throw new Error("Pending matches HTTP " + response.status);
    const data = await response.json();
    pendingMatchJobs = asArray(data.matches).filter(Boolean);
    pendingMatchesLoaded = true;
    await refreshPublishedMatches();
    renderPendingMatches();
    if (statusNode) statusNode.textContent = "";
  } catch (error) {
    console.error("ACCA pending matches:", error);
    if (statusNode) statusNode.textContent = t("matches.pendingLoadError");
  }
}

function filterMatches() {
  const query = $("#match-search").value.toLocaleLowerCase("es");
  const result = $("#match-result").value;
  const role = $("#match-role").value;
  const rows = allMatches.filter(
    (match) =>
      match &&
      (!result || match.result === result) &&
      (!role || asArray(match.participants).some((participant) => participant?.role === role)) &&
      (!query ||
        [
          match.match_id,
          ...asArray(match.participants).flatMap((participant) => [
            participant?.alias,
            participant?.champion,
            participant?.role,
          ]),
        ]
          .filter(Boolean)
          .join(" ")
          .toLocaleLowerCase("es")
          .includes(query)),
  );
  const list = $("#matches-list");
  list.replaceChildren();
  $("#matches-empty").hidden = rows.length > 0;
  renderPendingMatches();
  if (!rows.length) return;
  rows.forEach((match) => list.append(appendMatchSummary(match)));
}

async function prepareMatchCatalog(match) {
  const catalog = await loadItems(match.patch);
  match.item_catalog = match.item_catalog || {};
  asArray(match.participants).filter(Boolean).forEach((participant) => {
    asArray(participant.final_items).forEach((id) => {
      const raw = catalog[String(Number(id) || 0)];
      if (!raw || !Number(id)) return;
      const key = String(id);
      const current = match.item_catalog[key] || {};
      match.item_catalog[key] = {
        ...current,
        id: Number(id),
        name: current.name || raw.name,
        description: current.description || raw.description || raw.plaintext || "",
        stats: Object.keys(current.stats || {}).length ? current.stats : raw.stats || {},
        gold_total: Number(current.gold_total) || Number(raw.gold?.total) || 0,
        is_completed:
          current.is_completed ?? (!raw.into?.length || Number(raw.gold?.total) >= 2000),
        is_trinket: current.is_trinket ?? (raw.tags || []).includes("Trinket"),
      };
    });
  });
}

async function matches() {
  const data = await load("matches.json");
  allMatches = asArray(data.matches).filter(Boolean);
  await Promise.all([
    loadRunes(allMatches[0]?.patch || "16.1"),
    loadSpells(allMatches[0]?.patch || "16.1"),
  ]);
  await Promise.all(allMatches.map(prepareMatchCatalog));
  $("#matches-count").textContent = allMatches.length + " " + t("common.games");
  filterMatches();
  const pendingStatus = $("#pending-matches-status");
  if (pendingStatus) pendingStatus.textContent = t("matches.pendingLoading");
  await refreshPendingMatches();
  if (pendingMatchesRefreshTimer === null) {
    pendingMatchesRefreshTimer = window.setInterval(() => {
      if (document.visibilityState === "visible") refreshPendingMatches();
    }, 15000);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") refreshPendingMatches();
    });
  }
}

const rankingTitles = {
  players: "nav.players",
  champions: "tabs.champions",
  duos: "tabs.duos",
  teams_of_five: "rankings.teamsOfFive",
};
let rankingData = {};
let rankingTab = "players";

let rankingProfiles = new Map();

function kdaClass(value) {
  const score = Number(value);
  if (score >= 4) return "kda-elite";
  if (score >= 3) return "kda-strong";
  if (score >= 2) return "kda-normal";
  return "kda-low";
}

function renderRanking() {
  const key =
    rankingTab === "players"
      ? "alias"
      : rankingTab === "champions"
        ? "champion"
        : "aliases";
  const sort = $("#ranking-sort").value;
  const query = $("#dashboard-search").value.toLocaleLowerCase("es");
  const rows = asArray(rankingData[rankingTab])
    .filter(Boolean)
    .filter((entry) => {
      const value = Array.isArray(entry[key]) ? entry[key].join(" + ") : entry[key];
      return !query || String(value || "").toLocaleLowerCase("es").includes(query);
    })
    .slice()
    .sort((a, b) => {
      const left = sort === "kda" ? a.averages?.kda : a[sort];
      const right = sort === "kda" ? b.averages?.kda : b[sort];
      return Number(right || 0) - Number(left || 0);
    });

  $("#ranking-title").textContent = t(rankingTitles[rankingTab]);
  $("#ranking-sample").textContent = rows.length + " " + t("common.records");
  $$("[data-ranking]").forEach((button) => {
    const active = button.dataset.ranking === rankingTab;
    button.setAttribute("aria-selected", String(active));
    button.classList.toggle("is-active", active);
  });

  const header = cloneTemplate("tpl-ranking-head-" + rankingTab);
  $("#ranking-head").replaceChildren(header);
  const body = $("#ranking-body");
  body.replaceChildren();

  if (!rows.length) {
    body.append(cloneTemplate("tpl-ranking-empty"));
  } else {
    rows.forEach((entry, index) => {
      const fragment = cloneTemplate("tpl-ranking-row-" + rankingTab);
      const row = fragment.firstElementChild;
      const label = Array.isArray(entry[key]) ? entry[key].join(" + ") : entry[key];
      const profile = rankingProfiles.get(label);
      const identity = profile ? profileIdentity(profile, "16.1") : null;

      setText(row, "name", label);
      const link = field(row, "href");
      if (link) {
        link.textContent = label;
        link.href = playerHref(label);
      }

      const avatar = field(row, "avatar");
      if (rankingTab === "champions" && avatar) {
        const championAsset = Assets.champion(entry.champion, "16.1");
        setImage(avatar, championAsset.src, entry.champion_name || entry.champion);
      } else if (avatar && identity?.src) {
        setProfileImage(avatar, identity, label);
      } else if (avatar) {
        avatar.remove();
      }

      if (rankingTab === "players") {
        const profileRole = primaryRole(asArray(profile?.roles));
        const mainRole = profileRole !== "—"
          ? profileRole
          : entry.role || entry.primary_role || "—";
        const roleIcon = Assets.role(mainRole);
        setText(row, "role", roleLabel(mainRole));
        setImage(field(row, "roleIcon"), roleIcon.src, mainRole);
      }

      if (rankingTab === "duos" || rankingTab === "teams_of_five") {
        const aliases = asArray(entry.aliases);
        const avatarHost = field(row, "avatars");
        if (avatarHost) {
          aliases.slice(0, 5).forEach((alias) => {
            const member = rankingProfiles.get(alias);
            const memberIdentity = member ? profileIdentity(member, "16.1") : null;
            if (!memberIdentity?.src) return;
            const image = document.createElement("img");
            setProfileImage(image, memberIdentity, alias);
            image.alt = alias;
            image.title = alias;
            avatarHost.append(image);
          });
        }
      }

      setText(row, "rank", "#" + (index + 1));
      field(row, "rank")?.classList.add(["first", "second", "third"][index] || "");
      setText(row, "games", entry.games ?? "—");
      setText(
        row,
        "record",
        entry.wins != null ? recordText(entry.wins, entry.losses) : "—",
      );

      const kda = field(row, "kda");
      setText(row, "kda", entry.averages?.kda == null ? "—" : number(entry.averages.kda));
      kda?.classList.add(kdaClass(entry.averages?.kda));

      setText(row, "rate", percent(entry.winrate_pct));
      setWidth(field(row, "rateBar"), entry.winrate_pct);
      field(row, "rateBar")?.classList.add(winrateClass(entry.winrate_pct));
      field(row, "rate")?.classList.add(winrateClass(entry.winrate_pct));
      setText(row, "wilson", percent(entry.wilson_min_95_pct));
      setText(row, "sample", entry.games ?? "—");
      body.append(fragment);
    });
  }

  const summary = $("#ranking-summary");
  setText(summary, "entities", number(rows.length));
  setText(
    summary,
    "games",
    number(rows.reduce((sum, entry) => sum + (Number(entry.games) || 0), 0)),
  );
  setText(
    summary,
    "wins",
    number(rows.reduce((sum, entry) => sum + (Number(entry.wins) || 0), 0)),
  );
  setText(summary, "order", $("#ranking-sort").selectedOptions[0].textContent);
  fillDistribution($("#ranking-roles"), asArray(rankingData.roles));
}

async function leaderboards() {
  rankingData = (await load("leaderboards.json")) || {};
  ["players", "registered_players", "champions", "roles", "duos", "teams_of_five", "items"].forEach((key) => {
    rankingData[key] = asArray(rankingData[key]);
  });
  const aliases = new Set([
    ...asArray(rankingData.players).map((entry) => entry.alias),
    ...asArray(rankingData.duos).flatMap((entry) => asArray(entry.aliases)),
    ...asArray(rankingData.teams_of_five).flatMap((entry) => asArray(entry.aliases)),
  ].filter(Boolean));
  const profiles = await Promise.all([...aliases].map(async (alias) => {
    try {
      return [alias, await load("players/" + encodeURIComponent(alias) + ".json")];
    } catch {
      return [alias, null];
    }
  }));
  rankingProfiles = new Map(profiles.filter(([, profile]) => profile));
  renderRanking();
}

async function auditLogs() {
  if (TEST_MODE || sessionStorage.getItem("acca-audit-entry") !== "1") {
    location.replace("./index.html");
    return;
  }

  const list = $("#audit-list");
  const category = $("#audit-category");
  const search = $("#audit-search");
  const previous = $("#audit-previous");
  const next = $("#audit-next");
  const pageLabel = $("#audit-page");
  const count = $("#audit-count");
  const pageSize = 50;
  let offset = 0;
  let total = 0;
  let events = [];

  const render = () => {
    const query = search.value.trim().toLocaleLowerCase("es");
    const visible = events.filter((event) => [
      event.summary,
      event.event_type,
      event.entity_id,
      event.actor_username,
      event.details ? JSON.stringify(event.details) : "",
    ].join(" ").toLocaleLowerCase("es").includes(query));

    list.replaceChildren();
    if (!visible.length) {
      const empty = document.createElement("p");
      empty.className = "empty-inline";
      empty.textContent = t(query ? "audit.noSearch" : "audit.empty");
      list.append(empty);
    } else {
      visible.forEach((event) => {
        const fragment = cloneTemplate("tpl-audit-row");
        const row = fragment.firstElementChild;
        const timestamp = field(row, "timestamp");
        const occurredAt = new Date(event.occurred_at);
        timestamp.textContent = Number.isNaN(occurredAt.getTime())
          ? "—"
          : occurredAt.toLocaleString("es-UY", { dateStyle: "medium", timeStyle: "short" });
        if (!Number.isNaN(occurredAt.getTime())) timestamp.dateTime = occurredAt.toISOString();
        setText(row, "category", t(event.category === "jugadores" ? "audit.players" : event.category === "partidas" ? "audit.matches" : "audit.system"));
        setText(row, "event", event.event_type);
        setText(row, "summary", event.summary);
        setText(row, "actor", event.actor_username || event.actor_discord_id || "—");
        setText(row, "entity", [event.entity_type, event.entity_id].filter(Boolean).join(" · ") || "—");
        setText(row, "source", event.source === "historical_backfill" ? t("audit.historical") : t("audit.live"));
        setText(row, "details", JSON.stringify(event.details || {}, null, 2));
        applyTranslations(row);
        list.append(fragment);
      });
    }

    count.textContent = number(total);
    const page = Math.floor(offset / pageSize) + 1;
    const pages = Math.max(1, Math.ceil(total / pageSize));
    pageLabel.textContent = t("audit.page") + " " + page + " " + t("audit.of") + " " + pages;
    previous.disabled = offset === 0;
    next.disabled = offset + pageSize >= total;
  };

  const loadEvents = async () => {
    status("audit.loading");
    const params = new URLSearchParams({
      limit: String(pageSize),
      offset: String(offset),
    });
    if (category.value) params.set("category", category.value);
    const response = await fetch(
      "https://acca-discord-bot.lyanosongbo8.workers.dev/api/logs?" + params,
      { cache: "no-store" },
    );
    if (!response.ok) throw new Error("Audit logs HTTP " + response.status);
    const data = await response.json();
    events = asArray(data.events);
    total = Number(data.total) || 0;
    render();
    status("");
  };

  const reload = () => loadEvents().catch((error) => {
    console.error("ACCA audit logs:", error);
    status("audit.loadError");
  });

  category.addEventListener("change", () => {
    offset = 0;
    reload();
  });
  search.addEventListener("input", render);
  previous.addEventListener("click", () => {
    offset = Math.max(0, offset - pageSize);
    reload();
  });
  next.addEventListener("click", () => {
    if (offset + pageSize < total) {
      offset += pageSize;
      reload();
    }
  });
  $("#audit-refresh").addEventListener("click", reload);
  reload();
}

function enableTestMode() {
  if (!TEST_MODE) return;
  if (!$(".test-mode-banner")) {
    const banner = cloneTemplate("tpl-test-mode");
    const node = banner.firstElementChild;
    if (node) node.hidden = false;
    $(".page-shell")?.prepend(banner);
  }
  decorateInternalLinks();
}

function bindPageInteractions() {
  $("#overview-audit-link")?.addEventListener("click", () => {
    sessionStorage.setItem("acca-audit-entry", "1");
  });
  if (document.body.dataset.page === "logs") {
    $$("a[href]").forEach((link) => {
      link.addEventListener("click", () => {
        sessionStorage.removeItem("acca-audit-entry");
      });
    });
  }
  document.addEventListener("click", (event) => {
    const action = event.target.closest("[data-action]");
    if (action?.dataset.action === "champions") renderProfileTab("champions");
    if (action?.dataset.action === "history") renderProfileTab("history");
  });
  $$("[data-ranking]").forEach((button) => {
    button.addEventListener("click", () => {
      rankingTab = button.dataset.ranking;
      renderRanking();
    });
  });
  $("#ranking-sort")?.addEventListener("change", renderRanking);
  $("#directory-search")?.addEventListener("input", filterDirectory);
  $("#directory-role")?.addEventListener("change", filterDirectory);
  $("#match-search")?.addEventListener("input", filterMatches);
  $("#match-result")?.addEventListener("change", filterMatches);
  $("#match-role")?.addEventListener("change", filterMatches);
  $$("[data-tab]").forEach((button) => {
    button.addEventListener("click", () => {
      activeTab = button.dataset.tab;
      $$("[data-tab]").forEach((tab) => {
        const active = tab === button;
        tab.setAttribute("aria-selected", String(active));
        tab.classList.toggle("is-active", active);
      });
      if (activeProfile) renderProfileTab(activeTab);
    });
  });
  $("#player-directory-back")?.addEventListener("click", () => {
    activeProfile = null;
    activeProfileAlias = null;
    $("#player-profile-view").hidden = true;
    $("#player-directory-view").hidden = false;
    const url = new URL(location.href);
    url.searchParams.delete("jugador");
    url.searchParams.delete("player");
    url.hash = "";
    history.pushState({}, "", url);
    status("");
  });
  window.addEventListener("popstate", () => {
    if (document.body.dataset.page !== "players") return;
    const params = new URLSearchParams(location.search);
    const alias =
      params.get("jugador") || params.get("player") || decodeURIComponent(location.hash.slice(1));
    if (alias) selectPlayer(alias, false);
    else {
      $("#player-profile-view").hidden = true;
      $("#player-directory-view").hidden = false;
    }
  });
  $("#dashboard-search")?.addEventListener("input", () => {
    const page = document.body.dataset.page;
    if (page === "players") {
      $("#directory-search").value = $("#dashboard-search").value;
      filterDirectory();
    } else if (page === "matches") {
      $("#match-search").value = $("#dashboard-search").value;
      filterMatches();
    } else if (page === "leaderboards") {
      renderRanking();
    } else if (page === "logs") {
      $("#audit-search").value = $("#dashboard-search").value;
      $("#audit-search").dispatchEvent(new Event("input"));
    }
  });
  if (document.body.dataset.page === "leaderboards") renderRanking();
  if (document.body.dataset.page === "players") filterDirectory();
  if (document.body.dataset.page === "matches") filterMatches();
}

async function init() {
  applyTranslations();
  decorateInternalLinks();
  enableTestMode();
  bindPageInteractions();
  const page = document.body.dataset.page;
  if (page === "logs") {
    await auditLogs();
    return;
  }
  await loadDdragonVersions();
  if (page === "overview") await renderOverview();
  if (page === "players") await players();
  if (page === "matches") await matches();
  if (page === "leaderboards") await leaderboards();
}

init().catch((error) => {
  console.error("ACCA dashboard:", error);
  status("common.loadError");
});
