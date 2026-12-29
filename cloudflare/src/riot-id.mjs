export function normalizeRiotId(value) {
  return String(value || "")
    .replace(/\\p{Cf}/gu, "")
    .normalize("NFC")
    .trim();
}
