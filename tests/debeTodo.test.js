// «Sin cobrar»: junta lo de la cafetería, lo de la tienda ya entregado y las deudas apuntadas, por persona
function datos(lib, abierta = true){
  const rows = lib.seedBase(), now = Date.now(), m = rows.find(r => r.col === "menu" && r.id === "hot-latte");
  rows.push({col:"orders", id:"c1", data:{num:3, customer:"Miguel", items:[{id:m.id, name:m.data.name, qty:1, price:2.2, station:"barra"}], total:2.2, status:"entregado", pay:"pendiente", createdAt:now - 26*3600e3, day:lib.dayKey(now - 26*3600e3)}});
  const it = [{nombre:"Kenia Nyota", cat:"cafe", pid:1, vid:2, f:"250g", m:"Fina", qty:1, price:13}];
  rows.push({col:"tienda_pedidos", id:"t1", data:{num:13, cliente:"Miguel Mateo", items:it, total:13, status:"entregado", pagado:false, sinCobrar:true, createdAt:now - 9e6, deliveredAt:now - 8e6}});
  rows.push({col:"tienda_pedidos", id:"t2", data:{num:14, cliente:"Ana", items:it, total:13, status:"nuevo", pagado:false, createdAt:now - 9e6}});
  rows.push({col:"tienda_pedidos", id:"t3", data:{num:15, cliente:"Miguel", items:it, total:13, status:"preparado", pagado:false, createdAt:now - 9e6}});
  rows.push({col:"deudas", id:"d1", data:{nombre:"miguel", importe:1.5, concepto:"Cookie", t:now - 9e6, pagado:false}});
  if (abierta) rows.push({col:"turno", id:"actual", data:{open:true, openedAt:now - 60e3, fondo:150, movs:[]}});
  return rows;
}
const dato = (page, k) => page.evaluate(k => window.__rows.get(k).data, k);
const abre = async (page, k) => { await page.click("#f-unpaid summary"); await page.click(`[data-who="${k}"] .pname`); await page.waitForTimeout(150); };
module.exports = {
  "Miguel sale una vez con la cafetería y la deuda; lo de la tienda sin entregar aparece sin marcar": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib)});
    assert.equal(await page.$eval("#unpaidCount", e => e.textContent), "2 personas");
    await abre(page, "miguel");
    const m = await page.$$eval('[data-who="miguel"] [data-upsel]', l => l.map(x => [x.dataset.upsel, x.checked]));
    assert.deepEqual(Object.fromEntries(m), {c1:true, d1:true, t3:false});
    assert.match(await page.$eval("[data-upcharge]", b => b.textContent), /3,70/);
    assert.equal(await page.$('[data-who="ana"]'), null, "un pedido de tienda sin entregar no es una deuda");
    assert.deepEqual(errors, []); await close();
  },
  "se juntan dos nombres de la misma persona y se cobra todo en efectivo de una vez": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib)});
    await abre(page, "miguel");
    await page.selectOption("[data-upjoin]", "miguel mateo"); await page.waitForTimeout(150);
    assert.match(await page.$eval("[data-upcharge]", b => b.textContent), /16,70/);
    await page.click("[data-upcharge]"); await page.waitForTimeout(600);
    assert.equal((await dato(page, "orders|c1")).pay, "efectivo");
    const t = await dato(page, "tienda_pedidos|t1"); assert.equal(t.pagado, true); assert.equal(t.pago, "efectivo"); assert.ok(t.paidAt);
    const d = await dato(page, "deudas|d1"); assert.equal(d.pagado, true); assert.equal(d.metodoPago, "efectivo");
    assert.equal((await dato(page, "tienda_pedidos|t3")).pagado, false, "lo no marcado no se cobra");
    const movs = (await dato(page, "turno|actual")).movs;
    assert.equal(Math.round(movs.reduce((s,m) => s + m.importe*100, 0)), 1670);
    assert.ok(movs.some(m => m.tienda && m.tiendaId === "t1") && movs.some(m => m.deuda) && movs.some(m => m.cobro));
    assert.equal(await page.isVisible("#unpaidSec"), false);
    assert.deepEqual(errors, []); await close();
  },
  "por Bizum no toca la caja y con la caja cerrada también se puede": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, false)});
    await abre(page, "miguel mateo");
    await page.click('[data-upm="bizum"]'); await page.click("[data-upcharge]"); await page.waitForTimeout(600);
    const t = await dato(page, "tienda_pedidos|t1"); assert.equal(t.pagado, true); assert.equal(t.pago, "bizum");
    assert.deepEqual(errors, []); await close();
  },
};
