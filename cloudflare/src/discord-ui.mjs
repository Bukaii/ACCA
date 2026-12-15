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
    eyebrow: "CENTRO DE CONTROL",
    title: "ACCA · Panel principal",
    description: "Tu centro de operaciones para el registro y seguimiento competitivo del grupo.",
    color: COLORS.cyan,
    fields: [
      { name: "01  /  JUGADORES", value: "Consultá los alias y las cuentas Riot vinculadas.\n`/lista` · Directorio del grupo", inline: true },
      { name: "02  /  PARTIDAS", value: "Archivá partidas y consultá su estado de procesamiento.\n`/partida` · Registro oficial", inline: true },
      { name: "03  /  ESTADÍSTICAS", value: "Explorá rendimiento, campeones, roles y builds en el dashboard ACCA.", inline: true }
    ],
    dashboardUrl: DASHBOARD_URL,
    dashboardLabel: "Abrir dashboard"
  },
  players: {
    eyebrow: "DIRECTORIO  /  01",
    title: "Jugadores",
    description: "El alias es una etiqueta libre para distinguir a cada jugador dentro de ACCA. No tiene importancia especial: puede ser cualquier texto, no tiene que ser tu nombre real ni parecerse a tu Riot ID. Usá el mismo alias para agrupar todas tus cuentas.",
    color: COLORS.blue,
    fields: [
      { name: "CONSULTAR DIRECTORIO", value: "`/lista`\nLista los alias registrados y todos sus Riot ID vinculados.", inline: true },
      { name: "REGISTRAR O VINCULAR", value: "`/jugador`\nEl alias es una etiqueta libre para identificar al jugador dentro de ACCA. No tiene que ser tu nombre real ni coincidir con Riot; reutilizalo para vincular varias cuentas al mismo perfil.", inline: true },
      { name: "RIOT ID", value: "Ingresá el Riot ID exacto de la cuenta, incluyendo el nombre y la etiqueta separados por `#`. Ejemplo: `Nombre#LAS`. ACCA lo valida directamente con Riot.", inline: false },
      { name: "PERFILES Y RENDIMIENTO", value: "El dashboard reúne historial, campeones, roles, objetos, compañeros y evolución individual. Los perfiles sin partidas oficiales también aparecen en el directorio.", inline: false }
    ],
    dashboardUrl: DASHBOARD_URL + "players.html",
    dashboardLabel: "Ver jugadores y perfiles"
  },
  matches: {
    eyebrow: "REGISTRO  /  02",
    title: "Partidas",
    description: "Registro y archivo de partidas oficiales. El Worker conserva los datos originales de Riot en Supabase y valida el roster antes de habilitar las estadísticas.",
    color: COLORS.green,
    fields: [
      { name: "REGISTRAR PARTIDA", value: "`/partida id: LA2_1638964338` o `/partida id: 1638964338`\nSe acepta el ID completo de Riot o solo el número; si no indicás región, se interpreta como LA2.", inline: true },
      { name: "ARCHIVO ORIGINAL", value: "Se conservan los datos de partida y timeline comprimidos, junto con sus hashes de integridad.", inline: true },
      { name: "VALIDACIÓN OFICIAL", value: "Se requieren cinco jugadores ACCA distintos identificados sin ambigüedad en el mismo equipo. Solo las partidas elegibles entran en las estadísticas.", inline: false },
      { name: "ESTADOS Y REINTENTOS", value: "**Pendiente:** falta resolver el roster.\n**Archivada:** validación completada.\nLas pendientes se vuelven a comprobar automáticamente cada cinco minutos; repetir `/partida` solicita una revisión inmediata.", inline: false }
    ],
    dashboardUrl: DASHBOARD_URL + "matches.html",
    dashboardLabel: "Explorar partidas"
  },
  statistics: {
    eyebrow: "ANÁLISIS  /  03",
    title: "Estadísticas",
    description: "Rendimiento individual y grupal calculado exclusivamente a partir de partidas oficiales elegibles. Supabase es la fuente canónica; el dashboard es la superficie de consulta.",
    color: COLORS.cyan,
    fields: [
      { name: "RENDIMIENTO", value: "Partidas, victorias, derrotas, winrate, KDA y límite inferior de Wilson al 95 %.", inline: true },
      { name: "JUGADORES", value: "Evolución, rendimiento por campeón y rol, economía, daño, visión y participación en asesinatos.", inline: true },
      { name: "COMPOSICIÓN", value: "Dúos, equipos de cinco, campeones, roles, objetos, eventos, compras y builds.", inline: true },
      { name: "CRITERIO DE DATOS", value: "Las partidas pendientes y los remakes no se mezclan con los resultados oficiales. Los porcentajes se muestran junto al tamaño de muestra.", inline: false }
    ],
    dashboardUrl: DASHBOARD_URL + "leaderboards.html",
    dashboardLabel: "Ver estadísticas y rankings"
  },
  administration: {
    eyebrow: "SISTEMA  /  04",
    title: "Administración",
    description: "Uso público del bot y arquitectura del servicio.",
    color: COLORS.muted,
    fields: [
      { name: "ACCESO", value: "Todos los miembros pueden utilizar los comandos en los servidores donde esté instalado ACCA.", inline: true },
      { name: "COMANDOS", value: "`/partida`, `/jugador`, `/lista`, `/perfil`, `/acca` y `/ayuda` están disponibles para todos.", inline: true },
      { name: "INFRAESTRUCTURA", value: "Cloudflare Worker procesa las interacciones. Supabase conserva los datos canónicos. Las credenciales nunca se publican en Discord.", inline: false }
    ],
    dashboardUrl: DASHBOARD_URL,
    dashboardLabel: "Abrir dashboard"
  }
};
const SECTION_LABELS = [
  ["players", "Jugadores", "👥"],
  ["matches", "Partidas", "⚔️"],
  ["statistics", "Estadísticas", "📊"],
  ["administration", "Sistema", "⚙️"]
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
      ...SECTION_LABELS.slice(0, 2).map(([key, label, emoji]) => button(label, "acca:help:" + key, active === key ? 1 : 2, emoji)),
      button("Estadísticas", "acca:help:statistics", active === "statistics" ? 1 : 2, "📊")
    ] },
    { type: 1, components: [
      button("Sistema", "acca:help:administration", active === "administration" ? 1 : 2, "⚙️"),
      button("Ayuda", "acca:help:overview", 2, "❔")
    ] }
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
  return {
    embeds: [embed("overview")],
    components: [
      { type: 1, components: [
        button("Jugadores", "acca:help:players", 1, "👥"),
        button("Partidas", "acca:help:matches", 2, "⚔️"),
        button("Estadísticas", "acca:help:statistics", 2, "📊")
      ] },
      { type: 1, components: [
        button("Guía y comandos", "acca:help:overview", 2, "📖"),
        button("Administración", "acca:help:administration", 2, "⚙️"),
        linkButton("Dashboard web", DASHBOARD_URL)
      ] }
    ],
    allowed_mentions: { parse: [] }
  };
}
function helpData(section = "overview") {
  const selected = SECTIONS[section] || SECTIONS.overview;
  return {
    embeds: [embed(section)],
    components: [
      ...navRows(section),
      { type: 1, components: [linkButton(selected.dashboardLabel, selected.dashboardUrl)] }
    ],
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
  { name: "acca", description: "Abrir el centro de control de ACCA", integration_types: [0], contexts: [0] },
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
