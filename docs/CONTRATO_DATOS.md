# ACCA — contrato de datos (v5)

## 1. Fuente de verdad y responsabilidades

- Los payloads originales de Riot se conservan comprimidos en el bucket privado de Supabase Storage `acca-riot-json` como `<MATCH_ID>/match.json.gz` y `<MATCH_ID>/timeline.json.gz`. `acca_match_archives` mantiene su índice, hashes y categoría `match_type`; `acca_match_jobs` conserva la misma categoría durante el procesamiento; `acca_player_accounts` relaciona cuentas Riot con alias ACCA mediante una clave primaria compuesta (`puuid`, `alias_key`): una misma cuenta Riot puede vincularse a varios perfiles y cada perfil puede vincular varias cuentas. `acca_players.discord_user_id` almacena opcionalmente el ID de Discord asociado al alias; se publica en los datos de identidad del jugador para construir el enlace a su perfil. El Worker resuelve el nombre visible consultando Discord con el token del bot y no lo almacena en la base de datos.
- Supabase/Postgres y Storage son la única fuente canónica. Las vistas, agregados y JSON de `data/web/` son salidas derivadas y regenerables. Los archivos originales de Riot y los registros canónicos de Supabase prevalecen sobre cualquier dato derivado.
- El único flujo operativo es Discord → Cloudflare Worker/Queues → Riot API → Supabase → exportación JSON (`data/web/*.json`) → dashboard web en Cloudflare Pages (`web/`). El Worker archiva y valida; también sincroniza `profile_icon_id` y `summoner_level` desde Riot SUMMONER-V4 en `acca_player_accounts`, y el exportador genera los datos públicos desde Supabase.
- El exportador web admite dos modos: `--input <archivo.json>` para pruebas/uso local con datos ya procesados, y modo Supabase (sin `--input`) para leer los archivos canónicos y `acca_player_accounts` desde un entorno confiable. El modo Supabase usa `SUPABASE_URL` y `SUPABASE_SECRET_KEY` solo en el proceso privado; transforma cada partida mediante una lista permitida de campos y nunca publica PUUID, payloads completos ni credenciales. No conecta desde el frontend.

## 2. Categorías y elegibilidad de partidas

Cada partida archivada tiene una categoría persistida en `match_type`, tanto en `acca_match_archives` como en `acca_match_jobs`:
- `flex`: partidas normales de Flex, categoría oficial y única incluida actualmente en las estadísticas públicas.
- `scrim`: partidas de entrenamiento, archivadas pero excluidas de las estadísticas oficiales.
- `tournament`: partidas de torneos, categoría reservada y excluida de las estadísticas oficiales hasta que se implemente su análisis.

Cada archivo tiene además `is_enabled` (`boolean`, predeterminado `true`) en `acca_match_archives` y `acca_match_jobs`. Es un interruptor independiente de la categoría: al ponerlo en `false`, la partida permanece archivada en Storage, pero se excluye de la exportación pública, estadísticas y rankings. Reactivarla restaura su contabilización en la siguiente sincronización.

El comando `/partida` permite elegir la categoría con la opción `tipo`; si se omite, se usa `flex`. El comando restringido `/partida-control` permite activar o desactivar una partida ya archivada; el Worker autoriza exclusivamente al usuario de Discord configurado como responsable. La búsqueda se realiza por `match_id` exacto en la clave primaria de `acca_match_archives`, sin catálogos de IDs en el repositorio. Las partidas históricas se clasifican como `flex` por defecto para conservar el comportamiento y las estadísticas actuales.

Una partida `flex` se incluye en estadísticas oficiales y en el dashboard únicamente cuando:
1. Hay exactamente cinco alias ACCA distintos identificados.
2. Los cinco pertenecen al mismo equipo de Riot en esa partida.
3. La identidad de las cuentas y el equipo no son ambiguos.
4. El resultado es `VICTORIA` o `DERROTA`.

