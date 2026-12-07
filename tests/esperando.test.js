// Mostrador → «Esperando a la cafetera»: el pedido que pasa de 5 min se ve destacado, como en la Cafetera
function datos(lib, haceMs){
  const rows = lib.seedBase(), m = rows.find(r => r.col === "menu" && r.id === "hot-latte");
  rows.push({col:"orders", id:"e1", data:{num:1, customer:"Belén", items:[{id:m.id, name:m.data.name, qty:1, price:m.data.price, station:"barra"}],
    total:m.data.price, status:"nuevo", pay:"efectivo", createdAt:Date.now() - haceMs, day:lib.dayKey()}});
  return rows;
}
async function entregar(page){ await page.click('#modeBar [data-mode="entregar"]'); await page.waitForTimeout(200); }
const marcado = page => page.$eval("#pendList .pend", e => e.classList.contains("late"));
module.exports = {
  "un pedido con más de 5 min esperando se ve destacado en el mostrador": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, 8*60e3)});
    await entregar(page);
    assert.equal(await marcado(page), true, "a los 8 min tiene que ir marcado como tarde");
    const w = await page.$eval("#pendList .pend .mins", e => Number(getComputedStyle(e).fontWeight));
    assert.ok(w >= 700, `el tiempo va en negrita (va con ${w})`);
    assert.equal(await page.$eval("#pendList .pend .mins", e => getComputedStyle(e).color === getComputedStyle(e.closest(".pend")).borderTopColor), true, "el tiempo lleva el color del borde de tarde");
    assert.deepEqual(errors, []); await close();
  },
  "en el mostrador se marca al cumplir 5 min, sin esperar a otro pedido": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, 4.5*60e3), clock:true});
    await entregar(page);
    assert.equal(await marcado(page), false, "a los 4 min y medio aún no va tarde");
    await page.clock.fastForward("01:00");
    assert.equal(await marcado(page), true, "a los 5 min tiene que ir marcado");
    assert.deepEqual(errors, []); await close();
  },
};
