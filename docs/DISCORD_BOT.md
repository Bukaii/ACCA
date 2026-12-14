# ACCA Bot — interfaz y navegación

## Objetivo

ACCA Bot es una interfaz de Discord para las mismas fuentes y reglas de datos que utiliza ACCA Web. No mantiene estadísticas paralelas ni introduce datos de demostración.

La identidad visual toma los tokens de web/src/css/tokens.css: fondo oscuro, superficies grafito, texto claro, acento cian #00D4FF y estados de victoria/derrota coherentes con la web.

## Etapa 1

- /acca: panel principal público.
- /ayuda: documentación pública con navegación interactiva.
- Botones que actualizan el mensaje original mediante interacciones de componente.
- Los paneles pertenecen al usuario que los abrió; otro usuario recibe una respuesta efímera y no puede cambiar el panel compartido.
- /partida, /jugador y /lista conservan sus opciones, contratos y permisos actuales.
- Los comandos visuales son de consulta y no requieren los roles operativos.

## Arquitectura

- cloudflare/src/discord-ui.mjs: definiciones de slash commands, embeds y botones reutilizables.
- cloudflare/src/index.js: verificación de firmas, enrutamiento de interacciones, permisos y lógica operativa existente.
- cloudflare/tests/discord-ui.test.mjs: pruebas de comandos, payloads, navegación y propiedad del panel.

## Convenciones

- Usar embeds nativos para paneles y navegación.
- Reservar imágenes PNG para gráficos o composiciones que no puedan expresarse correctamente con embeds en etapas posteriores.
- No inventar estadísticas, jugadores ni partidas para completar el dashboard.
- Mantener allowed_mentions vacío en los mensajes generados.
- Los comandos operativos mantienen el control de roles existente.
- El registro de comandos continúa siendo por servidor (guild), como en la implementación actual.

## Límites de esta etapa

El panel principal y la ayuda no muestran KPIs ni rankings hasta conectar las pantallas de consulta con los datos públicos reales. La Etapa 1 establece la identidad visual y la navegación; las consultas de jugadores, partidas y estadísticas se implementan en etapas posteriores.
