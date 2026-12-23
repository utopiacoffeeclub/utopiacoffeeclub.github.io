// Auditoría: cobros con red lenta, red caída, dos aparatos y pedidos que se borran
const turno = (min = 60, movs = []) => ({col:"turno", id:"actual", data:{open:true, openedAt:Date.now() - min*60e3, fondo:150, movs}});
const ped = (lib, id, customer, min, d = {}) => { const t = Date.now() - min*60e3; return {col:"orders", id, data:{num:Number(id.replace(/\D/g, "")) || 1, customer, items:[{id:"hot-latte", name:"Hot latte", qty:1, price:2.2, station:"barra"}], total:2.2, pay:"pendiente", status:"entregado", createdAt:t, day:lib.dayKey(t), ...d}}; };
const tienda = (id, cliente, min = 90) => ({col:"tienda_pedidos", id, data:{num:13, cliente, items:[{nombre:"Kenia", cat:"cafe", pid:1, vid:2, f:"250g", m:"Fina", qty:1, price:13}], total:13, status:"entregado", pagado:false, createdAt:Date.now() - min*60e3, deliveredAt:Date.now() - min*60e3}});
const dato = (page, k) => page.evaluate(k => window.__rows.get(k)?.data, k);
const pedidos = page => page.evaluate(() => [...window.__rows.values()].filter(r => r.col === "orders").map(r => r.data));
// Red lenta: cada escritura tarda ms en contestar (llega bien al servidor)
const lenta = (page, ms) => page.evaluate(ms => { const s = window.utopiaSupabase, rpc = s.rpc, from = s.from, z = () => new Promise(r => setTimeout(r, ms));
  s.rpc = async (f, a) => { if (f === "merge_doc") await z(); return rpc(f, a); };
  s.from = t => { const b = from(t), up = b.upsert; b.upsert = r => { up(r); const then = b.then; b.then = (ok, ko) => z().then(() => then(ok, ko)); return b; }; return b; }; }, ms);
