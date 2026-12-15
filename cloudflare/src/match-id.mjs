const MATCH_ID_PATTERN = /^([A-Z0-9]{2,5})_(\\d{7,15})$/;
const NUMERIC_MATCH_ID_PATTERN = /^\\d{7,15}$/;

export function normalizeMatchId(raw, routes) {
  const input = String(raw ?? "").trim().toUpperCase();
  const matchId = NUMERIC_MATCH_ID_PATTERN.test(input)
    ? "LA2_" + input
    : input;
  const match = matchId.match(MATCH_ID_PATTERN);

  if (!match || !Object.hasOwn(routes, match[1])) return null;
  return matchId;
}
