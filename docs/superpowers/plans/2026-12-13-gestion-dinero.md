# Cierre de caja y gestión del dinero · plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Apartado «Cierre» guiado, fondo de 150 € con monedas suficientes, saldos de Cajón/Casa/Banco y edición de cierres anteriores, todo detrás de un interruptor.

**Architecture:** Todo en `index.html`. Los saldos se **calculan** a partir de lo guardado (cierres, gastos, `fuerte`, `dinero`, pedidos/deudas/tienda cobrados por Bizum), como hoy `safeMovs()`. Funciones puras pequeñas y probadas con `page.evaluate`; la interfaz se apoya en ellas.

**Tech Stack:** HTML/CSS/JS en un solo archivo, Supabase vía `store.js` (tabla `docs`, JSON), pruebas Playwright con `tests/lib.js` y el Supabase falso.

**Spec:** `docs/superpowers/specs/2026-12-13-gestion-dinero-design.md`

## Global Constraints

- Castellano de España en textos, mensajes y commits; autor `mgsandonis-hash <mgsandonis@gmail.com>`; archivos añadidos por su nombre (nunca `git add -A`/`.`).
- Sin dependencias nuevas, sin cambios en Supabase (colecciones nuevas en `docs`), sin tocar `pedir.html` ni `store.js`.
- Interruptor ⚙ Ajustes → Equipo «Nuevo cierre y gestión del dinero», `config.nuevoDinero !== false` (encendido por defecto). Apagado: la app como hoy (Caja, Caja fuerte, Gastos, Datos).
- Fondo ideal (reparto A, 150 €), en céntimos: `{1000:4, 500:6, 200:15, 100:20, 50:30, 20:50, 10:50}`; editable como `config.fondoPiezas`.
- Monedas de cambio en paquetes de 10.
- Los cierres nuevos siguen guardando los campos de siempre (`contado`, `fondo`, `esperado`, `diferencia`, `desglose`, `ventasBizum`…).
- No cambiar el aspecto general (crema, granate, Bebas); capturas a 412 px solo con `lib.open()`.
- Subir `VERSION` de `sw.js` y `>Versión NN<` a la vez, una vez al final.

## Review Focus

1. Cierre con menos de 150 € contados → todo se queda en el cajón, `aCasa` 0, aviso «Faltan X €…» (prueba en Tarea 3).
2. Mismo Bizum contado dos veces (pedido cobrado por Bizum dentro del turno y también en `ventasBizum` del cierre) → el Banco lo suma una sola vez (Tarea 2).
3. Editar un cierre que no es el último → los saldos cambian pero el aviso dice que el cajón del día siguiente empezó con lo de entonces (Tarea 5).
4. Interruptor apagado tras usar el nuevo sistema → la caja fuerte antigua enseña la misma cifra que Casa (Tarea 2).
5. Cierre «solo el total» (sin piezas) → no hay reparto de piezas; `queda` vacío y `aCasa = contado − 150` (Tarea 3).

---

### Task 1: Fondo ideal, reparto del cierre y cambio de monedas (funciones puras)

**Files:** Modify `index.html` (junto a `IDEAL`/`retirada()`) · Test `tests/dineroFondo.test.js`

**Interfaces — Produces:**
- `FONDO_A` (objeto en céntimos, arriba); `fondoPiezas() → {cent:n}` (config o `FONDO_A`); `piezasValor(p) → céntimos`.
- `repartoCierre(have, fondoC = 15000) → {queda:{cent:n}, aCasa:{cent:n}, aCasaC, falta}`: deja en el cajón, hasta `fondoC`, primero las monedas/billetes del fondo ideal, luego completa al céntimo con lo que haya (reutiliza `retirada()` sobre el sobrante); si `piezasValor(have) < fondoC`, `queda = have`, `aCasa = {}`, `falta = fondoC − valor`.
- `cambioFondo(queda) → {traer:{cent:n}, llevar:{cent:n}, okC}`: para cada moneda (≤ 200) que falte respecto al ideal, traer paquetes de 10 (redondeando hacia arriba); `llevar` = billetes (≥ 500, de mayor a menor, que sobren respecto al ideal) por el mismo valor exacto; si no sale exacto, ajustar el número de paquetes hasta que cuadre o devolver `okC:false`.

