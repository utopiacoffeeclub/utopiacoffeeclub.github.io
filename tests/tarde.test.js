// Cafetera: un pedido que pasa de 5 min se marca como tarde al momento, sin esperar a que llegue otro
function datos(lib, haceMs){
  const rows = lib.seedBase(), m = rows.find(r => r.col === "menu" && r.id === "hot-latte");
  rows.push({col:"orders", id:"t1", data:{num:1, customer:"Belén", items:[{id:m.id, name:m.data.name, qty:1, price:m.data.price, station:"barra"}],
    total:m.data.price, status:"nuevo", pay:"efectivo", createdAt:Date.now() - haceMs, day:lib.dayKey()}});
  return rows;
}
async function cafetera(page){ await page.evaluate(() => { location.hash = "barra"; }); await page.waitForTimeout(200); }
module.exports = {
  "un pedido que cumple 5 min en pantalla se marca como tarde solo": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, 4.5*60e3), clock:true});
    await cafetera(page);
    assert.equal(await page.$eval("#barGrid .btk", e => e.classList.contains("late")), false, "a los 4 min y medio aún no va tarde");
    await page.clock.fastForward("01:00");
    assert.match(await page.$eval("#barGrid .btk .mins", e => e.textContent), /hace 5 min/);
    assert.equal(await page.$eval("#barGrid .btk", e => e.classList.contains("late")), true, "a los 5 min tiene que ir marcado como tarde");
    assert.deepEqual(errors, []); await close();
  },
  "en un pedido que va tarde el tiempo se ve destacado": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, 8*60e3)});
    await cafetera(page);
    const est = await page.$eval("#barGrid .btk .mins", e => { const c = getComputedStyle(e); return {w:Number(c.fontWeight), col:c.color, gris:getComputedStyle(document.documentElement).getPropertyValue("--muted")}; });
    assert.ok(est.w >= 700, `el tiempo va en negrita (va con ${est.w})`);
    assert.equal(await page.$eval("#barGrid .btk .mins", e => getComputedStyle(e).color === getComputedStyle(document.querySelector("#barGrid .btk")).borderTopColor), true, "el tiempo lleva el color de la marca de tarde");
    assert.deepEqual(errors, []); await close();
  },
};
