// Fluidez con muchos pedidos: lo que se hace en cada aviso del tiempo real tiene que ser poco trabajo
function filas(lib, n = 300){
  const rows = lib.seedBase(); rows.push(...lib.orders(rows, n));
  rows.push({col:"turno", id:"actual", data:{open:true, openedAt:Date.now() - 6*3600e3, fondo:150, movs:[]}});
  for (let i = 0; i < 300; i++) rows.push({col:"clientes", id:"cli" + i, data:{nombre:"Cliente " + i, ultimo:[], veces:3, t:Date.now() - i*1000}});
  return rows;
}
// Cambia un pedido como si lo hubiera tocado el otro aparato y espera al repintado
async function avisoTiempoReal(page, id = "o0"){
  await page.evaluate(id => { const r = window.__rows.get("orders|" + id); r.data.note = "x" + Date.now(); return window.supabase.createClient().from("docs").upsert(r); }, id);
  await page.waitForTimeout(300);
}
module.exports = {
  // toLocaleString/toLocaleTimeString con opciones crean un formateador nuevo en cada llamada (lento en Safari y Android)
  "con 300 pedidos, un aviso del tiempo real no crea formateadores de hora y euros por cada pedido": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:filas(lib)});
    await page.click('#modeBar [data-mode="entregar"]'); await page.waitForTimeout(300);
    await page.evaluate(() => {
      window.__loc = 0;
      [[Number.prototype, "toLocaleString"], [Date.prototype, "toLocaleTimeString"], [Date.prototype, "toLocaleDateString"], [Date.prototype, "toLocaleString"]].forEach(([p, k]) => {
        const f = p[k]; p[k] = function(...a){ window.__loc++; return f.apply(this, a); };
      });
    });
    await avisoTiempoReal(page);
    const n = await page.evaluate(() => window.__loc);
    assert.ok(n < 10, `se llamó ${n} veces a toLocale… en un solo repintado`);
    // Y el texto sigue igual: hora y euros en formato de España
    const fila = await page.$eval("#doneList .fin", e => e.textContent.replace(/\s+/g, " "));
    assert.match(fila, /\d{2}:\d{2} · /);
    assert.match(fila, /\d+,\d{2}\s€/);
    assert.deepEqual(errors, []); await close();
  },
  // Cada toque en la carta reordenaba «lo más vendido» repasando todos los pedidos de la caja abierta
  "con 300 pedidos, tocar un producto de la carta no vuelve a repasar todos los pedidos": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:filas(lib)});
    const antes = await page.$$eval("#menuGrid [data-add]", b => b.map(x => x.dataset.add));
    // Cuenta las fechas que se crean durante el toque: repasar los pedidos crea varias por pedido
    const n = await page.evaluate(() => {
      const D = window.Date; let n = 0;
      window.Date = new Proxy(D, {construct(t, a){ n++; return Reflect.construct(t, a); }});
      document.querySelector("#menuGrid [data-add]").click();
      window.Date = D; return n;
    });
    assert.ok(n < 50, `se crearon ${n} fechas en un solo toque`);
    assert.equal(await page.$eval("#menuGrid .badge", e => e.textContent), "1", "el producto no se añadió");
    assert.deepEqual(await page.$$eval("#menuGrid [data-add]", b => b.map(x => x.dataset.add)), antes, "la carta cambió de orden");
    assert.deepEqual(errors, []); await close();
  },
  // En el iPad, si el aviso no cambia nada de la Cafetera (p. ej. un pedido ya entregado), la pantalla no se toca
  "en la Cafetera, un aviso que no le afecta no rehace ningún trozo de la pantalla": async (lib, assert) => {
    const hoy = filas(lib); hoy.filter(r => r.col === "orders").forEach(r => { r.data.day = lib.dayKey(); r.data.createdAt = Date.now() - 6e4; });   // de madrugada también hay pedidos de hoy
    const {page, errors, close} = await lib.open({role:"barra", width:820, rows:hoy});
    assert.ok(await page.$$eval("#prodTiles .ptile", t => t.length) > 0, "no sale el resumen de producción");
    await page.evaluate(() => {
      window.__cambios = [];
      new MutationObserver(ms => ms.forEach(m => window.__cambios.push(m.target.id || m.target.className))).observe(document.querySelector("#v-barra"), {subtree:true, childList:true});
    });
    await avisoTiempoReal(page, "o200");
    assert.deepEqual([...new Set(await page.evaluate(() => window.__cambios))], []);
    assert.deepEqual(errors, []); await close();
  },
};
