import assert from "node:assert/strict";
import test from "node:test";

import { normalizeMatchId } from "../src/match-id.mjs";

const routes = {
  LA2: "americas",
  NA1: "americas",
  EUW1: "europe"
};

test("acepta un ID completo de LAS y conserva su región", () => {
  assert.equal(normalizeMatchId("LA2_1638964338", routes), "LA2_1638964338");
});

test("acepta el ID numérico sin región y lo normaliza a LA2", () => {
  assert.equal(normalizeMatchId("1638964338", routes), "LA2_1638964338");
});

test("normaliza minúsculas y espacios sin cambiar el ID canónico", () => {
  assert.equal(normalizeMatchId(" la2_1638964338 ", routes), "LA2_1638964338");
  assert.equal(normalizeMatchId(" 1638964338 ", routes), "LA2_1638964338");
});

test("acepta IDs completos de otras regiones soportadas", () => {
  assert.equal(normalizeMatchId("euw1_1638964338", routes), "EUW1_1638964338");
});

test("rechaza IDs incompletos, regiones desconocidas y formatos inválidos", () => {
  assert.equal(normalizeMatchId("", routes), null);
  assert.equal(normalizeMatchId("123", routes), null);
  assert.equal(normalizeMatchId("ZZ1_1638964338", routes), null);
  assert.equal(normalizeMatchId("LA2-1638964338", routes), null);
  assert.equal(normalizeMatchId("LA2_ABC", routes), null);
});
