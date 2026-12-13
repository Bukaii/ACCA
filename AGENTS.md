# AGENTS.md — ACCA

Lee este archivo completo antes de analizar, planificar o modificar el repositorio. Estas reglas aplican a código, datos, documentación, automatizaciones y presentación visual.

## Propósito y alcance
- ACCA es el proyecto privado de registro y análisis de partidas oficiales de League of Legends del grupo; no tiene fines comerciales ni contempla monetización o anuncios.
- El registro operativo se realiza desde Discord mediante `/partida`, `/jugador` y `/lista`; conserva sus contratos, respuestas y comportamiento.
- El sistema archiva los payloads originales de Riot comprimidos como `match.json.gz` y `timeline.json.gz`, junto con metadata, en Supabase.
- Calcula métricas grupales e individuales: KDA, winrate, límite inferior del intervalo de Wilson al 95 %, roles, campeones, dúos, equipos de cinco, objetos, eventos, compras y builds.
- Publica salidas derivadas en Google Sheets y, en la evolución prevista, en un dashboard web analítico para el grupo mediante GitHub Pages.
- El dashboard debe ser personalizable y permitir explorar, filtrar y comparar rendimiento; no debe alterar ni convertirse en fuente de datos canónica.

## Arquitectura y contratos
- Sigue [`docs/CONTRATO_DATOS.md`](docs/CONTRATO_DATOS.md) como contrato de datos. Si una implementación y este documento discrepan, identifica la discrepancia y actualiza el contrato mediante un cambio explícito; no inventes compatibilidad.
- Los archivos originales comprimidos en Supabase y los registros canónicos `RAW_*`, `acca_match_archives` y `acca_player_accounts` constituyen la fuente de verdad según el modelo vigente. Las hojas visibles de Google Sheets, vistas SQL, agregados y JSON consumidos por el dashboard son salidas derivadas y regenerables.
- No reconstruyas ni reemplaces payloads originales a partir de reportes, hojas, vistas o JSON derivados. Conserva la trazabilidad entre partida, participantes, cuentas y archivos archivados.
- Una partida oficial ACCA requiere exactamente cinco jugadores ACCA distintos identificados sin ambigüedad en el mismo equipo de Riot. Si faltan jugadores, hay cuentas sin resolver o existe ambigüedad, conserva la partida como `PENDIENTE`; no la incorpores a estadísticas oficiales hasta resolverlo.
- Los reintentos y reprocesamientos deben ser idempotentes: volver a enviar un ID no debe duplicar partidas, participantes, archivos ni métricas.
- Mantén separado el ingreso de partidas desde Discord/Cloudflare del proceso de publicación de reportes desde Supabase. No habilites el ingreso manual de partidas desde el workflow de sincronización de Sheets.
- Mantén intacta la integración Discord → Cloudflare Worker/Queues → Supabase y la publicación inmediata o programada hacia Google Sheets. No sustituyas servicios, cambies responsabilidades ni alteres comandos, bindings, endpoints, nombres de secretos o formatos sin una necesidad demostrada y aprobación explícita.
- No expongas `SUPABASE_SECRET_KEY`, `RIOT_API_KEY`, credenciales de Google, tokens de Discord/Cloudflare ni ningún otro secreto en frontend, archivos públicos, logs, fixtures, documentación o commits. Usa secretos de GitHub Actions y secretos/bindings del Worker según corresponda.
- El frontend solo puede consumir datos públicos expresamente preparados para el dashboard. Nunca debe recibir claves privilegiadas ni consultar tablas privadas directamente con credenciales elevadas.

## Organización del repositorio
- Respeta las responsabilidades de `acca_stats/` (cálculo y publicación de estadísticas), `cloudflare/` (Worker, recepción/procesamiento y conexiones operativas), `tests/` (pruebas), `docs/` (contratos y documentación) y `web/` (interfaz estática para GitHub Pages).
- `web/` es la capa de presentación; no traslades allí lógica privilegiada ni conviertas sus archivos publicados en almacenamiento canónico.
- Antes de crear carpetas, mover módulos o renombrar rutas, inspecciona la estructura real y reutiliza la organización existente. No inventes archivos, módulos, workflows o endpoints como si ya existieran.
- En GitHub Pages, construye las rutas de recursos y navegación de forma compatible con despliegues bajo subpaths del repositorio. No asumas que el sitio se sirve desde `/`; comprueba también enlaces internos, assets, fetch de JSON y rutas de navegación.
- Mantén separados los datos originales, las transformaciones, los agregados y la presentación. Evita duplicar cálculos entre Python, Worker y frontend cuando exista una única capa responsable.

