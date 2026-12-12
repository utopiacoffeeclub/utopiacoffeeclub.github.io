// Anular un pedido: sin cobertura se guarda para después, como el resto de cambios
function datos(lib, status, extra = {}, cfg = {}){
  const rows = lib.seedBase(), m = rows.find(r => r.col === "menu" && r.id === "hot-latte"), now = Date.now();
  rows.forEach(r => { if (r.col === "config") r.data = {...r.data, ...cfg}; });
  rows.push({col:"orders", id:"a1", data:{num:1, customer:"Lucía", items:[{id:m.id, name:m.data.name, qty:1, price:m.data.price, station:"barra"}],
    total:m.data.price, status, pay:"efectivo", createdAt:now - 2*60e3, day:lib.dayKey(), ...(status === "listo" ? {readyAt:now - 60e3} : {}), ...extra}});
  return rows;
}
const entregar = async page => { await page.click('#modeBar [data-mode="entregar"]'); await page.waitForTimeout(200); };
const enBase = page => page.evaluate(() => window.__rows.get("orders|a1").data);
const cola = page => page.evaluate(() => JSON.parse(localStorage.getItem("outbox") || "[]"));
const aviso = page => page.$eval(".toast", e => e.hidden ? "" : e.textContent.trim()).catch(() => "");
// La base no responde (se cae la cobertura sin que el móvil se entere)
const sinRed = page => page.evaluate(() => { window.__rpc = {...(window.__rpc||{}), merge_doc: async () => ({data:null, error:{message:"Failed to fetch"}})}; });
const conRed = page => page.evaluate(() => { delete window.__rpc.merge_doc; dispatchEvent(new Event("online")); });
async function anular(page, lista){
  await page.click(`${lista} [data-cancel="a1"]`); await page.waitForTimeout(100);
  await page.click(`${lista} [data-cancel="a1"]`); await page.waitForTimeout(600);
}
module.exports = {
  "sin cobertura, «Anular» en Para entregar se guarda en el móvil y se envía al volver": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, "listo")});
    await entregar(page); await sinRed(page);
    await anular(page, "#readyList");
    assert.doesNotMatch(await aviso(page), /no se pudo/i);
    assert.equal((await cola(page)).filter(op => op.id === "a1" && op.data.status === "anulado").length, 1, "el cambio tiene que quedar en la cola");
    assert.equal(await page.$('#readyList [data-cancel="a1"]'), null, "sale de Para entregar aunque no haya red");
    await conRed(page); await page.waitForTimeout(800);
    assert.equal((await enBase(page)).status, "anulado", "al volver la red se guarda");
    assert.deepEqual(await cola(page), []);
    assert.deepEqual(errors, []); await close();
  },
  "sin conexión, «Anular» en Esperando a la cafetera también se guarda para después": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, "nuevo")});
    await entregar(page); await page.context().setOffline(true);
    await anular(page, "#pendList");
    assert.doesNotMatch(await aviso(page), /no se pudo/i);
    assert.equal((await cola(page)).filter(op => op.id === "a1" && op.data.status === "anulado").length, 1);
    assert.equal((await enBase(page)).status, "nuevo", "sin red no llega a la base");
    await page.context().setOffline(false); await page.waitForTimeout(800);
    assert.equal((await enBase(page)).status, "anulado");
    assert.deepEqual(errors, []); await close();
  },
};
