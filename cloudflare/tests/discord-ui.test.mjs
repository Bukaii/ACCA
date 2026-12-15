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
  assert.equal(
    command.options.find(option => option.name === "alias").description,
    "Alias libre (cualquier texto); no tiene que coincidir con Riot ID"
  );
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

test("el inicio de ayuda muestra un resumen único y deja las secciones en la navegación", () => {
  const response = createDashboardResponse();
  const embeds = response.data.embeds;

  assert.equal(response.type, 4);
  assert.equal(embeds.length, 1);
  assert.equal(embeds[0].author, undefined);
  assert.equal(embeds[0].title, "Ayuda");
  assert.match(embeds[0].description, /^Registrá jugadores, guardá partidas/);
  assert.ok(embeds[0].description.includes("`/jugador`"));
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
      expected: /Riot ID \(`Nombre#LAS`\)/,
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
test("la sección de jugadores conserva el mismo formato de listas que las demás", () => {
  const response = handleNavigationInteraction({
    type: 3,
    data: { custom_id: "acca:help:players" },
    user: { id: "user-1" },
    message: { interaction_metadata: { user: { id: "user-1" } } }
  });
  const embed = response.data.embeds[0];

  assert.equal(embed.title, "Jugadores");
  assert.match(embed.description, /^Un mismo perfil puede reunir varias cuentas/);
  assert.match(embed.description, /^### Vincular una cuenta$/m);
  assert.ok(embed.description.includes("- Usá `/jugador`"));
  assert.match(embed.description, /^### Elegir un alias$/m);
  assert.match(embed.description, /^- Es una etiqueta libre/m);
  assert.match(embed.description, /^### Consultar jugadores$/m);
  assert.ok(embed.description.includes("- Usá `/lista`"));
  assert.equal(embed.footer, undefined);
  assert.ok(!embed.description.split("\n").includes(""));
});

test("Jugadores, Partidas y Estadísticas comparten títulos, viñetas y separación", () => {
  for (const section of ["players", "matches", "statistics"]) {
    const response = handleNavigationInteraction({
      type: 3,
      data: { custom_id: "acca:help:" + section },
      user: { id: "user-1" },
      message: { interaction_metadata: { user: { id: "user-1" } } }
    });
    const lines = response.data.embeds[0].description.split("\n");

    assert.ok(lines.some(line => line.startsWith("### ")), section + " debe tener subtítulos");
    assert.ok(lines.some(line => line.startsWith("- ")), section + " debe tener listas con guiones");
    assert.ok(!lines.includes(""), section + " no debe dejar líneas vacías entre bloques");
    for (let index = 0; index < lines.length; index += 1) {
      if (lines[index].startsWith("### ")) {
        assert.ok(lines[index + 1]?.startsWith("- "), section + " debe colocar una viñeta debajo de cada subtítulo");
      }
    }
  }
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
