// Un turno como el del cierre de −86 €: caja abierta desde la noche anterior, tienda en efectivo, gasto del cajón y cobro conjunto.
// Lo que «debe haber» se compara con la suma hecha a mano: cada cobro, una sola vez
const {H, D, datos, turno, sal, todos, dos, ir} = require("./aud_dinero_base"), {base:dosBase} = require("./dos");
const n = Date.now(), abre = n - 14*H, eur2 = x => Math.round(x*100);
const caf = (id, num, quien, total, pay, t) => ({col:"orders", id, data:{num, customer:quien, items:[{id:"hot-latte", name:"Hot latte", qty:1, price:total, station:"barra"}], total, status:"entregado", pay, metodo:pay, received:total, change:0, createdAt:t, day:new Date(t).toLocaleDateString("en-CA", {timeZone:"Europe/Madrid"})}});
const tie = (id, num, cliente, total, d = {}) => ({col:"tienda_pedidos", id, data:{num, cliente, email:id + "@x.es", items:[{nombre:"Café", cat:"cafe", pid:num, vid:num, f:"250g", m:"Fina", qty:1, price:total}], total, status:"nuevo", pagado:false, createdAt:n - 3*D + num, ...d}});
const base = lib => datos(lib, [turno(abre),
  caf("e1", 1, "Lucía", 4.4, "efectivo", n - 5*H), caf("e2", 2, "Pablo", 2.2, "efectivo", n - 4*H), caf("b1", 3, "Ana", 6.6, "bizum", n - 4*H),
  caf("viejo", 7, "Pechis", 4.7, "pendiente", n - 3*D), caf("hoy", 4, "Pechis", 2.2, "pendiente", n - 2*H),
  tie("t1", 16, "Silvia", 20.9), tie("t2", 22, "Javi", 74.9), tie("t3", 19, "Rubén García", 44.9, {status:"preparado"})]);
const debe = page => page.evaluate(() => __dinero.saldos().cajon);
const cobraTienda = async (page, id) => { await page.click(`[data-tcobrar="${id}"][data-m="efectivo"]`); await page.waitForSelector("#tRecv"); await page.click("[data-tcharge]"); await page.waitForTimeout(500); };
const conjunto = async page => { await ir(page, "pedidos"); await page.click("#f-unpaid summary"); await page.click('[data-who="pechis"] .pname'); await page.waitForTimeout(150);
  await page.selectOption("[data-upjoin]", "t:t3"); await page.waitForTimeout(150); await page.click("[data-upcharge]"); await page.waitForTimeout(700); };