- [ ] **Step 1: pruebas** — en `tests/dineroFondo.test.js`, con `lib.open()` y `page.evaluate`:
  - `piezasValor(FONDO_A) === 15000`.
  - `repartoCierre({5000:1, 2000:3, 1000:4, 500:6, 200:15, 100:20, 50:30, 20:50, 10:50})` → `queda` igual a `FONDO_A`, `aCasaC === 11000`, `falta === 0`.
  - `repartoCierre({2000:6, 500:10, 200:6, 100:7, 50:13, 20:36, 10:34})` (el cajón real del 29/11, 206,10 €) → `piezasValor(queda) === 15000` y `aCasaC === 5610`.
  - `repartoCierre({2000:5, 100:10})` → `falta === 4000`, `aCasaC === 0`.
  - `cambioFondo({1000:4, 500:6, 200:15, 100:0, 50:30, 20:50, 10:50, 2000:1})` → `traer[100] === 20` y `piezasValor(llevar) === 2000`.
- [ ] **Step 2:** `node tests/run.js dineroFondo` → FALLA (funciones no definidas).
- [ ] **Step 3:** implementa en `index.html`.
- [ ] **Step 4:** `node tests/run.js dineroFondo` → PASA; suite entera en verde.
- [ ] **Step 5:** commit «Dinero: fondo ideal, reparto del cierre y cambio de monedas».

### Task 2: Interruptor, migración y saldos de Cajón/Casa/Banco

**Files:** Modify `index.html` · Test `tests/dineroSaldos.test.js`

**Interfaces — Consumes:** Task 1. **Produces:**
- `dineroOn() → bool` (`config.nuevoDinero !== false`); interruptor `#dineroToggle` en Ajustes → Equipo (modelo: `#miseToggle`).
- `config.dinero = {inicio:ms, banco:euros}`; al encender por primera vez con `config.cajaFuerte` sin `dinero`, se crea `{inicio: Date.now()}` y Banco queda «sin empezar» hasta que Mario ponga su saldo.
- `safeMovs()` amplía (sin cambiar lo que ya cuenta): cierres con `aCasa` usan `aCasa` en vez de `contado − fondoHabitual`; salidas del turno sin gasto (`movs` con `tipo:"salida"` y sin `gastoId`) → +Casa; entradas del turno que no son deuda ni tienda → −Casa; movimientos de `fuerte` con `de`/`a` se leen como entrada/salida.
- `bizumMovs() → [{t, c, txt}]` desde `config.dinero.inicio`: `ventasBizum` de cada cierre + deudas `metodoPago === "bizum"` por `pagadoT` + tienda `pago === "bizum"` por `paidAt` + pedidos `pay === "bizum"` con `paidAt` posterior al cierre de su turno (cobrados desde «Sin cobrar»). Ningún pedido se cuenta dos veces.
- `saldos() → {cajon, casa, banco|null, total, movs:{cajon:[], casa:[], banco:[]}}` en céntimos. Banco = `config.dinero.banco` + `bizumMovs` − gastos `desde === "banco"` ± `dinero/*`; `cuadre` fija la cifra. Cajón = `piezasValor(último cierre.queda)` (o `fondoHabitual` si no hay `queda`) ± `cambio` posteriores; con caja abierta, `shiftSummary().esperado`.
- Colección nueva `dinero` cargada con `onSnapshot` junto a `fuerte`.

- [ ] **Step 1: pruebas** en `tests/dineroSaldos.test.js` (filas sembradas en el Supabase falso):
  - interruptor encendido por defecto y apagable (`aria-pressed`).
  - Casa = caja fuerte: con `config.cajaFuerte = {saldo:200, desde:T0}` y un cierre con `aCasa:56.10`, `saldos().casa === 25610` y `safeMovs()` suma lo mismo.
  - Banco: `config.dinero = {inicio:T0, banco:1000}` + cierre `ventasBizum:12.5` + deuda Bizum 3 € + pedido Bizum dentro del turno (ya en `ventasBizum`) → `saldos().banco === 101550` (el pedido no suma dos veces).
  - Gasto `desde:"banco"` de 40 € → Banco baja 4000; gasto sin `desde` y `origen` ≠ `"caja"` → Casa baja (como hoy).
  - Con el interruptor apagado, la sección Caja fuerte enseña la misma cifra que `saldos().casa`.
- [ ] **Step 2:** FALLA. **Step 3:** implementa. **Step 4:** PASA + suite. **Step 5:** commit «Dinero: saldos de cajón, casa y banco calculados».

