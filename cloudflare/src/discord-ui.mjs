const COLORS = {
  cyan: 0x00d4ff,
  blue: 0x176bff,
  green: 0x22c55e,
  amber: 0xf59e0b,
  red: 0xef4444,
  muted: 0x64748b
};
const FOOTER = "ACCA";
const BRAND = "ACCA";
const BRAND_LOGO_URL = "";
const DASHBOARD_URL = "https://acca-8k9.pages.dev/";
const SECTIONS = {
  overview: {
    title: "Ayuda de ACCA",
    color: COLORS.cyan,
    description: [
      "Registrá jugadores, guardá partidas y consultá las estadísticas del grupo.",
      "",
      "**Comandos**",
      "- `/jugador`: vincular cuentas de Riot a un alias.",
      "- `/partida`: registrar una partida.",
      "- `/lista`: consultar los jugadores registrados.",
      "- `/perfil`: ver el resumen de un jugador.",
      "",
      "Elegí una sección con los botones para ver cómo funciona."
    ].join("\n"),
    dashboardUrl: DASHBOARD_URL,
    dashboardLabel: "Abrir dashboard"
  },
  players: {
    title: "Jugadores",
    description: [
      "Un mismo perfil puede reunir varias cuentas de Riot.",
      "",
      "### Vincular una cuenta",
      "- Usá `/jugador` con un alias y el Riot ID (`Nombre#LAS`). Si el alias ya existe, la cuenta se agrega a ese perfil.",
      "",
      "### Elegir un alias",
      "- Es una etiqueta libre: puede ser un apodo y no tiene que coincidir con el Riot ID.",
      "",
      "### Consultar jugadores",
      "- Usá `/lista` para ver los perfiles registrados. Cada alias permite abrir su perfil."
    ].join("\\n"),
    color: COLORS.blue,
    dashboardUrl: DASHBOARD_URL + "players.html",
    dashboardLabel: "Ver jugadores y perfiles"
  },
  matches: {
    title: "Partidas",
    description: [
      "Registrá una partida con su ID de Riot. Los datos se guardan, pero solo cuentan para ACCA cuando se cumplen los requisitos.",
      "",
      "### Enviar el ID",
      "- Podés usar cualquiera de estos formatos:",
      "- Completo: `LA2_1638964338`",
      "- Solo número: `1638964338` (se interpreta como LA2)",
      "",
      "### Cuándo cuenta para ACCA",
      "- Deben identificarse **cinco jugadores ACCA distintos** en el mismo equipo de Riot.",
      "",
      "### Estados",
      "- **Pendiente:** todavía falta resolver algún jugador o cuenta.",
      "- **Archivada:** cumple los requisitos y queda incluida en los datos oficiales.",
      "",
      "### Volver a comprobar",
      "- Las partidas pendientes se revisan automáticamente. También podés ejecutar `/partida` otra vez para solicitar una revisión.",
      "",
      "-# No se duplican partidas al volver a enviar el mismo ID."
    ].join("\\n"),
    color: COLORS.green,
    dashboardUrl: DASHBOARD_URL + "matches.html",
    dashboardLabel: "Explorar partidas"
  },
  statistics: {
    title: "Estadísticas",
    description: [
      "Las estadísticas se calculan con las partidas archivadas que cumplen los requisitos de ACCA.",
      "",
      "### Por jugador",
      "- Partidas, victorias, derrotas, winrate y KDA.",
      "- Evolución y desglose por campeón y rol.",
      "",
      "### En cada partida",
      "- Economía, daño, visión y participación en asesinatos.",
      "- Objetos, compras, eventos y builds.",
      "",
      "### En equipo",
      "- Dúos y equipos de cinco.",
      "- Rendimiento compartido y comparativas.",
      "",
      "**[Ver estadísticas](https://acca-8k9.pages.dev/leaderboards.html)**",
      "-# Los valores dependen de la muestra de partidas disponible."
    ].join("\\n"),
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
function brandAuthor() {
  return {
    name: BRAND,
    ...(BRAND_LOGO_URL ? { icon_url: BRAND_LOGO_URL } : {})
  };
}
function embed(section) {
  const selected = SECTIONS[section] || SECTIONS.overview;
  return [{
    color: selected.color,
    author: brandAuthor(),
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
        author: brandAuthor(),
        title: "Directorio de jugadores",
        description: "**SIN REGISTROS**\nTodavía no hay jugadores vinculados a ACCA.",
        footer: { text: FOOTER }
      }],
      flags: 64,
      allowed_mentions: { parse: [] }
    } };
  }
  const fields = players.map((player, index) => ({
    name: String(index + 1).padStart(2, "0") + "  /  " + player.alias,
    value: [
      player.ids.length ? player.ids.map(id => "`" + id + "`").join("\n") : "_Sin Riot ID vinculado_",
      "[Ver perfil](https://acca-8k9.pages.dev/players.html?jugador=" + encodeURIComponent(player.alias) + ")"
    ].join("\n"),
    inline: true
  }));
  const embeds = [];
  for (let offset = 0; offset < fields.length; offset += 20) {
    embeds.push({
      color: COLORS.blue,
      author: brandAuthor(),
      title: "Directorio de jugadores",
      description: "**" + players.length + " JUGADORES REGISTRADOS**  ·  CUENTAS VINCULADAS",
      fields: fields.slice(offset, offset + 20),
      footer: { text: FOOTER + "  •  " + (Math.floor(offset / 20) + 1) + "/" + Math.ceil(fields.length / 20) }
    });
  }
  return { type: 4, data: { embeds, flags: 64, allowed_mentions: { parse: [] } } };
}
export function createOperationResponse({ title, status, description, detail = "", color = COLORS.cyan, linkUrl = "", linkLabel = "Abrir perfil" }) {
  return { type: 4, data: {
    embeds: [{
      color,
      author: brandAuthor(),
      title,
      description: "**" + status + "**\n" + description + (detail ? "\n\n" + detail : ""),
      footer: { text: FOOTER }
    }],
    ...(linkUrl ? { components: [{ type: 1, components: [linkButton(linkLabel, linkUrl, "👤")] }] } : {}),
    flags: 64,
    allowed_mentions: { parse: [] }
  } };
}
export const ACCA_COMMANDS = [
  { name: "ayuda", description: "Ver la ayuda de ACCA", integration_types: [0], contexts: [0] },
  { name: "partida", description: "Registrar una partida de League of Legends", integration_types: [0], contexts: [0], options: [
    { name: "id", description: "ID de Riot: LA2_1234567890 o 1234567890", type: 3, required: true }
  ] },
  { name: "jugador", description: "Vincular una cuenta de Riot a un alias", integration_types: [0], contexts: [0], options: [
    { name: "alias", description: "Alias libre (cualquier texto); no tiene que coincidir con Riot ID", type: 3, required: true },
    { name: "riot_id", description: "Riot ID de la cuenta, por ejemplo Nombre#LAS", type: 3, required: true }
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
