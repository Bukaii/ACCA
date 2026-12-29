import assert from "node:assert/strict";
import test from "node:test";

import { uniqueAccountAliases } from "../src/riot-account-links.mjs";

test("mantiene las cuentas vinculadas a un único perfil", () => {
  const aliases = uniqueAccountAliases([
    { puuid: "account-a", alias_key: "player-a" },
    { puuid: "account-b", alias_key: "player-b" }
  ]);

  assert.deepEqual([...aliases], [
    ["account-a", "player-a"],
    ["account-b", "player-b"]
  ]);
});

test("no atribuye partidas cuando una cuenta está vinculada a varios perfiles", () => {
  const aliases = uniqueAccountAliases([
    { puuid: "shared-account", alias_key: "player-a" },
    { puuid: "shared-account", alias_key: "player-b" },
    { puuid: "unique-account", alias_key: "player-c" }
  ]);

  assert.equal(aliases.has("shared-account"), false);
  assert.equal(aliases.get("unique-account"), "player-c");
});

test("ignora filas incompletas", () => {
  const aliases = uniqueAccountAliases([
    { puuid: "account-a", alias_key: "" },
    { puuid: "", alias_key: "player-b" }
  ]);

  assert.equal(aliases.size, 0);
});
