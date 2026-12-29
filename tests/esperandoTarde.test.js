// Mostrador → «Esperando a la cafetera»: el título dice cuántos van tarde («· 2 tarde»), al momento
function datos(lib, haceMin){
  const rows = lib.seedBase(), m = rows.find(r => r.col === "menu" && r.id === "hot-latte");
  haceMin.forEach((h, i) => rows.push({col:"orders", id:"e"+i, data:{num:i+1, customer:"Cliente"+i, items:[{id:m.id, name:m.data.name, qty:1, price:m.data.price, station:"barra"}],
    total:m.data.price, status:"nuevo", pay:"efectivo", createdAt:Date.now() - h*60e3, day:lib.dayKey()}}));
  return rows;
}
async function entregar(page){ await page.click('#modeBar [data-mode="entregar"]'); await page.waitForTimeout(200); }
const tarde = page => page.$eval("#pendLate", e => e.hidden ? "" : e.textContent);
module.exports = {
  "el título de «Esperando a la cafetera» dice cuántos van tarde": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, [9, 7, 2])});
    await entregar(page);
    assert.equal(await page.$eval("#pendCount", e => e.textContent), "3");
    assert.equal(await tarde(page), "· 2 tarde");
    const w = await page.$eval("#pendLate", e => Number(getComputedStyle(e).fontWeight));
    assert.ok(w >= 700, `va en negrita (va con ${w})`);
    assert.deepEqual(errors, []); await close();
  },
  "sin pedidos tarde no dice nada, y se pone al día al cumplir 5 min": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, [4.5, 1]), clock:true});
    await entregar(page);
    assert.equal(await tarde(page), "", "con nadie tarde no sale");
    await page.clock.fastForward("01:00");
    assert.equal(await tarde(page), "· 1 tarde", "al cumplir 5 min sale solo, sin otro pedido");
    assert.deepEqual(errors, []); await close();
  },
};
