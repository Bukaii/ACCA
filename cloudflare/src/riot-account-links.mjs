export function uniqueAccountAliases(accounts) {
  const aliasesByPuuid = new Map();

  for (const account of accounts || []) {
    const puuid = String(account?.puuid || "");
    const alias = String(account?.alias_key || "");
    if (!puuid || !alias) continue;

    const aliases = aliasesByPuuid.get(puuid) || new Set();
    aliases.add(alias);
    aliasesByPuuid.set(puuid, aliases);
  }

  return new Map(
    [...aliasesByPuuid]
      .filter(([, aliases]) => aliases.size === 1)
      .map(([puuid, aliases]) => [puuid, aliases.values().next().value])
  );
}
