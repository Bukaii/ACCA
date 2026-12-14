# Arquitectura ACCA

## Flujo operativo vigente

```text
Discord (/partida, /jugador, /lista)
        |
        v
Cloudflare Worker + Queues (acca-discord-bot)
        |
        +--> Riot API: Match + Timeline
        |
        v
Supabase Storage privado + Postgres
        |
        +--> publicación existente --> Google Sheets
        |
        +--> proceso confiable de exportación --> data/web/*.json
                                                |
                                                v
                                      GitHub Pages (web/)
```

Discord y Cloudflare mantienen el ingreso y archivo original de partidas. Supabase es la fuente canónica. Google Sheets conserva su función actual de visualización y consulta; el dashboard es otra salida derivada, no una sustitución.

## Capas

- `cloudflare/`: recepción de comandos, validación de permisos, consulta Riot, Queue, archivo privado y publicación inmediata ya existente. No mover ni duplicar responsabilidades en esta etapa.
- `acca_stats/`: cálculos y reportes actuales de Sheets. `web_export.py` serializa el contrato público y construye documentos de partida mediante una lista permitida. El comando `export-web` puede recibir un JSON procesado local o, sin `--input`, leer archivos archivados y el registro de cuentas desde Supabase en un entorno confiable.
- `data/web/`: snapshot JSON público versionado. Debe regenerarse desde datos oficiales; no editar estadísticas a mano.
- `web/`: HTML/CSS/JS estático. Solo consume JSON público relativo; no tiene acceso a Supabase privado.
- `docs/` y `tests/`: contrato, arquitectura y validación automatizada.

## Exportación web

El comando `python -m acca_stats export-web --output data/web` lee directamente los archivos `match.json.gz` y `timeline.json.gz` de Supabase Storage y el registro `acca_player_accounts`, sin consultar Google Sheets ni Riot API. También admite `--input <archivo-procesado.json>` para desarrollo y tests. Solo exporta partidas con exactamente cinco aliases ACCA distintos en un único equipo y resultado válido; los remakes, rosters incompletos o ambiguos quedan fuera. La salida se limita a campos derivados aptos para publicación y nunca contiene PUUID ni payloads Riot completos. El proceso de sincronización existente regenera también estos snapshots tras actualizar Sheets.

## GitHub Pages

`.github/workflows/sync.yml` ejecuta la exportación con el secreto de Supabase en el runner privado y confirma `data/web/` solo si cambió su contenido. El evento `workflow_run` de `.github/workflows/deploy-pages.yml` publica el nuevo snapshot incluso cuando el commit se creó con `GITHUB_TOKEN` (que no dispara otros workflows por `push`). Pages copia `web/` a la raíz del artefacto y `data/web/` bajo `data/web/`, con rutas relativas compatibles con `/ACCA/`; no recibe secretos.

## Seguridad de la exportación

El runner de `sync.yml` es el único contexto que utiliza `SUPABASE_SECRET_KEY`. El frontend y el artefacto de Pages solo reciben los JSON derivados. El workflow no ejecuta comandos de ingreso de partidas: `/partida` en Discord sigue siendo el único canal de registro. Los commits de snapshots no vuelven a disparar `sync.yml`, porque `data/web/**` no forma parte de sus filtros de `push`.


## Marca visual del dashboard

El logo definitivo del grupo debe subirse a `web/src/assets/logo-acca.png`, manteniendo ese nombre y formato PNG. Los cuatro headers cargan actualmente `./src/assets/logo-acca.svg` como respaldo orbital. El atributo `data-logo-path` reserva `./src/assets/logo-acca.png` para el archivo definitivo; cuando se incorpore, se podrá cambiar el `src` de las cuatro imágenes sin alterar la navegación ni los datos. El SVG mantiene las tres esferas y el anillo en degradado cian eléctrico.
