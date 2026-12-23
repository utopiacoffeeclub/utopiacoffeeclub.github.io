// Anular un pedido cobrado en efectivo en una caja ya cerrada: se ofrece apuntar la salida en la caja de hoy (toca dinero)
const {H, D, datos, cierre, turno, sal, todos, dos, ir} = require("./aud_dinero_base"), {base} = require("./dos");
const limpio = t => t.replace(/\u00a0/g, " "), h0 = () => new Date().setHours(0, 0, 0, 0);
// Vendido hoy en una caja que ya se cerró: 5 € en efectivo (o 2 € por Bizum + 3 € en efectivo) que fueron a casa
const caso = (lib, abierta = true, o = {}, extra = []) => { const n = Date.now(), t = Math.max(h0() + 10, n - 3*H), biz = o.pay === "mixto" ? 2 : 0;
  return datos(lib, [cierre("c1", t - 5, t + 5, {ventas:5, pedidos:1, ventasBizum:biz, esperado:155 - biz, contado:155 - biz, aCasa:5 - biz, bizumIds:biz ? ["o1"] : []}),
    {col:"orders", id:"o1", data:{num:1, customer:"Ana", items:[{id:"hot-latte", name:"Hot latte", qty:1, price:5, station:"barra"}], total:5, pay:"efectivo", status:"entregado", createdAt:t, deliveredAt:t, day:lib.dayKey(), ...o}},
    abierta ? turno(Math.max(t + 20, n - H)) : {col:"turno", id:"actual", data:{open:false, closedAt:t + 5}}, ...extra]); };
