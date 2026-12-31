# ACCA — Brand & Design Guideline

> Estado: primera versión basada en la implementación existente. Este documento registra el sistema observado; no implica que todos sus valores o componentes hayan sido aprobados como dirección definitiva.

## 1. Propósito

Este documento es la referencia escrita del lenguaje visual de ACCA. Sirve para diseñar nuevas pantallas, revisar cambios y mantener coherencia entre el dashboard y sus componentes.

ACCA es una herramienta privada de registro y análisis de partidas de League of Legends para un grupo. La interfaz debe priorizar la exploración de datos, la lectura rápida y la comparación fiable. No es una landing comercial ni debe incorporar patrones de monetización, publicidad o contenido de demostración mezclado con datos reales.

## 2. Dirección visual

- Tema oscuro como presentación principal.
- Base grafito, superficies discretas y contraste tipográfico alto.
- Acentos cian/azules para navegación, foco y énfasis; no usar el acento como decoración indiscriminada.
- Densidad de información alta, pero con jerarquía y separación suficientes para escanear datos.
- Inspiración funcional en dashboards analíticos como DPM.LOL, sin copiar su marca, composición exacta ni recursos.
- Evitar tarjetas anidadas, paneles repetidos sin necesidad, bordes decorativos y grandes áreas vacías.
- La visualización debe explicar datos, escalas, unidades y muestras; no debe ser meramente ornamental.

## 3. Identidad y recursos

- Nombre de producto: ACCA.
- El logotipo existente se sirve desde `web/src/assets/acca-logo.jpg` y se utiliza en el encabezado.
- No redibujar ni sustituir el logo sin una decisión explícita.
- Usar recursos oficiales de League of Legends/Riot para campeones, objetos, hechizos, rangos y demás contenido del juego, según las convenciones ya presentes en el proyecto.
- No crear iconografía SVG improvisada si ya existe un recurso oficial o un asset compartido adecuado.

## 4. Color

Los valores siguientes se extraen de `web/src/css/tokens.css`. Son los tokens actuales de implementación, no una paleta inventada.

| Token CSS | Valor actual | Uso previsto |
|---|---|---|
| `--bg` | `#07090d` | Fondo global |
| `--surface` | `#0d1118` | Superficie principal de paneles y navegación |
| `--surface-2` | `#131923` | Superficie secundaria, campos y elementos internos |
| `--surface-3` | `#19212e` | Tercer nivel de superficie |
| `--line` | `rgba(255,255,255,.08)` | Separadores y bordes discretos |
| `--line-strong` | `rgba(255,255,255,.14)` | Bordes con mayor contraste |
| `--text` | `#f1f5f9` | Texto principal |
| `--muted` | `#94a3b8` | Texto secundario |
| `--subtle` | `#64748b` | Metadatos y etiquetas de menor prioridad |
| `--accent` | `#00d4ff` | Acento principal |
| `--accent-bright` | `#38f2ff` | Acento brillante |
| `--accent-deep` | `#0077ff` | Acento profundo |
| `--win` | `#22c55e` | Victoria/positivo |
| `--win-bright` | `#4ade80` | Texto positivo |
| `--loss` | `#ef4444` | Derrota/negativo |
| `--loss-bright` | `#f87171` | Texto negativo |
| `--gold` | `#f59e0b` | Valoración o énfasis dorado |
| `--violet` | `#8b5cf6` | Categoría secundaria violeta |

### Reglas de uso

- Preferir los tokens CSS a valores hexadecimales repetidos.
- Reservar verde y rojo para resultados positivos y negativos; no usarlos como decoración genérica.
- El cian identifica acciones, selección o información destacada, no estados de victoria.
- Los textos secundarios deben conservar contraste suficiente sobre cada superficie.
- Los bordes deben separar grupos, no dibujar cajas alrededor de cada dato.
- No introducir colores nuevos sin justificar su función y añadirlos al sistema de tokens.

## 5. Tipografía y números

Familias declaradas en `tokens.css`:

- Interfaz y lectura: **Plus Jakarta Sans**, con fallback Inter y fuentes de sistema.
- Datos técnicos y numéricos: **JetBrains Mono**, con fallback monospace.

Jerarquía observada:

