import assert from "node:assert/strict";
import test from "node:test";

import {
  ACCA_COMMANDS,
  createDashboardResponse,
  createHelpResponse,
  createOperationResponse,
  createPlayerListResponse,
  handleNavigationInteraction
} from "../src/discord-ui.mjs";

test("registra los comandos visuales sin eliminar los comandos operativos", () => {
  assert.deepEqual(
    ACCA_COMMANDS.map(command => command.name),
    ["ayuda", "partida", "jugador", "lista", "perfil"]
  );
  assert.ok(ACCA_COMMANDS.every(command => command.default_member_permissions === undefined));
});

test("el comando partida solicita un ID de texto y documenta ambos formatos", () => {
  const command = ACCA_COMMANDS.find(entry => entry.name === "partida");
  assert.ok(command);
  assert.equal(command.options[0].name, "id");
  assert.equal(command.options[0].type, 3);
  assert.equal(command.options[0].required, true);
  assert.match(command.options[0].description, /LA2_1234567890 o 1234567890/);
});

test("el comando jugador explica cómo vincular una cuenta a un alias", () => {
  const command = ACCA_COMMANDS.find(entry => entry.name === "jugador");
  assert.ok(command);
  assert.match(command.description, /Vincular una cuenta de Riot a un alias/);
  assert.match(command.options.find(option => option.name === "alias").description, /agrupar las cuentas/);
  assert.doesNotMatch(command.options.find(option => option.name === "alias").description, /no tiene que coincidir/);
  assert.match(command.options.find(option => option.name === "riot_id").description, /Riot ID de la cuenta/);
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

test("el panel de ayuda usa embeds separados y jerarquía Markdown de Discord", () => {
  const response = createDashboardResponse();
  const embeds = response.data.embeds;

  assert.equal(response.type, 4);
  assert.equal(embeds.length, 4);
  assert.equal(embeds[0].author.name, "ACCA");
  assert.equal(embeds[0].title, "Cómo usar ACCA");
  assert.ok(embeds[0].description.startsWith("## Ayuda de ACCA"));
  assert.ok(embeds[0].description.includes("> Comandos para registrar jugadores"));
  assert.ok(embeds[0].description.includes("`/jugador`: vincular una cuenta"));
  assert.equal(embeds[1].title, "Jugadores");
  assert.ok(embeds[1].description.includes("__ALIAS__"));
  assert.ok(embeds[1].description.includes("`/jugador`"));
  assert.equal(embeds[2].title, "Partidas");
  assert.ok(embeds[2].description.includes("Pendiente"));
  assert.equal(embeds[3].title, "Estadísticas");
  assert.ok(embeds[3].description.includes("[Abrir dashboard]"));
  assert.equal(embeds[3].footer, undefined);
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
  assert.equal(response.data.embeds.length, 4);
  assert.equal(embed.title, "Cómo usar ACCA");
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
  assert.match(statistics.data.embeds[0].description, /### Por jugador/);
  assert.equal(statistics.data.components[0].components[3].style, 1);
  assert.equal(statistics.data.components[1].components[0].url, "https://acca-8k9.pages.dev/leaderboards.html");
});
test("las secciones de ayuda presentan contenido jerárquico y enlaces directos", () => {
  const cases = [
    {
      section: "players",
      title: "Jugadores",
      expected: /identificador real de la cuenta/,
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
    assert.match(response.data.embeds[0].description, item.expected);
    assert.equal(response.data.embeds[0].footer, undefined);
    assert.equal(response.data.components[1].components[0].url, item.url);
  }
});
test("la sección de jugadores evita títulos redundantes y mantiene el texto compacto", () => {
  const response = handleNavigationInteraction({
    type: 3,
    data: { custom_id: "acca:help:players" },
    user: { id: "user-1" },
    message: { interaction_metadata: { user: { id: "user-1" } } }
  });
  const embed = response.data.embeds[0];

  assert.equal(embed.title, "Jugadores");
  assert.match(embed.description, /^Podés vincular varias cuentas/);
  assert.match(embed.description, /\\*\\*Vincular:\\*\\*/);
  assert.match(embed.description, /\\*\\*Alias:\\*\\*/);
  assert.match(embed.description, /\\*\\*Consultar:\\*\\*/);
  assert.doesNotMatch(embed.description, /GUÍA|##|###/);
  assert.equal(embed.footer, undefined);
  assert.ok(embed.description.split("\\n").filter(Boolean).length <= 4);
});

test("el directorio presenta jugadores en campos estructurados y pagina", () => {
  const response = createPlayerListResponse([
    { alias: "Bukai_", ids: ["Bukai#JP1", "Bukai#LA2"] },
    { alias: "Player2", ids: [] }
  ]);

  assert.equal(response.type, 4);
  assert.equal(response.data.flags, 64);
  assert.equal(response.data.embeds[0].fields.length, 2);
  assert.match(response.data.embeds[0].fields[0].value, /Bukai#JP1/);
  assert.match(response.data.embeds[0].fields[0].value, /\[Ver perfil\]\(https:\/\/acca-8k9\.pages\.dev\/players\.html\?jugador=Bukai_\)/);
  assert.match(response.data.embeds[0].fields[1].value, /Sin Riot ID/);
  assert.equal(response.data.embeds[0].fields[0].name, "01  /  Bukai_");

});

test("el directorio vacío tiene un estado vacío explícito", () => {
  const response = createPlayerListResponse([]);
  assert.match(response.data.embeds[0].description, /SIN REGISTROS/);
});

test("las respuestas operativas usan estado y color semántico", () => {
  const response = createOperationResponse({
    title: "Partida recibida",
    status: "DESCARGA INICIADA",
    description: "LA2_123",
    color: 0x00d4ff
  });

  assert.equal(response.data.embeds[0].color, 0x00d4ff);
  assert.match(response.data.embeds[0].description, /DESCARGA INICIADA/);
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
  assert.equal(response.data.embeds[0].title, "Cómo usar ACCA");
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
  assert.match(alias.description, /agrupar las cuentas/);
  assert.doesNotMatch(alias.description, /no tiene que coincidir con Riot ID/);
});
