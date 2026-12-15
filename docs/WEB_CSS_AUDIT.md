# Auditoría de estilos del dashboard ACCA

**Rama auditada:** `dev` (trabajo preparado desde `refactor/web-css-consistency`)  
**Fecha:** 2026-12-15

## Alcance y método

Se recorrieron recursivamente los archivos CSS importados por `web/src/css/main.css`, incluyendo las reglas anidadas dentro de cada `@media`. También se contrastaron clases declaradas en las páginas HTML y cadenas de clase presentes en JavaScript.

No se eliminaron clases por el solo hecho de no aparecer en HTML estático: parte del dashboard se hidrata desde JavaScript y usa plantillas.

## Resultado del inventario

| Métrica | Antes | Después |
|---|---:|---:|
| Reglas CSS | 1.015 | 912 |
| Bloques `@media` | 47 | 46 |
| Grupos de selectores repetidos en el mismo contexto | 121 | 34 |

Además:
- Se consolidaron reglas repetidas en los estilos de paneles, tarjetas de jugadores, tablas, rankings, filas de rendimiento y componentes de perfil.
- Se unificaron las definiciones compartidas de `.section-link` y `.identity-mark` entre `layout.css` y `components.css`.
- Se mantuvieron las variantes cuyo orden depende de breakpoints o de la cascada entre archivos.
- Se detectaron 19 reglas con `!important` y 22 reglas con pseudoclases estructurales.
- El escaneo encontró 216 clases en HTML y 348 clases en selectores CSS. 6 tokens de clase HTML no tienen una regla CSS coincidente; 89 clases CSS no aparecen en las referencias estáticas detectadas. Ninguna se eliminó automáticamente.

## Selectores repetidos que se conservaron

Cada grupo restante fue localizado y clasificado. No se fusionó a ciegas porque contiene reglas responsive, cambios de estructura entre páginas o dependencias del orden de la cascada.