## Dashboard y criterio visual
- La dirección visual es oscura, minimalista y grafito, con analítica visual clara y densa inspirada en la experiencia de exploración de datos de DPM.LOL; no copies su marca, contenido ni diseño literalmente.
- Prioriza jerarquía tipográfica, espacio bien medido, contraste legible y superficies discretas. Evita paneles cuadrados repetidos, tarjetas anidadas, bordes decorativos y una interfaz segmentada sin necesidad funcional.
- Presenta KPIs, gráficos, tablas limpias, filtros, comparativas de rendimiento e historiales con escalas, unidades, períodos y definiciones comprensibles.
- Las visualizaciones deben permitir interpretar el dato, no decorarlo. Indica denominadores y tamaños de muestra cuando sean relevantes; distingue ausencia de datos de un valor cero.
- No hardcodees ejemplos, jugadores ficticios, partidas inventadas, resultados de demostración ni métricas de muestra en vistas que se mezclen con estadísticas reales. Los estados vacíos deben ser explícitos y no simular actividad.
- No ocultes incertidumbre ni sesgos de muestra. Para winrate y métricas de proporción, muestra el tamaño de muestra y utiliza el límite inferior del intervalo de Wilson al 95 % cuando corresponda al criterio estadístico del proyecto.
- Mantén filtros y comparaciones coherentes entre páginas; no cambies silenciosamente definiciones de KDA, winrate, roles, dúos, equipos u objetos.

## Calidad, pruebas y validaciones
- Antes de cerrar cambios, ejecuta las pruebas unitarias de Python con `pytest` (o `python -m pytest -q`) y corrige regresiones introducidas.
- Para JavaScript de Cloudflare y scripts relacionados, ejecuta `node --check` sobre los archivos modificados y los puntos de entrada aplicables.
- Comprueba que los workflows existentes `.github/workflows/tests.yml`, `.github/workflows/sync.yml` y `.github/workflows/deploy-cloudflare.yml` sigan siendo válidos y coherentes con los cambios. No los sustituyas por workflows simplificados.
- Cuando se incorpore el workflow de GitHub Pages, valida también su build, rutas bajo subpath, artefacto publicado y despliegue; no afirmes que existe mientras no esté creado.
- Añade o actualiza pruebas para idempotencia, partidas pendientes, identificación de los cinco miembros, integridad de archivos comprimidos, cálculos estadísticos y serialización del JSON público cuando esas áreas cambien.
- No declares una validación ejecutada si no se ejecutó. Distingue pruebas locales, CI y verificaciones manuales; informa claramente de cualquier validación bloqueada o no disponible.

## Documentación y mantenimiento
- Actualiza `docs/CONTRATO_DATOS.md` cuando cambien nombres, tipos, claves, estados, relaciones, reglas de elegibilidad o responsabilidades de las fuentes de datos.
- Documenta las decisiones de arquitectura y los formatos publicados para que Python, Worker, Sheets y dashboard compartan el mismo contrato.
- Mantén el README orientado a los integrantes del grupo: comandos, registro de cuentas, partidas pendientes y acceso a estadísticas. No lo conviertas en documentación interna para desarrolladores.
- Realiza cambios acotados y compatibles. No hagas refactors ajenos a la tarea ni elimines datos históricos o capacidades existentes sin autorización explícita.

## Flujo obligatorio de Git y Pull Requests — condición de entrega
- **Prohibido** editar `main` directamente mediante la API de GitHub: cada tarea que modifique archivos debe crear automáticamente una rama temporal `feat/<tema>`, `fix/<tema>` o `chore/<tema>` desde `main`; todos los commits van exclusivamente en esa rama.
- Abre un Pull Request de la rama temporal hacia `main`, con título y resumen claros. No cierres la tarea ni presentes el trabajo como terminado mientras el PR siga abierto o sin fusionar.
- **La única estrategia de merge permitida es `squash`** (`merge_method: "squash"`). No uses merge commit ni rebase; si GitHub no permite squash, detente, conserva la rama e informa el bloqueo. No sustituyas el squash por commits manuales en `main`.
- Después de solicitar el merge, verifica en GitHub que el PR tenga `merged: true`, estado `closed`, fecha de merge y SHA de merge. Comprueba también que la operación se realizó con estrategia squash; no deduzcas que fue squash únicamente porque el PR esté cerrado o tenga un solo commit.
- **Inmediatamente después del merge confirmado**, elimina la rama remota temporal mediante la operación de GitHub para borrar referencias (`delete_reference` o equivalente), usando `heads/<rama-temporal>`.
- **Verificación final obligatoria antes de cualquier respuesta que dé la tarea por completada:** vuelve a consultar el PR y confirma que está cerrado y fusionado mediante squash; consulta la rama remota y confirma que ya no existe (por ejemplo, respuesta HTTP 404). Deben cumplirse todas las condiciones simultáneamente.
- Si el PR está abierto, no fusionado, fusionado con otra estrategia, o la rama todavía existe, **la tarea NO está terminada**: continúa el flujo para corregirlo si es seguro; de lo contrario, informa únicamente que quedó bloqueada/incompleta y qué condición falta. Nunca declares éxito parcial como entrega final.
- No abandones ni dejes para después el borrado de la rama. No respondas con un resumen de trabajo completado, no cierres el turno como exitoso y no consideres entregada la modificación hasta haber verificado todas las condiciones anteriores.
- Agrupa los cambios en un único commit cuando exista una subida en lote; conserva la rama y reporta el bloqueo si el merge falla o no está permitido.
