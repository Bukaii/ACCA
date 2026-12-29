import assert from "node:assert/strict";
import test from "node:test";

import {
  ACCA_COMMANDS,
  createDashboardResponse,
  createErrorResponse,
  createFollowupPayload,
  createHelpResponse,
  createOperationResponse,
  createPlayerListResponse,
  handleNavigationInteraction
} from "../src/discord-ui.mjs";

test("jugador admite un Discord opcional sin hacerlo obligatorio", () => {
  const command = ACCA_COMMANDS.find(item => item.name === "jugador");
  const discord = command.options.find(option => option.name === "discord");
  assert.equal(discord.type, 3);
  assert.equal(discord.required, false);
});

test("registra los comandos visuales sin eliminar los comandos operativos", () => {
  assert.deepEqual(
    ACCA_COMMANDS.map(command => command.name),
    ["ayuda", "partida", "partida-control", "jugador", "jugador-desvincular", "lista", "perfil"]
  );
  assert.ok(ACCA_COMMANDS.every(command => command.default_member_permissions === undefined));
});

test("el comando partida permite clasificar Flex, scrims y torneos", () => {
  const command = ACCA_COMMANDS.find(entry => entry.name === "partida");
  assert.ok(command);
  assert.equal(command.options[0].name, "id");
  assert.equal(command.options[0].type, 3);
  assert.equal(command.options[0].required, true);
  assert.match(command.options[0].description, /LA2_1234567890 o 1234567890/);

  const type = command.options.find(option => option.name === "tipo");
  assert.equal(type.required, false);
  assert.deepEqual(type.choices, [
    { name: "Flex (oficial)", value: "flex" },
    { name: "Scrim", value: "scrim" },
    { name: "Torneo", value: "tournament" }
  ]);
});

test("el comando de control de partidas requiere ID y estado explícito", () => {
  const command = ACCA_COMMANDS.find(item => item.name === "partida-control");
  assert.ok(command);
  assert.equal(command.options.find(option => option.name === "id").required, true);
  const state = command.options.find(option => option.name === "estado");
  assert.equal(state.required, true);
  assert.deepEqual(state.choices, [
    { name: "Activar", value: "activar" },
    { name: "Desactivar", value: "desactivar" }
  ]);
});

