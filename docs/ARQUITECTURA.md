# Arquitectura ACCA

Discord → Cloudflare Worker/Queues → Riot API → Supabase → exportación JSON a GitHub → Cloudflare Pages conectado al repositorio `Bukaii/ACCA` (rama `main`), que ejecuta `scripts/build_dashboard.sh` y publica el dashboard.

Supabase es la única fuente canónica. El dashboard web es la única salida de visualización.

## Capas

- `cloudflare/`: comandos, permisos, consulta Riot, Queue, validación del roster y archivo en Supabase. No publica reportes.
- `acca_stats/`: cálculos puros y exportación del contrato público; `export-web` admite `--input` o lee desde Supabase.
- `data/web/`: snapshots JSON públicos regenerables desde Supabase.
- `web/`: interfaz estática que consume JSON público y no accede a Supabase privado.

## Elegibilidad

Una partida queda `ARCHIVADA` cuando los dos payloads están guardados y verificados en Supabase y existen exactamente cinco alias ACCA distintos en el mismo equipo de Riot. Si faltan jugadores o hay ambigüedad, queda `PENDIENTE`. Los reintentos son idempotentes.
