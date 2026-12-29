import assert from "node:assert/strict";
import test from "node:test";

import {
  MATCH_CONTROL_OWNER_ID,
  canControlMatches
} from "../src/match-control.mjs";

test("solo el ID de Discord autorizado puede controlar partidas", () => {
  assert.equal(MATCH_CONTROL_OWNER_ID, "779562633405530113");
  assert.equal(canControlMatches("779562633405530113"), true);
  assert.equal(canControlMatches("779562633405530114"), false);
  assert.equal(canControlMatches(""), false);
  assert.equal(canControlMatches(null), false);
});
