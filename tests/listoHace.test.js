// Mostrador → «Para entregar»: cada pedido dice cuánto lleva listo y se destaca a los 3 min
function datos(lib, haceMs){
  const rows = lib.seedBase(), m = rows.find(r => r.col === "menu" && r.id === "hot-latte"), now = Date.now();
  rows.push({col:"orders", id:"l1", data:{num:1, customer:"Belén", items:[{id:m.id, name:m.data.name, qty:1, price:m.data.price, station:"barra"}],
    total:m.data.price, status:"listo", pay:"efectivo", createdAt:now - haceMs - 4*60e3, readyAt:now - haceMs, day:lib.dayKey()}});
  return rows;
}
async function entregar(page){ await page.click('#modeBar [data-mode="entregar"]'); await page.waitForTimeout(200); }
const marcado = page => page.$eval("#readyList .ready", e => e.classList.contains("late"));
module.exports = {
  "en Para entregar se ve cuánto lleva listo el pedido (desde que se hizo, no desde que se cobró)": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, 2*60e3)});
    await entregar(page);
    assert.equal(await page.$eval("#readyList .ready .mins", e => e.textContent.trim()), "listo hace 2 min");
    assert.equal(await marcado(page), false, "a los 2 min aún no se destaca");
    assert.deepEqual(errors, []); await close();
  },
  "en Para entregar se destaca al cumplir 3 min listo, sin esperar a otro pedido": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, 2.5*60e3), clock:true});
    await entregar(page);
    assert.equal(await marcado(page), false, "a los 2 min y medio aún no");
    await page.clock.fastForward("01:00");
    assert.equal(await marcado(page), true, "a los 3 min tiene que ir destacado");
    assert.equal(await page.$eval("#readyList .ready .mins", e => e.textContent.trim()), "listo hace 3 min");
    const w = await page.$eval("#readyList .ready .mins", e => Number(getComputedStyle(e).fontWeight));
    assert.ok(w >= 700, `el tiempo va en negrita (va con ${w})`);
    assert.deepEqual(errors, []); await close();
  },
};