| Contexto | Selector | Ubicaciones | Motivo |
|---|---|---|---|
| `base` | `.player-profile-grid` | `web/src/css/layout.css:279`, `web/src/css/layout.css:488`, `web/src/css/components.css:2148`, `web/src/css/components.css:2371` | Conservada por cascada/variantes del componente |
| `@media (max-width: 900px)` | `.player-profile-grid` | `web/src/css/layout.css:336`, `web/src/css/layout.css:506`, `web/src/css/components.css:1777`, `web/src/css/components.css:2149`, `web/src/css/components.css:2375` | Conservada por breakpoint responsive |
| `@media (max-width: 900px)` | `.profile-left` | `web/src/css/layout.css:339`, `web/src/css/layout.css:509`, `web/src/css/layout.css:610`, `web/src/css/components.css:1780`, `web/src/css/components.css:2145`, `web/src/css/components.css:2378` | Conservada por breakpoint responsive |
| `@media (max-width: 700px)` | `.profile-left` | `web/src/css/layout.css:396`, `web/src/css/components.css:1789`, `web/src/css/components.css:2146` | Conservada por breakpoint responsive |
| `base` | `.profile-left` | `web/src/css/layout.css:493`, `web/src/css/components.css:1634`, `web/src/css/components.css:2115` | Conservada por cascada/variantes del componente |
| `base` | `.profile-left > .panel` | `web/src/css/layout.css:500`, `web/src/css/components.css:1638` | Conservada por cascada/variantes del componente |
| `@media (max-width: 768px)` | `.page-shell` | `web/src/css/layout.css:619`, `web/src/css/layout.css:670`, `web/src/css/components.css:2579` | Conservada por breakpoint responsive |
| `base` | `.panel-body` | `web/src/css/components.css:27`, `web/src/css/components.css:2300` | Conservada por cascada/variantes del componente |
| `base` | `.player-card-stats` | `web/src/css/components.css:318`, `web/src/css/components.css:2323` | Conservada por cascada/variantes del componente |
| `base` | `.table-wrap` | `web/src/css/components.css:472`, `web/src/css/components.css:2329` | Conservada por cascada/variantes del componente |
| `base` | `.match-row` | `web/src/css/components.css:583`, `web/src/css/components.css:2313` | Conservada por cascada/variantes del componente |
| `base` | `.chart-tooltip` | `web/src/css/components.css:705`, `web/src/css/components.css:2744`, `web/src/css/components.css:2759` | Conservada por cascada/variantes del componente |
| `base` | `.objective-svg` | `web/src/css/components.css:932`, `web/src/css/components.css:1543`, `web/src/css/components.css:2062` | Conservada por cascada/variantes del componente |
| `base` | `.participant-vision` | `web/src/css/components.css:982`, `web/src/css/components.css:1522`, `web/src/css/components.css:2226` | Conservada por cascada/variantes del componente |
| `base` | `.player-match-row` | `web/src/css/components.css:1040`, `web/src/css/components.css:1331` | Conservada por cascada/variantes del componente |
| `base` | `.item-analytics-row` | `web/src/css/components.css:1101`, `web/src/css/components.css:1340` | Conservada por cascada/variantes del componente |
| `base` | `.item-wilson` | `web/src/css/components.css:1152`, `web/src/css/components.css:2198` | Conservada por cascada/variantes del componente |
| `@media (max-width: 760px)` | `.player-match-row` | `web/src/css/components.css:1167`, `web/src/css/components.css:1361` | Conservada por breakpoint responsive |
| `base` | `.ranking-player-cell` | `web/src/css/components.css:1262`, `web/src/css/components.css:2412` | Conservada por cascada/variantes del componente |
| `base` | `.team-result` | `web/src/css/components.css:1532`, `web/src/css/components.css:2055`, `web/src/css/components.css:2113` | Conservada por cascada/variantes del componente |
| `base` | `.participant-rank` | `web/src/css/components.css:1559`, `web/src/css/components.css:2068`, `web/src/css/components.css:2223` | Conservada por cascada/variantes del componente |
| `base` | `.items-table-header` | `web/src/css/components.css:1731`, `web/src/css/components.css:2205`, `web/src/css/components.css:3016` | Conservada por cascada/variantes del componente |
| `base` | `.item-row` | `web/src/css/components.css:1739`, `web/src/css/components.css:3024` | Conservada por cascada/variantes del componente |
| `base` | `.item-row .item-name` | `web/src/css/components.css:1752`, `web/src/css/components.css:3045` | Conservada por cascada/variantes del componente |
| `base` | `.item-row .item-wilson` | `web/src/css/components.css:1772`, `web/src/css/components.css:1983` | Conservada por cascada/variantes del componente |
| `@media (max-width: 700px)` | `.player-profile-grid` | `web/src/css/components.css:1786`, `web/src/css/components.css:2150` | Conservada por breakpoint responsive |
| `base` | `.item-row .item-cell` | `web/src/css/components.css:1829`, `web/src/css/components.css:1976`, `web/src/css/components.css:3031` | Conservada por cascada/variantes del componente |
| `base` | `.participant-profile` | `web/src/css/components.css:1849`, `web/src/css/components.css:1928` | Conservada por cascada/variantes del componente |
| `base` | `.participant-profile img` | `web/src/css/components.css:1857`, `web/src/css/components.css:1936` | Conservada por cascada/variantes del componente |
| `@media (max-width: 700px)` | `.participant-profile,   .participant-profile img` | `web/src/css/components.css:1901`, `web/src/css/components.css:1990` | Conservada por breakpoint responsive |
| `base` | `.performance-row` | `web/src/css/components.css:2386`, `web/src/css/components.css:2842` | Conservada por cascada/variantes del componente |
| `base` | `.directory-performance` | `web/src/css/components.css:2455`, `web/src/css/components.css:2960` | Conservada por cascada/variantes del componente |
| `@media (max-width: 768px)` | `.participant-rank` | `web/src/css/components.css:2473`, `web/src/css/components.css:2596`, `web/src/css/components.css:2817` | Conservada por breakpoint responsive |
| `@media (max-width: 768px)` | `.chart-tooltip` | `web/src/css/components.css:2729`, `web/src/css/components.css:2829` | Conservada por breakpoint responsive |

## Verificación estática

- La comparación de declaraciones efectivas de `components.css` contra la versión de `dev` no detectó cambios en los valores finales por selector y contexto.
- En `layout.css`, los cambios de tipografía reemplazan combinaciones de `font` más `font-size/font-weight` por una única declaración equivalente. También se reubicaron reglas responsive conservando el valor final en su breakpoint.
- No se modificaron HTML, JavaScript ni contratos de datos.
- Esta auditoría estática no sustituye una comparación visual en navegador. La validación de build y CI debe completarse antes de integrar.

## Criterio para futuras modificaciones

Antes de agregar una clase o regla, comprobar si el componente ya tiene una definición reutilizable. En refactorizaciones globales, inventariar también reglas anidadas en media queries, comparar por contexto y justificar cada selector repetido que se conserve. No borrar clases aparentemente huérfanas sin revisar su generación dinámica.
