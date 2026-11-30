// Cafetera → «Ahora toca»: un cold brew con leche (Cloud cold brew) no es «solo servir»
function datos(lib, ids){
  const rows = lib.seedBase(), menu = rows.filter(r => r.col === "menu");
  ids.forEach((id, i) => {
    const m = menu.find(r => r.id === id);
    rows.push({col:"orders", id:"p"+i, data:{num:i+1, customer:"Belén", items:[{id, name:m.data.name, qty:1, price:m.data.price, station:"barra"}],
      total:m.data.price, status:"nuevo", pay:"efectivo", createdAt:Date.now() - 60e3, day:new Date().toISOString().slice(0,10)}});
  });
  return rows;
}
async function cafetera(page){ await page.evaluate(() => { location.hash = "barra"; }); await page.waitForTimeout(200); }
const tile = page => page.$$eval("#prodTiles .ptile", t => t.map(x => x.textContent.replace(/\s+/g, " ").trim()).find(x => /cold brew/i.test(x)) || "");
module.exports = {
  "el Cloud cold brew dice que lleva leche y no sale en el consejo de solo servir": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, ["cloud-cold-brew"])});
    await cafetera(page);
    assert.match(await tile(page), /leche/i);
    assert.doesNotMatch(await page.$eval("#prodTips", e => e.textContent), /solo servir/i);
    assert.deepEqual(errors, []); await close();
  },
  "el cold brew solo sigue siendo servir y primero": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, ["cold-brew"])});
    await cafetera(page);
    assert.match(await tile(page), /servir/i);
    assert.doesNotMatch(await tile(page), /leche/i);
    assert.match(await page.$eval("#prodTips", e => e.textContent), /solo servir/i);
    assert.deepEqual(errors, []); await close();
  },
};
