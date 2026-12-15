const DISCORD_API = "https://discord.com/api/v10";

export async function resolveDiscordUserId(input, guildId, botToken, fetchImpl = fetch) {
  const value = String(input || "").trim();
  if (!value) return null;

  const mention = value.match(/^<@!?([0-9]{17,20})>$/);
  if (mention) return mention[1];
  if (/^[0-9]{17,20}$/.test(value)) return value;

  const username = value.startsWith("@") ? value.slice(1) : value;
  if (!username || /\\s/.test(username)) {
    throw new Error("Discord inválido. Indicá un ID, una mención o un nombre de usuario exacto.");
  }
  if (!guildId) {
    throw new Error("Para resolver un nombre de usuario de Discord, ejecutá /jugador dentro de un servidor. También podés indicar directamente su ID.");
  }
  if (!botToken) {
    throw new Error("No está configurado el token del bot para buscar miembros de Discord.");
  }

  const url = new URL(DISCORD_API + "/guilds/" + encodeURIComponent(guildId) + "/members/search");
  url.searchParams.set("query", username);
  url.searchParams.set("limit", "1000");
  const response = await fetchImpl(url, {
    headers: { Authorization: "Bot " + botToken }
  });
  if (!response.ok) {
    if (response.status === 403) {
      throw new Error("Discord no permitió buscar miembros. Habilitá Server Members Intent en el portal de desarrolladores.");
    }
    throw new Error("Discord respondió HTTP " + response.status + " al buscar el usuario.");
  }

  const members = await response.json();
  const matches = (Array.isArray(members) ? members : []).filter(member =>
    String(member.user?.username || "").toLocaleLowerCase("en") === username.toLocaleLowerCase("en")
  );
  if (!matches.length) {
    throw new Error("No se encontró el nombre de usuario exacto @" + username + " en este servidor.");
  }
  if (matches.length > 1) {
    throw new Error("Hay más de un miembro coincidente con @" + username + ". Indicá su ID de Discord.");
  }
  return matches[0].user.id;
}
