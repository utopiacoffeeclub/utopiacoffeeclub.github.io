// Recuperar un pedido anulado: vuelve a donde estaba (interruptor en Ajustes → Equipo, encendido por defecto)
function datos(lib, status, extra = {}, cfg = {}){
  const rows = lib.seedBase(), m = rows.find(r => r.col === "menu" && r.id === "hot-latte"), now = Date.now();
  rows.forEach(r => { if (r.col === "config") r.data = {...r.data, ...cfg}; });
  rows.push({col:"orders", id:"a1", data:{num:1, customer:"Lucía", items:[{id:m.id, name:m.data.name, qty:1, price:m.data.price, station:"barra"}],
    total:m.data.price, status, pay:"efectivo", createdAt:now - 2*60e3, day:lib.dayKey(), ...(status === "listo" ? {readyAt:now - 60e3} : {}), ...extra}});
  return rows;
}
const entregar = async page => { await page.click('#modeBar [data-mode="entregar"]'); await page.waitForTimeout(200); };
const enBase = page => page.evaluate(() => window.__rows.get("orders|a1").data);
async function anular(page, lista){
  await page.click(`${lista} [data-cancel="a1"]`); await page.waitForTimeout(100);
  await page.click(`${lista} [data-cancel="a1"]`); await page.waitForTimeout(600);
}
async function recuperar(page){
  await page.evaluate(() => { document.querySelector("#doneBox").open = true; });
  await page.click('#doneList [data-fin="a1"] .pname'); await page.waitForTimeout(200);
  await page.click('#doneList [data-restore="a1"]'); await page.waitForTimeout(600);
}
module.exports = {
  "al recuperar un pedido anulado en la cafetera, vuelve a Esperando a la cafetera": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, "nuevo")});
    await entregar(page); await anular(page, "#pendList");
    assert.equal((await enBase(page)).prevStatus, "nuevo", "se guarda dónde estaba");
    await recuperar(page);
    assert.equal((await enBase(page)).status, "nuevo");
    assert.ok(await page.$('#pendList [data-cancel="a1"]'), "vuelve a la lista de la cafetera");
    assert.deepEqual(errors, []); await close();
  },
  "al recuperar un pedido anulado en Para entregar, vuelve a Para entregar": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, "listo")});
    await entregar(page); await anular(page, "#readyList");
    await recuperar(page);
    assert.equal((await enBase(page)).status, "listo");
    assert.deepEqual(errors, []); await close();
  },
  "un pedido anulado antiguo (sin estado anterior) se recupera como entregado": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, "anulado", {cancelledAt:Date.now() - 30e3})});
    await entregar(page); await recuperar(page);
    assert.equal((await enBase(page)).status, "entregado");
    assert.deepEqual(errors, []); await close();
  },
  "con el interruptor apagado se recupera como entregado, como antes": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, "anulado", {cancelledAt:Date.now() - 30e3, prevStatus:"nuevo"}, {recuperarDonde:false})});
    await entregar(page); await recuperar(page);
    assert.equal((await enBase(page)).status, "entregado");
    assert.deepEqual(errors, []); await close();
  },
  "el interruptor de Ajustes → Equipo está encendido por defecto y se puede apagar": async (lib, assert) => {
    const {page, errors, close} = await lib.open({hash:"equipo"});
    assert.match(await page.textContent("#recuperarToggle"), /Recuperar un anulado donde estaba/);
    assert.equal(await page.$eval("#recuperarToggle", b => b.getAttribute("aria-pressed")), "true");
    await page.$$eval("details.ajg", l => l.forEach(d => { d.open = true; }));
    await page.click("#recuperarToggle"); await page.waitForTimeout(300);
    assert.equal(await page.$eval("#recuperarToggle", b => b.getAttribute("aria-pressed")), "false");
    assert.equal(await page.evaluate(() => window.__rows.get("config|app").data.recuperarDonde), false);
    assert.deepEqual(errors, []); await close();
  },
};
