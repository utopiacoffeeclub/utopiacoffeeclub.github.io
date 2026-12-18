// Tienda (Puchero): entregar sin cobrar y cobrarlo otro día con la calculadora
function datos(lib, o = {}){
  const rows = lib.seedBase();
  rows.push({col:"turno", id:"actual", data:{open:true, openedAt:Date.now() - 30*60e3, fondo:150, movs:[]}});
  rows.push({col:"tienda_pedidos", id:"tp1", data:{num:7, cliente:"Marta", items:[{nombre:"Etiopía", f:"250 g", m:"Grano", qty:1, price:13}], total:13, status:"preparado", pagado:false, createdAt:Date.now() - 86400e3, ...o}});
  return rows;
}
const get = page => page.evaluate(() => window.__rows.get("tienda_pedidos|tp1").data);
module.exports = {
  "«Entregado sin cobrar» lo entrega y lo deja pendiente de cobrar": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"tienda"});
    await page.click('[data-tsincobrar="tp1"]'); await page.click('[data-tsincobrar="tp1"]'); await page.waitForTimeout(400);
    const o = await get(page);
    assert.equal(o.status, "entregado"); assert.equal(o.pagado, false); assert.equal(o.sinCobrar, true); assert.ok(o.deliveredAt > 0);
    const txt = await page.textContent("#tDebt");
    assert.ok(txt.includes("Marta") && /pendiente de cobrar/i.test(txt), "no sale en pendientes de cobrar");
    assert.ok(!(await page.textContent("#tDone")).includes("Marta"), "sale también en entregados");
    assert.ok(/pendientes? de cobrar/i.test(await page.textContent("#tKpis")));
    assert.deepEqual(errors, []); await close();
  },
  "un pendiente se cobra en efectivo con la calculadora y entra en la caja": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, {status:"entregado", sinCobrar:true, deliveredAt:Date.now() - 86400e3}), hash:"tienda"});
    await page.click('#tDebt [data-tcobrar="tp1"][data-m="efectivo"]');
    await page.waitForSelector("#tDebt #tRecv", {timeout:2000});
    await page.fill("#tRecv", "20");
    assert.equal((await page.$eval("#tChange b", b => b.textContent)).replace(/\u00a0/g, " "), "7,00 €");
    await page.click('[data-tcharge="tp1"]'); await page.waitForTimeout(400);
    const o = await get(page), movs = await page.evaluate(() => window.__rows.get("turno|actual").data.movs);
    assert.equal(o.pagado, true); assert.equal(o.pago, "efectivo"); assert.equal(o.status, "entregado");
    assert.equal(movs.length, 1); assert.equal(movs[0].tiendaId, "tp1");
    assert.ok(!(await page.textContent("#tDebt")).includes("Marta"), "sigue en pendientes");
    assert.deepEqual(errors, []); await close();
  },
  "un pendiente se puede cobrar por Bizum": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, {status:"entregado", sinCobrar:true, deliveredAt:Date.now()}), hash:"tienda"});
    await page.click('#tDebt [data-tcobrar="tp1"][data-m="bizum"]'); await page.click('#tDebt [data-tcobrar="tp1"][data-m="bizum"]'); await page.waitForTimeout(400);
    const o = await get(page); assert.equal(o.pagado, true); assert.equal(o.pago, "bizum");
    assert.deepEqual(errors, []); await close();
  },
};
