import assert from "node:assert/strict";
import test from "node:test";

import {
  clearGuildCommands,
  clearGuildCommandsForInteraction,
  discoverBotGuildIds
} from "../src/discord-command-sync.mjs";

const originalFetch = globalThis.fetch;

test.afterEach(() => {
  globalThis.fetch = originalFetch;
});

test("discovers every guild accessible to the bot and includes the legacy ACCA guild", async () => {
  const requests = [];
  globalThis.fetch = async url => {
    requests.push(String(url));
    return new Response(JSON.stringify([{ id: "100" }, { id: "200" }]), { status: 200 });
  };

  const result = await discoverBotGuildIds("token", "300");

  assert.deepEqual(result.guildIds, ["300", "100", "200"]);
  assert.equal(result.available, true);
  assert.equal(requests.length, 1);
});

test("paginates the bot guild list when it contains more than 200 servers", async () => {
  const requests = [];
  globalThis.fetch = async url => {
    const parsed = new URL(String(url));
    requests.push(parsed);
    const after = parsed.searchParams.get("after");
    const guilds = after
      ? [{ id: "201" }]
      : Array.from({ length: 200 }, (_, index) => ({ id: String(index + 1) }));
    return new Response(JSON.stringify(guilds), { status: 200 });
  };

  const result = await discoverBotGuildIds("token");

  assert.equal(result.guildIds.length, 201);
  assert.equal(result.available, true);
  assert.equal(requests.length, 2);
  assert.equal(requests[1].searchParams.get("after"), "200");
});

test("falls back to the known ACCA guild when Discord does not expose the guild list", async () => {
  globalThis.fetch = async () => new Response("Unauthorized", { status: 401 });

  const result = await discoverBotGuildIds("token", "300");

  assert.deepEqual(result.guildIds, ["300"]);
  assert.equal(result.available, false);
  assert.equal(result.status, 401);
});


test("keeps every configured ACCA server when Discord guild discovery is unavailable", async () => {
  globalThis.fetch = async () => new Response("Unauthorized", { status: 401 });

  const result = await discoverBotGuildIds("token", ["1454946959835271203", "1035666734717349958"]);

  assert.deepEqual(result.guildIds, ["1454946959835271203", "1035666734717349958"]);
  assert.equal(result.available, false);
  assert.equal(result.status, 401);
});

test("clears and verifies every guild-scoped command for one guild", async () => {
  const calls = [];
  let commands = [{ id: "old", name: "jugador" }, { id: "older", name: "acca" }];
  globalThis.fetch = async (url, options = {}) => {
    calls.push({ url: String(url), method: options.method || "GET" });
    if (options.method === "PUT") {
      commands = JSON.parse(options.body);
      return new Response(JSON.stringify(commands), { status: 200 });
    }
    return new Response(JSON.stringify(commands), { status: 200 });
  };

  const result = await clearGuildCommands("app", "token", "guild");

  assert.deepEqual(result.removed, ["jugador", "acca"]);
  assert.equal(result.verified, true);
  assert.deepEqual(calls.map(call => call.method), ["GET", "PUT", "GET"]);
  assert.ok(calls.every(call => call.url.endsWith("/applications/app/guilds/guild/commands")));
});

test("clears guild-scoped commands when any interaction arrives in that server", async () => {
  const calls = [];
  globalThis.fetch = async (url, options = {}) => {
    calls.push(options.method || "GET");
    return new Response(JSON.stringify([]), { status: 200 });
  };

  const result = await clearGuildCommandsForInteraction({
    DISCORD_APPLICATION_ID: "app",
    DISCORD_BOT_TOKEN: "token"
  }, "guild-on-interaction");

  assert.equal(result.verified, true);
  assert.deepEqual(calls, ["GET", "GET"]);
});
