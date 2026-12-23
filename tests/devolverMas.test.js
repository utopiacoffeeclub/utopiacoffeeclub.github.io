// Devoluciones de cajas ya cerradas: Bizum de la cafetería y pedidos de tienda cancelados (toca dinero). El efectivo de la cafetería, en devolver.test.js
const {H, D, datos, cierre, turno, sal, todos, dos, ir} = require("./aud_dinero_base"), {base} = require("./dos");
const h0 = () => new Date().setHours(0, 0, 0, 0), menos = (s, d) => Object.fromEntries(Object.entries(s).map(([k, v]) => [k, v - (d[k]||0)]));
const caja = (lib, c, filas, abierta = true, conf = {}) => { const n = Date.now(), t = Math.max(h0() + 10, n - 3*H); return datos(lib, [cierre("c1", t - 5, t + 5, c), ...filas(t), abierta ? turno(Math.max(t + 20, n - H)) : {col:"turno", id:"actual", data:{open:false, closedAt:t + 5}}], conf); };
const ped = (o = {}) => t => [{col:"orders", id:"o1", data:{num:1, customer:"Ana", items:[{id:"hot-latte", name:"Hot latte", qty:1, price:5, station:"barra"}], total:5, pay:"bizum", status:"entregado", createdAt:t, deliveredAt:t, day:lib0.dayKey(), ...o}}];
const lib0 = require("./lib");
const tie = (pago, o = {}) => t => [{col:"tienda_pedidos", id:"t1", data:{num:7, cliente:"Eva", items:[{pid:"1", nombre:"Café", cat:"cafe", qty:1, price:13}], total:13, status:"nuevo", pagado:true, pago, paidAt:t, createdAt:t - 50, ...o}}];
const EF = {entradas:13, esperado:163, contado:163, aCasa:13, movs:[{t:1, tipo:"entrada", importe:13, concepto:"Tienda", tienda:true, tiendaId:"t1", mid:"m1"}]}, BZ = {bizumFuera:13, bizumFueraIds:["tienda_pedidos/t1"]};
const abreFin = async page => { await page.evaluate(() => { let e = document.querySelector("#doneList"); while (e){ if (e.tagName === "DETAILS") e.open = true; e = e.parentElement; } }); if (!await page.$('[data-fin="o1"] .acts')) await page.click('[data-fin="o1"] .pname'); };
const anula = async page => { await abreFin(page); await dos(page, '[data-fin="o1"] [data-cancel]'); };
const abreT = page => page.evaluate(() => document.querySelectorAll("#v-tienda details").forEach(d => { d.open = true; }));
const cancela = async page => { await abreT(page); await dos(page, '[data-tcancel="t1"]'); }, recuperaT = async page => { await abreT(page); await dos(page, '[data-trecupera="t1"]'); };
const aviso = (page, v) => page.$eval(`#v-${v} [data-devs]`, e => e.hidden ? "" : e.innerText.replace(/\u00a0/g, " "));
const toca = async (page, v, q = "devsale") => { await page.evaluate(([v, q]) => { const b = document.querySelector(`#v-${v} [data-${q}]`); b.click(); b.click(); }, [v, q]); await page.waitForTimeout(500); };
const turnoMovs = async page => (await todos(page, "turno"))[0].movs || [];
module.exports = {
  "Bizum de una caja cerrada: no se apunta solo; al tocar baja el banco una vez, también sin caja abierta; «Recuperar» lo deshace": async (lib, a) => {
    for (const ab of [true, false]){
      const {page, errors, close} = await lib.open({rows:caja(lib, {ventas:5, pedidos:1, ventasBizum:5, bizumIds:["o1"]}, ped(), ab)}), antes = await sal(page); await anula(page);
      a.deepEqual(await sal(page), antes); a.match(await aviso(page, "pedidos"), /Apuntar la devolución de 5,00 € por Bizum/i); await toca(page, "pedidos");
      a.deepEqual(await sal(page), menos(antes, {banco:500, total:500})); a.equal((await todos(page, "dinero")).length, 1); a.equal((await turnoMovs(page)).length, 0); a.equal(await aviso(page, "pedidos"), "");
      await abreFin(page); await page.click('[data-restore="o1"]'); await page.waitForTimeout(500); a.deepEqual(await sal(page), antes); a.equal(await aviso(page, "pedidos"), "");
      await anula(page); await toca(page, "pedidos"); a.deepEqual(await sal(page), menos(antes, {banco:500, total:500})); a.deepEqual(errors, []); await close(); }
  },
  "repartido de una caja cerrada: dos botones, cada parte por su sitio": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:caja(lib, {ventas:5, pedidos:1, ventasBizum:2, aCasa:3, esperado:153, contado:153, bizumIds:["o1"]}, ped({pay:"mixto", parteBizum:2}))}), antes = await sal(page); await anula(page);
    await toca(page, "pedidos"); await toca(page, "pedidos"); a.deepEqual(await sal(page), menos(antes, {banco:200, cajon:300, total:500})); a.equal(await aviso(page, "pedidos"), ""); a.deepEqual(errors, []); await close();
  },
  "Bizum que ningún cierre ha contado, o sin llevar el banco: no se ofrece": async (lib, a) => {
    let r = await lib.open({rows:caja(lib, {ventas:5, pedidos:1}, t => ped({paidAt:t + 10})(t))}), antes = await sal(r.page); await anula(r.page); a.equal(await aviso(r.page, "pedidos"), ""); a.deepEqual(await sal(r.page), menos(antes, {banco:500, total:500}), "el banco baja solo"); await r.close();
    r = await lib.open({rows:caja(lib, {ventas:5, pedidos:1, ventasBizum:5}, ped(), true, {dinero:{inicio:Date.now() - 20*D}})}); await anula(r.page); a.equal(await aviso(r.page, "pedidos"), ""); await r.close();
  },
  "tienda en efectivo de una caja cerrada: la salida va a la caja de hoy, una vez, y el cierre cuadra": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:caja(lib, EF, tie("efectivo")), hash:"tienda"}), antes = await sal(page); await cancela(page);
    a.deepEqual(await sal(page), antes); a.match(await aviso(page, "tienda"), /Eva[\s\S]*Apuntar la salida de 13,00 €/i); await toca(page, "tienda"); a.deepEqual(await sal(page), menos(antes, {cajon:1300, total:1300})); a.equal(await aviso(page, "tienda"), "");
    await recuperaT(page); a.deepEqual(await sal(page), antes); a.equal((await todos(page, "tienda_pedidos"))[0].pagado, true); await cancela(page); await toca(page, "tienda"); a.equal((await turnoMovs(page)).length, 1);
    await ir(page, "cierre"); await page.evaluate(() => { document.querySelector('[data-cm="express"]').click(); const i = document.querySelector("#closeTotal"); i.value = "137"; i.dispatchEvent(new Event("input", {bubbles:true})); const b = document.querySelector("#closeBtn"); b.click(); b.click(); }); await page.waitForTimeout(2300);
    const c = (await todos(page, "cierres")).find(x => x.id !== "c1"); a.deepEqual([c.esperado, c.diferencia], [137, 0]); a.equal((await sal(page)).total, antes.total - 1300); a.deepEqual(errors, []); await close();
  },
  "tienda en efectivo sin caja abierta: se apunta al abrir. «No salió» lo quita": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:caja(lib, EF, tie("efectivo"), false), hash:"tienda"}); await cancela(page); a.match(await aviso(page, "tienda"), /abre la caja/i); a.equal(await page.$("#v-tienda [data-devsale]"), null);
    await toca(page, "tienda", "devno"); a.equal(await aviso(page, "tienda"), ""); a.deepEqual(errors, []); await close();
  },
  "tienda por Bizum de una caja cerrada: baja el banco, y «Recuperar» lo deshace": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:caja(lib, BZ, tie("bizum")), hash:"tienda"}), antes = await sal(page); await cancela(page); a.deepEqual(await sal(page), antes);
    await toca(page, "tienda"); a.deepEqual(await sal(page), menos(antes, {banco:1300, total:1300})); await recuperaT(page); a.deepEqual(await sal(page), antes); a.deepEqual(errors, []); await close();
  },
  "tienda cobrada en la caja abierta, o Bizum aún sin cierre: sigue como siempre, sin botón": async (lib, a) => {
    const n = Date.now(); let r = await lib.open({rows:datos(lib, [turno(n - H, {movs:[{...EF.movs[0], t:n - 6e4}]}), ...tie("efectivo")(n - 6e4)]), hash:"tienda"}); await cancela(r.page); a.equal(await aviso(r.page, "tienda"), ""); a.equal((await turnoMovs(r.page)).length, 0); await r.close();
    r = await lib.open({rows:datos(lib, [turno(n - H), ...tie("bizum")(n - 6e4)]), hash:"tienda"}); const antes = await sal(r.page); await cancela(r.page); a.equal(await aviso(r.page, "tienda"), ""); a.deepEqual(await sal(r.page), menos(antes, {banco:1300, total:1300})); await r.close();
  },
  "devolución por Bizum sin conexión: llega una vez": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:caja(lib, BZ, tie("bizum")), hash:"tienda"}), antes = await sal(page); await page.context().setOffline(true); await cancela(page); await toca(page, "tienda"); a.deepEqual(await sal(page), menos(antes, {banco:1300, total:1300}));
    await page.context().setOffline(false); await page.waitForTimeout(2000); a.equal((await todos(page, "dinero")).length, 1); a.deepEqual(await sal(page), menos(antes, {banco:1300, total:1300})); a.deepEqual(errors, []); await close();
  },
  "los dos aparatos apuntan la devolución por Bizum a la vez: queda una": async (lib, a) => {
    const B = base(caja(lib, BZ, tie("bizum")), 100), M = await B.abrir(lib, {hash:"tienda"}), L = await B.abrir(lib, {role:"ambos", width:820, hash:"tienda"}); await cancela(M.page); await M.page.waitForTimeout(500);
    const t = p => p.evaluate(() => document.querySelector("#v-tienda [data-devsale]").click()); await Promise.all([t(M.page), t(L.page)]); await M.page.waitForTimeout(1500); a.equal(B.todos("dinero").length, 1); a.deepEqual([...M.errors, ...L.errors], []); await M.close(); await L.close();
  },
  "recuperar tras cuadrar el banco: la devolución ya está en ese saldo, avisa y no la toca": async (lib, a) => {
    const n = Date.now(), {page, errors, close} = await lib.open({rows:datos(lib, [turno(n - H), cierre("c1", n - 3*D, n - 3*D + H, BZ), ...tie("bizum", {status:"cancelado", cancelledAt:n - 2*D, prevStatus:"nuevo", devolverBiz:13})(n - 3*D), {col:"dinero", id:"dev-t1-0", data:{t:n - 2*D, tipo:"devolucion", de:"banco", a:"fuera", importe:13, devPedido:"t1", devDe:0}}, {col:"dinero", id:"q", data:{t:n - D, tipo:"cuadre", a:"banco", importe:500}}]), hash:"tienda"});
    await recuperaT(page); a.equal((await todos(page, "dinero")).length, 2); a.match(await page.textContent("#noEnviado"), /Eva.*banco/s); a.deepEqual(errors, []); await close();
  },
};