const corta = (page, on) => page.evaluate(on => { const s = window.utopiaSupabase; if (on){ s.__rpc = s.rpc; s.rpc = async (f, a) => f === "merge_doc" ? {data:null, error:{message:"Failed to fetch"}} : s.__rpc(f, a); } else s.rpc = s.__rpc; }, on);
const abre = async (page, k) => { await page.click("#f-unpaid summary"); await page.click(`[data-who="${k}"] .pname`); await page.waitForTimeout(150); };
const suma = m => Math.round(m.reduce((s, x) => s + x.importe*100, 0));
module.exports = {
  "red lenta: insistir en el cobro rápido no crea dos pedidos": async (lib, assert) => {
    const rows = lib.seedBase(); rows.push(turno());
    const {page, errors, close} = await lib.open({rows}); await lenta(page, 4000);
    await page.click('[data-add="hot-latte"]'); await page.waitForTimeout(150);
    for (let i = 0; i < 4; i++){ if (i < 2 || await page.isVisible('#rapido [data-rap="500"]')) await page.click('#rapido [data-rap="500"]'); await page.waitForTimeout(500); }
    await page.waitForTimeout(6000);
    assert.equal((await pedidos(page)).length, 1); assert.deepEqual(errors, []); await close();
  },
  "red lenta: doble toque en Cobrar de «Sin cobrar» no apunta el dinero dos veces": async (lib, assert) => {
    const rows = lib.seedBase(); rows.push(turno(), ped(lib, "o1", "Miguel", 100), tienda("t1", "Miguel"));
    const {page, errors, close} = await lib.open({rows}); await abre(page, "miguel"); await lenta(page, 700);
    await page.click("[data-upcharge]"); await page.waitForTimeout(350);
    const b = await page.$("[data-upcharge]:not([disabled])"); if (b) await b.click();
    await page.waitForTimeout(5000);
    assert.equal(suma((await dato(page, "turno|actual")).movs), 1520); assert.deepEqual(errors, []); await close();
  },
  "se cae la red a mitad del cobro: al reintentar, la caja tiene todo lo cobrado": async (lib, assert) => {
    const rows = lib.seedBase(); rows.push(turno(), ped(lib, "o1", "Miguel", 100), tienda("t1", "Miguel"));
    const {page, errors, close} = await lib.open({rows}); await abre(page, "miguel"); await corta(page, true);
    await page.click("[data-upcharge]"); await page.waitForTimeout(500);
    await corta(page, false); await page.evaluate(() => dispatchEvent(new Event("online"))); await page.waitForTimeout(600);
    assert.equal((await dato(page, "tienda_pedidos|t1")).pagado || !!(await page.$('[data-who="miguel"]')), true, "lo no cobrado sigue en la lista");
    if (await page.$('[data-who="miguel"]')){ if (!(await page.$("[data-upcharge]"))) await page.click('[data-who="miguel"] .pname'); await page.click("[data-upcharge]"); await page.waitForTimeout(600); }
    assert.equal((await dato(page, "orders|o1")).pay, "efectivo"); assert.equal((await dato(page, "tienda_pedidos|t1")).pagado, true);
    assert.equal(suma((await dato(page, "turno|actual")).movs), 1520); assert.deepEqual(errors, []); await close();
  },
  "sin red, un solo pedido de una caja anterior: o no se da por cobrado o entra en la caja": async (lib, assert) => {
    const rows = lib.seedBase(); rows.push(turno(), ped(lib, "o1", "Miguel", 100));
    const {page, errors, close} = await lib.open({rows}); await abre(page, "miguel"); await corta(page, true);
    await page.click("[data-upcharge]"); await page.waitForTimeout(500);
    await corta(page, false); await page.evaluate(() => dispatchEvent(new Event("online"))); await page.waitForTimeout(800);
    const o = await dato(page, "orders|o1"), m = suma((await dato(page, "turno|actual")).movs);
    assert.deepEqual([o.pay, m], o.pay === "pendiente" ? ["pendiente", 0] : ["efectivo", 220]); assert.deepEqual(errors, []); await close();
  },
  "el aviso de cobro en «Sin cobrar» dice las vueltas": async (lib, assert) => {
    const rows = lib.seedBase(); rows.push(turno(), ped(lib, "o1", "Miguel", 10));
    const {page, errors, close} = await lib.open({rows}); await abre(page, "miguel"); await lenta(page, 200);
    await page.fill("#upRecv", "20"); await page.click("[data-upcharge]"); await page.waitForTimeout(700);
    assert.match(await page.textContent(".toast"), /vueltas 17,80/); assert.deepEqual(errors, []); await close();
  },
  "caja sin cerrar desde hace días: al abrir la app no se borran sus ventas": async (lib, assert) => {
    const rows = lib.seedBase(); rows.push(turno(3*1440), ped(lib, "o1", "Ana", 3*1440 - 30, {pay:"efectivo"}), ped(lib, "o2", "Eva", 3*1440 - 40, {pay:"bizum"}));
    const {page, errors, close} = await lib.open({rows, hash:"caja"}); await page.waitForTimeout(500);
    assert.match((await page.textContent("#cashStats")).replace(/\u00a0/g, " "), /4,40 €ventas/); assert.deepEqual(errors, []); await close();
  },
  "pedido viejo cobrado hoy por Bizum: sigue contando en el banco al reabrir la app antes del cierre": async (lib, assert) => {
    const rows = lib.seedBase(); rows.find(r => r.col === "config").data.dinero = {inicio:Date.now() - 20*864e5, banco:100};
    rows.push(turno(), ped(lib, "o1", "Ana", 7*1440, {pay:"bizum", metodo:"bizum", paidAt:Date.now() - 20*60e3}));
    const {page, errors, close} = await lib.open({rows}); await page.waitForTimeout(500);
    assert.equal(await page.evaluate(() => window.__dinero.bizumMovs().reduce((s, m) => s + m.c, 0)), 220, "céntimos de Bizum que ve el banco"); assert.deepEqual(errors, []); await close();
  },
  "otro aparato cierra o apunta en la caja sin que llegue el aviso: no se pisa su apunte": async (lib, assert) => {
    const rows = lib.seedBase(); rows.push(turno(), ped(lib, "o1", "Miguel", 100));
    const {page, errors, close} = await lib.open({rows}); await abre(page, "miguel");
    await page.evaluate(() => { const r = window.__rows.get("turno|actual"); r.data = {...r.data, movs:[{t:1, tipo:"salida", importe:10, concepto:"Leche"}]}; });
    await page.click("[data-upcharge]"); await page.waitForTimeout(600);
    assert.deepEqual((await dato(page, "turno|actual")).movs.map(m => m.tipo), ["salida", "entrada"]); assert.deepEqual(errors, []); await close();
  },
};