const abreFin = async page => { await page.evaluate(() => { let e = document.querySelector("#doneList"); while (e){ if (e.tagName === "DETAILS") e.open = true; e = e.parentElement; } }); if (!await page.$('[data-fin="o1"] .acts')) await page.click('[data-fin="o1"] .pname'); };
const anula = async page => { await abreFin(page); await dos(page, '[data-fin="o1"] [data-cancel]'); };
const recupera = async page => { await abreFin(page); await page.click('[data-restore="o1"]'); await page.waitForTimeout(500); };
const caja = async page => (await todos(page, "turno"))[0], aviso = page => page.$eval("#v-pedidos [data-devs]", e => e.hidden ? "" : e.innerText.replace(/\u00a0/g, " "));
const cierra = async (page, v) => { await ir(page, "cierre"); await page.evaluate(v => { document.querySelector('[data-cm="express"]').click(); const i = document.querySelector("#closeTotal"); i.value = v; i.dispatchEvent(new Event("input", {bubbles:true})); const b = document.querySelector("#closeBtn"); b.click(); b.click(); }, v); await page.waitForTimeout(2300); };
module.exports = {
  "con otra caja abierta: no se apunta sola; al tocar, una sola salida, y saldos, cuadre y cierre salen bien": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:caso(lib)}), antes = await sal(page); await anula(page);
    a.equal((await caja(page)).movs.length, 0, "no se apunta sola"); a.match(await aviso(page), /Ana[\s\S]*Apuntar la salida de 5,00 €/i); a.deepEqual(await sal(page), antes);
    await page.evaluate(() => { const b = document.querySelector("#v-pedidos [data-devsale]"); b.click(); b.click(); }); await page.waitForTimeout(2200);
    const m = (await caja(page)).movs; a.deepEqual(m.map(x => [x.tipo, x.importe, x.devPedido]), [["salida", 5, "o1"]]); a.equal(await aviso(page), "");
    const s = await sal(page); a.deepEqual([s.cajon, s.casa, s.banco], [antes.cajon - 500, antes.casa, antes.banco], "sale del cajón y no va a casa");
    await cierra(page, "145"); const c = (await todos(page, "cierres")).find(x => x.id !== "c1"); a.deepEqual([c.esperado, c.salidas, c.diferencia, c.ventas], [145, 5, 0, 0]);
    const f = await sal(page); a.equal(f.total, antes.total - 500); await ir(page, "pedidos"); a.equal(await aviso(page), "", "cerrada, no se vuelve a ofrecer"); a.deepEqual(errors, []); await close();
  },
  "repartido: solo la parte en efectivo": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:caso(lib, true, {pay:"mixto", parteBizum:2})}); await anula(page); a.match(await aviso(page), /3,00 €/); await page.click("#v-pedidos [data-devsale]"); await page.waitForTimeout(400);
    a.deepEqual((await caja(page)).movs.map(x => x.importe), [3]); a.deepEqual(errors, []); await close();
  },
  "«Recuperar» quita la salida; anular otra vez la vuelve a ofrecer": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:caso(lib)}), antes = await sal(page); await anula(page); await page.click("#v-pedidos [data-devsale]"); await page.waitForTimeout(400);
    await recupera(page); a.equal((await caja(page)).movs.length, 0); a.deepEqual(await sal(page), antes); a.equal(await aviso(page), "");
    await anula(page); await page.click("#v-pedidos [data-devsale]"); await page.waitForTimeout(400); a.equal((await caja(page)).movs.length, 1); a.deepEqual(errors, []); await close();
  },
  "recuperar cuando la salida ya está en una caja cerrada: avisa, no toca nada solo": async (lib, a) => {
    const n = Date.now(), t = Math.max(h0() + 10, n - 3*H), {page, errors, close} = await lib.open({rows:caso(lib, true, {status:"anulado", cancelledAt:t + 8, prevStatus:"entregado", devolver:5}, [cierre("c2", t + 7, t + 15, {salidas:5, esperado:145, contado:145, movs:[{t:t + 9, tipo:"salida", importe:5, concepto:"x", devPedido:"o1", mid:"m1"}]})])});
    a.equal(await aviso(page), ""); await recupera(page); a.match(limpio(await page.textContent("#noEnviado")), /Ana.*5,00 €.*caja ya cerrada/s); a.equal((await caja(page)).movs.length, 0); a.deepEqual(errors, []); await close();
  },
  "sin caja abierta: dice que se apunta al abrir, y al abrir con el fondo que pone cuadra": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:caso(lib, false)}); await anula(page);
    a.match(await aviso(page), /abre la caja/i); a.equal(await page.$("#v-pedidos [data-devsale]"), null);
    await page.click("#bannerBtn"); await page.waitForTimeout(500); await page.click("#v-pedidos [data-devsale]"); await page.waitForTimeout(400);
    a.equal((await sal(page)).cajon, 14500); await cierra(page, "145"); const c = (await todos(page, "cierres")).find(x => x.id !== "c1"); a.deepEqual([c.esperado, c.diferencia], [145, 0]); a.deepEqual(errors, []); await close();
  },
  "sin conexión: anular y apuntar van a la cola y llegan una vez": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:caso(lib)}); await page.context().setOffline(true); await anula(page); await page.click("#v-pedidos [data-devsale]"); await page.waitForTimeout(300);
    a.equal(await aviso(page), ""); a.equal((await sal(page)).cajon, 14500); await page.context().setOffline(false); await page.waitForTimeout(2800);
    a.equal((await caja(page)).movs.length, 1); a.equal((await todos(page, "orders"))[0].status, "anulado"); a.deepEqual(errors, []); await close();
  },
  "los dos aparatos la apuntan a la vez: queda una": async (lib, a) => {
    const B = base(caso(lib), 100), M = await B.abrir(lib), L = await B.abrir(lib, {role:"ambos", width:820, hash:"pedidos"}); await anula(M.page); await M.page.waitForTimeout(500);
    const toca = p => p.evaluate(() => document.querySelector("#v-pedidos [data-devsale]").click()); await Promise.all([toca(M.page), toca(L.page)]); await M.page.waitForTimeout(5000);
    a.equal(B.dato("turno|actual").movs.length, 1); a.deepEqual([...M.errors, ...L.errors], []); await M.close(); await L.close();
  },
  "«No salió de la caja» lo quita sin apuntar; lo de la caja abierta o por Bizum no se ofrece": async (lib, a) => {
    let r = await lib.open({rows:caso(lib)}); await anula(r.page); await r.page.click("#v-pedidos [data-devno]"); await r.page.waitForTimeout(400); a.equal(await aviso(r.page), ""); a.equal((await caja(r.page)).movs.length, 0); a.deepEqual(r.errors, []); await r.close();
    for (const o of [{createdAt:Date.now()}, {pay:"bizum"}]){ r = await lib.open({rows:caso(lib, true, o)}); await anula(r.page); a.equal((await todos(r.page, "orders"))[0].status, "anulado"); a.equal(await aviso(r.page), ""); await r.close(); }
  },
  "una devolución sin apuntar no se borra al limpiar pedidos viejos": async (lib, a) => {
    const n = Date.now(), {page, close} = await lib.open({rows:datos(lib, [turno(n - H), {col:"orders", id:"o1", data:{num:1, customer:"Ana", items:[], total:5, pay:"efectivo", status:"anulado", devolver:5, createdAt:n - 6*D, cancelledAt:n - 5*D, day:"x"}}])}); await page.waitForTimeout(500);
    a.equal((await todos(page, "orders")).length, 1); a.match(await aviso(page), /5,00 €/); await close();
  },
  "Historial de Saldos: lo que debe haber en el cajón lleva la fecha de hoy, no la de abrir": async (lib, a) => {
    const n = Date.now(), {page, errors, close} = await lib.open({rows:datos(lib, [turno(n - 4*D)]), hash:"saldos"}), hoy = new Date().getDate();
    a.match(limpio(await page.$eval("#salHist", e => [...e.children].find(x => /debe haber/i.test(x.textContent)).querySelector(".mins").textContent)), new RegExp(`\\b${hoy}\\b`)); a.deepEqual(errors, []); await close();
  },
};