### Task 3: Apartado «Cierre» en pasos

**Files:** Modify `index.html` · Test `tests/dineroCierre.test.js`

**Interfaces — Consumes:** Tasks 1–2. **Produces:** página `cierre` (`PAGES.cierre = {v:"cierre", g:"dinero"}`, botón de subnav «Cierre» visible solo con `dineroOn()`); `#v-cierre` con 4 pasos; al activarse, el bloque de conteo actual (`#denoms`, `#closeMode`, `#expressBox`, `#arqueo`) se mueve dentro del paso 1 (no se duplica); la sección «Cerrar caja» de Caja se oculta.
- Paso 3 pinta dos columnas «Se queda en el cajón (150 €)» / «Va a casa» desde `repartoCierre(counts)`; tocar una pieza la pasa de columna (estado `repartoManual`); si `falta`, aviso «Faltan X € para el fondo: tráelos de casa» con botón que guarda en `fuerte` `{tipo:"salida", de:"casa", a:"cajon", importe}`; debajo, `cambioFondo(queda)` como «Para el próximo día trae de casa… y pasa a casa…» con botón «Hecho» (guarda `{tipo:"cambio", de:"casa", a:"cajon", piezas:{traer, llevar}, importe:0}` en `fuerte`).
- Paso 4: «Entran en el banco X € de Bizum» (`shiftSummary().bizum`).
- `#closeBtn` (mismo botón y confirmación) añade al cierre `queda` (claves en euros como `desglose`), `aCasa`, `nota`.

- [ ] **Step 1: pruebas**: subnav muestra «Cierre» y no «Caja fuerte» con interruptor encendido; con caja abierta y el cajón del 29/11 contado, el paso 3 enseña 150,00 € y 56,10 €; al cerrar, el doc de `cierres` tiene `aCasa === 56.1`, `piezas(queda) === 150` y los campos de siempre (`contado`, `diferencia`); tocar una pieza de «Va a casa» la pasa al cajón y el total de casa baja; con 110 € contados sale «Faltan 40,00 €»; modo «Solo el total» con 200 € → `aCasa === 50` y `queda` vacío.
- [ ] **Step 2:** FALLA. **Step 3:** implementa. **Step 4:** PASA + suite; captura 412 px de cada paso en `capturas/` y mírala. **Step 5:** commit «Dinero: apartado Cierre en pasos con reparto del fondo».

### Task 4: Apartado «Saldos»

**Files:** Modify `index.html` · Test `tests/dineroPagina.test.js`

**Interfaces — Consumes:** Task 2 (`saldos()`). **Produces:** página `saldos` (`PAGES.saldos`, subnav «Saldos» en lugar de «Caja fuerte» con `dineroOn()`); tres tarjetas Cajón / Casa / Banco + total; la tarjeta Cajón lista las piezas del fondo y marca en rojo las que están por debajo de `fondoPiezas()`; Banco sin empezar → formulario «Saldo real del banco hoy». Acciones (un formulario con selector de acción + importe + concepto): Ingresar en el banco (`fuerte` salida casa→banco + `dinero` entrada), Pagar a un proveedor (gasto con `desde` casa|banco), Llevar cambio al cajón (Task 3), Sacar beneficios (casa|banco→fuera), Meter dinero (fuera→casa|banco), Cuadrar con el saldo real (casa: como «He contado la caja fuerte»; banco: `dinero` `{tipo:"cuadre", a:"banco", importe}`). Historial por sitio con filtro.

- [ ] **Step 1: pruebas**: con Casa 200 € y Banco 1000 €, «Ingresar en el banco» 150 € → Casa 50 € y Banco 1150 € en las tarjetas; «Pagar a un proveedor» 30 € desde banco → Banco 1120 € y aparece en Gastos; «Cuadrar» banco a 1100 € → 1100 €; importe vacío o negativo no guarda; total = suma de las tres.
- [ ] **Step 2:** FALLA. **Step 3:** implementa. **Step 4:** PASA + suite; captura 412 px. **Step 5:** commit «Dinero: apartado Saldos con cajón, casa y banco».

### Task 4b: Contar la caja fuerte por monedas y billetes

Petición de Mario (13/12, 23:44): «Me gustaría también poder hacer conteo de la caja fuerte».

**Files:** Modify `index.html`; Test `tests/dineroCasa.test.js` (nuevo).

