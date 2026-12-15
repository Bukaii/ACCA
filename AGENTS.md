# AGENTS.md — ACCA

Lee este archivo completo antes de analizar, planificar o modificar el repositorio. Estas reglas aplican a código, datos, documentación, automatizaciones y presentación visual.

## REGLA PRIORITARIA E INNEGOCIABLE: SIN PR NI RAMAS TEMPORALES

Estas reglas tienen prioridad sobre cualquier instrucción contradictoria del archivo.

1. **TRABAJAR DIRECTAMENTE EN `main`.** Antes de modificar, lee este archivo completo y revisa el estado actual de `main`. Los cambios de esta tarea se aplican directamente a `main`.
2. **PROHIBIDO CREAR RAMAS TEMPORALES.** No crees ramas locales ni remotas para implementar, corregir, probar o entregar cambios.
3. **PROHIBIDO CREAR PULL REQUESTS.** No abras PR por ningún motivo: ni uno, ni varios, ni como paso intermedio. No uses PR como mecanismo de entrega.
4. **NO DEJAR TRABAJO A MEDIO HACER.** Completa la implementación solicitada, revisa los cambios y registra el resultado mediante commits directos en `main`.
5. **LOS ERRORES NO AUTORIZAN A ABANDONAR.** Si fallan tests, CI, lint, despliegues o herramientas, investiga la causa, corrige lo que corresponda y vuelve a validar. No reviertas ni descartes trabajo útil para ocultar un fallo.
6. **NO INVENTAR VALIDACIONES.** Ejecuta las pruebas aplicables y distingue claramente lo que pasó, falló o no pudo ejecutarse.
7. **VERIFICACIÓN OBLIGATORIA ANTES DE RESPONDER.** Comprueba por GitHub que los cambios estén en `main`, que no existan PR abiertos creados para la tarea y que no se hayan creado ramas temporales. Si ya existían PR o ramas antes de comenzar, no los cierres ni elimines sin comprobar primero que no contienen trabajo ajeno a la tarea.
8. **NO TERMINAR CON CAMBIOS SIN INTEGRAR.** No respondas como si la tarea estuviera terminada mientras los cambios solicitados no estén confirmados en `main`.

**Secuencia obligatoria:** leer este archivo → revisar `main` → implementar directamente en `main` → ejecutar y corregir validaciones → verificar commit en `main` y ausencia de PR/ramas temporales creados por la tarea → responder.

## Propósito y alcance
- ACCA es el proyecto privado de registro y análisis de partidas oficiales de League of Legends del grupo; no tiene fines comerciales ni contempla monetización o anuncios.
- El registro operativo se realiza desde Discord mediante `/partida`, `/jugador` y `/lista`; conserva sus contratos, respuestas y comportamiento.
- El sistema archiva los payloads originales de Riot comprimidos como `match.json.gz` y `timeline.json.gz`, junto con metadata, en Supabase.
- Calcula métricas grupales e individuales: KDA, winrate, límite inferior del intervalo de Wilson al 95 %, roles, campeones, dúos, equipos de cinco, objetos, eventos, compras y builds.
- Publica salidas derivadas en JSON públicos consumidos por un dashboard web analítico para el grupo mediante Cloudflare Pages.
- El dashboard debe ser personalizable y permitir explorar, filtrar y comparar rendimiento; no debe alterar ni convertirse en fuente de datos canónica.

## Arquitectura y contratos
- Sigue [`docs/CONTRATO_DATOS.md`](docs/CONTRATO_DATOS.md) como contrato de datos. Si una implementación y este documento discrepan, identifica la discrepancia y actualiza el contrato mediante un cambio explícito; no inventes compatibilidad.
- Supabase/Postgres y Storage son la única fuente canónica. Los JSON de `data/web/` son salidas derivadas y regenerables; el dashboard estático en Cloudflare Pages es la única salida de visualización.
- No reconstruyas ni reemplaces payloads originales a partir de reportes, vistas o JSON derivados. Conserva la trazabilidad entre partida, participantes, cuentas y archivos archivados.
- Una partida oficial ACCA requiere exactamente cinco jugadores ACCA distintos identificados sin ambigüedad en el mismo equipo de Riot. Si faltan jugadores, hay cuentas sin resolver o existe ambigüedad, conserva la partida como `PENDIENTE`; no la incorpores a estadísticas oficiales hasta resolverlo.
- Los reintentos y reprocesamientos deben ser idempotentes: volver a enviar un ID no debe duplicar partidas, participantes, archivos ni métricas.
- Mantén separado el ingreso desde Discord/Cloudflare del proceso programado que exporta JSON públicos desde Supabase. No habilites el ingreso manual de partidas desde el workflow de sincronización.
- Mantén el flujo Discord → Cloudflare Worker/Queues → Riot API → Supabase y la exportación programada hacia `data/web/*.json`. No sustituyas servicios ni alteres contratos operativos sin una necesidad demostrada.
- No expongas `SUPABASE_SECRET_KEY`, `RIOT_API_KEY`, tokens de Discord/Cloudflare ni ningún otro secreto en frontend, archivos públicos, logs, fixtures, documentación o commits. Usa secretos de GitHub Actions y secretos/bindings del Worker según corresponda.
- El frontend solo puede consumir datos públicos expresamente preparados para el dashboard. Nunca debe recibir claves privilegiadas ni consultar tablas privadas directamente con credenciales elevadas.

