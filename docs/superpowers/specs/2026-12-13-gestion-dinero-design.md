# Cierre de caja y gestión del dinero · diseño (aprobado por Mario el 13/12/2026)

Fecha: 13/12/2026 · Pedido por Mario · App: `index.html` (grupo **Dinero**)

## Para qué

Mario y Laura quieren saber en todo momento dónde está el dinero de Utopía y cerrar la caja sin pensar:

- un **apartado propio para cerrar la caja**, con el mismo conteo de billetes y monedas de ahora;
- un **fondo de caja fijo de 150 €** que tenga siempre **monedas suficientes** para dar cambio (lo más importante para Mario);
- llevar el dinero en **tres sitios**: el **cajón** (fondo de caja), el **metálico en casa** y la **cuenta del banco**;
- **poder corregir cierres anteriores** cuando hubo un error, y que todo lo demás se recalcule.

Supuestos que Mario no ha corregido: la «caja fuerte» que la app lleva hoy **es** el metálico en casa; la cuenta del banco es **solo de Utopía** y ahí entran los Bizum.

## Objetivos

1. Cierre guiado en pasos, en el móvil (412 px), en menos de 2 minutos: contar → cuadre → qué se queda en el cajón y qué va a casa → confirmar.
2. Tres saldos siempre al día (Cajón, Casa, Banco) y su total, con historial de movimientos.
3. La app conoce las **piezas** (billetes y monedas) que se quedan en el cajón tras cada cierre y avisa, con una propuesta concreta, cuando faltan monedas para el próximo día.
4. Editar un cierre anterior (piezas contadas, piezas que se quedan, Bizum, nota) y que los saldos se recalculen solos, guardando quién/cuándo y lo que había antes.
5. Mover dinero entre sitios: ingresar en el banco, pagar a un proveedor, llevar cambio al cajón, sacar beneficios, cuadrar con el saldo real.

## No objetivos

- No conectar con el banco (sería de pago y pide permisos bancarios). El saldo del banco lo lleva la app y se **cuadra a mano** con el saldo real.
- No contabilidad fiscal (IVA, modelos), ni nóminas, ni facturas.
- No cambiar cómo se cobra en el Mostrador, la Tienda ni la página de clientes.

## Anti-objetivos (sería un fracaso aunque funcione)

- Que un saldo diga una cifra distinta del dinero real **sin avisar**.
- Perder o reescribir historia sin rastro (los cierres editados guardan su versión anterior).
- Que cerrar sea más lento o más confuso que ahora.
- Cambiar el aspecto general (crema, granate, Bebas) o romper el cierre actual para quien lo siga usando.

## Restricciones

- Todo en `index.html`, castellano de España, gratis, sin dependencias nuevas; datos en la tabla `docs` de Supabase como JSON (colecciones nuevas no necesitan cambios en Supabase).
- Reversible: interruptor en ⚙ Ajustes → Equipo «Nuevo cierre y gestión del dinero», **encendido por defecto**. Apagado, la pestaña Caja funciona exactamente como hoy. Los cierres nuevos guardan también los campos de siempre (`contado`, `fondo`, `esperado`, `diferencia`, `desglose`, `ventasBizum`…) para que las pantallas antiguas sigan funcionando.
- Toca el **cobro y la caja**: cada cambio se explica en el resumen a Mario.
- Pruebas primero (TDD) con `tests/lib.js`; capturas a 412 px.

## Enfoques considerados

**A · Saldos calculados a partir de los registros (elegido).** Cada saldo se calcula sumando lo que ya está guardado: cierres, gastos, movimientos manuales y cuadres. Es como funciona hoy la caja fuerte (`safeMovs()`). Editar un cierre cambia un solo documento y todos los saldos se recalculan solos. Coste: recalcular sobre unos cientos de registros, despreciable.

**B · Libro de movimientos guardados.** Cada cierre escribe sus traspasos (cajón→casa, Bizum→banco) como documentos aparte. Editar un cierre obliga a localizar y reescribir esos traspasos; si una escritura falla a medias, los saldos quedan mal sin avisar (anti-objetivo).

**C · Saldos guardados que se actualizan en cada operación.** El más rápido de leer y el más frágil: dos móviles a la vez o una edición pisan cifras.

Se elige **A** porque hace que «editar un cierre» sea seguro y es el patrón que ya usa la app.

## Diseño

### Pestañas del grupo Dinero

`Caja` (abrir caja y movimientos del turno, como hoy) · **`Cierre`** (nuevo) · **`Saldos`** (nuevo, sustituye a la sección «Caja fuerte») · `Gastos` · `Datos`. Con el interruptor apagado: todo como ahora, Caja fuerte incluida.

*Decisión del constructor:* **Casa es la caja fuerte de siempre**, con los mismos datos (`config.cajaFuerte`, colección `fuerte`, cierres y gastos), no una copia. Los movimientos nuevos que tocan Casa se guardan en `fuerte` con campos extra (`de`, `a`, `tipo`); `safeMovs()` los sigue entendiendo como entrada/salida. Así, con el interruptor apagado o encendido, la caja fuerte y Casa dicen la misma cifra.

### Datos