test("el comando jugador explica cómo vincular una cuenta a un alias", () => {
  const command = ACCA_COMMANDS.find(entry => entry.name === "jugador");
  assert.ok(command);
  assert.match(command.description, /Vincular una cuenta de Riot a un alias/);
  assert.equal(
    command.options.find(option => option.name === "alias").description,
    "Alias libre (cualquier texto); no tiene que coincidir con Riot ID"
  );
  assert.match(command.options.find(option => option.name === "riot_id").description, /Riot ID de la cuenta/);
  assert.match(command.options.find(option => option.name === "riot_id").description, /Nombre#LAS/);
});

test("jugador-desvincular requiere alias y Riot ID", () => {
  const command = ACCA_COMMANDS.find(entry => entry.name === "jugador-desvincular");
  assert.ok(command);
  assert.equal(command.options.length, 2);
  assert.equal(command.options.find(option => option.name === "alias").required, true);
  assert.equal(command.options.find(option => option.name === "riot_id").required, true);
  assert.match(command.options.find(option => option.name === "riot_id").description, /Nombre#LAS/);
});

test("el comando perfil permite generar una captura con alias o con el perfil de prueba", () => {
  const command = ACCA_COMMANDS.find(entry => entry.name === "perfil");
  assert.ok(command);
  assert.equal(command.options[0].name, "alias");
  assert.equal(command.options[0].required, false);
  assert.equal(command.options[1].name, "test");
  assert.equal(command.options[1].type, 5);
  assert.equal(command.options[1].required, false);
});

test("el inicio de ayuda muestra un resumen único y deja las secciones en la navegación", () => {
  const response = createDashboardResponse();
  const embeds = response.data.embeds;

  assert.equal(response.type, 4);
  assert.equal(embeds.length, 1);
  assert.equal(embeds[0].author, undefined);
  assert.equal(embeds[0].title, "Ayuda");
  assert.match(embeds[0].description, /^Registrá jugadores, guardá partidas/);
  assert.ok(embeds[0].description.includes("`/jugador`"));
  assert.ok(embeds[0].description.includes("`/jugador-desvincular`"));
  assert.ok(embeds[0].description.includes("`/partida`"));
  assert.ok(embeds[0].description.includes("`/lista`"));
  assert.ok(embeds[0].description.includes("Elegí una sección"));
  assert.equal(response.data.components.length, 2);
  assert.equal(response.data.components[0].components.length, 4);
  assert.equal(response.data.components[1].components.length, 1);
  assert.equal(response.data.components[1].components[0].style, 5);
  assert.equal(response.data.components[1].components[0].label, "Abrir dashboard");
  assert.equal(response.data.components[1].components[0].url, "https://acca-8k9.pages.dev/");
  assert.equal(response.data.allowed_mentions.parse.length, 0);
});
test("todos los botones de navegación usan emojis Unicode compatibles con Discord", () => {
  const responses = [createDashboardResponse(), createHelpResponse()];
  const buttons = responses.flatMap(response =>
    response.data.components.flatMap(row => row.components)
  );

  assert.ok(buttons.every(button => button.emoji?.name));
  assert.ok(buttons.every(button => /\p{Extended_Pictographic}/u.test(button.emoji.name)));
  assert.ok(buttons.every(button => !["⌂", "⌘"].includes(button.emoji.name)));
});

test("la ayuda cambia el contenido y mantiene toda la navegación", () => {
  const response = createHelpResponse();
  const embed = response.data.embeds[0];

  assert.equal(response.type, 4);
  assert.equal(response.data.embeds.length, 1);
  assert.equal(embed.title, "Ayuda");
  assert.equal(response.data.components.length, 2);
  assert.equal(response.data.components[0].components.length, 4);
  assert.equal(response.data.components[0].components[0].style, 1);
  assert.equal(response.data.components[0].components[1].style, 2);

  const statistics = handleNavigationInteraction({
    type: 3,
    data: { custom_id: "acca:help:statistics" },
    user: { id: "user-1" },
    message: { interaction_metadata: { user: { id: "user-1" } } }
  });

  assert.equal(statistics.type, 7);
  assert.equal(statistics.data.embeds[0].title, "Estadísticas");
  assert.equal(statistics.data.embeds[0].color, 0x00d4ff);
  assert.match(statistics.data.embeds[0].description, /Por jugador/);
  assert.equal(statistics.data.components[0].components[3].style, 1);
  assert.equal(statistics.data.components[1].components[0].url, "https://acca-8k9.pages.dev/leaderboards.html");
});
test("las secciones de ayuda presentan contenido jerárquico y enlaces directos", () => {
  const cases = [
    {
      section: "players",
      title: "Jugadores",
      expected: /Riot ID.*Nombre#LAS/,
      url: "https://acca-8k9.pages.dev/players.html"
    },
    {
      section: "matches",
      title: "Partidas",
      expected: /cinco jugadores ACCA distintos/,
      url: "https://acca-8k9.pages.dev/matches.html"
    },
    {
      section: "statistics",
      title: "Estadísticas",
      expected: /Dúos y equipos de cinco/,
      url: "https://acca-8k9.pages.dev/leaderboards.html"
    }
  ];

  for (const item of cases) {
    const response = handleNavigationInteraction({
      type: 3,
      data: { custom_id: "acca:help:" + item.section },
      user: { id: "user-1" },
      message: { interaction_metadata: { user: { id: "user-1" } } }
    });

    assert.equal(response.type, 7);
    assert.equal(response.data.embeds[0].title, item.title);
    assert.equal(response.data.embeds[0].author, undefined);
    assert.match(response.data.embeds[0].description, item.expected);
    assert.equal(response.data.embeds[0].footer, undefined);
    assert.equal(response.data.components[1].components[0].url, item.url);
  }
});
test("la ayuda inicial usa comandos numerados y una nota secundaria", () => {
  const description = createHelpResponse().data.embeds[0].description;
  const lines = description.split("\n");

  assert.ok(lines.includes("1. `/jugador` — Vincular cuentas de Riot a un alias."));
  assert.ok(lines.includes("2. `/jugador-desvincular` — Quitar una cuenta Riot de un alias."));
  assert.ok(lines.includes("5. `/perfil` — Ver el resumen de un jugador."));
  assert.ok(lines.includes("-# Elegí una sección con los botones para conocer los detalles."));
  assert.ok(lines.includes(""));
});

test("Jugadores usa sublistas indentadas y notas secundarias", () => {
  const response = handleNavigationInteraction({
    type: 3,
    data: { custom_id: "acca:help:players" },
    user: { id: "user-1" },
    message: { interaction_metadata: { user: { id: "user-1" } } }
  });
  const description = response.data.embeds[0].description;
  const lines = description.split("\n");

  assert.ok(lines.includes("* Ejecutá `/jugador` e indicá:"));
  assert.ok(lines.includes("* Ejecutá `/jugador-desvincular` e indicá el alias y el Riot ID que querés quitar."));
  assert.ok(lines.includes("* Solo se elimina esa relación; el perfil y sus otras cuentas permanecen."));
  assert.ok(lines.includes("  * **Alias:** nombre libre para identificar el perfil."));
  assert.ok(lines.includes("  * **Riot ID:** cuenta de Riot, por ejemplo `Nombre#LAS`."));
  assert.ok(lines.includes("-# Puede ser un apodo; no tiene que coincidir con el Riot ID."));
  assert.ok(lines.some(line => line.startsWith("-# Un mismo alias")));
  assert.ok(lines.includes(""));
});

test("Partidas usa pasos numerados, bloque de código y notas secundarias", () => {
  const response = handleNavigationInteraction({
    type: 3,
    data: { custom_id: "acca:help:matches" },
    user: { id: "user-1" },
    message: { interaction_metadata: { user: { id: "user-1" } } }
  });
  const description = response.data.embeds[0].description;
  const lines = description.split("\n");

  assert.ok(lines.includes("1. Ejecutá `/partida`."));
  assert.ok(description.includes("**Enviar el ID**\n1. Ejecutá `/partida`.\n2. Pegá el ID en cualquiera de estos formatos:\n```text\nLA2_1638964338\n1638964338\n```"));
  assert.ok(lines.includes("  * Cada jugador debe estar vinculado a una cuenta sin ambigüedades."));
  assert.ok(lines.includes("* **Pendiente:** falta resolver algún jugador o cuenta."));
  assert.ok(lines.some(line => line.startsWith("-# Reenviar el mismo ID")));
  assert.ok(lines.includes(""));
});

test("Estadísticas usa viñetas uniformes y enlace subrayado", () => {
  const response = handleNavigationInteraction({
    type: 3,
    data: { custom_id: "acca:help:statistics" },
    user: { id: "user-1" },
    message: { interaction_metadata: { user: { id: "user-1" } } }
  });
  const description = response.data.embeds[0].description;
  const lines = description.split("\n");

  assert.ok(lines.includes("* **Rendimiento:** partidas, victorias, derrotas, winrate y KDA."));
  assert.ok(lines.includes("* Economía, daño, visión y participación en asesinatos."));
  assert.ok(lines.includes("* **Dúos y equipos de cinco:** rendimiento compartido y comparativas."));
  assert.ok(lines.includes("__[Ver estadísticas y rankings](https://acca-8k9.pages.dev/leaderboards.html)__"));
  assert.ok(lines.some(line => line.startsWith("-# Los valores")));
  assert.ok(lines.includes(""));
});

test("todas las secciones de ayuda respetan el límite y evitan separaciones dobles", () => {
  for (const section of ["overview", "players", "matches", "statistics"]) {
    const response = section === "overview"
      ? createHelpResponse()
      : handleNavigationInteraction({
        type: 3,
        data: { custom_id: "acca:help:" + section },
        user: { id: "user-1" },
        message: { interaction_metadata: { user: { id: "user-1" } } }
      });
    const description = response.data.embeds[0].description;
    const lines = description.split("\n");

    assert.ok(description.length <= 4096, section + " supera el límite de descripción del embed");
    assert.ok(lines.includes(""), section + " debe separar los bloques con líneas vacías");
    assert.ok(!lines.some(line => line.startsWith(">")), section + " no debe usar citas como aclaraciones");
    assert.ok(!lines.some((line, index) => line === "" && lines[index + 1] === ""), section + " no debe acumular separaciones vacías");
  }
});

test("el directorio agrupa alias, Discord y cuentas dentro del mismo bloque de perfil", () => {
  const response = createPlayerListResponse([
    { alias: "Bukai_", discordUserId: "12345678901234567", ids: ["Bukai#JP1", "Bukai#LA2"] },
    { alias: "Player2", discordUserId: "", ids: [] }
  ]);
  const embed = response.data.embeds[0];

  assert.equal(response.type, 4);
  assert.equal(response.data.flags, 64);
  assert.equal(embed.title, "Directorio de jugadores");
  assert.equal(embed.author, undefined);
  assert.equal(embed.footer, undefined);
  assert.equal(embed.fields, undefined);
  assert.ok(embed.description.includes("[Bukai_](https://acca-8k9.pages.dev/players.html?jugador=Bukai_) · <@12345678901234567>\n* \`Bukai#JP1\`\n* \`Bukai#LA2\`"));
  assert.ok(embed.description.includes("[Player2](https://acca-8k9.pages.dev/players.html?jugador=Player2)\n-# Sin cuentas vinculadas."));
  assert.ok(!embed.description.includes("<@>"));
});
test("el directorio vacío usa el mismo título y una nota secundaria", () => {
  const response = createPlayerListResponse([]);
  const embed = response.data.embeds[0];

  assert.equal(embed.title, "Directorio de jugadores");
  assert.ok(embed.description.includes("Todavía no hay jugadores vinculados."));
  assert.ok(embed.description.includes("-# Usá /jugador para registrar el primero."));
  assert.equal(embed.author, undefined);
  assert.equal(embed.footer, undefined);
});

test("los followups de validación pueden ser efímeros sin cambiar los demás", () => {
  const privateFollowup = createFollowupPayload({
    title: "Partida pendiente",
    status: "VALIDACIÓN INCOMPLETA",
    description: "La partida todavía no cumple el roster.",
    detail: "Faltan jugadores.",
    color: 0xf59e0b,
    ephemeral: true
  });
  assert.equal(privateFollowup.flags, 64);
  assert.equal(privateFollowup.embeds[0].title, "Partida pendiente");
  assert.deepEqual(privateFollowup.allowed_mentions, { parse: [] });

  const publicFollowup = createFollowupPayload({
    title: "Partida archivada",
    status: "ARCHIVO COMPLETADO",
    description: "La partida fue archivada."
  });
  assert.equal(publicFollowup.flags, undefined);
});

test("los errores de /jugador y /partida usan exactamente el mismo formato", () => {
  const playerError = createErrorResponse("No se encontró ese Riot ID.");
  const matchError = createErrorResponse("El ID de partida no es válido.");

  for (const response of [playerError, matchError]) {
    const embed = response.data.embeds[0];
    assert.equal(response.type, 4);
    assert.equal(response.data.flags, 64);
    assert.equal(embed.title, "No se pudo completar la operación");
    assert.equal(embed.color, 0xef4444);
    assert.equal(embed.author, undefined);
    assert.equal(embed.footer, undefined);
    assert.ok(embed.description.startsWith("**ERROR**\n"));
  }
  assert.ok(playerError.data.embeds[0].description.endsWith("No se encontró ese Riot ID."));
  assert.ok(matchError.data.embeds[0].description.endsWith("El ID de partida no es válido."));
});

test("las respuestas operativas usan estado, detalle y separaciones uniformes", () => {
  const response = createOperationResponse({
    title: "Partida recibida",
    status: "DESCARGA INICIADA",
    description: "LA2_123 ingresó a la cola.",
    detail: "Se descargarán los datos originales.",
    color: 0x00d4ff
  });
  const embed = response.data.embeds[0];

  assert.equal(embed.color, 0x00d4ff);
  assert.equal(embed.author, undefined);
  assert.equal(embed.footer, undefined);
  assert.ok(embed.description.startsWith("**DESCARGA INICIADA**\n"));
  assert.ok(embed.description.includes("\n\n**Detalles**\nSe descargarán los datos originales."));
  assert.equal(response.data.flags, 64);

  const linked = createOperationResponse({
    title: "Cuenta vinculada",
    status: "OPERACIÓN COMPLETADA",
    description: "Jugador creado",
    linkUrl: "https://acca-8k9.pages.dev/players.html?jugador=Nuevo",
    linkLabel: "Abrir perfil de Nuevo"
  });
  assert.equal(linked.data.components[0].components[0].url, "https://acca-8k9.pages.dev/players.html?jugador=Nuevo");
  assert.equal(linked.data.components[0].components[0].label, "Abrir perfil de Nuevo");
});
test("los botones no permiten que otro usuario controle el panel", () => {
  const response = handleNavigationInteraction({
    type: 3,
    data: { custom_id: "acca:home" },
    user: { id: "user-2" },
    message: { interaction_metadata: { user: { id: "user-1" } } }
  });

  assert.equal(response.type, 4);
  assert.equal(response.data.flags, 64);
  assert.match(response.data.content, /pertenece a otra persona/);
});

test("ignora interacciones que no pertenecen a la navegación de ACCA", () => {
  assert.equal(
    handleNavigationInteraction({
      type: 3,
      data: { custom_id: "other:button" },
      user: { id: "user-1" }
    }),
    null
  );
});

test("volver a Inicio conserva todos los botones y deja Inicio seleccionado", () => {
  const initial = createHelpResponse();
  const response = handleNavigationInteraction({
    type: 3,
    data: { custom_id: "acca:home" },
    user: { id: "user-1" },
    message: { interaction_metadata: { user: { id: "user-1" } } }
  });

  assert.equal(response.type, 7);
  assert.equal(response.data.embeds[0].title, "Ayuda");
  assert.deepEqual(
    response.data.components.map(row => row.components.map(component => component.custom_id || component.url)),
    initial.data.components.map(row => row.components.map(component => component.custom_id || component.url))
  );
  assert.equal(response.data.components[0].components[0].style, 1);
  assert.equal(response.data.components[0].components[1].style, 2);
  assert.equal(response.data.components[1].components.length, 1);
});

test("la navegación antigua de administración ya no se acepta", () => {
  const response = handleNavigationInteraction({
    type: 3,
    data: { custom_id: "acca:help:administration" },
    user: { id: "user-1" },
    message: { interaction_metadata: { user: { id: "user-1" } } }
  });
  assert.equal(response, null);
});

test("el comando /acca ya no está registrado y la ayuda no menciona infraestructura", () => {
  assert.ok(!ACCA_COMMANDS.some(command => command.name === "acca"));
  const response = createHelpResponse();
  const content = response.data.embeds.map(embed => [
    embed.title,
    embed.description,
    ...(embed.fields || []).flatMap(field => [field.name, field.value])
  ].join(" ")).join(" ");
  assert.doesNotMatch(content, /Cloudflare|Supabase|Sistema|infraestructura/i);
});

test("todas las descripciones de comandos y opciones respetan el límite de Discord", () => {
  for (const command of ACCA_COMMANDS) {
    assert.ok(command.description.length <= 100, command.name + " supera 100 caracteres");
    for (const option of command.options || []) {
      assert.ok(option.description.length <= 100, command.name + "." + option.name + " supera 100 caracteres");
    }
  }
  const jugador = ACCA_COMMANDS.find(command => command.name === "jugador");
  const alias = jugador.options.find(option => option.name === "alias");
  assert.equal(alias.description, "Alias libre (cualquier texto); no tiene que coincidir con Riot ID");
});
