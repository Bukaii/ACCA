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
- `acca_stats/`: cálculos y reportes actuales de Sheets. `web_export.py` serializa datos ya procesados a un contrato público; no realiza llamadas HTTP ni lee secretos.
- `data/web/`: snapshot JSON público versionado. Debe regenerarse desde datos oficiales; no editar estadísticas a mano.
- `web/`: HTML/CSS/JS estático. Solo consume JSON público relativo; no tiene acceso a Supabase privado.
- `docs/` y `tests/`: contrato, arquitectura y validación automatizada.

## Exportación web

El comando `python -m acca_stats export-web --input <archivo-procesado.json> --output data/web` acepta un paquete estructurado de partidas procesadas. Solo exporta partidas con cinco aliases ACCA únicos y resultado válido (victoria/derrota). Los paquetes de entrada deben generarse en un entorno confiable a partir de los archivos y registros canónicos de Supabase. El exportador no sustituye el pipeline actual de Sheets ni modifica el Worker.

## GitHub Pages

`.github/workflows/deploy-pages.yml` publica el contenido de `web/` en la raíz del artefacto y copia `data/web/` bajo `data/web/`, manteniendo URLs relativas compatibles con el subpath `/ACCA/`. El workflow publica snapshots versionados; no consulta Supabase ni requiere secretos Riot/Google/Supabase.

## Límites de esta etapa

Esta etapa define estructura, serialización, pruebas y publicación estática. No implementa aún una extracción automática desde Supabase hacia el formato de entrada ni modifica el proceso de sincronización de Google Sheets. Esa integración debe añadirse después como proceso confiable, con permisos mínimos y validación de datos, sin exponer secretos al sitio.
