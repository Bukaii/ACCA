const AUDIT_CATEGORIES = new Set(["jugadores", "partidas", "sistema"]);

export function createAuditEvent(event) {
  const category = AUDIT_CATEGORIES.has(event.category) ? event.category : "sistema";
  return {
    occurred_at: event.occurredAt || new Date().toISOString(),
    event_type: String(event.eventType || "SYSTEM_EVENT").slice(0, 80),
    category,
    actor_discord_id: event.actor?.id ? String(event.actor.id).slice(0, 32) : null,
    actor_username: event.actor?.username ? String(event.actor.username).slice(0, 100) : null,
    guild_id: event.guildId ? String(event.guildId).slice(0, 32) : null,
    entity_type: event.entityType ? String(event.entityType).slice(0, 40) : null,
    entity_id: event.entityId ? String(event.entityId).slice(0, 120) : null,
    summary: String(event.summary || "Evento ACCA").slice(0, 240),
    details: event.details && typeof event.details === "object" ? event.details : {},
    source: event.source || "worker"
  };
}

export async function recordAudit(env, supa, event) {
  try {
    await supa(env, "/rest/v1/acca_audit_logs", {
      method: "POST",
      headers: { "Content-Type": "application/json", Prefer: "return=minimal" },
      body: JSON.stringify(createAuditEvent(event))
    });
  } catch (error) {
    console.error("ACCA audit log write failed", String(error));
  }
}
