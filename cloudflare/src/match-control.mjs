export const MATCH_CONTROL_OWNER_ID = "779562633405530113";

export function canControlMatches(discordUserId) {
  return String(discordUserId || "") === MATCH_CONTROL_OWNER_ID;
}
