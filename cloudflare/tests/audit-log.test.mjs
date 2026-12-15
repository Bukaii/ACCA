import test from "node:test";
import assert from "node:assert/strict";
import { createAuditEvent, recordAudit } from "../src/audit-log.mjs";

test("createAuditEvent normalizes audit metadata and preserves structured details", () => {
  const event = createAuditEvent({
    eventType: "ACCOUNT_LINKED",
    category: "jugadores",
    actor: { id: "12345678901234567", username: "Bukai_" },
    guildId: "98765432109876543",
    entityType: "player_account",
    entityId: "lyan",
    summary: "Cuenta Riot vinculada",
    details: { riot_id: "Name#TAG" },
  });

  assert.equal(event.event_type, "ACCOUNT_LINKED");
  assert.equal(event.category, "jugadores");
  assert.equal(event.actor_discord_id, "12345678901234567");
  assert.equal(event.actor_username, "Bukai_");
  assert.equal(event.guild_id, "98765432109876543");
  assert.deepEqual(event.details, { riot_id: "Name#TAG" });
  assert.equal(event.source, "worker");
});

test("createAuditEvent falls back to the system category and limits text fields", () => {
  const event = createAuditEvent({
    category: "unexpected",
    eventType: "X".repeat(100),
    summary: "S".repeat(300),
    entityId: "E".repeat(150),
  });

  assert.equal(event.category, "sistema");
  assert.equal(event.event_type.length, 80);
  assert.equal(event.summary.length, 240);
  assert.equal(event.entity_id.length, 120);
});

test("recordAudit writes one normalized event without exposing a failure to the operation", async () => {
  let request;
  const supa = async (_env, path, options) => {
    request = { path, options };
  };

  await recordAudit({}, supa, {
    eventType: "MATCH_REQUESTED",
    category: "partidas",
    entityId: "LA2_123",
    summary: "Solicitud de partida",
  });

  assert.equal(request.path, "/rest/v1/acca_audit_logs");
  assert.equal(request.options.method, "POST");
  assert.equal(JSON.parse(request.options.body).event_type, "MATCH_REQUESTED");
});

test("recordAudit swallows storage errors so logging does not interrupt registration", async () => {
  const originalError = console.error;
  console.error = () => {};
  try {
    await assert.doesNotReject(() => recordAudit({}, async () => {
      throw new Error("database unavailable");
    }, { summary: "Test" }));
  } finally {
    console.error = originalError;
  }
});