**Interfaces:**
- Consumes: `DENOMS`, `DENOMS_C`, `saldos()`, `cuadreDe()`, `fuerte`, `confirmTap`, `cambioFondo()`, el contador de Cierre (como modelo; sus nodos y su estado `counts` NO se comparten).
- Produces: `casaPiezas() → {centsKey: n} | null` (piezas de casa: último conteo + cambios casa↔cajón posteriores; null sin conteo).

- [ ] Paso 1: pruebas que fallan en `tests/dineroCasa.test.js`:
  - En Saldos (dineroOn) hay un botón «Contar la caja fuerte» que abre un contador con las mismas denominaciones que el cierre (50 € … 0,01 €) y su total en vivo; su estado es propio (contar casa no cambia el contador del cierre ni al revés).
  - Muestra lo que debería haber (saldo Casa) y la diferencia «Sobran X €» / «Faltan X €» / «Cuadra».
  - «Guardar conteo» (con confirmTap) escribe en `fuerte` un doc `{tipo:"cuadre", a:"casa", importe, piezas:{"0.5":n,...} (claves en euros), concepto:"Caja fuerte contada"}`; tras guardarlo, Casa = importe contado.
  - Con conteo 0 piezas no deja guardar (toast); con la caja abierta muestra el aviso de una línea de Saldos pero deja guardar.
  - `casaPiezas()` tras un conteo y luego un «cambio» casa→cajón (traer/llevar) descuenta/añade esas piezas.
  - Cierre paso 3: si `casaPiezas()` existe y no hay en casa las monedas que pide `cambioFondo().traer`, muestra «En casa solo hay N de X €» (aviso, no bloquea).
  - Con el interruptor apagado no aparece nada nuevo.
- [ ] Paso 2: implementar; reusar clases (.denom, .ticket, .kpi…), funciona a 412 y 820 px; sin cambiar el aspecto.
- [ ] Paso 3: `node tests/run.js dineroCasa`, luego `node tests/run.js` entero en verde; captura a 412 px con `lib.open()` en `capturas/`.
- [ ] Paso 4: commit con archivos por nombre.

### Task 5: Corregir cierres anteriores

**Files:** Modify `index.html` · Test `tests/dineroEditar.test.js`

**Interfaces — Consumes:** Tasks 1–3. **Produces:** botón «Corregir» en cada cierre de «Cierres anteriores» (visible con `dineroOn()`); editor con contador de piezas cargado del `desglose`, columnas de reparto (`queda`), Bizum (`ventasBizum`) y nota; «Guardar corrección» (confirmación de dos toques) actualiza `desglose`, `contado`, `diferencia = contado − esperado`, `queda`, `aCasa`, `ventasBizum`, `nota` y añade `ediciones.push({t, antes:{…solo los campos que cambian…}})`. Si no es el último cierre: aviso «El cajón del día siguiente empezó con lo que había entonces».

- [ ] **Step 1: pruebas**: corregir un cierre de 206,10 € a 196,10 € → `contado 196.1`, `aCasa 46.1`, `ediciones[0].antes.contado === 206.1`, Casa baja 10 €; corregir Bizum de 12,5 a 15 → Banco sube 2,50 €; editar el penúltimo cierre enseña el aviso; cancelar no guarda nada.
- [ ] **Step 2:** FALLA. **Step 3:** implementa. **Step 4:** PASA + suite; captura. **Step 5:** commit «Dinero: corregir cierres anteriores con historial».

### Task 6: «Pagado desde» en Gastos, versión y repaso final

**Files:** Modify `index.html`, `sw.js` · Test `tests/dineroGastos.test.js`

- Con `dineroOn()`, el formulario de Gastos tiene «Pagado desde» (Casa / Banco / Cajón), guardado como `desde`; los gastos «de caja» del turno guardan `desde:"cajon"`.
- [ ] **Step 1: prueba**: gasto de 20 € pagado desde banco → `desde === "banco"` y Banco baja 2000; desde casa → Casa baja.
- [ ] **Step 2–4:** FALLA → implementa → PASA + suite dos veces.
- [ ] **Step 5:** sube `VERSION`/`Versión` a la siguiente; capturas 412 px (Cierre, Saldos, Corregir) y 820 px (iPad) mirándolas; commit «Gestión del dinero · versión NN»; push a `mejoras` (no a `main`).