- Título de página: aproximadamente 23–31 px, peso alto y tracking negativo.
- Títulos de sección: alrededor de 16 px.
- Texto general y descripciones: alrededor de 12–13 px.
- Metadatos y etiquetas: alrededor de 9–12 px, a menudo en monoespaciada y con mayúsculas/letter-spacing.
- KPIs: números monoespaciados destacados.

Reglas:

- Usar números tabulares para alinear métricas.
- Mantener unidades y denominadores visibles cuando sean relevantes.
- Evitar reducir tipografía hasta comprometer legibilidad, especialmente en móvil.
- No usar JetBrains Mono para párrafos largos.

## 6. Layout y espaciado

Medidas observadas en `layout.css`:

- Ancho máximo común de navegación y contenido: 1240 px.
- Encabezado: aproximadamente 58 px de alto.
- Padding horizontal habitual de escritorio: 24 px.
- Padding superior del contenido: 24 px.
- Separación general entre bloques: 20 px.
- Layout analítico habitual: columna principal flexible más lateral de aproximadamente 300 px.
- En anchos menores a 900 px, las columnas principales pasan a una sola columna.
- En anchos menores a 700 px, navegación y filtros se adaptan y permiten desplazamiento horizontal cuando corresponde.

Reglas:

- Mantener alineados encabezado, contenido y pie.
- Usar grids para relaciones claras entre áreas; no forzar columnas estrechas.
- Las tablas deben conservar su estructura y permitir scroll horizontal en pantallas pequeñas.
- Los controles deben agruparse por tarea y poder envolver en móvil.
- No fijar anchos que provoquen overflow; usar `minmax(0, 1fr)` y `min-width: 0` cuando corresponda.

## 7. Superficies, bordes y radios

Patrones actuales:

- Paneles: fondo `--surface`, borde `--line`, radio de 8 px.
- KPI cards: fondo `--surface`, borde `--line`, radio de 8 px.
- Campos: fondo `--surface-2`, borde `--line-strong`, radio de 6 px.
- Badges: superficies discretas, borde fino y radio de 5 px.
- Métricas compactas: `--surface-2`, borde fino y radio de 7 px.

Reglas:

- Usar elevación principalmente mediante diferencias de superficie, no sombras fuertes.
- No anidar paneles por defecto.
- Reservar paneles para agrupar información que tenga una relación funcional clara.
- Los separadores internos deben ser sutiles.

## 8. Componentes existentes

La implementación compartida vive principalmente en `web/src/css/components.css` y `web/src/css/layout.css`.

| Patrón | Clases existentes / contrato |
|---|---|
| Panel | `.panel`, `.panel-head`, `.panel-body` |
| KPI | `.kpi-grid`, `.kpi`, `.kpi-label`, `.kpi-value`, `.kpi-note` |
| Métrica compacta | `.metric-box` |
| Estado/badge | `.badge`, variantes `.win`, `.loss`, `.gold` |
| Navegación por pestañas | `.tabs`, `.tab`, `.is-active` / `aria-selected` |
| Campo | `.field` |
| Búsqueda | `.searchbox` |
| Listado de jugadores | `.directory-grid`, `.player-card` |
| Tabla | `.table-wrap` y estilos de tabla compartidos |
| Layout de página | `.site-header`, `.page-shell`, `.page-heading`, `.dashboard-grid` |
| Pie | `.page-footer` |

Antes de crear un componente nuevo, buscar si alguno de estos patrones o sus variantes ya resuelve el caso. Preferir ampliar el componente compartido antes que duplicar HTML o CSS.

## 9. Navegación y estructura de páginas

La navegación principal compartida incluye:

1. Resumen
2. Jugadores
3. Partidas
4. Rankings

Los Registros existen como página adicional de auditoría. Debe mantener el mismo encabezado, sistema tipográfico, contenedor y pie aunque no forme parte de los cuatro enlaces principales actuales.

Estructura visual habitual:

- Header global.
- Contenedor principal con título, contexto y acciones.
- Contenido analítico organizado en columnas, paneles, tablas o gráficos.
- Estados de carga, vacío y error.
- Footer con contexto del dashboard.

## 10. Datos y visualización

