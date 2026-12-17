const VISIBLE_MATCH_STATUSES = new Set([
  "PENDIENTE",
  "PROCESANDO",
  "ERROR",
  "ARCHIVADA",
]);

export function normalizeMatchJobs(jobs) {
  if (!Array.isArray(jobs)) return [];

  return jobs.flatMap((job) => {
    const matchId = String(job?.match_id || "").trim();
    const status = String(job?.status || "").trim().toUpperCase();
    if (!matchId || !VISIBLE_MATCH_STATUSES.has(status)) return [];

    return [{
      match_id: matchId,
      status,
      error_message: String(job.error_message || "").slice(0, 240),
      updated_at: typeof job.updated_at === "string" ? job.updated_at : null,
    }];
  });
}