- `cierres/*` (existente) + campos nuevos: `queda` (piezas que se quedan en el cajón, `{ "0.5": 10, … }`), `aCasa` (€ que van a casa), `ediciones` (lista de `{t, antes:{…campos editados…}}`), `nota`.
- `dinero/*` (nuevo, solo movimientos que **no** tocan Casa, p. ej. pagos desde el banco o cuadres del banco): movimientos manuales `{t, tipo, de, a, importe, concepto, piezas?}` con `de`/`a` ∈ `cajon | casa | banco | fuera`. Tipos: `ingreso` (casa→banco), `pago` (casa|banco→fuera, crea gasto), `cambio` (casa↔cajón con piezas), `beneficio` (casa|banco→fuera), `entrada` (fuera→casa|banco), `cuadre` (ajuste al saldo real).
- `config.dinero` (nuevo): `{inicio, casa, banco}` saldos de partida. `casa` se toma del saldo actual de la caja fuerte al activarlo; `banco` lo pone Mario una vez («Empezar a llevar el banco»).
- `gastos/*` (existente) + campo `desde` ∈ `cajon | casa | banco`. Gastos antiguos: `origen === "caja"` → cajón; el resto → casa (igual que hoy).

### Cálculo de saldos (función pura `saldos(datos) → {cajon, casa, banco, total, movs[]}`)

- **Casa** = partida + Σ `aCasa` de cierres posteriores − gastos `desde casa` ± movimientos `dinero` con casa.
- **Banco** = partida + Σ Bizum de cierres (`ventasBizum` + deudas y tienda cobradas por Bizum en ese turno) − gastos `desde banco` ± movimientos `dinero` con banco.
- **Cajón** = valor de las piezas que se quedaron en el último cierre (`queda`) ± `cambio` posteriores; con la caja abierta, más el efectivo esperado del turno.
- Cada saldo lleva su lista de movimientos (para el historial y para entender de dónde sale la cifra).
- *Decisión del constructor:* las **salidas del cajón a mitad de turno sin marcar gasto** van a Casa y las **entradas** vienen de Casa (es lo que recomienda hoy la app al «retirar unos X del cajón»); las deudas «restadas del cajón» siguen como hoy.
- *Decisión del constructor:* el Banco suma **todos los Bizum por fecha de cobro** (turno, deudas cobradas por Bizum, tienda y pedidos web), estén dentro o fuera de un turno, sin contarlos dos veces.
- Un `cuadre` fija el saldo en la cifra real desde ese momento (como «He contado la caja fuerte» de hoy).

### Cierre (pestaña Cierre, con la caja abierta)

1. **Cuenta** billetes y monedas (el contador actual, misma mecánica y modo «solo el total»).
2. **Cuadre**: debería haber · hay · diferencia (verde si cuadra, rojo si no), con el detalle (fondo, efectivo vendido, propinas, entradas/salidas del turno).
3. **Fondo para el próximo día**: la app reparte las piezas contadas en «se queda en el cajón» (exactamente 150 €) y «va a casa», usando `retirada()` (deja primero las monedas del reparto ideal, saca billetes grandes). Se ve en dos columnas y se puede tocar para cambiar una pieza de lado. Si con lo contado no se llega a las monedas ideales, sale el **aviso de cambio** (abajo).
   *Decisión del constructor:* si lo contado no llega a 150 €, todo se queda en el cajón, no va nada a casa y la app avisa «Faltan X € para el fondo: tráelos de casa», con un botón que lo apunta como movimiento casa→cajón.
4. **Bizum del día**: total que entra en el banco (se apunta solo).
5. **Confirmar**: un botón «Cerrar caja» con confirmación de dos toques. Guarda el cierre con `queda` y `aCasa`.

### Monedas suficientes (lo más importante)

- Reparto ideal del fondo (**elegido por Mario, propuesta A**, 150 €): 4 × 10 €, 6 × 5 €, 15 × 2 €, 20 × 1 €, 30 × 50 cts, 50 × 20 cts, 50 × 10 cts; sin billetes de 20/50 € ni monedas de 5, 2 y 1 cts. Se podrá ajustar en Ajustes → Equipo, «Monedas del fondo» (`config.fondoPiezas`).
- Tras cada cierre, la app compara `queda` con el ideal. Si faltan monedas, propone un **cambio** cuadrado al céntimo: «Trae de casa 2 paquetes de 10 monedas de 1 € y 1 paquete de 10 de 50 cts; pasa a casa 1 billete de 20 € y 1 de 5 €». Las monedas se proponen en **paquetes de 10** (como las tiene Mario).
- Botón «Hecho» → movimiento `cambio` (casa↔cajón, importe neto 0, piezas guardadas) y el cajón queda con las piezas nuevas.
- La tarjeta Cajón de Saldos muestra siempre las piezas del fondo y marca en rojo las que van cortas.

### Saldos (pestaña nueva)

Tres tarjetas (Cajón · Casa · Banco) y el total. Debajo, acciones: Ingresar en el banco · Pagar a un proveedor · Llevar cambio al cajón · Sacar beneficios · Meter dinero · Cuadrar con el saldo real. Debajo, historial filtrable por sitio.

### Editar un cierre anterior

En «Cierres anteriores», cada cierre tiene «Corregir». Se abre el mismo contador con lo guardado: piezas contadas, piezas que se quedan, Bizum y nota. Al guardar: se recalculan `contado`, `diferencia`, `aCasa`; se añade una entrada a `ediciones` con los valores anteriores; los saldos se recalculan solos. Si no es el último cierre, se avisa de que el cajón del día siguiente empezó con lo que había entonces.

### Migración

Al encender el interruptor por primera vez: Casa empieza con el saldo actual de la caja fuerte; Banco pide su saldo real; los cierres antiguos sin `queda` usan `desglose` − retirada propuesta (o, si no hay desglose, solo el importe sin piezas).

## Lo que queda a quien lo construya

Nombres de funciones, reparto en commits, textos exactos de los avisos, cómo se pinta el «tocar para cambiar de lado» y las pruebas concretas, siempre dentro de este diseño.