Si falta algún jugador, hay alias repetidos, cuentas sin resolver o ambigüedad entre equipos, la partida permanece `PENDIENTE` en el flujo operativo y no se exporta como partida oficial. Si un mismo PUUID está vinculado a más de un alias ACCA, esa identidad se considera ambigua para las partidas: no se atribuye a ninguno de esos perfiles ni se cuenta como varios jugadores. La vinculación múltiple se conserva en el registro, pero no duplica participantes ni estadísticas. Los remakes tampoco se incluyen en métricas de victoria/derrota. El exportador descarta entradas que no cumplan el mínimo estructural; no resuelve identidades ni cambia estados operativos.

## 3. Convenciones comunes

- JSON UTF-8, nombres de propiedades `snake_case`, sin comentarios ni valores `NaN`/Infinity.
- `schema_version` es un entero. La versión vigente de este contrato es `5`.
- Fechas: ISO 8601 UTC; `generated_at` puede ser `null` en snapshots iniciales aún no generados.
- Identificadores de partida, aliases, Riot IDs, nombres de campeones/objetos y parches son texto.
- Contadores y duraciones son enteros no negativos; tasas, promedios y métricas pueden ser decimales.
- Los porcentajes se expresan en escala 0–100 y se nombran con sufijo `_pct`.
- `games`, `wins`, `losses`, `winrate_pct` y `wilson_min_95_pct` describen el mismo conjunto de partidas. `wilson_min_95_pct` es el límite inferior del intervalo de confianza de Wilson bilateral al 95 %, calculado sobre victorias/partidas válidas. Con cero partidas todos los contadores y porcentajes son 0; no se presenta ese cero como rendimiento observado.
- Los arrays vacíos significan que no hay observaciones. No se insertan jugadores, partidas, campeones ni métricas de demostración.

## 4. Entrada del exportador

El modo local `python -m acca_stats export-web --input <archivo.json> [--output data/web]` recibe el siguiente documento estructurado. Sin `--input`, el comando obtiene los archivos originales desde Supabase Storage y resuelve las cuentas registradas desde `acca_player_accounts`:

```json
{
  "generated_at": "2026-01-01T00:00:00Z",
  "matches": [
    {
      "match_id": "ID_RIOT",
      "date_utc": "2026-01-01T00:00:00Z",
      "result": "VICTORIA",
      "duration_seconds": 1800,
      "patch": "VERSIÓN",
      "mode": "CLASSIC",
      "side": "AZUL",
      "composition_acca": null,
      "composition_rival": null,
      "participants": [
        {
          "alias": "ALIAS_REAL",
          "riot_id": null,
          "champion": "CAMPEÓN",
          "role": "MIDDLE",
          "kills": 0,
          "deaths": 0,
          "assists": 0,
          "damage": 0,
          "gold": 0,
          "cs": 0,
          "vision": 0,
          "kill_participation_pct": 0,
          "items": []
        }
      ],
      "objectives": {},
      "events": [],
      "builds": []
    }
  ]
}
```

El ejemplo describe la forma, no datos reales para publicar. Cada partida exportable debe traer cinco participantes con aliases únicos. Los campos opcionales ausentes se representan con `null`, `{}` o `[]` según el tipo.

## 5. Archivos públicos de `data/web/`

### 5.1 `overview.json`

Objeto raíz:
- `schema_version: integer`
- `generated_at: string | null`
- `status: "EMPTY" | "READY"`
- `matches_count: integer`: partidas oficiales incluidas.
- `players_count: integer`: aliases con al menos una partida oficial.
- `registered_players_count: integer`: total de aliases registrados, tengan o no partidas oficiales.
- `metrics: Performance`: rendimiento agregado del equipo ACCA.
- `recent_matches: Match[]`: hasta cinco partidas oficiales más recientes.

`Performance`:
- `games`, `wins`, `losses`: enteros.
- `winrate_pct`, `wilson_min_95_pct`: números 0–100.
- `averages`: objeto con `kills`, `deaths`, `assists`, `damage`, `gold`, `cs`, `vision`, `kda`, `damage_per_min`, `gold_per_min`, `cs_per_min`, `vision_per_min` y `kill_participation_pct`.

### 5.2 `players/<ALIAS>.json`

Un archivo por alias real, con el alias exacto codificado como nombre de archivo. No se crean perfiles de ejemplo.

