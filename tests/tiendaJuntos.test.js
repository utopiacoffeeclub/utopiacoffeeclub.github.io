// Tienda (equipo): los pedidos abiertos del mismo cliente salen juntos, y se pueden unir a mano si uno invita a otro
const n = Date.now();
const ped = (id, num, cliente, email, price, d = {}) => ({col:"tienda_pedidos", id, data:{num, cliente, email, items:[{nombre:"Café " + num, cat:"cafe", pid:num, vid:num, f:"250g", m:"Fina", qty:1, price}], total:price, status:"nuevo", pagado:false, createdAt:n - 36e5 + num*1000, ...d}});
function datos(lib, peds, abierta = true){
  const rows = lib.seedBase().concat(peds);
  if (abierta) rows.push({col:"turno", id:"actual", data:{open:true, openedAt:n - 60e3, fondo:150, movs:[]}});
  return rows;
}
const silvia = () => [ped("s1", 16, "silvia vielba", "s@x.es", 20.9), ped("s2", 22, "Silvia Vielba", "S@x.es", 30.9), ped("j", 15, "Javi", "j@x.es", 74.9)];
const dato = (page, k) => page.evaluate(k => window.__rows.get(k).data, k);
const doble = async (page, s) => { await page.click(s); await page.click(s); await page.waitForTimeout(500); };
const txt = s => s.replace(/\u00a0/g, " ").replace(/\s+/g, " ");
module.exports = {
  "dos pedidos abiertos del mismo cliente salen en una tarjeta y se cobran en efectivo de una vez": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, silvia()), hash:"tienda"});
    assert.equal((await page.$$("#tNew > .tp")).length, 2);
    const t = txt(await page.textContent("#tNew .tgrupo")); assert.match(t, /2 pedidos juntos/); assert.match(t, /nº 016/); assert.match(t, /nº 022/); assert.match(t, /51,80 €/);
    await page.click('#tNew .tgrupo [data-tcobrar][data-m="efectivo"]'); await page.waitForSelector("#tRecv");
    await page.fill("#tRecv", "60"); assert.match(txt(await page.textContent("#tChange")), /8,20 €/);
    await page.click("[data-tcharge]"); await page.waitForTimeout(500);
    for (const id of ["s1", "s2"]){ const o = await dato(page, "tienda_pedidos|" + id); assert.equal(o.pagado, true); assert.equal(o.pago, "efectivo"); assert.equal(o.status, "nuevo"); }
    assert.equal((await dato(page, "tienda_pedidos|j")).pagado, false);
    const movs = (await dato(page, "turno|actual")).movs; assert.deepEqual(movs.map(m => [m.tiendaId, m.importe]), [["s1", 20.9], ["s2", 30.9]]); assert.notEqual(movs[0].t, movs[1].t);
    await page.click(".tgrupo [data-tentregar]"); await page.waitForTimeout(400);
    assert.deepEqual([(await dato(page, "tienda_pedidos|s1")).status, (await dato(page, "tienda_pedidos|s2")).status], ["entregado", "entregado"]);
    assert.deepEqual(errors, []); await close();
  },
  "preparado y entregado sin cobrar valen para los dos, y luego se cobran juntos": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, silvia(), false), hash:"tienda"});
    await page.click(".tgrupo [data-tready]"); await page.waitForTimeout(400);
    assert.match(decodeURIComponent(await page.getAttribute("#tReady .tgrupo a.primary", "href")).replace(/\u00a0/g, " "), /nº 016 y nº 022.*51,80 €/s);
    await doble(page, "#tReady .tgrupo [data-tsincobrar]");
    assert.equal((await page.$$("#tDebt .tgrupo")).length, 1);
    await doble(page, '#tDebt .tgrupo [data-tcobrar][data-m="bizum"]');
    for (const id of ["s1", "s2"]){ const o = await dato(page, "tienda_pedidos|" + id); assert.equal(o.status, "entregado"); assert.equal(o.pago, "bizum"); }
    assert.deepEqual(errors, []); await close();
  },
  "si uno ya está pagado solo se cobra el otro, y no se entrega hasta cobrarlo todo": async (lib, assert) => {
    const p = silvia(); Object.assign(p[0].data, {pagado:true, pago:"bizum", paidAt:n});
    const {page, errors, close} = await lib.open({rows:datos(lib, p), hash:"tienda"});
    assert.equal(await page.$(".tgrupo [data-tentregar]"), null);
    assert.match(txt(await page.textContent(".tgrupo")), /Falta cobrar 30,90 €/);
    await doble(page, '.tgrupo [data-tcobrar][data-m="bizum"]');
    assert.equal((await dato(page, "tienda_pedidos|s1")).paidAt, n, "el pagado no se toca"); assert.equal((await dato(page, "tienda_pedidos|s2")).pagado, true);
    assert.deepEqual(errors, []); await close();
  },
  "mismo nombre con otro correo no se junta; sin contacto (a mano), sí; y se pueden separar": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, [ped("a", 1, "Miguel", "a@x.es", 10), ped("b", 2, "Miguel", "b@x.es", 10), ped("c", 3, "Laura", "l@x.es", 10), ped("d", 4, "laura", "", 5)]), hash:"tienda"});
    assert.equal((await page.$$("#tNew .tgrupo")).length, 1); assert.match(txt(await page.textContent(".tgrupo")), /nº 003.*nº 004/);
    await page.click(".tgrupo [data-tseparar]"); await page.waitForTimeout(400);
    assert.equal((await page.$$("#tNew .tgrupo")).length, 0); assert.equal((await page.$$("#tNew > .tp")).length, 4);
    assert.deepEqual(errors, []); await close();
  },
  "se une a mano el pedido de otro para invitarle: lo paga quien invita, también en Sin cobrar": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, [ped("a", 1, "Ana", "a@x.es", 10), ped("b", 2, "Beto", "b@x.es", 7)]), hash:"tienda"});
    assert.equal(await page.isVisible("[data-tunirsel]"), false);
    await page.click('[data-tunir="a"]'); await page.selectOption("[data-tunirsel]", "b"); await page.waitForTimeout(500);
    const t = txt(await page.textContent("#tNew .tgrupo")); assert.match(t, /Ana/); assert.match(t, /Beto/); assert.match(t, /Lo paga todo Ana/); assert.match(t, /17,00 €/);
    await doble(page, ".tgrupo [data-tsincobrar]");
    await page.evaluate(() => { location.hash = "pedidos"; }); await page.waitForTimeout(400);
    await page.click("#f-unpaid summary"); await page.click('[data-who="ana"] .pname'); await page.waitForTimeout(200);
    assert.match(await page.$eval("[data-upcharge]", b => b.textContent), /17,00/);
    assert.equal(await page.$('[data-who="beto"]'), null); assert.match(await page.textContent('[data-who="ana"]'), /Beto/);
    assert.deepEqual(errors, []); await close();
  },
};
