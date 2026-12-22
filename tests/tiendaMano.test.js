// Tienda (equipo): apuntar a mano un pedido de alguien que lo pide en persona
function datos(lib){
  const rows = lib.seedBase();
  rows.push({col:"tienda", id:"catalogo", data:{t:Date.now(), productos:[{id:1, nombre:"Kenia Nyota", sub:"Lavado", cat:"cafe", img:"", v:[{id:11, f:"250g", m:"En grano", p:1360},{id:12, f:"250g", m:"Fina", p:1360},{id:13, f:"1kg", m:"Fina", p:5140}]}, {id:2, nombre:"Croissant 48%", cat:"chocolate", img:"", v:[{id:21, f:"Tableta", p:1000}]}]}});
  rows.push({col:"tienda", id:"cajas", data:{productos:[{id:-106, nombre:"El Gordo", sub:"x", cat:"xmas", img:"", v:[{id:-6, f:"", m:"En grano", p:7490},{id:-16, f:"", m:"Molido fino", p:7490}]}]}});
  rows.push({col:"tienda_pedidos", id:"v", data:{num:17, cliente:"Otro", items:[], total:1, status:"cancelado", createdAt:1}});
  return rows;
}
const nuevo = page => page.evaluate(() => { const r = [...window.__rows.values()].filter(r => r.col === "tienda_pedidos" && r.data.cliente === "Pepe"); return r.length ? r[0].data : null; });
module.exports = {
  "se eligen productos con su formato, suma el total y queda como pedido nuevo con su número": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"tienda"});
    await page.click("#tManoBtn"); await page.fill("#tmNombre", "Pepe");
    await page.selectOption("#tmProd", "1"); await page.selectOption("#tmVar", "13"); await page.click("#tmAdd");
    await page.selectOption("#tmProd", "-106"); await page.selectOption("#tmVar", "-16"); await page.fill("#tmQty", "2"); await page.click("#tmAdd");
    assert.match((await page.textContent("#tmTotal")).replace(/\u00a0/g, " "), /201,20 €/);
    await page.click("#tmSave"); await page.waitForTimeout(500);
    const o = await nuevo(page);
    assert.equal(o.num, 18); assert.equal(o.status, "nuevo"); assert.equal(o.pagado, false); assert.equal(o.total, 201.2); assert.equal(o.manual, true);
    assert.deepEqual(o.items.map(i => [i.pid, i.vid, i.nombre, i.f, i.m, i.qty, i.price, i.cat]), [[1, 13, "Kenia Nyota", "1kg", "Fina", 1, 51.4, "cafe"], [-106, -16, "El Gordo", "", "Molido fino", 2, 74.9, "xmas"]]);
    assert.ok(await page.isVisible("#tNew .lleva"), "sale con lo que lleva la caja"); assert.equal(await page.isVisible("#tmNombre"), false);
    assert.deepEqual(errors, []); await close();
  },
  "se puede quitar una línea, y sin nombre o sin productos no guarda": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"tienda"});
    await page.click("#tManoBtn"); await page.click("#tmSave"); await page.fill("#tmNombre", "Pepe"); await page.click("#tmSave"); await page.waitForTimeout(200);
    assert.equal(await nuevo(page), null);
    await page.selectOption("#tmProd", "2"); await page.click("#tmAdd"); await page.click("[data-tmdel]");
    assert.match((await page.textContent("#tmTotal")).replace(/\u00a0/g, " "), /0,00 €/);
    assert.deepEqual(errors, []); await close();
  },
};