- `schema_version`, `generated_at`.
- `player: { alias: string, riot_id: string | null, riot_ids: string[], profile_icon_id: integer, summoner_level: integer }`. `profile_icon_id` y `summoner_level` proceden prioritariamente de Riot SUMMONER-V4 (`profileIconId` y `summonerLevel`), guardados en `acca_player_accounts` junto con `platform_region` y `profile_updated_at`. Si SUMMONER-V4 todavía no devuelve datos, se usa como fallback la participación más reciente de MATCH-V5. Si no existe ninguna fuente, ambos campos valen 0. Los Riot IDs son los nombres públicos vinculados al alias. No publicar PUUID, región de plataforma ni marcas de sincronización.
- Se genera un perfil para cada fila de `acca_players`, aunque no tenga cuentas Riot vinculadas ni partidas oficiales. En ese caso, `performance` contiene contadores y promedios en cero, mientras que `radar`, historiales y distribuciones quedan vacíos.
- `performance: Performance`.
- `radar: { metric: string, value: number }[]`: promedios de KDA, participación en asesinatos, daño/min, oro/min, CS/min y visión/min. Son valores observados, no percentiles normalizados.
- `time_series: { match_id, date_utc, result, kda, damage, gold, cs, vision }[]`: una observación por partida, en orden cronológico.
- `champions[]`: `champion`, `champion_name`, `games`, `wins`, `losses`, `winrate_pct`, `wilson_min_95_pct`, `wilson_lower_pct`, `kda`, `avg_kills`, `avg_deaths`, `avg_assists`, `cs_per_min`, `gold_per_min`, `damage_per_min`, `kill_participation_pct` y `main_role`. Los promedios se calculan sobre las partidas del campeón; `main_role` es el rol más frecuente y los empates se resuelven alfabéticamente.
- `roles: { role, games, wins, losses, winrate_pct, wilson_min_95_pct, kda }[]`; `kda` es el promedio de KDA individual en las partidas de ese rol.
- `items: { id, name, gold_total, is_completed, is_trinket, games, purchases, wins, losses, winrate_pct, wilson_min_95_pct, wilson_lower_pct, kda }[]`: metadatos de Data Dragon por parche, partidas donde apareció, compras observadas, resultados y KDA medio. Orden: `games` desc., `winrate_pct` desc., `gold_total` desc. y `name` asc. `purchases` puede ser 0 si solo se conoce el inventario final. `wilson_lower_pct` es un alias compatible del mismo límite inferior que `wilson_min_95_pct`.
- `played_with: { alias: string | null, riot_id: string | null, profile_icon_id: integer, games, wins, losses, winrate_pct, wilson_min_95_pct }[]`: compañeros del mismo equipo en partidas del jugador, agrupados por alias o Riot ID.
- `duos: { alias, games, wins, losses, winrate_pct, wilson_min_95_pct }[]`: compañero en partidas compartidas; se conserva para compatibilidad.
- `teams_of_five: { aliases: string[5], games, wins, losses, winrate_pct, wilson_min_95_pct }[]`.
- `matches: PlayerMatch[]`: historial del jugador con `match_id`, `date_utc`, `result`, `duration_seconds`, `champion`, `champion_name`, `role` y métricas individuales. Cada entrada incluye `participants[]` (los diez participantes públicos con la lista permitida de `matches.json`), `item_catalog`, `objectives`, `bans`, `mode` y `side` para desplegar el enfrentamiento completo. Ninguna fila incluye PUUID.

### 5.3 `matches.json`

Objeto raíz:
- `schema_version`, `generated_at`, `count: integer`.
- `matches: Match[]`, ordenadas de más reciente a más antigua.

Cada `Match` contiene `match_id`, `match_type` (actualmente siempre `flex` en el dashboard oficial), `date_utc`, `result`, `duration_seconds`, `patch`, `mode`, `side`, `composition_acca`, `composition_rival`, `participants`, `acca_players`, `bans`, `item_catalog`, `objectives`, `events` y `builds`.

