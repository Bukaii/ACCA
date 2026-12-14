const ACCENT = 0x00d4ff;
const FOOTER = "ACCA · League of Legends Analytics";

const SECTIONS = {
  overview: {
    title: "Centro de ayuda",
    description: "Documentación de ACCA Bot. Elegí una categoría para consultar sus comandos y funciones.",
    fields: [
      { name: "PARTIDAS", value: "**/partida** · Registrar o volver a verificar una partida.", inline: false },
      { name: "JUGADORES", value: "**/jugador** · Vincular un Riot ID a un alias.\n**/lista** · Consultar los jugadores registrados.", inline: false },
      { name: "ACCA WEB", value: "El dashboard web reúne el historial y las estadísticas completas del grupo.", inline: false }
    ]
  },
  players: {
    title: "Ayuda · Jugadores",
    description: "Administración de alias y cuentas de Riot vinculadas.",
    fields: [
      { name: "/jugador", value: "Vincula un Riot ID (Nombre#TAG) a un alias estable de ACCA. También permite agregar otras cuentas al mismo alias.", inline: false },
      { name: "/lista", value: "Muestra los alias registrados y sus Riot IDs vinculados.", inline: false },
      { name: "IMPORTANTE", value: "Los comandos operativos conservan los permisos por rol configurados en el servidor.", inline: false }
    ]
  },
  matches: {
    title: "Ayuda · Partidas",
    description: "Registro y verificación de partidas de League of Legends.",
    fields: [
      { name: "/partida", value: "Recibe un ID de partida de Riot. También acepta el ID numérico de la región LA2.", inline: false },
      { name: "PROCESAMIENTO", value: "El Worker descarga y archiva los payloads originales de partida y timeline en Supabase.", inline: false },
      { name: "ESTADO PENDIENTE", value: "Si todavía no se identifican cinco jugadores ACCA en el mismo equipo, la partida queda pendiente y se vuelve a verificar automáticamente.", inline: false }
    ]
  },
  statistics: {
    title: "Ayuda · Estadísticas",
    description: "Las estadísticas oficiales se calculan a partir de las partidas elegibles almacenadas en Supabase.",
    fields: [
      { name: "DASHBOARD WEB", value: "La web presenta rendimiento individual y grupal, campeones, roles, objetos, dúos e historial.", inline: false },
      { name: "FUENTE DE DATOS", value: "Discord y la web utilizan el mismo registro canónico. El bot no mantiene estadísticas paralelas.", inline: false },
      { name: "DISPONIBILIDAD", value: "Los paneles estadísticos del bot se incorporarán en las siguientes etapas.", inline: false }
    ]
  },
  administration: {
    title: "Ayuda · Administración",
    description: "Información sobre permisos y operaciones del bot.",
    fields: [
      { name: "PERMISOS", value: "Los comandos operativos /partida, /jugador y /lista requieren permisos de administrador o uno de los roles autorizados en Cloudflare.", inline: false },
      { name: "REGISTRO", value: "Los comandos se registran en los servidores donde está instalado ACCA Bot.", inline: false },
      { name: "DATOS", value: "Las credenciales y operaciones privilegiadas permanecen en el Worker. Nunca se exponen en mensajes de Discord.", inline: false }
    ]
  }
};

const SECTION_LABELS = [
  ["players", "Jugadores"],
  ["matches", "Partidas"],
  ["statistics", "Estadísticas"],
  ["administration", "Administración"]
];

function button(label, customId, style = 2) {
  return { type: 2, style, label, custom_id: customId };
}

function navigationRows(activeSection = null) {
  return [
    {
      type: 1,
      components: [
        button("Inicio", "acca:home", activeSection === null ? 1 : 2),
        ...SECTION_LABELS.slice(0, 2).map(([key, label]) =>
          button(label, "acca:help:" + key, activeSection === key ? 1 : 2)
        )
      ]
    },
    {
      type: 1,
      components: SECTION_LABELS.slice(2).map(([key, label]) =>
        button(label, "acca:help:" + key, activeSection === key ? 1 : 2)
      )
    }
  ];
}

function helpEmbed(section = "overview") {
  const selected = SECTIONS[section] || SECTIONS.overview;
  return {
    color: ACCENT,
    author: { name: "ACCA  /  DOCUMENTACIÓN" },
    title: selected.title,
    description: selected.description,
    fields: selected.fields,
    footer: { text: FOOTER }
  };
}

function dashboardEmbed() {
  return {
    color: ACCENT,
    author: { name: "ACCA  /  LEAGUE OF LEGENDS ANALYTICS" },
    title: "Panel principal",
    description: [
      "## Estadísticas competitivas.",
      "Consultá y gestioná la información del grupo desde Discord.",
      "",
      "Elegí una sección para conocer los comandos disponibles. Los datos oficiales siguen centralizados en Supabase y se publican en el dashboard web."
    ].join("\n"),
    fields: [
      {
        name: "01  ·  REGISTRO",
        value: "/partida · Registrar partidas\n/jugador · Vincular cuentas\n/lista · Ver jugadores",
        inline: true
      },
      {
        name: "02  ·  CONSULTA",
        value: "Ayuda interactiva y acceso a las secciones de ACCA. Los paneles estadísticos del bot se incorporarán en las siguientes etapas.",
        inline: true
      }
    ],
    footer: { text: FOOTER }
  };
}

function dashboardData() {
  return {
    embeds: [dashboardEmbed()],
    components: [
      {
        type: 1,
        components: [
          button("Ayuda", "acca:help:overview", 1),
          button("Jugadores", "acca:help:players"),
          button("Partidas", "acca:help:matches"),
          button("Estadísticas", "acca:help:statistics"),
          button("Administración", "acca:help:administration")
        ]
      }
    ],
    allowed_mentions: { parse: [] }
  };
}

function helpData(section = "overview") {
  return {
    embeds: [helpEmbed(section)],
    components: navigationRows(section === "overview" ? null : section),
    allowed_mentions: { parse: [] }
  };
}

export const ACCA_COMMANDS = [
  { name: "acca", description: "Abrir el panel principal de ACCA" },
  { name: "ayuda", description: "Consultar la ayuda interactiva de ACCA" },
  {
    name: "partida",
    description: "Archivar una partida oficial de ACCA",
    options: [
      { name: "id", description: "ID de Riot (ej. LA2_1638964338)", type: 3, required: true }
    ]
  },
  {
    name: "jugador",
    description: "Vincular una cuenta de Riot a un alias ACCA",
    options: [
      { name: "alias", description: "Alias estable del jugador", type: 3, required: true },
      { name: "riot_id", description: "Nombre#TAG de Riot", type: 3, required: true }
    ]
  },
  { name: "lista", description: "Ver los jugadores ACCA y sus Riot IDs" }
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
  const ownerId =
    interaction.message?.interaction_metadata?.user?.id ||
    interaction.message?.interaction?.user?.id;

  if (ownerId && userId !== ownerId) {
    return {
      type: 4,
      data: {
        content: "Este panel pertenece a otra persona. Ejecutá /acca o /ayuda para abrir tu propio panel.",
        flags: 64,
        allowed_mentions: { parse: [] }
      }
    };
  }

  if (customId === "acca:home") {
    return { type: 7, data: dashboardData() };
  }

  const match = customId.match(/^acca:help:(overview|players|matches|statistics|administration)$/);
  if (!match) return null;

  return { type: 7, data: helpData(match[1]) };
}
