# ACCA Bot — sistema visual y navegación

## Dirección visual

ACCA Bot utiliza la misma identidad del dashboard: fondo grafito, texto claro, acento cian `#00D4FF` y estados semánticos de éxito, advertencia y error. Discord no permite CSS arbitrario dentro de embeds; por eso el diseño utiliza una composición nativa consistente, no intenta simular una página web.

Cada pantalla debe tener:
- Marca y contexto de sección en el encabezado.
- Espacio de identidad para el logo junto a la marca: configurar `BRAND_LOGO_URL` en `cloudflare/src/discord-ui.mjs` con una URL pública directa de la imagen. Mientras esté vacío, Discord muestra solo el nombre de marca; al configurarlo, el logo aparece como icono del encabezado en todos los embeds.
- Título jerárquico y descripción breve.
- Campos agrupados por función, con columnas cuando la información lo permite.
- Color de acento semántico según sección o resultado.
- Pie de marca constante.
- Navegación con botones en filas diferenciadas y estado activo.
- Accesos directos al dashboard web para continuar la consulta en la sección correspondiente.
- Respuestas operativas efímeras, con título, estado, detalle y color correspondiente.

No se aceptan embeds que sean únicamente un título, un párrafo y botones sin estructura. No se inventan KPIs, rankings, actividad ni datos de demostración para llenar espacios.

## Pantallas

- `/acca`: centro de control con accesos directos a Jugadores, Partidas y Estadísticas; segunda fila para guía, sistema y dashboard web.
- `/ayuda`: navegación por secciones, con contenido específico, resaltado de la sección seleccionada y un enlace directo a la página correspondiente del dashboard.
- **Jugadores:** explica el directorio `/lista`, el registro/vinculación con `/jugador`, la desvinculación selectiva con `/jugador-desvincular`, el formato Riot ID y el contenido de los perfiles individuales. Enlace: `/players.html`.
- **Partidas:** explica el registro con `/partida`, el archivo original, los cinco integrantes requeridos, los estados pendiente/archivada y los reintentos. Enlace: `/matches.html`.
- **Estadísticas:** agrupa rendimiento, análisis individual, composición y criterio de elegibilidad; dirige a rankings y métricas. Enlace: `/leaderboards.html`.
- **Administración:** resume permisos, comandos operativos e infraestructura.
- `/lista`: directorio en campos estructurados, con alias y Riot IDs; estado vacío explícito y paginación visual.
- `/perfil alias`: genera una única imagen PNG de resumen del perfil y la adjunta en Discord; reutiliza la identidad visual, componentes, estilos y datos públicos del dashboard, mostrando rendimiento general, campeones y roles destacados, compañeros, utilidad, gráfico de rendimiento y solo las tres partidas recientes. No captura todas las pestañas ni el historial completo.
- `/perfil test:true`: genera la misma captura con el entorno aislado `data/web-test/`, usando el perfil `Bukai_` y sus tres partidas de prueba. No modifica ni mezcla estadísticas oficiales; la respuesta de Discord identifica la imagen como vista de prueba.
- `/jugador`: confirmación o rechazo con estado semántico y detalle de la operación.
- `/jugador-desvincular`: elimina únicamente la relación entre el Riot ID indicado y el alias; conserva el perfil y sus demás cuentas. Audita las operaciones exitosas y fallidas.
- `/partida`: estados de descarga, archivo, pendiente, procesamiento y error con presentación uniforme.
- Las notificaciones asíncronas de la cola mantienen el mismo sistema visual.

## Arquitectura

- `cloudflare/src/discord-ui.mjs`: tokens de color, composición de pantallas, navegación, enlaces externos y constructores de respuestas.
- `cloudflare/src/index.js`: captura asíncrona del perfil con el binding `BROWSER` y entrega del PNG mediante el webhook de la interacción.
- `cloudflare/src/index.js`: verificación de firmas, comandos globales, operaciones y enrutamiento.
- `cloudflare/tests/discord-ui.test.mjs`: pruebas de estructura visual, navegación, enlaces, estados y directorio.

## Reglas de datos y seguridad

- Supabase sigue siendo la única fuente canónica.
- El bot no calcula estadísticas paralelas ni introduce valores ficticios.
- `allowed_mentions` permanece vacío en los mensajes generados.
- Todos los miembros pueden usar `/partida`, `/jugador`, `/lista`, `/perfil`, `/acca` y `/ayuda` en cualquier servidor donde esté instalado el bot.
- Los comandos se registran globalmente en Discord; no dependen de una lista de servidores ni de roles autorizados.
- La validación de los cinco jugadores ACCA sigue aplicándose al incorporar partidas oficiales.
- Los paneles personales no pueden ser controlados por otro usuario.
- Los enlaces al dashboard usan las páginas públicas existentes; el bot no consulta directamente las tablas privadas.
- El registro de comandos es global (application commands), por lo que se propaga a todos los servidores donde se instale ACCA.


## Vincular una cuenta de Discord con `/jugador`

El comando acepta el parámetro opcional `discord`. Se puede indicar un ID numérico, una mención (`@usuario`) o el nombre de usuario exacto de Discord. Los IDs y menciones se guardan directamente. Los nombres se resuelven buscando una coincidencia exacta entre los miembros del servidor donde se ejecutó el comando; no se buscan nombres globales ni apodos visibles. Para resolver un nombre, la persona debe pertenecer a ese servidor y el bot debe tener habilitado el intent privilegiado **Server Members Intent**. Si se omite el parámetro, cualquier vinculación de Riot se realiza como antes y se conserva el Discord previamente asociado al alias.