const gasto = async (page, v) => { await ir(page, "caja"); await page.evaluate(() => { document.querySelector("#f-movs").open = true; }); await page.fill("#movAmt", v); await page.fill("#movTxt", "Leche"); await page.click("#movBtn"); await page.waitForTimeout(500); };
const MANO = 150 + 4.4 + 2.2 + 20.9 + 74.9 - 36 + (4.7 + 2.2 + 44.9);   // fondo + cafetería + tienda − gasto + cobro conjunto
module.exports = {
  "turno abierto desde anoche con tienda, gasto y cobro conjunto: cada cobro cuenta una vez y el cierre cuadra": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:base(lib), hash:"tienda"});
    await cobraTienda(page, "t1"); await cobraTienda(page, "t2"); await gasto(page, "36"); await conjunto(page);
    a.equal(await debe(page), eur2(MANO));
    await page.waitForTimeout(1700);   // el repaso de la caja tampoco repite nada
    a.equal(await debe(page), eur2(MANO));
    const m = (await todos(page, "turno"))[0].movs; a.equal(m.length, 5); a.equal(new Set(m.map(x => x.mid)).size, 5);
    await ir(page, "cierre"); await page.click('[data-cm="express"]'); await page.fill("#closeTotal", String(MANO.toFixed(2)).replace(".", ","));
    a.match(await page.textContent("#arqueo"), /Cuadra/); await dos(page, "#closeBtn"); await page.waitForTimeout(700);
    const c = (await todos(page, "cierres"))[0]; a.equal(eur2(c.esperado), eur2(MANO)); a.equal(c.diferencia, 0); a.equal(eur2(c.ventas), eur2(4.4 + 2.2 + 6.6 + 2.2));
    const s = await sal(page); a.equal(s.cajon + s.casa, 20000 + eur2(MANO), "nada de más en cajón y casa"); a.equal(s.banco, 100000 + 660);
    a.deepEqual(errors, []); await close();
  },
  "lo mismo con la red cortándose a mitad: al volver no se repite ningún cobro": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:base(lib), hash:"tienda"});
    await cobraTienda(page, "t1"); await page.context().setOffline(true);
    await cobraTienda(page, "t2"); await gasto(page, "36"); await conjunto(page); a.equal(await debe(page), eur2(MANO), "sin red ya se ve bien");
    await page.context().setOffline(false); await page.waitForTimeout(3500);
    a.equal(await debe(page), eur2(MANO)); a.equal((await todos(page, "turno"))[0].movs.length, 5);
    a.deepEqual(errors, []); await close();
  },
  "los dos aparatos cobran a la vez, uno desde la tienda y otro todo junto: cada pedido entra una sola vez": async (lib, a) => {
    const filas = base(lib); filas.push(caf("viejo2", 8, "Pechis", 3, "pendiente", n - 3*D + 1));
    const B = dosBase(filas, 60), M = await B.abrir(lib, {hash:"pedidos"}), L = await B.abrir(lib, {role:"ambos", width:820, hash:"pedidos"});
    for (const {page} of [M, L]){ await page.click("#f-unpaid summary"); await page.click('[data-who="pechis"] .pname'); await page.waitForTimeout(150); }
    await M.page.click('[data-upsel="viejo2"]'); await M.page.waitForTimeout(100);   // aquí solo se cobra una parte
    await L.page.selectOption("[data-upjoin]", "t:t3"); await L.page.waitForTimeout(150);
    await Promise.all([M.page.click("[data-upcharge]"), L.page.click("[data-upcharge]")]); await M.page.waitForTimeout(4500);
    const m = B.dato("turno|actual").movs; a.equal(eur2(m.reduce((s, x) => s + x.importe, 0)), eur2(4.7 + 3 + 44.9), JSON.stringify(m.map(x => [x.concepto, x.importe])));
    a.deepEqual([...M.errors, ...L.errors], []); await M.close(); await L.close();
  },
  "se apuntó en efectivo, el pedido no se guardó y al final paga por Bizum: la entrada se quita de la caja": async (lib, a) => {
    const filas = base(lib); filas.find(r => r.col === "turno").data.movs = [{mid:"x", t:n - H, tipo:"entrada", importe:4.7, concepto:"Cobro pendiente de Pechis: #07", cobro:true, pedidos:["viejo"]}];
    const {page, errors, close} = await lib.open({rows:filas, hash:"pedidos"});
    await page.click("#f-unpaid summary"); await page.click('[data-who="pechis"] .pname'); await page.waitForTimeout(150);
    await page.click('[data-upm="bizum"]'); await page.click("[data-upcharge]"); await page.waitForTimeout(700);
    a.deepEqual((await todos(page, "turno"))[0].movs, []); a.equal((await todos(page, "orders")).find(o => o.id === "viejo").pay, "bizum");
    a.deepEqual(errors, []); await close();
  },
  "«Quitar» un cobro de Entradas y salidas lo devuelve a Sin cobrar: no se pierde ni consta pagado": async (lib, a) => {
    const filas = base(lib); filas.push({col:"deudas", id:"d1", data:{nombre:"Pechis", importe:1.5, concepto:"Cookie", t:n - 3*D, pagado:false}});
    const {page, errors, close} = await lib.open({rows:filas, hash:"pedidos"});
    await conjunto(page); await ir(page, "caja"); await page.evaluate(() => { document.querySelector("#f-movs").open = true; });
    a.equal((await todos(page, "turno"))[0].movs.length, 3);
    for (let i = 0; i < 3; i++) await dos(page, "#movList [data-delmov]");
    a.equal((await todos(page, "turno"))[0].movs.length, 0);
    const o = (await todos(page, "orders")).find(x => x.id === "viejo"), t = (await todos(page, "tienda_pedidos")).find(x => x.id === "t3"), d = (await todos(page, "deudas"))[0];
    a.deepEqual([o.pay, t.pagado, t.status, d.pagado], ["pendiente", false, "preparado", false]);
    a.deepEqual(errors, []); await close();
  },
};
