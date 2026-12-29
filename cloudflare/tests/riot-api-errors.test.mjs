import assert from "node:assert/strict";
import test from "node:test";

import { riotAccountLookupError } from "../src/riot-api-errors.mjs";

test("identifica una API key no autenticada con HTTP 401", () => {
  const message = riotAccountLookupError(401);
  assert.match(message, /HTTP 401/);
  assert.match(message, /RIOT_API_KEY/);
  assert.match(message, /válida y vigente/);
});

test("distingue un rechazo de permisos con HTTP 403", () => {
  const message = riotAccountLookupError(403);
  assert.match(message, /HTTP 403/);
  assert.match(message, /permisos/);
  assert.match(message, /RIOT_API_KEY/);
});

test("conserva un mensaje genérico para otros estados", () => {
  assert.equal(
    riotAccountLookupError(500),
    "Riot respondió HTTP 500 al autenticar la consulta."
  );
});
