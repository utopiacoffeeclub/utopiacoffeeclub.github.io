// Mostrador → «Para entregar»: un pedido «para más tarde» (Para las 12:00) no se destaca como que se enfría,
// tampoco cuando pasa un minuto y se repintan los tiempos (antes se marcaba al primer tic del reloj)
function datos(lib, dentroMin = 60){
  const rows = lib.seedBase(), now = Date.now();
  rows.push({col:"orders", id:"luego1", data:{num:1, customer:"Belén", items:[{id:"cookie", name:"Cookie", qty:1, price:1.5, station:"cocina"}],
    total:1.5, status:"listo", pay:"efectivo", createdAt:now - 10*60e3, readyAt:now - 10*60e3, recoger:now + dentroMin*60e3, day:lib.dayKey()}});
  rows.push({col:"menu", id:"cookie", data:{name:"Cookie", price:1.5, group:"Repostería", station:"cocina"}});
  return rows;
}
async function entregar(page){ await page.click('#modeBar [data-mode="entregar"]'); await page.waitForTimeout(200); }
const marcado = page => page.$eval("#readyList .ready", e => e.classList.contains("late"));
module.exports = {
  "en Para entregar, un pedido para más tarde no se destaca al pasar los minutos": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), clock:true});
    await entregar(page);
    assert.equal(await marcado(page), false, "al pintarlo no va destacado");
    await page.clock.fastForward("01:00");
    assert.equal(await marcado(page), false, "al minuto sigue sin destacarse: aún no es su hora");
    assert.deepEqual(errors, []); await close();
  },
  "cuando llega su turno (8 min antes de la hora), sí se destaca solo": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, 8.5), clock:true});
    await entregar(page);
    assert.equal(await marcado(page), false, "aún no es su turno");
    await page.clock.fastForward("01:00");
    assert.equal(await marcado(page), true, "ya es su turno y lleva 10 min listo");
    assert.deepEqual(errors, []); await close();
  },
};
