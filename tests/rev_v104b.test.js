// Revisión de la v104, segunda vuelta: app cerrada con cola, bonos de principio a fin y caja reabierta
const n = Date.now(), H = 36e5;
const datos = (lib, extra = [], turno = {open:true, openedAt:n - H, fondo:150, movs:[]}) => { const rows = lib.seedBase(); Object.assign(rows.find(r => r.col === "config").data, {bonoP:20, bonoN:10, bonoT:2.5, dinero:{inicio:n - 10*H, banco:100}, cajaFuerte:{saldo:0, desde:n - 10*H}});
  rows.push({col:"turno", id:"actual", data:turno}, ...extra); return rows; };
const dato = (page, k) => page.evaluate(k => window.__rows.get(k)?.data, k);
const todos = (page, c) => page.evaluate(c => [...window.__rows.values()].filter(r => r.col === c).map(r => ({id:r.id, ...r.data})), c);
const red = async (page, on) => { await page.context().setOffline(!on); await page.waitForTimeout(on ? 1200 : 100); };
const abre = (page, s) => page.evaluate(s => { let e = document.querySelector(s); while (e){ if (e.tagName === "DETAILS") e.open = true; e = e.parentElement; } }, s);
const dos = async (page, s) => { await page.click(s); await page.click(s); await page.waitForTimeout(400); };
const cajon = page => page.evaluate(() => window.__dinero.saldos().cajon);
const bono = (usos = {}) => ({col:"bonos", id:"b1", data:{k:"ana", nombre:"Ana", total:10, precio:20, tope:2.5, t:n - H, usos}});
const queda = async page => { const b = await dato(page, "bonos|b1"); return b.total - Object.values(b.usos).reduce((x, y) => x + y, 0); };
const cola = l => [l => localStorage.setItem("outbox", JSON.stringify(l)), l];   // la app se cerró con esto sin enviar
module.exports = {
  "app cerrada con cola: al abrir cuenta en el cajón y se envía una vez, aunque parte ya hubiera llegado": async (lib, a) => {
    const m = {mid:"m1", t:n - 6e4, tipo:"entrada", importe:13, concepto:"Tienda", tienda:true, tiendaId:"t1"}, o = {num:1, customer:"Ana", items:[{id:"hot-latte", name:"Hot latte", qty:1, price:2.2, station:"barra"}], total:2.2, pay:"efectivo", status:"nuevo", createdAt:n - 6e4, day:lib.dayKey()};
    const rows = datos(lib, [{col:"orders", id:"o1", data:{...o, status:"listo"}}], {open:true, openedAt:n - H, fondo:150, movs:[m]});
    const {page, errors, close} = await lib.open({rows, hash:"caja", init:cola([{k:"set", col:"orders", id:"o1", data:o, deCaja:n - H}, {k:"caja", col:"turno", id:"actual", turno:n - H, movs:[m], props:[{mid:"p1", t:n, importe:1}], data:{}}])});
    a.equal(await cajon(page), 15000 + 220 + 1300 + 100); await page.waitForTimeout(3500);
    const t = await dato(page, "turno|actual"); a.deepEqual([t.movs.length, t.propinas.length, (await dato(page, "orders|o1")).status], [1, 1, "listo"]); a.equal(await cajon(page), 16620); a.equal(await page.isVisible("#outboxBanner"), false); a.equal(await page.isVisible("#noEnviado"), false); a.deepEqual(errors, []); await close();
  },
  "caja cerrada y vuelta a abrir entre medias: un gasto de la cola avisa y dice que el gasto ya está": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"gastos"}); await red(page, false); await abre(page, "#gastoForm");
    await page.fill("#gConcepto", "Leche"); await page.fill("#gImporte", "6"); await page.click('#gDesde [data-desde="cajon"]'); await page.$eval("#gastoForm", f => f.requestSubmit()); await page.waitForTimeout(300);
    await page.evaluate(() => { window.__rows.get("turno|actual").data = {open:true, openedAt:Date.now(), fondo:150, movs:[]}; }); await red(page, true);
    a.equal((await dato(page, "turno|actual")).movs.length, 0); a.equal((await todos(page, "gastos")).length, 1);
    a.match((await page.textContent("#noEnviado")).replace(/\u00a0/g, " "), /Leche, 6,00 €.*gasto ya está/s); a.deepEqual(errors, []); await close();
  },
  "bono: usar sin red, anular y recuperar deja el bono y la caja como tocan": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, [bono()])}); await red(page, false);
    await page.click('[data-add="hot-latte"]'); await page.click('[data-add="hot-latte"]'); await page.fill("#cust", "Ana"); await page.click("#bonoBox button"); await page.click("#sendBtn"); await page.waitForTimeout(600);
    await page.click('[data-add="hot-latte"]'); await page.fill("#cust", "Ana"); await page.waitForTimeout(100); a.match(await page.textContent("#bonoBox"), /quedan 8/); await page.click('#cartLines [data-dec]');
    await red(page, true); a.equal(await queda(page), 8); const [o] = await todos(page, "orders"); a.deepEqual([o.total, o.bonoN], [0, 2]);
    await page.evaluate(id => { const r = __rows.get("orders|" + id); r.data.status = "entregado"; r.data.deliveredAt = Date.now(); }, o.id); await page.evaluate(() => dispatchEvent(new Event("online"))); await page.waitForTimeout(400); await abre(page, "#doneList");
    await page.click(`[data-fin="${o.id}"] .pname`); await dos(page, `[data-fin="${o.id}"] [data-cancel]`); a.equal(await queda(page), 10);
    await page.click(`[data-restore="${o.id}"]`); await page.waitForTimeout(400); a.equal(await queda(page), 8); a.equal(await cajon(page), 15000); a.deepEqual(errors, []); await close();
  },
  "bono: dos aparatos lo usan a la vez y cuentan los dos usos": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, [bono()])}); await red(page, false);
    await page.click('[data-add="hot-latte"]'); await page.fill("#cust", "Ana"); await page.click("#bonoBox button"); await page.click("#sendBtn"); await page.waitForTimeout(600);
    await page.evaluate(() => { __rows.get("bonos|b1").data.usos.otro = 3; }); await red(page, true); a.equal(await queda(page), 6); a.deepEqual(errors, []); await close();
  },
  "bono: venderlo por Bizum va al banco y no al cajón, también después de cerrar": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, [{col:"clientes", id:"ana", data:{nombre:"Ana", ultimo:[], veces:1, t:n}}]), hash:"caja"}); await page.evaluate(() => { location.hash = "clientes"; }); await page.waitForTimeout(150); await page.fill("#fiBusca", "Ana"); await page.click('[data-ficha="ana"]'); await page.evaluate(() => { document.querySelector("#f-bonoNuevo").open = true; });
    await dos(page, '[data-bovende="bizum"]'); const s = () => page.evaluate(() => { const s = __dinero.saldos(); return [s.cajon, s.banco]; }); a.deepEqual(await s(), [15000, 12000]);
    await page.evaluate(() => { location.hash = "cierre"; }); await page.waitForTimeout(400);
    await page.evaluate(() => { document.querySelector('[data-cm="express"]').click(); const i = document.querySelector("#closeTotal"); i.value = "150"; i.dispatchEvent(new Event("input", {bubbles:true})); const b = document.querySelector("#closeBtn"); b.click(); b.click(); }); await page.waitForTimeout(800);
    const [c] = await todos(page, "cierres"); a.deepEqual([c.ventas, c.ventasBizum, c.diferencia], [20, 20, 0]); a.deepEqual(await s(), [15000, 12000]); a.deepEqual(errors, []); await close();
  },
  "bono: anular la venta devuelve el dinero y quita el bono": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, [bono(), {col:"orders", id:"v1", data:{num:1, customer:"Ana", items:[{id:"bono", name:"Bono de 10 bebidas", qty:1, price:20, station:"cocina"}], total:20, pay:"efectivo", status:"entregado", bonoVenta:"b1", createdAt:n - 6e4, deliveredAt:n - 6e4, day:lib.dayKey()}}])});
    a.equal(await cajon(page), 17000); await abre(page, "#doneList"); await page.click('[data-fin="v1"] .pname'); await dos(page, '[data-fin="v1"] [data-cancel]'); a.equal(await cajon(page), 15000);
    await page.fill("#cust", "Ana"); await page.click('[data-add="hot-latte"]'); await page.waitForTimeout(100); a.equal((await page.textContent("#bonoBox")).trim(), ""); a.deepEqual(errors, []); await close();
  },
  "caja cerrada en el otro aparato, con conexión: cobrar la tienda dice por qué no se puede": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, [{col:"tienda_pedidos", id:"t1", data:{num:7, cliente:"Silvia", items:[{nombre:"Kenia", cat:"cafe", pid:1, vid:2, f:"250g", m:"Fina", qty:1, price:13}], total:13, status:"nuevo", pagado:false, createdAt:n - H}}]), hash:"tienda"});
    await page.evaluate(() => { __rows.get("turno|actual").data = {open:false, closedAt:Date.now()}; }); await page.click('[data-tcobrar="t1"][data-m="efectivo"]'); await page.click('[data-tcharge="t1"]'); await page.waitForTimeout(400);
    a.match(await page.textContent(".toast"), /cerrada en el otro aparato/); a.equal((await dato(page, "tienda_pedidos|t1")).pagado, false); a.deepEqual(errors, []); await close();
  },
  "cobro a medias: el cajón y el banco cuadran antes y después de cuadrar el banco y cerrar": async (lib, a) => {
    const ped = (id, x) => ({col:"orders", id, data:{num:1, customer:id, items:[{id:"hot-latte", name:"Hot latte", qty:1, price:5, station:"barra"}], total:5, status:"entregado", createdAt:n - 6e4, day:lib.dayKey(), ...x}});
    const {page, errors, close} = await lib.open({rows:datos(lib, [ped("a", {pay:"mixto", parteBizum:2, propina:0.5}), {col:"dinero", id:"q", data:{t:n - 3e4, tipo:"cuadre", a:"banco", importe:102, antes:2, antesTurno:2, antesSueltos:{}, antesPed:{a:2}}}, ped("b", {pay:"mixto", parteBizum:1, createdAt:n - 1e4})])});
    const s = () => page.evaluate(() => { const s = __dinero.saldos(); return [s.cajon, s.banco]; }); a.deepEqual(await s(), [15000 + 300 + 400 + 50, 10300]);
    await page.evaluate(() => { location.hash = "cierre"; }); await page.waitForTimeout(400);
    await page.evaluate(() => { document.querySelector('[data-cm="express"]').click(); const i = document.querySelector("#closeTotal"); i.value = "157,5"; i.dispatchEvent(new Event("input", {bubbles:true})); const b = document.querySelector("#closeBtn"); b.click(); b.click(); }); await page.waitForTimeout(900);
    const [c] = await todos(page, "cierres"); a.deepEqual([c.diferencia, c.ventasBizum], [0, 3]); a.equal((await s())[1], 10300); a.deepEqual(errors, []); await close();
  },
};
