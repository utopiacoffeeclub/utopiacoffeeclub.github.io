// Dinero: «Pagado desde» en Gastos, quitar apuntes del historial, resumen del mes y descuadres pequeños
const H = 3600e3, T0 = Date.now() - 40*H;
function datos(lib, extra = [], conf = {}){
  const rows = lib.seedBase();
  rows.forEach(r => { if (r.col === "config") r.data = {...r.data, cajaFuerte:{saldo:200, desde:T0}, dinero:{inicio:T0, banco:1000}, ...conf}; });
  return rows.concat(extra);
}
const turno = {col:"turno", id:"actual", data:{open:true, openedAt:Date.now() - H, fondo:150, movs:[]}};
const sal = page => page.evaluate(() => { const s = __dinero.saldos(); return {cajon:s.cajon, casa:s.casa, banco:s.banco}; });
const todos = (page, col) => page.evaluate(c => [...window.__rows.values()].filter(r => r.col === c).map(r => ({id:r.id, ...r.data})), col);
async function gasto(page, desde, imp){
  await page.fill("#gConcepto", "Leche " + desde); await page.fill("#gImporte", String(imp)); await page.click(`#gDesde [data-desde="${desde}"]`);
  await page.click('#gastoForm button[type="submit"]'); await page.waitForTimeout(500);
}
const num = s => s.replace(/\u00a0/g, " ").replace(/\s+/g, " ");
module.exports = {
  "un gasto baja del sitio desde el que se paga: banco, casa o cajón": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, [turno]), hash:"gastos"});
    await gasto(page, "banco", 20); assert.deepEqual(await sal(page), {cajon:15000, casa:20000, banco:98000});
    await gasto(page, "casa", 30); assert.deepEqual(await sal(page), {cajon:15000, casa:17000, banco:98000});
    await gasto(page, "cajon", 5); assert.deepEqual(await sal(page), {cajon:14500, casa:17000, banco:98000});
    const g = (await todos(page, "gastos")).find(x => x.concepto === "Leche cajon");
    assert.equal(g.origen, "caja"); assert.equal(g.desde, "cajon");
    assert.equal((await todos(page, "turno"))[0].movs[0].gastoId, g.id);
    await page.click("#f-gmes summary"); await page.click(`[data-delgasto="${g.id}"]`); await page.click(`[data-delgasto="${g.id}"]`); await page.waitForTimeout(500);
    assert.deepEqual(await sal(page), {cajon:15000, casa:17000, banco:98000}, "al borrarlo, vuelve al cajón");
    assert.deepEqual(errors, []); await close();
  },
  "con la caja cerrada no se puede pagar desde el cajón": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"gastos"});
    const antes = (await todos(page, "gastos")).length; await gasto(page, "cajon", 5);
    assert.equal((await todos(page, "gastos")).length, antes);
    assert.deepEqual(errors, []); await close();
  },
  "en Saldos se quita un movimiento, un gasto y un cuadre equivocados": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, [
      {col:"fuerte", id:"f1", data:{t:T0 + H, tipo:"ingreso", de:"casa", a:"banco", importe:50, concepto:"Ingreso"}},
      {col:"gastos", id:"g1", data:{fecha:lib.dayKey(T0 + H), t:T0 + H, importe:10, concepto:"Vasos", categoria:"Otros", desde:"casa"}},
      {col:"tienda_pedidos", id:"tb", data:{num:1, cliente:"Eva", items:[], total:9, status:"entregado", pagado:true, pago:"bizum", paidAt:T0 + 4*H, createdAt:T0}},
      {col:"dinero", id:"q1", data:{t:T0 + 3*H, tipo:"cuadre", a:"banco", importe:1, concepto:"Saldo real del banco"}}]), hash:"saldos"});
    assert.deepEqual(await sal(page), {cajon:15000, casa:14000, banco:1000});
    assert.equal((await page.$$("[data-quita]")).length, 3, "los Bizum de la tienda no se quitan desde aquí");
    for (const id of ["q1", "g1", "f1"]){ const b = `[data-quita="${id}"]`; await page.click(b); await page.click(b); await page.waitForTimeout(400); }
    assert.deepEqual(await sal(page), {cajon:15000, casa:20000, banco:100900});
    assert.deepEqual(errors, []); await close();
  },
  "el resumen del mes suma cafetería y tienda y lo compara con el mes anterior": async (lib, assert) => {
    const d = new Date(), ant = new Date(d.getFullYear(), d.getMonth() - 1, 15, 12).getTime(), n = Date.now();
    const it = p => [{nombre:"X", cat:"cafe", pid:1, vid:1, f:"", m:"", qty:1, price:p}];
    const {page, errors, close} = await lib.open({rows:datos(lib, [
      {col:"cierres", id:"c0", data:{openedAt:ant - H, closedAt:ant, fondo:150, contado:150, ventas:80, pedidos:10, movs:[], productos:{}, horas:{}}},
      {col:"tienda_pedidos", id:"p0", data:{num:1, cliente:"A", items:it(20), total:20, status:"entregado", pagado:true, pago:"bizum", paidAt:ant, createdAt:ant}},
      {col:"tienda_pedidos", id:"p1", data:{num:2, cliente:"B", items:it(50), total:50, status:"entregado", pagado:true, pago:"bizum", paidAt:n, createdAt:n}}]), hash:"gastos"});
    const f = async k => (await page.$$eval(`#mesTabla [data-r="${k}"] td`, l => l.map(x => x.textContent))).map(num);
    assert.deepEqual((await f("tienda")).slice(0, 2), ["50,00 €", "20,00 €"]);
    assert.deepEqual((await f("ctienda")).slice(0, 2), ["−25,00 €", "−10,00 €"]);
    assert.equal((await f("cafe"))[1], "80,00 €");
    assert.equal((await f("limpio"))[1], "90,00 €");
    assert.ok(await page.$eval("#mesTabla", t => t.scrollWidth <= t.parentElement.clientWidth + 1), "la tabla cabe en el móvil");
    assert.deepEqual(errors, []); await close();
  },
  "si se borra un Bizum suelto después de cuadrar el banco, el siguiente cierre no lo descuenta": async (lib, assert) => {
    const deuda = {col:"deudas", id:"d1", data:{nombre:"Ana", importe:7, t:T0 + H, pagado:true, pagadoT:T0 + 2*H, metodoPago:"bizum"}};
    const {page, errors, close} = await lib.open({rows:datos(lib, [deuda]), hash:"saldos"});
    await page.selectOption("#salAcc", "cuadre"); await page.click('[data-sitio="banco"]'); await page.fill("#salAmt", "500"); await page.click("#salBtn"); await page.click("#salBtn"); await page.waitForTimeout(400);
    const q = (await todos(page, "dinero")).find(m => m.tipo === "cuadre"); assert.equal(q.antes, 7);
    await close();
    // La deuda se borró y el cierre siguiente trae 12 € de otro Bizum: el banco sube los 12
    const c = {col:"cierres", id:"c9", data:{openedAt:q.t + 1, closedAt:q.t + 1000, fondo:150, contado:150, aCasa:0, ventas:0, ventasBizum:0, bizumFuera:12, bizumFueraIds:["deudas/otra"], movs:[]}};
    const b = await lib.open({rows:datos(lib, [{col:"dinero", id:"q", data:q}, c]), hash:"saldos"});
    assert.equal((await sal(b.page)).banco, 51200);
    await b.close();
    // Y si no se borró, no se cuenta dos veces
    const c2 = {...c, data:{...c.data, bizumFuera:19, bizumFueraIds:["deudas/d1", "deudas/otra"]}};
    const e = await lib.open({rows:datos(lib, [deuda, {col:"dinero", id:"q", data:q}, c2]), hash:"saldos"});
    assert.equal((await sal(e.page)).banco, 51200);
    assert.deepEqual([...errors, ...b.errors, ...e.errors], []); await e.close();
  },
  "Saldos avisa de lo traído al cajón sin contar por piezas y de lo que salió de casa sin piezas": async (lib, assert) => {
    const cie = {col:"cierres", id:"c1", data:{openedAt:T0, closedAt:T0 + 2*H, fondo:150, contado:140, aCasa:0, queda:{"20":7}, desglose:{"20":7}, ventas:0, movs:[]}};
    const {page, errors, close} = await lib.open({rows:datos(lib, [cie,
      {col:"fuerte", id:"k", data:{t:T0 + H, tipo:"cuadre", a:"casa", importe:200, piezas:{"50":4}}},
      {col:"fuerte", id:"f1", data:{t:T0 + 3*H, tipo:"salida", de:"casa", a:"cajon", importe:10}}]), hash:"saldos"});
    const t = num(await page.textContent('[data-sal="cajon"]')); assert.match(t, /10,00 € más sin contar por piezas/);
    await page.selectOption("#salAcc", "cambio"); await page.waitForTimeout(200);
    assert.match(num(await page.textContent("#salCambio")), /10,00 € sin apuntar qué piezas/);
    assert.deepEqual(errors, []); await close();
  },
};