- No mostrar datos ficticios, placeholders de personas ni métricas inventadas en vistas conectadas a estadísticas reales.
- Diferenciar explícitamente cero, ausencia de datos, carga y error.
- Mostrar tamaño de muestra y denominadores en porcentajes cuando corresponda.
- Para winrate y métricas de proporción, respetar el criterio estadístico del proyecto y mostrar el límite inferior de Wilson al 95 % cuando aplique.
- Mantener definiciones consistentes de KDA, winrate, roles, dúos, equipos, objetos y períodos.
- Los gráficos deben tener etiquetas, unidades, escalas y contexto suficientes para interpretarse.
- No usar color como único indicador: acompañar estados con texto, etiquetas o iconos existentes.

## 11. Interacción y estados

Todo componente interactivo debe contemplar, cuando aplique:

- Reposo.
- Hover.
- Focus visible y navegación por teclado.
- Seleccionado/activo.
- Deshabilitado.
- Cargando.
- Vacío.
- Error.

Reglas:

- Mantener feedback de interacción discreto y consistente.
- No eliminar outlines sin proporcionar un indicador de foco accesible.
- Los controles deben conservar etiquetas accesibles.
- Los filtros deben reflejar claramente su estado y no cambiar silenciosamente el significado de las métricas.

## 12. Responsive y accesibilidad

- Diseñar primero para el ancho de escritorio actual, pero validar tablet y móvil.
- Colapsar grids de dos columnas cuando ya no tengan espacio útil.
- Permitir scroll horizontal localizado en tablas y navegación de pestañas, evitando overflow de toda la página.
- Mantener objetivos táctiles utilizables.
- Usar HTML semántico, labels asociados y atributos ARIA solo cuando aporten significado.
- No depender exclusivamente del color para transmitir estados.

## 13. Idioma y contenido

- La interfaz actual tiene español como idioma visible principal.
- Los textos estáticos deben permanecer en HTML mediante claves `data-i18n`; las traducciones viven separadas de la lógica de renderizado.
- Mantener nombres propios y términos del juego según el uso establecido en ACCA.
- Redactar etiquetas breves, concretas y consistentes.
- Evitar textos promocionales: ACCA es una herramienta del grupo.

## 14. Convenciones de implementación

- Los tokens globales se definen en `web/src/css/tokens.css`.
- Los patrones de layout se definen en `web/src/css/layout.css`.
- Los componentes compartidos se definen en `web/src/css/components.css`.
- `web/src/css/main.css` actúa como punto de entrada de estilos.
- Mantener HTML-first: estructura semántica en los HTML y templates para elementos repetibles.
- No construir vistas completas desde JavaScript ni renderizar datos con `innerHTML`.
- No hardcodear textos visibles fijos en JavaScript.
- No duplicar componentes o tokens sin una necesidad documentada.

## 15. Hallazgos pendientes de normalización

La auditoría inicial encontró detalles que deben tratarse como deuda de consistencia, no como nuevas reglas visuales:

1. `layout.css` contiene bloques de reglas repetidos y overrides acumulados para varios selectores. Antes de refactorizar, hay que verificar visualmente cada página y sus breakpoints.
2. Algunos colores y radios están escritos directamente en reglas de componentes en lugar de usar tokens. Conviene migrarlos gradualmente, evitando cambios visuales accidentales.
3. Las páginas comparten el mismo sistema CSS, pero tienen densidades y estructuras distintas por función. No deben forzarse a una plantilla idéntica.
4. La navegación principal no incluye actualmente Registros; cualquier cambio de navegación debe ser una decisión de producto explícita, no una consecuencia automática de este guideline.
5. Esta primera versión documenta el tema oscuro existente. No define un tema claro porque no se encontró una implementación actual que lo respalde.

## 16. Proceso para cambios futuros

1. Consultar este documento y los tokens existentes.
2. Buscar un componente o patrón reutilizable.
3. Diseñar el cambio dentro de la dirección visual de ACCA.
4. Revisar escritorio, tablet y móvil, además de estados interactivos y vacíos.
5. Actualizar este documento cuando cambien decisiones globales, tokens o contratos de componentes.
6. Mantener los valores implementados y este documento sincronizados.

---

## Fuentes auditadas

- `web/src/css/tokens.css`
- `web/src/css/layout.css`
- `web/src/css/components.css`
- `web/src/css/main.css`
- `web/index.html`
- `web/players.html`
- `web/matches.html`
- `web/leaderboards.html`
- `web/logs.html`
- `AGENTS.md`
