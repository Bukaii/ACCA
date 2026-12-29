# ACCA

ACCA registra las partidas oficiales de **League of Legends** del grupo y reúne las estadísticas generales e individuales.

El registro se realiza desde Discord. Cualquier miembro puede usar los comandos en cualquier servidor donde esté instalado el bot; no se requieren permisos de administrador ni roles especiales. Las estadísticas se consultan únicamente en el dashboard web del grupo.

## Estadísticas

- [**Dashboard de ACCA**](https://acca-8k9.pages.dev/): explorá el rendimiento general, los perfiles de jugadores, las partidas y las clasificaciones.

## Comandos de Discord

| Comando | Función |
| --- | --- |
| `/jugador` | Registrar un jugador o vincular otra cuenta de Riot. |
| `/jugador-desvincular` | Quitar una cuenta Riot de un alias sin borrar el perfil ni sus otras cuentas. |
| `/lista` | Consultar los jugadores registrados y sus cuentas. |
| `/partida` | Registrar una partida mediante su ID. |

### Registrar un jugador — `/jugador`

Indicá:

- **alias:** nombre con el que se identifica al jugador en ACCA.
- **riot_id:** Riot ID completo, incluido el `#` y la etiqueta.

Ejemplo:

```
/jugador alias:LoL riot_id:League#LAS
```

Si un jugador utiliza varias cuentas, repetí el comando con el mismo alias y el nuevo Riot ID. Las cuentas quedarán vinculadas al mismo perfil.

### Desvincular una cuenta — `/jugador-desvincular`

Indicá el alias ACCA y el Riot ID exacto que querés quitar:

```
/jugador-desvincular alias:LoL riot_id:League#LAS
```

Solo se elimina esa cuenta de ese alias. El perfil ACCA y cualquier otra cuenta vinculada permanecen registrados.

### Consultar jugadores — `/lista`

Muestra los alias registrados y las cuentas de Riot vinculadas. No requiere parámetros.

### Registrar una partida — `/partida`

Indicá el ID numérico de una partida que corresponda al grupo.

Ejemplo:

```
/partida id:1638964338
```

Para partidas del servidor LAS alcanza con ingresar el número del ID.

ACCA comprueba que haya **cinco jugadores ACCA distintos en el mismo equipo**. Si faltan jugadores o no se pueden identificar sin ambigüedad, la partida queda **PENDIENTE** y no se incorpora a las estadísticas oficiales.

Las partidas pendientes se vuelven a comprobar automáticamente cada cinco minutos. También podés repetir `/partida` con el mismo ID para solicitar una nueva comprobación inmediata. El registro es idempotente: no duplica una partida ya recibida.

Cuando se identifican los cinco jugadores, la partida se procesa y sus estadísticas se publican. Si ya estaba archivada, el bot informa que existe y evita duplicarla.

## Preguntas frecuentes

**¿Puedo vincular más de una cuenta de Riot?**

Sí. Usá `/jugador` con el mismo alias y el nuevo Riot ID.

**¿Qué pasa si el Riot ID está mal escrito?**

El bot informa que no pudo encontrar la cuenta. Revisá el nombre y la etiqueta que aparece después de `#`.

**¿Por qué una partida figura como pendiente?**

Porque todavía no se identificaron cinco jugadores ACCA distintos en el mismo equipo. El bot indica el motivo y vuelve a comprobarla automáticamente.

**¿Qué hago si una partida no aparece?**

Revisá la respuesta de `/partida`. Si informa un error de procesamiento, compartí el ID con un administrador.

---

Las estadísticas se actualizan automáticamente. No necesitás ejecutar acciones de GitHub ni modificar archivos para consultar los resultados.
