// Tienda (equipo): coste a mitad de precio de la web de Puchero, 3 € de caja y pegatinas en cada Xmas Box, y lo que se gana
function datos(lib, extra = []){
  const rows = lib.seedBase(), n = Date.now();
  const p = (id, items, d = {}) => rows.push({col:"tienda_pedidos", id, data:{num:1, cliente:id, items, total:items.reduce((s,i) => s + i.qty*i.price, 0), status:"nuevo", pagado:false, createdAt:n, ...d}});
  p("Javi", [{nombre:"El Gordo", cat:"xmas", pid:-106, vid:-6, f:"", m:"En grano", qty:1, price:74.9}]);
  p("Rodri", [{nombre:"Kenia Nyota", cat:"cafe", pid:86284, vid:86291, f:"1kg", m:"Fina", qty:1, price:51.4}], {status:"entregado", pagado:true, pago:"bizum", paidAt:n, deliveredAt:n});
  return rows.concat(extra);
}
const t = s => s.replace(/\u00a0/g, " ");
module.exports = {
  "cada pedido dice lo que os cuesta y lo que ganáis, y el mes suma lo cobrado": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"tienda"});
    const j = t(await page.textContent("#tNew .tben")); assert.match(j, /44,38 €/); assert.match(j, /30,52 €/);
    assert.match(t(await page.textContent("#tBenMes")), /25,70 €/);
    assert.deepEqual(errors, []); await close();
  },
  "la compra dice lo que cuesta lo que falta por pedir": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, [{col:"tienda", id:"compra", data:{hecho:{"Tableta Croissant 48%":1}}}]), hash:"tienda"});
    // 82,75 € de web menos 10 € de la Croissant ya pedida = 72,75 → 36,38 € a mitad de precio
    assert.match(t(await page.textContent("#tCompra")), /36,38 €/);
    assert.deepEqual(errors, []); await close();
  },
  "el porcentaje que paga Puchero se cambia en los ajustes de la tienda": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"tienda"});
    await page.click("#f-tcat summary"); await page.fill("#tPct", "40"); await page.click("#tPctSave"); await page.waitForTimeout(300);
    assert.equal(await page.evaluate(() => window.__rows.get("tienda|ajustes").data.costePct), 40);
    assert.match(t(await page.textContent("#tNew .tben")), /36,10 €/);
    assert.deepEqual(errors, []); await close();
  },
};
