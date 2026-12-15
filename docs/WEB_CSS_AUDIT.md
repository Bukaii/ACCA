# Auditoría de centralización CSS del dashboard ACCA

**Rama objetivo:** `dev`  
**Fecha:** 2026-12-15

## Objetivo

Cada componente debe tener una única definición base. Sus cambios visuales no deben depender de recordar reglas repartidas por distintos bloques o archivos.

No se busca meter todo el CSS en un archivo gigante: cada responsabilidad tiene un archivo dueño. Las variantes responsive pueden tener reglas propias, pero deben permanecer junto a la definición del componente y no repetir reglas dentro del mismo contexto.

## Responsabilidad de los archivos

| Archivo | Responsabilidad |
|---|---|
| `web/src/css/tokens.css` | Variables, colores, tipografía y tokens globales. |
| `web/src/css/layout.css` | Navegación, estructura de páginas, grids generales, perfil y breakpoints de layout. |
| `web/src/css/components.css` | Componentes reutilizables y sus variantes visuales/responsive. |
| `web/src/css/main.css` | Importación y orden de las hojas anteriores; no debe acumular estilos propios. |

## Centralizaciones realizadas

### Layout y navegación

- `.player-profile-grid`, `.profile-left` y `.profile-left > .panel` tienen una única definición base en `layout.css`.
- Las variantes de perfil para 900 px, 768 px y 620 px están agrupadas junto a esa definición.
- Los ajustes móviles de `.site-header`, `.topbar-inner`, `.nav-inner`, navegación, búsqueda y `.page-shell` se movieron desde `components.css` a `layout.css`.
- Las reglas móviles de `.page-shell` se redujeron a una sola definición efectiva. Se mantuvo el valor final que tenía la cascada.

**Motivo:** son responsabilidades de estructura de página, no estilos propios de componentes analíticos.

### Componentes

Se consolidaron las definiciones base repetidas de:

- `.panel-body`
- `.player-card-stats`
- `.table-wrap`
- `.match-row`
- `.objective-svg`
- `.participant-vision`
- `.item-analytics-row`
- `.item-wilson`
- `.ranking-player-cell`
- `.team-result`
- `.items-table-header`
- `.item-row`
- `.item-row .item-name`
- `.item-row .item-cell`
- `.performance-row`
- `.participant-profile img`
- `.chart-tooltip`
- `.player-match-row`
- `.participant-rank`
- `.directory-performance`

En cada caso se conservaron las declaraciones efectivas de la cascada y se eliminaron los bloques base redundantes. Además, se eliminaron **129 declaraciones redundantes dentro de 125 reglas**. Se conservó el fallback progresivo `display: block` seguido de `display: grid` en `.rune-fallback`.

### Casos que requerían especial cuidado

| Selector | Qué ocurría | Decisión |
|---|---|---|
| `.chart-tooltip` | Tenía varias definiciones base y dos overrides móviles. | Una definición base y un único override móvil. Se conserva `[hidden]` para ocultar el tooltip cuando corresponde. |
| `.player-match-row` | Dos grids base y dos grids para el mismo breakpoint. | Se conservaron las columnas efectivas finales en una regla base y una regla responsive. |
| `.participant-rank` | Tamaño, altura y tipografía se redefinían en varios bloques base. | Una definición base con los valores finales y una variante responsive. |
| `.directory-performance` | Dos grids base se pisaban; el override de 640 px quedaba antes de la última definición base. | Una definición base de tres columnas y el override de dos columnas después de ella, para que el breakpoint sí tenga efecto. |

## Reglas responsive que deben seguir separadas

Una misma clase puede aparecer una vez en el contexto base y otra dentro de `@media`. Eso no es una duplicación accidental: es una variante del mismo componente para otra resolución.

Ejemplo válido:

```css
.player-card {
  display: grid;
  grid-template-columns: 1fr 1fr;
}

@media (max-width: 700px) {
  .player-card {
    grid-template-columns: 1fr;
  }
}
```

Lo que no debe volver a ocurrir es declarar `.player-card` dos veces en el contexto base, o dos veces dentro del mismo breakpoint. Si hay diferencias entre páginas, deben expresarse mediante modificadores explícitos y no mediante bloques base que se pisan por orden.

## Centralización entre archivos

Se encontraron cuatro selectores repartidos entre `layout.css` y `components.css`. Se dejó un único archivo responsable para cada uno:

| Selector | Archivo responsable | Cambio |
|---|---|---|
| `.table-wrap` | `components.css` | El comportamiento de scroll móvil se movió junto al componente. |
| `.profile-right .kpi-grid` | `layout.css` | El ajuste de columnas a 900 px quedó junto al layout del perfil. |
| `.hero-stats` | `layout.css` | Los breakpoints de 900, 700 y 560 px quedaron en el archivo de layout. |
| `.profile-performance-stats .summary-line` | `components.css` | Se eliminó un override móvil redundante: repetía el mismo `gap` que ya tenía la regla base. |

## Comprobación automática

Se añadió `scripts/check_css_duplicates.py`, ejecutado por `.github/workflows/tests.yml`.

Último inventario comprobado por CI: **849 reglas en 4 archivos CSS, 0 selectores repartidos entre archivos y 0 selectores repetidos dentro del mismo contexto y 0 propiedades repetidas dentro de una regla (excepto el fallback de `display`)**.

El control:

1. Recorre todos los archivos `.css` bajo `web/`.
2. Lee reglas dentro de `@media` y otros contextos anidados.
3. Compara el selector junto con su contexto completo de cascada y archivo.
4. Falla si encuentra el mismo selector en más de un archivo, aunque esté en distintos breakpoints.
5. Falla si encuentra el mismo selector más de una vez dentro del mismo contexto.
6. Falla si una propiedad se declara varias veces dentro de una misma regla.\n7. Permite el mismo selector en distintos contextos responsive cuando todas sus reglas pertenecen al mismo archivo.\n8. Conserva únicamente el fallback progresivo `display: block` seguido de `display: grid`/`flex`.

Ejecutar localmente:

```bash
python scripts/check_css_duplicates.py
```

También hay pruebas unitarias para duplicados entre archivos, overrides responsive válidos, selectores anidados, comentarios, cadenas con llaves y bloques CSS sin cerrar.

## Validación y límites

- El inventario estático se recalcula con el script; no se conserva un número manual que pueda quedar desactualizado.
- No se eliminaron clases por búsquedas estáticas ni se modificaron HTML, JavaScript o contratos de datos.
- Se conservaron las reglas responsive que cambian el comportamiento según el ancho de pantalla.
- La CI valida el checker, las pruebas existentes, JavaScript y el build de Cloudflare Pages.
- No se realizó una comparación visual automatizada en navegador. Por tanto, no se afirma que el resultado sea visualmente idéntico en todas las páginas y resoluciones.

## Regla para futuros cambios

Antes de crear una clase o regla:

1. Buscar el selector y el componente existente en todo `web/`.
2. Modificar la definición base existente si es el mismo componente.
3. Añadir un override solo si cambia el comportamiento en un breakpoint concreto.
4. Si es una variante funcional distinta, usar un modificador explícito en HTML/plantilla.
5. Ejecutar `python scripts/check_css_duplicates.py` y las validaciones del proyecto.

La regla práctica es: **una definición base por componente y contexto; las diferencias deben ser variantes explícitas, no copias independientes.**