`participants` contiene los diez participantes, ordenados por equipo (`team_id` 100 y 200) y rol (`TOP`, `JUNGLE`, `MIDDLE`, `BOTTOM`, `UTILITY`). Cada fila pública incluye `alias` (null para rivales), `riot_id`, `profile_icon_id`, `summoner_level`, `is_acca`, `team_id`, `win`, `champion_name`, `champion_level`, `role`, `kills`, `deaths`, `assists`, `kda`, `kill_participation_pct`, `cs`, `cs_per_min`, `gold_earned`, `damage_to_champions`, `damage_per_min`, `damage_taken`, `vision_score`, `vision_per_min`, `wards_placed`, `wards_killed`, `control_wards`, `final_items: integer[7]`, `summoner_spells: integer[2]` y `runes: { primary_style, keystone, secondary_style, secondary_selections: integer[0..2] }`; `secondary_selections` contiene los identificadores de las dos runas elegidas en la rama secundaria, en el orden recibido de Riot..

`acca_players` conserva las cinco filas ACCA usadas para agregados. `bans` contiene `team_100` y `team_200` con IDs de campeón. `objectives` incluye ambos equipos y las claves `acca`/`rival`, con contadores `baron`, `dragon`, `herald`, `voidgrubs`, `tower` e `inhibitor`. `item_catalog` mapea cada ID a `id`, `name`, `gold_total`, `is_completed` e `is_trinket`, resueltos desde Data Dragon cacheado por parche. No se exportan PUUID, identificadores privados de cuenta ni payloads Riot completos.

`events`, `builds` y `objectives` contienen exclusivamente datos procesados aptos para publicación. No se deben copiar objetos completos de Riot si incluyen campos internos o datos no necesarios.

### 5.4 `leaderboards.json`

Objeto raíz con `schema_version`, `generated_at` y:
- `players[]`: `alias` + `Performance`, solo aliases con al menos una partida oficial (para rankings).
- `registered_players[]`: `alias`, `riot_id`, `riot_ids[]`, `profile_icon_id`, `summoner_level`, `discord_user_id` (opcional) y `games`, para el selector y la lista de perfiles; incluye todos los aliases de `acca_players`.
- `players/index.json`: índice de perfiles con `schema_version`, `generated_at`, `count` y `players[]`; cada entrada contiene los campos de identidad, icono, nivel, ID de Discord y partidas de `registered_players[]`.
- `champions[]`: `champion` + registro de partidas y `averages.kda`.
- `roles[]`: `role` + registro de partidas y `averages.kda`.
- `duos[]`: `aliases: string[2]` + registro de partidas compartidas.
- `teams_of_five[]`: `aliases: string[5]` + registro de partidas compartidas.
- `items[]`: `item`, `games`, `purchases`.

Los rankings se ordenan de forma determinista. Para rankings de resultados, priorizar `wilson_min_95_pct`, luego tamaño de muestra y finalmente nombre. La UI debe mostrar el tamaño de muestra junto al porcentaje.

## 6. Auditoría operativa

