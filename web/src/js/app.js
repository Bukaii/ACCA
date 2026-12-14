const DATA_ROOT = "./data/web";
const $ = (selector) => document.querySelector(selector);
const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[char]));
const number = (value) => new Intl.NumberFormat("es-UY", { maximumFractionDigits: 2 }).format(value ?? 0);
const date = (value) => value ? new Date(value).toLocaleDateString("es-UY", { timeZone: "UTC" }) : "—";
const empty = (message) => '<p class="empty-state">' + escapeHtml(message) + "</p>";
async function load(path) {
  const response = await fetch(DATA_ROOT + "/" + path, { cache: "no-cache" });
  if (!response.ok) throw new Error("No se pudo cargar " + path);
  return response.json();
}
function table(headers, rows) {
  if (!rows.length) return empty("Todavía no hay partidas oficiales registradas.");
  return "<table><thead><tr>" + headers.map((h) => "<th>" + escapeHtml(h) + "</th>").join("") +
    "</tr></thead><tbody>" + rows.map((row) => "<tr>" + row.map((cell) => "<td>" + escapeHtml(cell) + "</td>").join("") + "</tr>").join("") + "</tbody></table>";
}
function status(message) { const node = $("#page-status"); if (node) node.textContent = message; }
async function overviewPage() {
  const data = await load("overview.json");
  const hasSample = data.metrics.games > 0;
  const values = [
    ["Partidas oficiales", data.matches_count, "Roster ACCA completo"],
    ["Jugadores", data.players_count, "Con actividad registrada"],
    ["Winrate", hasSample ? number(data.metrics.winrate_pct) + "%" : "—", hasSample ? number(data.metrics.games) + " partidas" : "Sin muestra"],
    ["Límite inferior Wilson 95%", hasSample ? number(data.metrics.wilson_min_95_pct) + "%" : "—", hasSample ? "Intervalo de confianza al 95%" : "Sin muestra"],
  ];
  $("#overview-kpis").innerHTML = values.map(([label, value, note]) =>
    '<div class="kpi"><span class="kpi-label">' + escapeHtml(label) + '</span><strong class="kpi-value">' +
    escapeHtml(value) + '</strong><p class="kpi-note">' + escapeHtml(note) + "</p></div>").join("");
  $("#generated-at").textContent = data.generated_at ? "Actualizado " + date(data.generated_at) : "Snapshot no generado";
  $("#recent-matches").innerHTML = table(["Partida", "Fecha", "Resultado", "Duración", "Jugadores"], (data.recent_matches || []).map((m) =>
    [m.match_id, date(m.date_utc), m.result, Math.round((m.duration_seconds || 0) / 60) + " min", (m.participants || []).map((p) => p.alias).join(", ")]));
  if (data.status === "EMPTY") status("Todavía no hay partidas oficiales registradas.");
}
async function playersPage() {
  const data = await load("leaderboards.json");
  const root = $("#players-list");
  if (!data.players.length) { root.innerHTML = empty("Todavía no hay perfiles con partidas oficiales."); return; }
  root.innerHTML = data.players.map((p) => '<a class="player-link" href="#' + encodeURIComponent(p.alias) +
    '"><strong>' + escapeHtml(p.alias) + '</strong><span>' + p.games + " partidas · " + number(p.winrate_pct) + "% WR</span></a>").join("");
  root.addEventListener("click", async (event) => {
    const link = event.target.closest("a[href^='#']");
    if (!link) return;
    event.preventDefault();
    const alias = decodeURIComponent(link.getAttribute("href").slice(1));
    const detail = await load("players/" + encodeURIComponent(alias) + ".json");
    const target = $("#player-detail");
    target.hidden = false;
    target.innerHTML = "<h2>" + escapeHtml(detail.player.alias) + "</h2><p>Winrate " + number(detail.performance.winrate_pct) +
      "% · Wilson 95% " + number(detail.performance.wilson_min_95_pct) + "% · " +
      detail.performance.games + " partidas</p>" +
      table(["Fecha", "Campeón", "Rol", "KDA", "Resultado"], detail.matches.map((m) =>
        [date(m.date_utc), m.champion, m.role, number(m.kda), m.result]));
    target.scrollIntoView({ behavior: "smooth", block: "start" });
  });
}
async function matchesPage() {
  const data = await load("matches.json");
  $("#matches-table").innerHTML = table(["Partida", "Fecha", "Resultado", "Duración", "Composición ACCA"], data.matches.map((m) =>
    [m.match_id, date(m.date_utc), m.result, Math.round(m.duration_seconds / 60) + " min", m.composition_acca || "—"]));
}
async function leaderboardsPage() {
  const data = await load("leaderboards.json");
  const groups = [
    ["Jugadores", data.players, "alias"],
    ["Campeones", data.champions, "champion"],
    ["Roles", data.roles, "role"],
    ["Dúos", data.duos, "aliases"],
    ["Equipos de cinco", data.teams_of_five, "aliases"],
  ];
  $("#leaderboards").innerHTML = groups.map(([title, rows, key]) =>
    '<section class="leaderboard-block"><h2>' + escapeHtml(title) + '</h2><div class="table-wrap">' +
    table(["Nombre", "Partidas", "Winrate", "Wilson 95%"], rows.map((r) => [
      Array.isArray(r[key]) ? r[key].join(" + ") : r[key], r.games, number(r.winrate_pct) + "%",
      number(r.wilson_min_95_pct) + "%"
    ])) + "</div></section>").join("");
}
(async () => {
  try {
    const page = document.body.dataset.page;
    if (page === "overview") await overviewPage();
    else if (page === "players") await playersPage();
    else if (page === "matches") await matchesPage();
    else if (page === "leaderboards") await leaderboardsPage();
  } catch (error) { status("No se pudieron cargar los datos del dashboard: " + error.message); }
})();