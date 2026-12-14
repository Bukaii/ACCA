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
    ]
  },
  players: {
    eyebrow: "DIRECTORIO  /  01",
    title: "Jugadores",
    description: "Identidades del grupo y cuentas de Riot asociadas. Cada alias puede tener más de una cuenta.",
    color: COLORS.blue,
    fields: [
      { name: "CONSULTAR", value: "`/lista`\nAbrir el directorio de jugadores y sus Riot IDs.", inline: true },
      { name: "VINCULAR", value: "`/jugador alias riot_id`\nAsociar una cuenta a un alias existente o crear uno nuevo.", inline: true },
      { name: "FORMATO RIOT", value: "`Nombre#TAG`\nLa cuenta se valida contra la API oficial de Riot.", inline: false }
    ]
  },
  matches: {
    eyebrow: "REGISTRO  /  02",
    title: "Partidas",
    description: "Ingreso y archivo de partidas oficiales. El Worker conserva los payloads originales en Supabase.",
    color: COLORS.green,
    fields: [
      { name: "REGISTRAR", value: "`/partida id: LA2_...`\nTambién acepta el ID numérico de LA2.", inline: true },
      { name: "ARCHIVO", value: "Partida y timeline originales, comprimidos y verificados.", inline: true },
      { name: "VALIDACIÓN ACCA", value: "Se exige identificar cinco jugadores ACCA distintos en el mismo equipo. Si faltan, queda pendiente y se reintenta.", inline: false }
    ]
  },
  statistics: {
    eyebrow: "ANÁLISIS  /  03",
    title: "Estadísticas",
    description: "Una única fuente de verdad: las estadísticas oficiales se calculan desde los datos elegibles archivados en Supabase.",
    color: COLORS.cyan,
    fields: [
      { name: "RENDIMIENTO", value: "KDA, winrate, roles y evolución individual y grupal.", inline: true },
      { name: "ANÁLISIS", value: "Campeones, dúos, equipos, objetos, eventos y builds.", inline: true },
      { name: "DASHBOARD", value: "La web ACCA sigue siendo la superficie completa de exploración. El bot no inventa ni duplica métricas.", inline: false }
    ]
  },
  administration: {
    eyebrow: "SISTEMA  /  04",
    title: "Administración",
    description: "Operaciones protegidas y arquitectura del servicio.",
    color: COLORS.muted,
    fields: [
      { name: "ACCESO", value: "Los comandos operativos requieren administrador o uno de los roles autorizados en Cloudflare.", inline: true },
      { name: "COMANDOS", value: "`/partida`, `/jugador` y `/lista` mantienen sus permisos actuales.", inline: true },
      { name: "INFRAESTRUCTURA", value: "Cloudflare Worker procesa las interacciones. Supabase conserva los datos canónicos. Las credenciales nunca se publican en Discord.", inline: false }
    ]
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
function navRows(active = "overview") {
  return [
    { type: 1, components: [
      button("Inicio", "acca:home", active === "overview" ? 1 : 2, "⌂"),
      ...SECTION_LABELS.slice(0, 2).map(([key, label, emoji]) => button(label, "acca:help:" + key, active === key ? 1 : 2, emoji)),
      button("Estadísticas", "acca:help:statistics", active === "statistics" ? 1 : 2, "📊")
    ] },
    { type: 1, components: [
      button("Sistema", "acca:help:administration", active === "administration" ? 1 : 2, "⚙️"),
      button("Ayuda", "acca:help:overview", 2, "❔")
    ] }
  ];
}
function embed(section) {
  const selected = SECTIONS[section] || SECTIONS.overview;
  return {
    color: selected.color,
    author: { name: BRAND },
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
        button("Guía y comandos", "acca:help:overview", 2, "⌘"),
        button("Administración", "acca:help:administration", 2, "⚙️")
      ] }
    ],
    allowed_mentions: { parse: [] }
  };
}
function helpData(section = "overview") {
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
        author: { name: BRAND },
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
    value: player.ids.length ? player.ids.map(id => "`" + id + "`").join("\n") : "_Sin Riot ID vinculado_",
    inline: true
  }));
  const embeds = [];
  for (let offset = 0; offset < fields.length; offset += 20) {
    embeds.push({
      color: COLORS.blue,
      author: { name: BRAND },
      title: "Directorio de jugadores",
      description: "**" + players.length + " JUGADORES REGISTRADOS**  ·  CUENTAS VINCULADAS",
      fields: fields.slice(offset, offset + 20),
      footer: { text: FOOTER + "  •  " + (Math.floor(offset / 20) + 1) + "/" + Math.ceil(fields.length / 20) }
    });
  }
  return { type: 4, data: { embeds, flags: 64, allowed_mentions: { parse: [] } } };
}
export function createOperationResponse({ title, status, description, detail = "", color = COLORS.cyan }) {
  return { type: 4, data: {
    embeds: [{
      color,
      author: { name: BRAND },
      title,
      description: "**" + status + "**\n" + description + (detail ? "\n\n" + detail : ""),
      footer: { text: FOOTER }
    }],
    flags: 64,
    allowed_mentions: { parse: [] }
  } };
}
export const ACCA_COMMANDS = [
  { name: "acca", description: "Abrir el centro de control de ACCA" },
  { name: "ayuda", description: "Consultar la guía interactiva de ACCA" },
  { name: "partida", description: "Archivar una partida oficial de ACCA", options: [
    { name: "id", description: "ID de Riot (ej. LA2_1638964338)", type: 3, required: true }
  ] },
  { name: "jugador", description: "Vincular una cuenta de Riot a un alias ACCA", options: [
    { name: "alias", description: "Alias estable del jugador", type: 3, required: true },
    { name: "riot_id", description: "Nombre#TAG de Riot", type: 3, required: true }
  ] },
  { name: "lista", description: "Ver el directorio de jugadores ACCA" }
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