- acca_audit_logs es el registro canónico e inmutable de actividad operativa del proyecto. Almacena altas y actualizaciones de jugadores/cuentas, vinculaciones de Discord, solicitudes de partidas, cambios de estado del procesamiento y errores relevantes.
- Cada evento conserva fecha UTC, tipo, categoría (jugadores, partidas o sistema), actor de Discord cuando está disponible, servidor, entidad afectada, resumen, detalles estructurados y origen (worker o historical_backfill).
- `/jugador-desvincular` recibe alias y Riot ID, resuelve el PUUID mediante Riot Account-V1 y elimina únicamente la relación compuesta (`puuid`, `alias_key`). No elimina el perfil ACCA ni las demás cuentas asociadas al alias. Las operaciones exitosas y fallidas se registran en `acca_audit_logs` sin almacenar PUUID.
- Se auditan los comandos de Discord y las interacciones de navegación de ayuda. Los cambios de estado de partidas se registran desde el Worker al actualizar acca_match_jobs, incluyendo estado anterior/nuevo y motivo cuando exista; los cambios de `is_enabled` registran valor anterior/nuevo, categoría y actor. También se registran solicitudes, rechazos y reintentos. Los cambios de jugadores se registran al completar o rechazar /jugador, junto con las modificaciones efectivas de icono/nivel detectadas por la sincronización automática de perfiles Riot.
- No almacenar PUUID, payloads originales de Riot, tokens, claves, contenido de interacciones completo ni secretos en los detalles de auditoría.
- RLS permanece habilitado sin políticas de lectura para anon/authenticated; solo el Worker con SUPABASE_SECRET_KEY accede a la tabla. El dashboard consume los eventos mediante GET /api/logs, que valida el origen del dashboard y pagina resultados. Las vistas normal y de prueba consultan GET /api/pending-matches, que valida el origen de Cloudflare Pages y expone únicamente `match_id`, `status`, `error_message` y `updated_at` de trabajos activos y aceptados durante las últimas 24 horas. No publica identificadores de usuarios ni payloads de Riot. Una partida aceptada deja el seguimiento cuando aparece en el JSON publicado de la vista correspondiente (`data/web/matches.json` o `data/web-test/matches.json`); entonces se muestra con el formato normal del historial.
- web/logs.html conserva el header y footer del dashboard, pero no aparece en la navegación principal. Su entrada visible está únicamente en el panel Registro ACCA del resumen. La página requiere haber llegado desde ese enlace en la sesión actual.
- La migración de control de contabilización agrega `is_enabled` a los índices de archivos y trabajos, con valor inicial `true` para preservar las estadísticas existentes. La búsqueda por `match_id` aprovecha la clave primaria ya indexada; un índice parcial por categoría y fecha acelera la exportación de partidas activas.

La migración inicial reconstruye eventos de referencia desde las filas actuales de acca_players, acca_player_accounts, acca_match_jobs y acca_match_archives. Estos registros se marcan como historical_backfill: recuperan las fechas y estados que todavía existen, pero no inventan un historial de modificaciones que la base anterior no almacenaba.

## 7. Estado vacío (cero partidas)

Los cuatro documentos globales deben existir y ser JSON válido aunque no haya partidas:
- `overview.json`: `status: "EMPTY"`, contadores en 0, `metrics.games/wins/losses` y porcentajes en 0, promedios en 0 y `recent_matches: []`.
- `matches.json`: `count: 0`, `matches: []`.
- `leaderboards.json`: todos los arrays vacíos.
- Se crea `players/index.json` y `players/<ALIAS>.json` para cada jugador registrado, incluso con cero partidas oficiales. No se crean perfiles ficticios; la fuente es el registro canónico `acca_players`.
- La web debe comunicar “Todavía no hay partidas oficiales registradas” o un estado vacío equivalente. No debe mostrar datos de ejemplo ni confundir cero observaciones con 0 % de rendimiento medido.

## 8. Seguridad y publicación

- `SUPABASE_SECRET_KEY`, `RIOT_API_KEY`, tokens de Discord/Cloudflare y cualquier otro secreto están prohibidos en frontend, JSON públicos, HTML, JavaScript, artefactos de Pages, logs, fixtures y commits.
- El frontend estático no lee variables de entorno privadas, no llama a Supabase privado y no solicita credenciales. Solo descarga `data/web/*.json` publicados expresamente.
- No publicar PUUID, payloads Riot completos, timelines crudos, tokens ni datos de autenticación. Publicar solo campos derivados necesarios para analítica del grupo.
- GitHub Actions mantiene los secretos únicamente en los jobs que los necesitan. `sync.yml` regenera snapshots tras la sincronización y los confirma en Git solo cuando cambia el contenido; la finalización exitosa de `Sincronizar ACCA` activa el workflow que construye el sitio y lo despliega en Cloudflare Pages. El artefacto de publicación contiene `web/`, `data/web/` y `data/web-test/`; nunca contiene secretos ni payloads originales.
- El exportador no modifica el contrato de Discord ni el ingreso gestionado por Cloudflare Worker/Queues. El Worker actualiza los perfiles al registrar cuentas, al procesar partidas y mediante el cron; limita las consultas repetidas a una por cuenta cada 24 horas, salvo que una partida identifique otra región de plataforma. La ausencia temporal de un perfil en una región no bloquea el archivado de partidas.
