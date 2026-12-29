export function riotAccountLookupError(status) {
  if (status === 401) {
    return "Riot rechazó la autenticación (HTTP 401). Revisá que el secreto RIOT_API_KEY del Worker de Cloudflare tenga una clave válida y vigente.";
  }
  if (status === 403) {
    return "Riot denegó el acceso (HTTP 403). Revisá la vigencia y los permisos de RIOT_API_KEY en los secretos del Worker de Cloudflare.";
  }
  return "Riot respondió HTTP " + status + " al autenticar la consulta.";
}
