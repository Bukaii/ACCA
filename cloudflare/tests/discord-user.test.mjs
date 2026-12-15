import assert from "node:assert/strict";
import test from "node:test";

import { resolveDiscordUserId } from "../src/discord-user.mjs";

const USER_ID = "123456789012345678";

test("acepta IDs y menciones de Discord sin consultar la API", async () => {
  const fetchImpl = () => { throw new Error("No debería consultar Discord"); };
  assert.equal(await resolveDiscordUserId(USER_ID, "guild", "token", fetchImpl), USER_ID);
  assert.equal(await resolveDiscordUserId("<@" + USER_ID + ">", "guild", "token", fetchImpl), USER_ID);
  assert.equal(await resolveDiscordUserId("<@!" + USER_ID + ">", "guild", "token", fetchImpl), USER_ID);
});

test("resuelve el nombre de usuario exacto dentro del servidor", async () => {
  let requestedUrl;
  const fetchImpl = async (url, options) => {
    requestedUrl = new URL(url);
    assert.equal(options.headers.Authorization, "Bot token");
    return Response.json([
      { user: { id: USER_ID, username: "Jugador" } },
      { user: { id: "223456789012345678", username: "JugadorOtro" } }
    ]);
  };
  assert.equal(await resolveDiscordUserId("@Jugador", "guild", "token", fetchImpl), USER_ID);
  assert.equal(requestedUrl.pathname, "/api/v10/guilds/guild/members/search");
  assert.equal(requestedUrl.searchParams.get("query"), "Jugador");
});

test("rechaza nombres que no coinciden exactamente", async () => {
  const fetchImpl = async () => Response.json([
    { user: { id: USER_ID, username: "JugadorOtro" } }
  ]);
  await assert.rejects(
    resolveDiscordUserId("Jugador", "guild", "token", fetchImpl),
    /No se encontró el nombre de usuario exacto/
  );
});

test("requiere servidor para resolver nombres, pero no para IDs", async () => {
  await assert.rejects(
    resolveDiscordUserId("Jugador", null, "token"),
    /dentro de un servidor/
  );
  assert.equal(await resolveDiscordUserId(USER_ID, null, ""), USER_ID);
});

test("explica cuando Discord no permite buscar miembros", async () => {
  const fetchImpl = async () => new Response(null, { status: 403 });
  await assert.rejects(
    resolveDiscordUserId("Jugador", "guild", "token", fetchImpl),
    /Server Members Intent/
  );
});
