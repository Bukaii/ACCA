import assert from "node:assert/strict";
import test from "node:test";

import {
  ACCA_COMMANDS,
  createDashboardResponse,
  createHelpResponse,
  handleNavigationInteraction
} from "../src/discord-ui.mjs";

test("registra los comandos visuales sin eliminar los comandos operativos", () => {
  assert.deepEqual(
    ACCA_COMMANDS.map(command => command.name),
    ["acca", "ayuda", "partida", "jugador", "lista"]
  );
});

test("el panel principal incluye un embed y navegación por botones", () => {
  const response = createDashboardResponse();

  assert.equal(response.type, 4);
  assert.equal(response.data.embeds.length, 1);
  assert.equal(response.data.components[0].components.length, 5);
  assert.equal(response.data.allowed_mentions.parse.length, 0);
});

test("la ayuda inicial contiene las secciones principales", () => {
  const response = createHelpResponse();
  const embed = response.data.embeds[0];

  assert.equal(response.type, 4);
  assert.equal(embed.title, "Centro de ayuda");
  assert.match(embed.fields.map(field => field.value).join("\n"), /\/partida/);
  assert.match(embed.fields.map(field => field.value).join("\n"), /\/jugador/);
});

test("los botones actualizan el mensaje original a la sección seleccionada", () => {
  const response = handleNavigationInteraction({
    type: 3,
    data: { custom_id: "acca:help:statistics" },
    user: { id: "user-1" },
    message: { interaction_metadata: { user: { id: "user-1" } } }
  });

  assert.equal(response.type, 7);
  assert.equal(response.data.embeds[0].title, "Ayuda · Estadísticas");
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
