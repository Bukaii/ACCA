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
    title: "Ayuda de ACCA",
    color: COLORS.cyan,
    cards: [
      { title: "ACCA  /  GUÍA RÁPIDA", description: [
        "# Registrá. Jugá. Compará.",
        "> Todo lo necesario para participar en ACCA y consultar el rendimiento del grupo.",
        "",
        "**RECORRIDO**",
        "-# Tres pasos para empezar",
        "**01**  Registrá tus cuentas con `/jugador`.",
        "**02**  Guardá las partidas con `/partida`.",
        "**03**  Explorá los resultados en el dashboard.",
        "",
        "-# Elegí una sección abajo para ver los detalles."
      ].join("\n") },
      { title: "01  /  JUGADORES", description: [
        "### Un perfil puede reunir varias cuentas",
        "**REGISTRAR**",
        "- Ejecutá `/jugador` e ingresá un alias y el Riot ID.",
        "- Si el alias ya existe, la cuenta se suma a ese perfil.",
        "",
        "__ALIAS__",
        "> Es una etiqueta libre: puede ser un apodo o cualquier texto. No tiene que ser tu nombre real ni coincidir con el Riot ID.",
        "",
        "__RIOT ID__",
        "Ingresá el identificador real con su etiqueta: `Nombre#LAS`.",
        "",
        "-# Consultá todos los perfiles con `/lista`."
      ].join("\n") },
      { title: "02  /  PARTIDAS", description: [
        "### Un registro, dos formatos válidos",
        "**COMANDO**",
        "`/partida id: LA2_1234567890`",
        "También podés ingresar solo `1234567890`; se interpreta como LA2.",
        "",
        "__REQUISITO PARA CONTAR EN ACCA__",
        "> Deben identificarse cinco jugadores registrados, distintos y del mismo equipo.",
        "",
        "**ESTADOS**",
        "- **Pendiente:** falta resolver algún jugador.",
        "- **Archivada:** cumple los requisitos y entra en las estadísticas.",
        "",
        "-# Podés volver a ejecutar `/partida` para solicitar otra comprobación."
      ].join("\n") },
      { title: "03  /  ESTADÍSTICAS", description: [
        "### Del rendimiento individual al grupal",
        "**JUGADORES**",
        "- KDA, victorias, derrotas, winrate y evolución.",
        "- Campeones, roles, economía, daño, visión y participación.",
        "",
        "**EQUIPOS**",
        "- Dúos, equipos de cinco y rendimiento compartido.",
        "",
        "**CAMPEONES Y BUILDS**",
        "- Objetos, compras, eventos y builds de las partidas.",
        "",
        "**[Abrir dashboard](https://acca-8k9.pages.dev/)**",
        "-# Las estadísticas oficiales usan partidas archivadas que cumplen los requisitos de ACCA."
      ].join("\n") }
    ],
    dashboardUrl: DASHBOARD_URL,
    dashboardLabel: "Abrir dashboard"
  },
  players: {
    eyebrow: "GUÍA  /  JUGADORES",
    title: "Jugadores",
    description: [
      "## Un perfil. Todas tus cuentas.",
      "> ACCA agrupa las cuentas de una misma persona bajo un alias compartido.",
      "",
      "### 01 · Registrar o vincular",
      "Usá `/jugador` e ingresá el alias y el Riot ID. Si el alias ya existe, la cuenta se agrega al mismo perfil.",
      "",
      "### 02 · Elegir un alias",
      "__Es una etiqueta libre.__ Puede ser cualquier apodo, palabra o texto. No tiene que ser tu nombre real ni coincidir con tu Riot ID.",
      "",
      "### 03 · Ingresar el Riot ID",
      "Usá el identificador real de la cuenta con nombre y etiqueta: `Nombre#LAS`. Riot valida la cuenta.",
      "",
      "### 04 · Consultar perfiles",
      "Con `/lista` ves los jugadores registrados. Cada alias abre su perfil.",
      "",
      "-# Consejo: usá siempre el mismo alias para agrupar las cuentas de una persona."
    ].join("\n"),
    color: COLORS.blue,
    dashboardUrl: DASHBOARD_URL + "players.html",
    dashboardLabel: "Ver jugadores y perfiles"
  },
  matches: {
    eyebrow: "GUÍA  /  PARTIDAS",
    title: "Partidas",
    description: [
      "## Registrá una partida oficial",
      "> El registro archiva los datos de Riot. Solo las partidas que cumplen los requisitos entran en las estadísticas oficiales.",
      "",
      "### 01 · Enviar el ID",
      "Podés usar cualquiera de estos formatos:",
      "- Completo: `LA2_1638964338`",
      "- Solo número: `1638964338` (se interpreta como LA2)",
      "",
      "### 02 · Validación ACCA",
      "Deben identificarse **cinco jugadores ACCA distintos** en el mismo equipo de Riot.",
      "",
      "### 03 · Estados",
      "- **Pendiente:** todavía falta resolver algún jugador o cuenta.",
      "- **Archivada:** cumple los requisitos y queda incluida en los datos oficiales.",
      "",
      "### 04 · Volver a comprobar",
      "Las partidas pendientes se revisan automáticamente. También podés ejecutar `/partida` otra vez para solicitar una revisión.",
      "",
      "-# No se duplican partidas al volver a enviar el mismo ID."
    ].join("\n"),
    color: COLORS.green,
    dashboardUrl: DASHBOARD_URL + "matches.html",
    dashboardLabel: "Explorar partidas"
  },
  statistics: {
    eyebrow: "GUÍA  /  ESTADÍSTICAS",
    title: "Estadísticas",
    description: [
      "## Datos de las partidas oficiales",
      "> Las métricas se calculan a partir de partidas archivadas que cumplen los requisitos de ACCA.",
      "",
      "### RENDIMIENTO INDIVIDUAL",
      "- Partidas, victorias, derrotas, winrate y KDA.",
      "- Evolución y desglose por campeón y rol.",
      "",
      "### DETALLE DE PARTIDA",
      "- Economía, daño, visión y participación en asesinatos.",
      "- Objetos, compras, eventos y builds.",
      "",
      "### SINERGIA DE EQUIPO",
      "- Dúos y equipos de cinco.",
      "- Rendimiento compartido y comparativas.",
      "",
      "**[Explorar estadísticas y rankings](https://acca-8k9.pages.dev/leaderboards.html)**",
      "-# Los valores dependen de la muestra de partidas disponible."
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
function brandAuthor() {
  return {
    name: BRAND,
    ...(BRAND_LOGO_URL ? { icon_url: BRAND_LOGO_URL } : {})
  };
}
function embed(section) {
  const selected = SECTIONS[section] || SECTIONS.overview;
  if (selected.cards) {
    return selected.cards.map((card, index) => ({
      color: selected.color,
      ...(index === 0 ? { author: brandAuthor() } : {}),
      title: card.title,
      description: card.description,
      ...(index === selected.cards.length - 1 ? { footer: { text: FOOTER } } : {})
    }));
  }
  return [{
    color: selected.color,
    author: brandAuthor(),
    title: selected.title,
    description: "**" + selected.eyebrow + "**\n" + selected.description,
    footer: { text: FOOTER }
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
    { name: "alias", description: "Alias libre (cualquier texto); no tiene que coincidir con Riot ID.", type: 3, required: true },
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
