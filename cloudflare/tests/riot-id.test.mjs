import assert from "node:assert/strict";
import test from "node:test";

import { normalizeRiotId } from "../src/riot-id.mjs";

test("elimina caracteres invisibles de aislamiento bidireccional", () => {
  assert.equal(normalizeRiotId("\u2066NachoX35\u2069#\u2066LAS\u2069"), "NachoX35#LAS");
});

test("normaliza Unicode y conserva el Riot ID visible", () => {
  assert.equal(normalizeRiotId("  Cafe\u0301#LAS  "), "Café#LAS");
});

test("acepta valores vacíos sin producir texto inesperado", () => {
  assert.equal(normalizeRiotId(null), "");
});
