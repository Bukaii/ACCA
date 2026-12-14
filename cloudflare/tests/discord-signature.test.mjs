import assert from "node:assert/strict";
import test from "node:test";

import { discordPublicKeyMatches } from "../src/discord-signature.mjs";

test("detecta una clave pública de Discord coincidente sin distinguir mayúsculas", () => {
  const key = "a".repeat(64);

  assert.equal(discordPublicKeyMatches(key, key.toUpperCase()), true);
});

test("rechaza claves ausentes, malformadas o diferentes", () => {
  const key = "a".repeat(64);

  assert.equal(discordPublicKeyMatches("", key), false);
  assert.equal(discordPublicKeyMatches(key, "invalid"), false);
  assert.equal(discordPublicKeyMatches(key, "b".repeat(64)), false);
});
