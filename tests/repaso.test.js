// Dinero → Cierre: antes de contar, repaso de los pedidos abiertos y de lo que está sin cobrar
function datos(lib){
  const rows = lib.seedBase(), now = Date.now(), dia = 864e5, m = rows.find(r => r.col === "menu" && r.id === "hot-latte");
  const o = (id, customer, d) => rows.push({col:"orders", id, data:{num:1, customer, items:[{id:m.id, name:m.data.name, qty:1, price:2.2, station:"barra"}], total:2.2, pay:"efectivo", status:"nuevo", createdAt:now - 60e3, day:lib.dayKey(), ...d}});
  o("a1", "Ana", {}); o("a2", "Pablo", {pay:"pendiente", status:"listo"}); o("a3", "Vieja", {createdAt:now - dia, day:lib.dayKey(now - dia)});
  o("a4", "Hecha", {status:"entregado", pay:"pendiente"});
  rows.push({col:"turno", id:"actual", data:{open:true, openedAt:now - 3600e3, fondo:150, movs:[]}});
  return rows;
}
module.exports = {
  "lista lo abierto y lo sin cobrar, y se da todo por entregado sin tocar el cobro": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"cierre"});
    const t = await page.textContent("#repaso");
    assert.ok(["Ana","Pablo","Vieja"].every(n => t.includes(n)), t); assert.match(t, /3 pedidos sin entregar/); assert.match(t, /4,40/);
    await page.click("[data-repent]"); await page.click("[data-repent]"); await page.waitForTimeout(600);
    const r = await page.evaluate(() => ["a1","a2","a3"].map(i => window.__rows.get("orders|" + i).data).map(o => [o.status, o.pay]));
    assert.deepEqual(r, [["entregado","efectivo"],["entregado","pendiente"],["entregado","efectivo"]]);
    assert.doesNotMatch(await page.textContent("#repaso"), /sin entregar/);
    assert.deepEqual(errors, []); await close();
  },
  "tocar a quien debe lleva a cobrarle": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"cierre"});
    await page.click('[data-repcobra="pablo"]'); await page.waitForTimeout(500);
    assert.equal(await page.isVisible('[data-who="pablo"] [data-upcharge]'), true);
    assert.deepEqual(errors, []); await close();
  },
  "sin nada pendiente dice que está todo al día": async (lib, assert) => {
    const rows = lib.seedBase(); rows.push({col:"turno", id:"actual", data:{open:true, openedAt:Date.now() - 3600e3, fondo:150, movs:[]}});
    const {page, errors, close} = await lib.open({rows, hash:"cierre"});
    assert.match(await page.textContent("#repaso"), /Todo entregado y cobrado/);
    assert.deepEqual(errors, []); await close();
  },
};
