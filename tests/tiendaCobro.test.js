// Tienda (Puchero): cobrar en efectivo abre la calculadora de «Te da / Vueltas», como en «Sin cobrar»
function datos(lib){
  const rows = lib.seedBase();
  rows.push({col:"turno", id:"actual", data:{open:true, openedAt:Date.now() - 30*60e3, fondo:150, movs:[]}});
  rows.push({col:"tienda_pedidos", id:"tp1", data:{num:7, cliente:"Marta", items:[{nombre:"Etiopía Yirgacheffe", f:"250 g", m:"Grano", qty:1, price:13.6}], total:13.6, status:"nuevo", pagado:false, createdAt:Date.now() - 3600e3}});
  return rows;
}
module.exports = {
  "Cobrar · efectivo abre la calculadora y da las vueltas": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"tienda"});
    await page.click('[data-tcobrar="tp1"][data-m="efectivo"]');
    await page.waitForSelector("#tRecv", {timeout:2000});
    await page.fill("#tRecv", "20");
    assert.equal((await page.$eval("#tChange b", b => b.textContent)).replace(/ /g, " "), "6,40 €");
    assert.equal(await page.evaluate(() => document.activeElement.id), "tRecv");
    assert.equal(window_pagado(await page.evaluate(() => window.__rows.get("tienda_pedidos|tp1").data)), false, "no se cobra hasta confirmar");
    assert.deepEqual(errors, []); await close();
  },
  "el botón de la calculadora cobra y lo apunta en la caja": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"tienda"});
    await page.click('[data-tcobrar="tp1"][data-m="efectivo"]');
    await page.waitForSelector("#tRecv", {timeout:2000});
    await page.click('[data-tcharge="tp1"]'); await page.waitForTimeout(400);
    const r = await page.evaluate(() => ({o: window.__rows.get("tienda_pedidos|tp1").data, movs: window.__rows.get("turno|actual").data.movs}));
    assert.equal(r.o.pagado, true); assert.equal(r.o.pago, "efectivo");
    assert.equal(r.movs.length, 1); assert.equal(r.movs[0].importe, 13.6); assert.equal(r.movs[0].tiendaId, "tp1");
    assert.deepEqual(errors, []); await close();
  },
  "si le dan menos de lo que cuesta no se cobra": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"tienda"});
    await page.click('[data-tcobrar="tp1"][data-m="efectivo"]');
    await page.waitForSelector("#tRecv", {timeout:2000});
    await page.fill("#tRecv", "10"); await page.click('[data-tcharge="tp1"]'); await page.waitForTimeout(300);
    assert.equal(await page.evaluate(() => window.__rows.get("tienda_pedidos|tp1").data.pagado), false);
    assert.equal((await page.$eval("#tChange span", s => s.textContent)), "Faltan");
    assert.deepEqual(errors, []); await close();
  },
};
function window_pagado(d){ return !!d.pagado; }
