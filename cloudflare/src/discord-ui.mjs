const COLORS = {
  cyan: 0x00d4ff,
  blue: 0x176bff,
  green: 0x22c55e,
  amber: 0xf59e0b,
  red: 0xef4444,
  muted: 0x64748b
};
const DASHBOARD_URL = "https://acca-8k9.pages.dev/";
const SECTIONS = {
  overview: {
    title: "Ayuda",
    color: COLORS.cyan,
    description: [
      "Registrá jugadores, guardá partidas y consultá las estadísticas del grupo.",
      "",
      "**Comandos disponibles**",
      "1. `/jugador` — Vincular cuentas de Riot a un alias.",
      "2. `/jugador-desvincular` — Quitar una cuenta Riot de un alias.",
      "3. `/partida` — Registrar una partida.",
      "4. `/lista` — Consultar los jugadores registrados.",
      "5. `/perfil` — Ver el resumen de un jugador.",
      "",
      "-# Elegí una sección con los botones para conocer los detalles."
    ].join("\n"),
    dashboardUrl: DASHBOARD_URL,
    dashboardLabel: "Abrir dashboard"
  },
  players: {
    title: "Jugadores",
    description: [
      "Un perfil puede reunir varias cuentas de Riot.",
      "",
      "**Vincular una cuenta**",
      "* Ejecutá `/jugador` e indicá:",
      "  * **Alias:** nombre libre para identificar el perfil.",
      "  * **Riot ID:** cuenta de Riot, por ejemplo `Nombre#LAS`.",
      "  * **Discord (opcional):** ID, mención o nombre de usuario exacto del servidor.",
      "",
      "**Desvincular una cuenta**",
      "* Ejecutá `/jugador-desvincular` e indicá el alias y el Riot ID que querés quitar.",
      "* Solo se elimina esa relación; el perfil y sus otras cuentas permanecen.",
      "",
      "**Elegir un alias**",
      "-# Puede ser un apodo; no tiene que coincidir con el Riot ID.",
      "",
      "**Consultar jugadores**",
      "Usá `/lista` para ver los perfiles registrados y abrir cada uno.",
      "-# Un mismo alias puede tener varias cuentas vinculadas."
    ].join("\n"),
    color: COLORS.blue,
    dashboardUrl: DASHBOARD_URL + "players.html",
    dashboardLabel: "Ver jugadores y perfiles"
  },
  matches: {
    title: "Partidas",
    description: [
      "Registrá partidas con su ID de Riot.",
      "",
      "**Enviar el ID**",
      "1. Ejecutá `/partida`.",
      "2. Pegá el ID en cualquiera de estos formatos:",
      "```text",
      "LA2_1638964338",
      "1638964338",
      "```",
      "",
      "**Cuándo cuenta para ACCA**",
      "* Deben identificarse **cinco jugadores ACCA distintos** en el mismo equipo.",
      "  * Cada jugador debe estar vinculado a una cuenta sin ambigüedades.",
      "",
      "**Estados de una partida**",
      "* **Pendiente:** falta resolver algún jugador o cuenta.",
      "* **Archivada:** cumple los requisitos y se incluye en los datos oficiales.",
      "",
      "**Volver a comprobar**",
      "Podés ejecutar `/partida` otra vez para solicitar una revisión.",
      "-# Reenviar el mismo ID no duplica la partida."
    ].join("\n"),
    color: COLORS.green,
    dashboardUrl: DASHBOARD_URL + "matches.html",
    dashboardLabel: "Explorar partidas"
  },
  statistics: {
    title: "Estadísticas",
    description: [
      "Se calculan a partir de las partidas archivadas que cumplen los requisitos de ACCA.",
      "",
      "**Por jugador**",
      "* **Rendimiento:** partidas, victorias, derrotas, winrate y KDA.",
      "* **Especialización:** campeones y roles más utilizados.",
      "",
      "**Por partida**",
      "* Economía, daño, visión y participación en asesinatos.",
      "* Objetos, compras, eventos y builds.",
      "",
      "**En equipo**",
      "* **Dúos y equipos de cinco:** rendimiento compartido y comparativas.",
      "",
      "__[Ver estadísticas y rankings](https://acca-8k9.pages.dev/leaderboards.html)__",
      "-# Los valores dependen de la cantidad de partidas disponibles."
    ].join("\n"),
    color: COLORS.cyan,
    dashboardUrl: DASHBOARD_URL + "leaderboards.html",
    dashboardLabel: "Ver estadísticas y rankings"
  }
};
const SECTION_LABELS = [
  ["players", "Jugadores", "👥"],
  ["matches", "Partidas", "⚔️"],
  ["statistics", "Estadísticas", "📊"]
];
function button(label, customId, style = 2, emoji = null) {
  return { type: 2, style, label, custom_id: customId, ...(emoji ? { emoji: { name: emoji } } : {}) };
}
function linkButton(label, url, emoji = "↗️") {
  return { type: 2, style: 5, label, url, emoji: { name: emoji } };
}
function navRows(active = "overview") {
  return [
    { type: 1, components: [
      button("Inicio", "acca:home", active === "overview" ? 1 : 2, "🏠"),
      ...SECTION_LABELS.map(([key, label, emoji]) => button(label, "acca:help:" + key, active === key ? 1 : 2, emoji))
    ] },
    { type: 1, components: [linkButton("Abrir dashboard", (SECTIONS[active] || SECTIONS.overview).dashboardUrl)] }
  ];
}
function embed(section) {
  const selected = SECTIONS[section] || SECTIONS.overview;
  return [{
    color: selected.color,
    title: selected.title,
    description: selected.description
  }];
}
function dashboardData() {
  return helpData("overview");
}
function helpData(section = "overview") {
  const selected = SECTIONS[section] || SECTIONS.overview;
  return {
    embeds: embed(section),
    components: navRows(section),
    allowed_mentions: { parse: [] }
  };
}
export function createPlayerListResponse(players) {
  if (!players.length) {
    return { type: 4, data: {
      embeds: [{
        color: COLORS.muted,
        title: "Directorio de jugadores",
        description: [
          "Todavía no hay jugadores vinculados.",
          "",
          "-# Usá /jugador para registrar el primero."
        ].join("\n")
      }],
      flags: 64,
      allowed_mentions: { parse: [] }
    } };
  }

  const embeds = [];
  const pageSize = 20;
  const pageCount = Math.ceil(players.length / pageSize);

  for (let offset = 0; offset < players.length; offset += pageSize) {
    const page = Math.floor(offset / pageSize) + 1;
    const pagePlayers = players.slice(offset, offset + pageSize);
    const profileBlocks = pagePlayers.map(player => {
      const profileUrl = "https://acca-8k9.pages.dev/players.html?jugador=" + encodeURIComponent(player.alias);
      const discord = player.discordUserId ? " · <@" + player.discordUserId + ">" : "";
      const accounts = player.ids.length
        ? player.ids.map(id => "* `" + id + "`").join("\n")
        : "-# Sin cuentas vinculadas.";

      return ["[" + player.alias + "](" + profileUrl + ")" + discord, accounts].join("\n");
    });

    embeds.push({
      color: COLORS.blue,
      title: "Directorio de jugadores",
      description: [
        "**" + players.length + " jugadores registrados**",
        "",
        profileBlocks.join("\n\n"),
        ...(pageCount > 1 ? ["", "-# Página " + page + " de " + pageCount + "."] : [])
      ].join("\n")
    });
  }

  return { type: 4, data: { embeds, flags: 64, allowed_mentions: { parse: [] } } };
}
export function createOperationEmbed({ title, status, description, detail = "", color = COLORS.cyan }) {
  return {
    color,
    title,
    description: [
      "**" + status + "**",
      description,
      ...(detail ? ["", "**Detalles**", detail] : [])
    ].join("\n")
  };
}
export function createFollowupPayload({ title, status, description, detail = "", color = COLORS.cyan, ephemeral = false }) {
  return {
    embeds: [createOperationEmbed({ title, status, description, detail, color })],
    ...(ephemeral ? { flags: 64 } : {}),
    allowed_mentions: { parse: [] }
  };
}
export function createOperationResponse({ title, status, description, detail = "", color = COLORS.cyan, linkUrl = "", linkLabel = "Abrir perfil" }) {
  return { type: 4, data: {
    embeds: [createOperationEmbed({ title, status, description, detail, color })],
    ...(linkUrl ? { components: [{ type: 1, components: [linkButton(linkLabel, linkUrl, "👤")] }] } : {}),
    flags: 64,
    allowed_mentions: { parse: [] }
  } };
}
export function createErrorResponse(description, detail = "") {
  return createOperationResponse({
    title: "No se pudo completar la operación",
    status: "ERROR",
    description,
    detail,
    color: COLORS.red
  });
}
export const ACCA_COMMANDS = [
  { name: "ayuda", description: "Ver la ayuda de ACCA", integration_types: [0], contexts: [0] },
  { name: "partida", description: "Registrar una partida de League of Legends", integration_types: [0], contexts: [0], options: [
    { name: "id", description: "ID de Riot: LA2_1234567890 o 1234567890", type: 3, required: true },
    { name: "tipo", description: "Categoría de la partida", type: 3, required: false, choices: [
      { name: "Flex (oficial)", value: "flex" },
      { name: "Scrim", value: "scrim" },
      { name: "Torneo", value: "tournament" }
    ] }
  ] },
  { name: "partida-control", description: "Activar o excluir una partida de las estadísticas", integration_types: [0], contexts: [0], options: [
    { name: "id", description: "ID de Riot: LA2_1234567890 o 1234567890", type: 3, required: true },
    { name: "estado", description: "Activar o desactivar su contabilización", type: 3, required: true, choices: [
      { name: "Activar", value: "activar" },
      { name: "Desactivar", value: "desactivar" }
    ] }
  ] },
  { name: "jugador", description: "Vincular una cuenta de Riot a un alias", integration_types: [0], contexts: [0], options: [
    { name: "alias", description: "Alias libre (cualquier texto); no tiene que coincidir con Riot ID", type: 3, required: true },
    { name: "riot_id", description: "Riot ID de la cuenta, por ejemplo Nombre#LAS", type: 3, required: true },
    { name: "discord", description: "ID, mención o nombre de usuario de Discord (opcional)", type: 3, required: false }
  ] },
  { name: "jugador-desvincular", description: "Desvincular una cuenta Riot de un alias", integration_types: [0], contexts: [0], options: [
    { name: "alias", description: "Alias ACCA al que está vinculada la cuenta", type: 3, required: true },
    { name: "riot_id", description: "Riot ID de la cuenta que querés quitar, por ejemplo Nombre#LAS", type: 3, required: true }
  ] },
  { name: "lista", description: "Ver los jugadores y sus cuentas registradas", integration_types: [0], contexts: [0] },
  { name: "perfil", description: "Ver el resumen de un jugador", integration_types: [0], contexts: [0], options: [
    { name: "alias", description: "Alias del jugador", type: 3, required: false },
    { name: "test", description: "Usar los datos de prueba", type: 5, required: false }
  ] }
];
export function createDashboardResponse() {
  return { type: 4, data: dashboardData() };
}
export function createHelpResponse() {
  return { type: 4, data: helpData() };
}
export function handleNavigationInteraction(interaction) {
  if (interaction.type !== 3) return null;
  const customId = interaction.data?.custom_id || "";
  const userId = interaction.member?.user?.id || interaction.user?.id;
  const ownerId = interaction.message?.interaction_metadata?.user?.id || interaction.message?.interaction?.user?.id;
  if (ownerId && userId !== ownerId) {
    return { type: 4, data: {
      content: "Este panel pertenece a otra persona. Ejecutá /ayuda para abrir tu propio panel.",
      flags: 64,
      allowed_mentions: { parse: [] }
    } };
  }
  if (customId === "acca:home") return { type: 7, data: dashboardData() };
  const match = customId.match(/^acca:help:(overview|players|matches|statistics)$/);
  if (!match) return null;
  return { type: 7, data: helpData(match[1]) };
}
