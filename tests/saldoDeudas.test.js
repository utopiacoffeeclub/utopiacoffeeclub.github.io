// El bono en euros paga lo que se debía: pedidos de otro día, tienda y deudas apuntadas. Si no llega, el resto se cobra
const {base} = require("./dos.js");
const n = Date.now(), D = 864e5, H = 36e5;
const it = (p, q = 1) => [{id:"hot-latte", name:"Latte", qty:q, price:p, station:"barra"}];
const pend = (lib, id, total, d = {}) => ({col:"orders", id, data:{num:3, customer:"Pechis", items:it(total), total, status:"entregado", pay:"pendiente", metodo:"pendiente", createdAt:n - 3*D, day:lib.dayKey(n - 3*D), ...d}});
const saldo = (cargas, usos = {}) => ({col:"bonos", id:"s1", data:{k:"pechis", nombre:"Pechis", saldo:true, total:0, t:n - D, cargas, usos}});
const abierta = {col:"turno", id:"actual", data:{open:true, openedAt:n - 60e3, fondo:150, movs:[]}};
const cierre = {col:"cierres", id:"k1", data:{openedAt:n - 3*D - H, closedAt:n - 3*D + H, ventas:8.4, ventasDebe:8.4, ventasBizum:0, contado:150, pedidos:3}};
const datos = (lib, extra, ab = true) => { const rows = lib.seedBase(); Object.assign(rows.find(r => r.col === "config").data, {dinero:{inicio:n - 10*D, banco:100, bancoDesde:n - 10*D}, cajaFuerte:{saldo:0, desde:n - 10*D}}); return rows.concat([cierre], ab ? [abierta] : [], extra); };
const todos = (page, c) => page.evaluate(c => [...window.__rows.values()].filter(r => r.col === c).map(r => ({id:r.id, ...r.data})), c);
const dato = async (page, c, id) => (await todos(page, c)).find(x => x.id === id);
const ve = async (page, s) => (await page.textContent(s)).replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
const espera = (page, t = 700) => page.waitForTimeout(t);
const doble = async (page, s) => { await page.click(s); await page.click(s); await espera(page, 900); };
const abre = async page => { await page.click("#f-unpaid summary"); await page.click('[data-who="pechis"] .pname'); await espera(page, 150); };
const gasto = l => l.filter(o => o.bonoGasto && o.status !== "anulado");
module.exports = {
  "lo de otro día con dinero ya dado, sin llegar: paga hasta donde llega y el resto en efectivo entra en la caja": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, [saldo({"dado-1":500}), pend(lib, "c1", 4.2), pend(lib, "c2", 2, {num:8, createdAt:n - 3*D + 1}), pend(lib, "c3", 2.2, {num:20, createdAt:n - 3*D + 2})])});
    await abre(page); a.match(await ve(page, "[data-who]"), /Saldo de Pechis: 5,00 €/); await page.click("[data-upusa]"); await espera(page, 100);
    a.match(await ve(page, "[data-who]"), /paga 5,00 € · quedan 0,00 €/); a.match(await ve(page, "[data-upcharge]"), /Cobrar 3,40 €/); await page.screenshot({path:"capturas/saldo-deuda.png"});
    await doble(page, "[data-upcharge]");
    const c = await Promise.all(["c1", "c2", "c3"].map(id => dato(page, "orders", id))), b = await dato(page, "bonos", "s1"), movs = (await dato(page, "turno", "actual")).movs;
    a.deepEqual(c.map(o => [o.pay, o.total, o.saldoC || 0]), [["efectivo", 4.2, 420], ["efectivo", 2, 80], ["efectivo", 2.2, 0]]); a.deepEqual(b.usos, {c1:420, c2:80});
    a.deepEqual(movs.map(m => m.importe), [1.2, 2.2]); a.deepEqual(gasto(await todos(page, "orders")), [], "ese dinero no se contó como venta: no hay nada que restar");
    a.equal(await page.isVisible("#unpaidSec"), false); a.deepEqual(errors, []); await close();
  },
  "si llega a todo se paga también con la caja cerrada, y no toca caja ni ventas": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, [saldo({"dado-1":1000}), pend(lib, "c1", 4.2)], false)});
    await abre(page); await page.click("[data-upusa]"); await doble(page, "[data-upcharge]");
    const o = await dato(page, "orders", "c1"); a.deepEqual([o.pay, o.total, o.saldoC, o.bonoId], ["efectivo", 4.2, 420, "s1"]); a.equal((await todos(page, "orders")).length, 1); a.equal((await dato(page, "bonos", "s1")).usos.c1, 420);
    a.deepEqual(errors, []); await close();
  },
  "saldo que se vendió: la venta ya se contó, así que al pagar lo de otro día se resta y el cajón no cambia": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, [saldo({v1:2000}), pend(lib, "c1", 4.2)])});
    await abre(page); await page.click("[data-upusa]"); await doble(page, "[data-upcharge]");
    const g = gasto(await todos(page, "orders")); a.deepEqual(g.map(o => [o.id, o.total, o.pay]), [["bg-c1", -4.2, "debe"]]);
    await page.evaluate(() => { location.hash = "caja"; }); await espera(page); a.match(await ve(page, "#hoyVend"), /-?−?4,20 €.*0 pedidos/); a.match(await ve(page, "#v-caja"), /150,00 €debe haber en el cajón/);
    a.deepEqual(errors, []); await close();
  },
  "saldo vendido y caja cerrada: pide abrirla y no guarda nada": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, [saldo({v1:2000}), pend(lib, "c1", 4.2)], false)});
    await abre(page); await page.click("[data-upusa]"); await doble(page, "[data-upcharge]"); a.match(await ve(page, ".toast"), /Abre la caja/);
    a.equal((await dato(page, "orders", "c1")).pay, "pendiente"); a.deepEqual((await dato(page, "bonos", "s1")).usos, {}); a.deepEqual(errors, []); await close();
  },
  "tienda y deuda apuntada, el resto por Bizum: al banco solo va el resto; quitar el cobro de la tienda devuelve el saldo": async (lib, a) => {
    const t = {col:"tienda_pedidos", id:"t1", data:{num:19, cliente:"Pechis", email:"r@x.es", items:[{nombre:"Etiopía", cat:"cafe", pid:1, vid:1, f:"250g", m:"En grano", qty:1, price:19}], total:19, status:"entregado", deliveredAt:n - D, pagado:false, createdAt:n - 2*D}};
    const d = {col:"deudas", id:"d1", data:{nombre:"Pechis", importe:3, concepto:"Galleta", t:n - 2.5*D, pagado:false}};
    const {page, errors, close} = await lib.open({rows:datos(lib, [saldo({"dado-1":1000}), t, d])});
    await abre(page); await page.click("[data-upusa]"); await espera(page, 100); await page.click('[data-upm="bizum"]'); a.match(await ve(page, "[data-upcharge]"), /Cobrar 12,00 €/); await doble(page, "[data-upcharge]");
    let x = await dato(page, "tienda_pedidos", "t1"); const y = await dato(page, "deudas", "d1"); a.deepEqual([x.pagado, x.pago, x.saldoC], [true, "bizum", 700]); a.deepEqual([y.pagado, y.metodoPago, y.saldoC], [true, "efectivo", 300]);
    await page.evaluate(() => { location.hash = "saldos"; }); await espera(page); a.match(await ve(page, '[data-sal="banco"]'), /112,00 €/);
    a.deepEqual((await dato(page, "turno", "actual")).movs, []); a.deepEqual((await dato(page, "bonos", "s1")).usos, {d1:300, t1:700});
    a.deepEqual(errors, []); await close();
  },
  "quitar de la caja el resto cobrado deja el pedido sin cobrar y devuelve el saldo": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, [saldo({v1:300}), pend(lib, "c1", 4.2)])});
    await abre(page); await page.click("[data-upusa]"); await doble(page, "[data-upcharge]"); a.equal((await dato(page, "turno", "actual")).movs[0].importe, 1.2);
    await page.evaluate(() => { location.hash = "caja"; document.querySelector("#movList").closest("details") && (document.querySelector("#movList").closest("details").open = true); }); await espera(page, 400); await doble(page, "[data-delmov]");
    const o = await dato(page, "orders", "c1"); a.deepEqual([o.pay, o.saldoC || 0, o.bonoId || null], ["pendiente", 0, null]); a.equal((await dato(page, "bonos", "s1")).usos.c1, 0); a.deepEqual(gasto(await todos(page, "orders")), []);
    a.deepEqual(errors, []); await close();
  },
  "un pedido de hoy a medias: queda con el total que se cobra y sin mover sus líneas": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, [saldo({v1:300}), pend(lib, "c1", 6.6, {items:it(2.2, 3), createdAt:n - 30e3, day:lib.dayKey(n)})])});
    await abre(page); await page.click("[data-upusa]"); await doble(page, "[data-upcharge]");
    const o = await dato(page, "orders", "c1"); a.deepEqual([o.total, o.pay, o.bonoN, o.items.length, o.items[0].qty], [3.6, "efectivo", 300, 1, 3]); a.deepEqual((await dato(page, "turno", "actual")).movs, []); a.deepEqual(gasto(await todos(page, "orders")), []);
    await page.evaluate(() => { location.hash = "caja"; }); await espera(page); a.match(await ve(page, "#v-caja"), /153,60 €debe haber en el cajón/);
    a.deepEqual(errors, []); await close();
  },
  "si el otro aparato ya lo cobró, no se gasta el saldo": async (lib, a) => {
    const b = base(datos(lib, [saldo({"dado-1":1000}), pend(lib, "c1", 4.2)])), {page, errors, close} = await b.abrir(lib);
    await abre(page); await page.click("[data-upusa]"); await b.pon("orders", "c1", {...b.dato("orders|c1"), pay:"bizum"});
    await page.click("[data-upcharge]").catch(() => {}); await page.click("[data-upcharge]", {timeout:800}).catch(() => {}); await espera(page); a.deepEqual([b.dato("orders|c1").pay, b.dato("bonos|s1").usos], ["bizum", {}]);
    a.deepEqual(errors, []); await close();
  },
};
