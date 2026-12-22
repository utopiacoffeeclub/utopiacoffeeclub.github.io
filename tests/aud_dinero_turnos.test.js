// Control: dos turnos enteros por la pantalla, comparados con la cuenta hecha a mano (céntimos)
const {H, D, datos, cierre, turno, sal, todos, dos, ir, abre} = require("./aud_dinero_base");
const n = Date.now();
const p = (id, t, total, pay, d = {}) => ({col:"orders", id, data:{num:1, customer:id, items:[{id:"x", name:"Café", qty:1, price:total, station:"barra"}], total, pay, status:"entregado", createdAt:t, deliveredAt:t, day:require("./lib").dayKey(t), ...d}});
const gasto = async (page, desde, imp) => { await ir(page, "gastos"); await page.fill("#gConcepto", "G " + desde); await page.fill("#gImporte", String(imp)); await page.click(`#gDesde [data-desde="${desde}"]`); await page.click('#gastoForm button[type="submit"]'); await page.waitForTimeout(450); };
const mover = async (page, acc, sitio, imp) => { await ir(page, "saldos"); await page.selectOption("#salAcc", acc); if (sitio) await page.click(`[data-sitio="${sitio}"]`); await page.fill("#salAmt", String(imp)); await dos(page, "#salBtn"); };
const S = (cajon, casa, banco) => ({cajon, casa, banco, total:cajon + casa + banco});
module.exports = {
  "turno entero: ventas, tienda, deudas, gastos de los tres sitios, cierre, quitar gasto, corregir, cuadrar y segundo turno": async (lib, a) => {
    const rows = datos(lib, [cierre("c0", n - 30*H, n - 25*H, {contado:155, aCasa:5}), turno(n - 2*H), p("ef", n - H, 40, "efectivo"), p("bz", n - H, 12, "bizum"), p("viejo", n - 27*H, 6, "pendiente"),
      {col:"tienda_pedidos", id:"t1", data:{num:1, cliente:"Eva", items:[], total:30, status:"preparado", createdAt:n - 50*H}},
      {col:"tienda_pedidos", id:"t2", data:{num:2, cliente:"Leo", items:[], total:25, status:"preparado", createdAt:n - 50*H}},
      {col:"deudas", id:"d1", data:{nombre:"Ana", importe:7, t:n - 90*H, pagado:false}}, {col:"deudas", id:"d2", data:{nombre:"Bea", importe:3, t:n - 90*H, pagado:false}}]);
    const {page, errors, close} = await lib.open({rows, hash:"tienda"});
    a.deepEqual(await sal(page), S(19000, 20500, 101200));
    await page.click('[data-tcobrar="t1"][data-m="efectivo"]'); await page.waitForTimeout(150); await page.click("[data-tcharge]"); await page.waitForTimeout(400);
    await dos(page, '[data-tcobrar="t2"][data-m="bizum"]');
    a.deepEqual(await sal(page), S(22000, 20500, 103700), "tienda");
    await ir(page, "caja"); await page.evaluate(() => document.querySelectorAll("#v-caja details").forEach(d => d.open = true));
    await dos(page, '[data-debtpay="d1"][data-m="efectivo"]'); await dos(page, '[data-debtpay="d2"][data-m="bizum"]');
    a.deepEqual(await sal(page), S(22700, 20500, 104000), "deudas");
    await gasto(page, "cajon", 10); await gasto(page, "casa", 20); await gasto(page, "banco", 50);
    a.deepEqual(await sal(page), S(21700, 18500, 99000), "gastos");
    await mover(page, "ingreso", null, 35); await mover(page, "cambio", null, 15); await mover(page, "beneficio", "banco", 100);
    a.deepEqual(await sal(page), S(23200, 13500, 92500), "movimientos");
    await ir(page, "cierre"); await page.fill("#d-0", "1"); await page.fill("#d-1", "1"); await page.fill("#d-2", "10"); await page.fill("#d-3", "12"); await page.fill("#d-4", "1"); await page.waitForTimeout(150);
    await dos(page, "#closeBtn"); await page.waitForTimeout(400);
    a.deepEqual(await sal(page), S(15000, 21700, 92500), "cierre: 232 contados, 82 a casa");
    const g = (await todos(page, "gastos")).find(x => x.desde === "cajon"); await ir(page, "gastos"); await page.evaluate(() => { document.querySelector("#f-gmes").open = true; });
    await dos(page, `[data-delgasto="${g.id}"]`); a.deepEqual(await sal(page), S(15000, 21700, 92500), "quitar un gasto del cajón ya cerrado no mueve dinero (se contó al cerrar)");
    const gc = (await todos(page, "gastos")).find(x => x.desde === "casa"), gb = (await todos(page, "gastos")).find(x => x.desde === "banco");
    await ir(page, "saldos"); await dos(page, `[data-quita="${gc.id}"]`); await dos(page, `[data-quita="${gb.id}"]`);
    a.deepEqual(await sal(page), S(15000, 23700, 97500), "quitar gastos de casa y banco");
    await ir(page, "caja"); const c = (await todos(page, "cierres")).sort((x, y) => y.closedAt - x.closedAt)[0]; await abre(page, c.id); await page.fill("#corContado", "230"); await dos(page, "#corGuardar");
    a.deepEqual(await sal(page), S(15000, 23500, 97500), "corregir −2 €");
    await mover(page, "cuadre", "banco", 900); await mover(page, "cuadre", "casa", 240); a.deepEqual(await sal(page), S(15000, 24000, 90000), "cuadres");
    await ir(page, "caja"); await page.click("#openBtn"); await page.waitForTimeout(500); a.deepEqual(await sal(page), S(15000, 24000, 90000), "abrir");
    await page.evaluate(async d => { const db = await window.claude.use("db"); for (const [id, total, pay] of [["n1", 8, "efectivo"], ["n2", 9, "bizum"]]) await db.collection("orders").doc(id).set({num:9, customer:id, items:[], total, pay, status:"entregado", createdAt:Date.now(), day:d}); }, lib.dayKey());
    await page.waitForTimeout(400); a.deepEqual(await sal(page), S(15800, 24000, 90900), "segundo turno");
    await ir(page, "cierre"); await page.click('[data-cm="express"]'); await page.fill("#closeTotal", "158"); await dos(page, "#closeBtn"); await page.waitForTimeout(400);
    a.deepEqual(await sal(page), S(15000, 24800, 90900), "segundo cierre, solo el total");
    a.deepEqual(errors, []); await close();
  },
};