## Organización del repositorio
- Respeta las responsabilidades de `acca_stats/` (cálculo y exportación de estadísticas públicas), `cloudflare/` (Worker, recepción/procesamiento y conexiones operativas), `tests/` (pruebas), `docs/` (contratos y documentación) y `web/` (interfaz estática publicada en Cloudflare Pages).
- `web/` es la capa de presentación; no traslades allí lógica privilegiada ni conviertas sus archivos publicados en almacenamiento canónico.
- Antes de crear carpetas, mover módulos o renombrar rutas, inspecciona la estructura real y reutiliza la organización existente. No inventes archivos, módulos, workflows o endpoints como si ya existieran.
- Cloudflare Pages sirve el dashboard desde la raíz del dominio del proyecto. Mantén rutas relativas coherentes para páginas, assets y JSON; no conserves workarounds de GitHub Pages ni prefijos del nombre del repositorio.
- Mantén separados los datos originales, las transformaciones, los agregados y la presentación. Evita duplicar cálculos entre Python, Worker y frontend cuando exista una única capa responsable.

### Reglas de frontend (web/)

- **HTML-first e hidratación:** `web/index.html`, `web/players.html`, `web/matches.html` y `web/leaderboards.html` deben contener toda la estructura semántica de cada página: navegación, encabezados, controles de filtro, paneles, cabeceras de tablas (`<thead>`), estados vacíos y etiquetas de texto.
- **Prohibido construir vistas completas desde JavaScript:** `web/src/js/app.js` y `web/src/js/charts.js` no deben generar secciones enteras ni inyectar plantillas HTML extensas mediante `innerHTML` o cadenas concatenadas. Para elementos repetibles (filas de historial, campeones, objetos, compañeros, rankings y desglose de 10 jugadores), define etiquetas `<template id="tpl-...">` dentro del `.html` correspondiente y clónalas desde JS con `tpl.content.cloneNode(true)`; rellena únicamente datos mediante `textContent`, `src`, `alt`, `title`, `dataset`, clases y estilos dinámicos (por ejemplo, anchos de barras). No uses `innerHTML` para renderizar datos.
- **Preparado para i18n:** ningún texto fijo de interfaz debe quedar hardcodeado en JavaScript. Todos los textos visibles estáticos deben estar en HTML con atributos `data-i18n="clave"`. Mantén las traducciones en un diccionario separado de la lógica de renderizado y aplica el idioma hidratando esos nodos; los datos dinámicos se asignan a nodos dedicados.
- **Formato y legibilidad:** todos los archivos `.html`, `.css` y `.js` deben mantener indentación estándar, separación clara por responsabilidad y funciones cortas y legibles. No compactes bloques ni escribas múltiples sentencias en una misma línea.

## Dashboard y criterio visual

- **Reutilización obligatoria de interfaz:** antes de crear una plantilla, renderer, selector o clase CSS, busca si otra sección ya resuelve el mismo patrón. Reutiliza sus templates, funciones, clases y tokens existentes; adapta el componente compartido cuando corresponda. No dupliques markup ni estilos para una variante equivalente.
- **Sin componentes visuales improvisados:** no dibujes SVG ni inventes iconos, clases o estilos nuevos para sustituir recursos o componentes que ya existen en el proyecto. Usa los assets originales y el sistema visual ya implementado. Solo crea una clase o componente nuevo si no existe una alternativa reutilizable y la necesidad está justificada.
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
- Comprueba que los workflows existentes `.github/workflows/tests.yml`, `.github/workflows/sync.yml`, `.github/workflows/deploy-cloudflare.yml` y `.github/workflows/deploy-dashboard.yml` sigan siendo válidos y coherentes con los cambios. No los sustituyas por workflows simplificados.
- Cloudflare Pages debe estar conectado directamente al repositorio GitHub `Bukaii/ACCA`, con `main` como rama de producción. Cloudflare construye y publica el dashboard automáticamente usando `scripts/build_dashboard.sh`; GitHub Actions valida ese mismo build, pero no despliega ni usa Wrangler para Pages.
- Añade o actualiza pruebas para idempotencia, partidas pendientes, identificación de los cinco miembros, integridad de archivos comprimidos, cálculos estadísticos y serialización del JSON público cuando esas áreas cambien.
- No declares una validación ejecutada si no se ejecutó. Distingue pruebas locales, CI y verificaciones manuales; informa claramente de cualquier validación bloqueada o no disponible.

## Documentación y mantenimiento
- Actualiza `docs/CONTRATO_DATOS.md` cuando cambien nombres, tipos, claves, estados, relaciones, reglas de elegibilidad o responsabilidades de las fuentes de datos.
- Documenta las decisiones de arquitectura y los formatos publicados para que Python, Worker y dashboard compartan el mismo contrato.
- Mantén el README orientado a los integrantes del grupo: comandos, registro de cuentas, partidas pendientes y acceso a estadísticas. No lo conviertas en documentación interna para desarrolladores.
- Realiza cambios acotados y compatibles. No hagas refactors ajenos a la tarea ni elimines datos históricos o capacidades existentes sin autorización explícita.

