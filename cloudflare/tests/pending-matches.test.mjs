import test from "node:test";
import assert from "node:assert/strict";
import { normalizeMatchJobs } from "../src/pending-matches.mjs";

test("normalizeMatchJobs exposes only valid match status fields", () => {
  const jobs = normalizeMatchJobs([
    {
      match_id: "LA2_123",
      status: "PENDIENTE",
      error_message: "Faltan jugadores",
      updated_at: "2026-12-17T12:00:00Z",
      requested_by: "private-user-id",
    },
    { match_id: "LA2_456", status: "PROCESANDO", updated_at: "2026-12-17T12:01:00Z" },
    { match_id: "LA2_789", status: "ERROR", error_message: "Error de Riot" },
    { match_id: "LA2_999", status: "ARCHIVADA" },
    { match_id: "LA2_000", status: "DESCONOCIDO" },
    { status: "PENDIENTE" },
    null,
  ]);

  assert.deepEqual(jobs, [
    {
      match_id: "LA2_123",
      status: "PENDIENTE",
      error_message: "Faltan jugadores",
      updated_at: "2026-12-17T12:00:00Z",
    },
    {
      match_id: "LA2_456",
      status: "PROCESANDO",
      error_message: "",
      updated_at: "2026-12-17T12:01:00Z",
    },
    {
      match_id: "LA2_789",
      status: "ERROR",
      error_message: "Error de Riot",
      updated_at: null,
    },
    {
      match_id: "LA2_999",
      status: "ARCHIVADA",
      error_message: "",
      updated_at: null,
    },
  ]);
  assert.equal("requested_by" in jobs[0], false);
});

test("normalizeMatchJobs limits error text and rejects non-arrays", () => {
  const [job] = normalizeMatchJobs([{
    match_id: "LA2_123",
    status: "PENDIENTE",
    error_message: "x".repeat(300),
  }]);

  assert.equal(job.error_message.length, 240);
  assert.deepEqual(normalizeMatchJobs(null), []);
});
