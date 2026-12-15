const COLORS = {
  cyan: 0x00d4ff,
  blue: 0x176bff,
  green: 0x22c55e,
  amber: 0xf59e0b,
  red: 0xef4444,
  muted: 0x64748b
};
const FOOTER = "ACCA  /  LEAGUE OF LEGENDS ANALYTICS";
const BRAND = "ACCA  •  COMPETITIVE HUB";
const BRAND_LOGO_URL = "";
const DASHBOARD_URL = "https://acca-8k9.pages.dev/";
const SECTIONS = {
  overview: {
    eyebrow: "GUÍA RÁPIDA",
    title: "Ayuda de ACCA",
    description: "Todo lo que necesitás para registrar jugadores, guardar partidas y consultar las estadísticas del grupo.",
    color: COLORS.cyan,
    fields: [
      { name: "01  /  JUGADORES", value: "Registrá una cuenta con `/jugador` y consultá todas las cuentas vinculadas con `/lista`. Cada alias abre directamente el perfil del jugador.", inline: false },
      { name: "02  /  PARTIDAS", value: "Usá `/partida` con el ID de Riot. Podés pegarlo completo (`LA2_1234567890`) o ingresar solo el número (`1234567890`).", inline: false },
      { name: "03  /  ESTADÍSTICAS", value: "Consultá el rendimiento individual y grupal, campeones, roles, compañeros, objetos y builds en el dashboard.", inline: false },
      { name: "ACCESO AL DASHBOARD", value: "Los perfiles y las estadísticas se pueden abrir desde los enlaces de cada sección o desde el botón de abajo.", inline: false }
    ],
    dashboardUrl: DASHBOARD_URL,
    dashboardLabel: "Abrir dashboard"
  },
  players: {
    eyebrow: "GUÍA  /  JUGADORES",
    title: "Jugadores",
    description: "Cada jugador se identifica con un alias y puede tener varias cuentas de Riot vinculadas.",
    color: COLORS.blue,
    fields: [
      { name: "REGISTRAR O VINCULAR UNA CUENTA", value: "Usá `/jugador` e ingresá el alias y el Riot ID. Si el alias ya existe, la cuenta se agrega al mismo perfil.", inline: false },
      { name: "ALIAS", value: "Es solo una etiqueta para diferenciar jugadores dentro de ACCA. No tiene ningún significado especial: puede ser cualquier texto, apodo o palabra. No tiene que ser tu nombre real ni coincidir con tu Riot ID. Usá el mismo alias para agrupar las cuentas de una misma persona.", inline: false },
      { name: "RIOT ID", value: "Ingresá el Riot ID real de la cuenta, con el nombre y la etiqueta separados por `#`. Ejemplo: `Nombre#LAS`. Se valida con Riot.", inline: false },
      { name: "CONSULTAR PERFILES", value: "Con `/lista` ves todos los jugadores registrados. Tocá un alias para abrir su perfil directamente.", inline: false }
    ],
    dashboardUrl: DASHBOARD_URL + "players.html",
    dashboardLabel: "Ver jugadores y perfiles"
  },
  matches: {
    eyebrow: "GUÍA  /  PARTIDAS",
    title: "Partidas",
    description: "Registrá partidas oficiales para archivarlas y, cuando cumplan los requisitos, incluirlas en las estadísticas.",
    color: COLORS.green,
    fields: [
      { name: "REGISTRAR", value: "Usá `/partida` con el ID completo (`LA2_1638964338`) o solo el número (`1638964338`). Si ingresás solo el número, se toma la región LA2.", inline: false },
      { name: "VALIDACIÓN", value: "Para que una partida cuente en ACCA deben identificarse cinco jugadores registrados, distintos y del mismo equipo.", inline: false },
      { name: "ESTADOS", value: "**Pendiente:** todavía falta resolver algún jugador del equipo.\n**Archivada:** cumple los requisitos y queda incluida en los datos oficiales.", inline: false },
      { name: "VOLVER A COMPROBAR", value: "Las partidas pendientes se revisan automáticamente. También podés ejecutar `/partida` otra vez para solicitar una revisión.", inline: false }
    ],
    dashboardUrl: DASHBOARD_URL + "matches.html",
    dashboardLabel: "Explorar partidas"
  },
  statistics: {
    eyebrow: "GUÍA  /  ESTADÍSTICAS",
    title: "Estadísticas",
    description: "Las estadísticas se calculan a partir de las partidas oficiales registradas en ACCA.",
    color: COLORS.cyan,
    fields: [
      { name: "RENDIMIENTO", value: "Partidas jugadas, victorias, derrotas, winrate, KDA y evolución.", inline: false },
      { name: "JUGADORES", value: "Desglose por campeón y rol, economía, daño, visión y participación en asesinatos.", inline: false },
      { name: "EQUIPOS Y COMPAÑEROS", value: "Dúos, equipos de cinco, enfrentamientos y rendimiento compartido.", inline: false },
      { name: "CAMPEONES Y BUILDS", value: "Objetos, compras, eventos y builds utilizadas durante las partidas.", inline: false }
    ],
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
  return {
    color: selected.color,
    author: brandAuthor(),
    title: selected.title,
    description: "**" + selected.eyebrow + "**\n" + selected.description,
    fields: selected.fields,
    footer: { text: FOOTER }
  };
}
function dashboardData() {
  return helpData("overview");
}
function helpData(section = "overview") {
  const selected = SECTIONS[section] || SECTIONS.overview;
  return {
    embeds: [embed(section)],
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
    name: String(index + 1).padStart(2, "0") + "  /  [" + player.alias + "](" + "https://acca-8k9.pages.dev/players.html?jugador=" + encodeURIComponent(player.alias) + ")",
    value: player.ids.length ? player.ids.map(id => "`" + id + "`").join("\n") : "_Sin Riot ID vinculado_",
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
  { name: "ayuda", description: "Consultar la guía interactiva de ACCA", integration_types: [0], contexts: [0] },
  { name: "partida", description: "Archivar una partida oficial de ACCA", integration_types: [0], contexts: [0], options: [
    { name: "id", description: "ID de Riot (LA2_1234567890 o 1234567890)", type: 3, required: true }
  ] },
  { name: "jugador", description: "Vincular una cuenta Riot usando una etiqueta libre para identificar al jugador", integration_types: [0], contexts: [0], options: [
    { name: "alias", description: "Etiqueta libre para diferenciarlo en ACCA; puede ser cualquier texto y no tiene que coincidir con Riot.", type: 3, required: true },
    { name: "riot_id", description: "Riot ID real de la cuenta, con nombre y etiqueta separados por #: Nombre#LAS.", type: 3, required: true }
  ] },
  { name: "lista", description: "Ver el directorio de jugadores ACCA", integration_types: [0], contexts: [0] },
  { name: "perfil", description: "Generar una imagen resumen del perfil ACCA", integration_types: [0], contexts: [0], options: [
    { name: "alias", description: "Alias del jugador (en modo prueba se usa Bukai_)", type: 3, required: false },
    { name: "test", description: "Usar datos aislados de prueba (Bukai_)", type: 5, required: false }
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
      content: "Este panel pertenece a otra persona. Ejecutá /acca o /ayuda para abrir tu propio panel.",
      flags: 64,
      allowed_mentions: { parse: [] }
    } };
  }
  if (customId === "acca:home") return { type: 7, data: dashboardData() };
  const match = customId.match(/^acca:help:(overview|players|matches|statistics|administration)$/);
  if (!match) return null;
  return { type: 7, data: helpData(match[1]) };
}
