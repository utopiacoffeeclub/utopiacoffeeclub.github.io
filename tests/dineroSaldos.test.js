// Saldos de Cajón, Casa (la caja fuerte de siempre) y Banco, calculados con lo guardado; interruptor en Ajustes → Equipo
const H = 3600e3, T0 = Date.now() - 40*H;   // menos de 2 días: la app borra los pedidos entregados más antiguos
function datos(lib, conf, extra = []){
  const rows = lib.seedBase();
  if (conf) rows.forEach(r => { if (r.col === "config") r.data = {...r.data, ...conf}; });
  return rows.concat(extra);
}
const cierre = (id, d) => ({col:"cierres", id, data:{openedAt:T0 + H, closedAt:T0 + 5*H, fondo:150, contado:150, ventas:0, ventasBizum:0, movs:[], ...d}});
const gasto = (id, d) => ({col:"gastos", id, data:{fecha:lib0.dayKey(T0 + 6*H), t:T0 + 6*H, categoria:"Otros", ...d}});
const lib0 = require("./lib");
const saldos = page => page.evaluate(() => __dinero.saldos());
module.exports = {
  "el interruptor del nuevo dinero está encendido por defecto y se puede apagar": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"equipo"});
    assert.equal(await page.$eval("#dineroToggle", b => b.getAttribute("aria-pressed")), "true");
    assert.equal(await page.evaluate(() => __dinero.dineroOn()), true);
    await page.$$eval("details.ajg", l => l.forEach(d => { d.open = true; }));
    await page.click("#dineroToggle"); await page.waitForTimeout(300);
    assert.equal(await page.$eval("#dineroToggle", b => b.getAttribute("aria-pressed")), "false");
    assert.equal(await page.evaluate(() => __dinero.dineroOn()), false);
    assert.deepEqual(errors, []); await close();
  },
  "al encender con caja fuerte y sin dinero, empieza a contar desde ahora y el banco queda sin empezar": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, {cajaFuerte:{saldo:200, desde:T0}})});
    const d = await page.evaluate(() => JSON.parse(JSON.stringify([...__rows.values()].find(r => r.col === "config").data.dinero || null)));
    assert.ok(d && d.inicio > Date.now() - 60e3, "crea config.dinero.inicio");
    assert.equal((await saldos(page)).banco, null);
    assert.deepEqual(errors, []); await close();
  },
  "apagado no toca la configuración": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, {nuevoDinero:false, cajaFuerte:{saldo:200, desde:T0}})});
    assert.equal(await page.evaluate(() => [...__rows.values()].find(r => r.col === "config").data.dinero), undefined);
    assert.deepEqual(errors, []); await close();
  },
  "Casa es la caja fuerte: un cierre con aCasa suma aCasa (no contado − fondo)": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, {cajaFuerte:{saldo:200, desde:T0}}, [cierre("c1", {contado:210, aCasa:56.10})])});
    const s = await saldos(page);
    assert.equal(s.casa, 25610);
    assert.equal(await page.evaluate(() => __dinero.safeMovs().reduce((a,m) => a + m.c, 0)), 25610);
    assert.deepEqual(errors, []); await close();
  },
  "Banco: partida + Bizum del cierre + deuda por Bizum; el pedido Bizum del turno no suma dos veces": async (lib, assert) => {
    const rows = datos(lib, {dinero:{inicio:T0, banco:1000}}, [
      cierre("c1", {ventasBizum:12.5}),
      {col:"deudas", id:"d1", data:{nombre:"Ana", importe:3, t:T0, pagado:true, pagadoT:T0 + 2*H, metodoPago:"bizum"}},
      {col:"orders", id:"ob", data:{num:1, customer:"Pepe", items:[], total:4, pay:"bizum", status:"entregado", createdAt:T0 + 2*H, day:lib.dayKey(T0 + 2*H)}}]);
    const {page, errors, close} = await lib.open({rows});
    assert.equal((await saldos(page)).banco, 101550);
    assert.deepEqual(errors, []); await close();
  },
  "Banco: pedido cobrado por Bizum después de cerrar su turno, tienda por Bizum y nada anterior al inicio": async (lib, assert) => {
    const rows = datos(lib, {dinero:{inicio:T0, banco:0}}, [
      cierre("c0", {openedAt:T0 - 5*H, closedAt:T0 - H, ventasBizum:99}),
      cierre("c1", {ventasBizum:10}),
      {col:"orders", id:"ot", data:{num:2, customer:"Lu", items:[], total:2, pay:"bizum", metodo:"bizum", paidAt:T0 + 7*H, status:"entregado", createdAt:T0 + 2*H, day:lib.dayKey(T0 + 2*H)}},
      {col:"tienda_pedidos", id:"t1", data:{cliente:"Eva", total:8, pagado:true, pago:"bizum", paidAt:T0 + 8*H, status:"entregado", createdAt:T0}},
      {col:"tienda_pedidos", id:"t2", data:{cliente:"Leo", total:5, pagado:true, pago:"efectivo", paidAt:T0 + 8*H, status:"entregado", createdAt:T0}},
      {col:"deudas", id:"d0", data:{nombre:"Ana", importe:3, t:T0, pagado:true, pagadoT:T0 - 2*H, metodoPago:"bizum"}}]);
    const {page, errors, close} = await lib.open({rows});
    assert.equal((await saldos(page)).banco, 2000);
    assert.equal((await page.evaluate(() => __dinero.bizumMovs())).length, 3);
    assert.deepEqual(errors, []); await close();
  },
  "gasto desde el banco baja el Banco; gasto antiguo que no es de caja baja Casa como hoy": async (lib, assert) => {
    const rows = datos(lib, {cajaFuerte:{saldo:200, desde:T0}, dinero:{inicio:T0, banco:100}}, [
      gasto("g1", {importe:40, concepto:"Proveedor", desde:"banco"}),
      gasto("g2", {importe:15, concepto:"Leche"}),
      gasto("g3", {importe:7, concepto:"Del cajón", origen:"caja"})]);
    const {page, errors, close} = await lib.open({rows});
    const s = await saldos(page);
    assert.equal(s.banco, 6000); assert.equal(s.casa, 18500);
    assert.deepEqual(errors, []); await close();
  },
  "movimientos del turno y de la caja fuerte con de/a: salidas sin gasto a Casa, entradas de Casa, cambio neto 0": async (lib, assert) => {
    const movs = [{t:T0 + 2*H, tipo:"salida", importe:20, concepto:"A casa"}, {t:T0 + 2*H + 1, tipo:"salida", importe:5, gastoId:"gx"},
      {t:T0 + 2*H + 2, tipo:"salida", importe:3, deuda:true}, {t:T0 + 2*H + 3, tipo:"entrada", importe:10, concepto:"Cambio de casa"},
      {t:T0 + 2*H + 4, tipo:"entrada", importe:4, deuda:true}, {t:T0 + 2*H + 5, tipo:"entrada", importe:6, tienda:true}, {t:T0 + 2*H + 6, tipo:"entrada", importe:2, cobro:true}];
    const rows = datos(lib, {cajaFuerte:{saldo:200, desde:T0}, dinero:{inicio:T0, banco:0}}, [
      cierre("c1", {contado:150, movs}),
      {col:"fuerte", id:"f1", data:{t:T0 + 6*H, tipo:"ingreso", de:"casa", a:"banco", importe:100, concepto:"Ingreso"}},
      {col:"fuerte", id:"f2", data:{t:T0 + 6*H, tipo:"cambio", de:"casa", a:"cajon", importe:20, traer:{"1":20}, llevar:{"20":1}}},
      {col:"fuerte", id:"f3", data:{t:T0 + 7*H, tipo:"traspaso", de:"casa", a:"cajon", importe:5}},
      {col:"fuerte", id:"f4", data:{t:T0 + 7*H, tipo:"entrada", importe:1}}]);
    const {page, errors, close} = await lib.open({rows});
    const s = await saldos(page);
    assert.equal(s.casa, 20000 + 2000 - 1000 - 10000 - 500 + 100);
    assert.equal(s.banco, 10000);
    assert.equal(s.cajon, 15000 + 500);
    assert.equal(s.total, s.casa + s.banco + s.cajon);
    assert.equal(await page.evaluate(() => __dinero.safeMovs().reduce((a,m) => a + m.c, 0)), s.casa);
    assert.deepEqual(errors, []); await close();
  },
  "Cajón: lo que quedó en el último cierre (queda), y con la caja abierta lo que debe haber": async (lib, assert) => {
    const rows = datos(lib, {dinero:{inicio:T0, banco:0}}, [cierre("c1", {contado:180, queda:{"10":4, "5":6, "2":15, "1":20, "0.5":30, "0.2":50, "0.1":50, "20":1}})]);
    let {page, errors, close} = await lib.open({rows});
    assert.equal((await saldos(page)).cajon, 17000);
    assert.deepEqual(errors, []); await close();
    rows.push({col:"turno", id:"actual", data:{open:true, openedAt:Date.now() - H, fondo:170, movs:[{t:Date.now() - 1000, tipo:"entrada", importe:5}]}});
    ({page, errors, close} = await lib.open({rows}));
    assert.equal((await saldos(page)).cajon, 17500);
    assert.deepEqual(errors, []); await close();
  },
  "con el interruptor apagado, la caja fuerte enseña la misma cifra que Casa": async (lib, assert) => {
    const rows = datos(lib, {nuevoDinero:false, cajaFuerte:{saldo:200, desde:T0}, dinero:{inicio:T0, banco:0}}, [
      cierre("c1", {contado:210, aCasa:56.10, movs:[{t:T0 + 2*H, tipo:"salida", importe:20}]}),
      {col:"fuerte", id:"f1", data:{t:T0 + 6*H, tipo:"ingreso", de:"casa", a:"banco", importe:100}}]);
    const {page, errors, close} = await lib.open({rows, hash:"fuerte"});
    const s = await saldos(page);
    assert.equal(s.casa, 20000 + 5610 + 2000 - 10000);
    const txt = await page.$eval("#safeTot", e => e.textContent.replace(/\s/g, " "));
    assert.match(txt, /176,10/);
    assert.deepEqual(errors, []); await close();
  },
  "Banco: el Bizum de la caja abierta suma, y un pedido de un turno cerrado cobrado por Bizum con la caja abierta cuenta una vez": async (lib, assert) => {
    const ab = Date.now() - H;
    const rows = datos(lib, {dinero:{inicio:T0, banco:0}}, [
      cierre("c1", {ventasBizum:0}),
      {col:"turno", id:"actual", data:{open:true, openedAt:ab, fondo:150, movs:[]}},
      {col:"orders", id:"oa", data:{num:1, customer:"Pepe", items:[], total:4, pay:"bizum", status:"entregado", createdAt:ab + 60e3, day:lib.dayKey(ab)}},
      {col:"orders", id:"ov", data:{num:2, customer:"Lu", items:[], total:2, pay:"bizum", metodo:"bizum", paidAt:ab + 120e3, status:"entregado", createdAt:T0 + 2*H, day:lib.dayKey(T0 + 2*H)}}]);
    const {page, errors, close} = await lib.open({rows});
    assert.equal((await saldos(page)).banco, 600);
    assert.deepEqual(errors, []); await close();
  },
  "Banco: si el cierre de la caja abierta ya está guardado, su Bizum no suma dos veces": async (lib, assert) => {
    const ab = Date.now() - H;
    const rows = datos(lib, {dinero:{inicio:T0, banco:0}}, [
      cierre("c2", {openedAt:ab, closedAt:Date.now() - 1000, ventasBizum:4}),
      {col:"turno", id:"actual", data:{open:true, openedAt:ab, fondo:150, movs:[]}},
      {col:"orders", id:"oa", data:{num:1, customer:"Pepe", items:[], total:4, pay:"bizum", status:"entregado", createdAt:ab + 60e3, day:lib.dayKey(ab)}}]);
    const {page, errors, close} = await lib.open({rows});
    assert.equal((await saldos(page)).banco, 400);
    assert.deepEqual(errors, []); await close();
  },
  "un aparato sin permiso para guardar no hace la migración": async (lib, assert) => {
    const init = [() => { let real; Object.defineProperty(window, "claude", {configurable:true, get: () => real, set: v => { real = {...v, use: async n => n === "user" ? {can: async () => false} : v.use(n)}; }}); }, null];
    const {page, close} = await lib.open({rows:datos(lib, {cajaFuerte:{saldo:200, desde:T0}}), init});
    assert.equal(await page.evaluate(() => [...__rows.values()].find(r => r.col === "config").data.dinero), undefined);
    await close();
  },
};
