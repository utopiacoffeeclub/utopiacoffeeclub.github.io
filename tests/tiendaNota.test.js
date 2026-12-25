// Tienda: la nota del cliente («cambia la tableta») no se pasa por alto al montar la caja, y una entrega marcada sin querer se deshace
const caja = {nombre:"Te has portado bien", cat:"xmas", pid:-104, vid:-4, f:"", m:"En grano", qty:1, price:44.9};
function datos(lib){
  const rows = lib.seedBase(), now = Date.now(), pon = (id, d) => rows.push({col:"tienda_pedidos", id, data:{items:[caja], total:44.9, status:"nuevo", pagado:false, createdAt:now - 9e7, ...d}});
  pon("r", {num:19, cliente:"Rubén", email:"r@x.es", nota:"cambia la tableta porfi"});
  pon("s", {num:20, cliente:"Sara", email:"s@x.es"});
  pon("e", {num:18, cliente:"Ana", email:"a@x.es", status:"entregado", pagado:true, pago:"efectivo", paidAt:now, deliveredAt:now});
  pon("d", {num:17, cliente:"Leo", email:"l@x.es", status:"entregado", sinCobrar:true, deliveredAt:now});
  rows.push({col:"turno", id:"actual", data:{open:true, openedAt:now - 60e3, fondo:150, movs:[{t:now, mid:"m1", tipo:"entrada", importe:44.9, concepto:"Tienda", tienda:true, tiendaId:"e"}]}});
  return rows;
}
const dato = (page, k) => page.evaluate(k => window.__rows.get(k).data, k), mov = async page => (await dato(page, "turno|actual")).movs.length;
module.exports = {
  "la nota es lo primero de la lista de la caja: sin tacharla no sale «Caja montada» y se pregunta antes de darla por preparada": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"tienda"}), nota = '#tNew [data-tmonta="r"][data-k="nota"]';
    a.match(await page.textContent('#tNew ul.lleva li:first-child [data-tmonta="r"]'), /cambia la tableta porfi/);
    a.equal(await page.$('[data-tmonta="s"][data-k="nota"]'), null, "sin nota no sale nada de más");
    a.match(await page.textContent("#tCompra"), /Rubén.*cambia la tableta porfi/, "también al comprar a Puchero");
    for (let j = 0; j < 5; j++){ await page.click(`[data-tmonta="r"][data-k="0:${j}"]`); await page.waitForTimeout(60); }
    a.equal(await page.$("#tNew ul.lleva .fin"), null);
    await page.click('[data-tready="r"]'); await page.waitForTimeout(150);
    a.match(await page.textContent('[data-tready="r"]'), /nota/); a.equal((await dato(page, "tienda_pedidos|r")).status, "nuevo");
    await page.click(nota); await page.waitForTimeout(400);
    a.equal((await dato(page, "tienda_pedidos|r")).monta.nota, true); a.match(await page.textContent("#tNew ul.lleva .fin"), /Caja montada/);
    a.doesNotMatch(await page.textContent("#tCompra"), /porfi/, "ya vista: no insiste");
    await page.click('[data-tready="r"]'); await page.waitForTimeout(400); a.equal((await dato(page, "tienda_pedidos|r")).status, "preparado");
    a.deepEqual(errors, []); await close();
  },
  "un entregado y cobrado se puede deshacer: vuelve a listos, sigue cobrado y la caja no cambia": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"tienda"});
    await page.click("#f-tdone summary"); await page.click('[data-tnodado="e"]'); await page.waitForTimeout(150);
    a.equal((await dato(page, "tienda_pedidos|e")).status, "entregado", "pregunta antes");
    await page.click('[data-tnodado="e"]'); await page.waitForTimeout(500);
    const e = await dato(page, "tienda_pedidos|e"); a.deepEqual([e.status, e.pagado, e.pago, e.deliveredAt], ["preparado", true, "efectivo", null]); a.equal(await mov(page), 1);
    await page.click('#tReady [data-tunpay="e"]'); await page.waitForTimeout(450); await page.click('#tReady [data-tunpay="e"]'); await page.waitForTimeout(500);
    a.equal((await dato(page, "tienda_pedidos|e")).pagado, false, "y el cobro mal puesto también se corrige"); a.equal(await mov(page), 0);
    a.deepEqual(errors, []); await close();
  },
  "un entregado sin cobrar se puede deshacer y sigue sin cobrar": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"tienda"});
    await page.click('#tDebt [data-tnodado="d"]'); await page.waitForTimeout(150); await page.click('#tDebt [data-tnodado="d"]'); await page.waitForTimeout(500);
    const d = await dato(page, "tienda_pedidos|d"); a.deepEqual([d.status, d.pagado, d.sinCobrar], ["preparado", false, false]); a.equal(await page.$("#tDebt [data-tcobrar]"), null);
    a.deepEqual(errors, []); await close();
  },
  "al cobrar en Sin cobrar algo de la tienda sin entregar, el aviso recuerda entregarlo": async (lib, a) => {
    const rows = datos(lib), t = Date.now(); rows.push({col:"orders", id:"c", data:{num:1, customer:"Rubén", items:[], total:2, status:"entregado", pay:"pendiente", createdAt:t, day:lib.dayKey(t)}});
    const {page, errors, close} = await lib.open({rows});
    await page.click("#f-unpaid summary"); await page.click('[data-who="ruben"] .pname'); await page.click('[data-upsel="r"]'); await page.click("[data-upcharge]"); await page.waitForTimeout(500);
    a.match(await page.textContent(".toast"), /46,90.*falta entregar lo de la tienda/); a.deepEqual(errors, []); await close();
  },
};
