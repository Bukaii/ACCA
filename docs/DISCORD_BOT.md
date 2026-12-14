# ACCA Bot — sistema visual y navegación

## Dirección visual

ACCA Bot utiliza la misma identidad del dashboard: fondo grafito, texto claro, acento cian `#00D4FF` y estados semánticos de éxito, advertencia y error. Discord no permite CSS arbitrario dentro de embeds; por eso el diseño utiliza una composición nativa consistente, no intenta simular una página web.

Cada pantalla debe tener:
- Marca y contexto de sección en el encabezado.
- Título jerárquico y descripción breve.
- Campos agrupados por función, con columnas cuando la información lo permite.
- Color de acento semántico según sección o resultado.
- Pie de marca constante.
- Navegación con botones en filas diferenciadas y estado activo.
- Respuestas operativas efímeras, con título, estado, detalle y color correspondiente.

No se aceptan embeds que sean únicamente un título, un párrafo y botones sin estructura. No se inventan KPIs, rankings, actividad ni datos de demostración para llenar espacios.

## Pantallas

- `/acca`: centro de control con accesos directos a Jugadores, Partidas y Estadísticas; segunda fila para guía y sistema.
- `/ayuda`: navegación por secciones, con contenido específico y resaltado de la sección seleccionada.
- `/lista`: directorio en campos estructurados, con alias y Riot IDs; estado vacío explícito y paginación visual.
- `/jugador`: confirmación o rechazo con estado semántico y detalle de la operación.
- `/partida`: estados de descarga, archivo, pendiente, procesamiento y error con presentación uniforme.
- Las notificaciones asíncronas de la cola mantienen el mismo sistema visual.

## Arquitectura

- `cloudflare/src/discord-ui.mjs`: tokens de color, composición de pantallas, navegación y constructores de respuestas.
- `cloudflare/src/index.js`: verificación de firmas, permisos, operaciones y enrutamiento.
- `cloudflare/tests/discord-ui.test.mjs`: pruebas de estructura visual, navegación, estados y directorio.

## Reglas de datos y seguridad

- Supabase sigue siendo la única fuente canónica.
- El bot no calcula estadísticas paralelas ni introduce valores ficticios.
- `allowed_mentions` permanece vacío en los mensajes generados.
- Los comandos operativos mantienen sus permisos existentes.
- Los paneles personales no pueden ser controlados por otro usuario.
- El registro de comandos continúa siendo por servidor (guild).
