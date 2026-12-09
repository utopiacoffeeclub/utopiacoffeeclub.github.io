// Mostrador → «Para entregar»: al entregar un pedido sin cobrar, el aviso recuerda cobrarlo
function datos(lib, pay){
  const rows = lib.seedBase(), m = rows.find(r => r.col === "menu" && r.id === "hot-latte"), now = Date.now();
  rows.push({col:"orders", id:"s1", data:{num:1, customer:"Pablo", items:[{id:m.id, name:m.data.name, qty:2, price:m.data.price, station:"barra"}],
    total:m.data.price*2, status:"listo", pay, createdAt:now - 3*60e3, readyAt:now - 60e3, day:lib.dayKey()}});
  return {rows, total:m.data.price*2};
}
async function entregado(page){
  await page.click('#modeBar [data-mode="entregar"]'); await page.waitForTimeout(200);
  await page.click('#readyList [data-deliver="s1"]'); await page.waitForTimeout(1000); // tras «Todo entregado» (600 ms)
  return page.$eval(".toast", e => e.hidden ? "" : e.textContent.trim()).catch(() => "");
}
module.exports = {
  "al entregar un pedido sin cobrar, el aviso dice que queda sin cobrar y cuánto": async (lib, assert) => {
    const {rows, total} = datos(lib, "pendiente");
    const {page, errors, close} = await lib.open({rows});
    const msg = await entregado(page);
    const euros = total.toFixed(2).replace(".", ",");
    assert.match(msg, /queda sin cobrar/i, `el aviso fue «${msg}»`);
    assert.ok(msg.includes(euros), `el aviso tiene que decir ${euros} € (fue «${msg}»)`);
    assert.equal(await page.$eval('#readyList', e => e.querySelector('[data-deliver="s1"]') === null), true, "sale de Para entregar como siempre");
    assert.deepEqual(errors, []); await close();
  },
  "al entregar un pedido ya cobrado no avisa de nada por cobrar": async (lib, assert) => {
    const {rows} = datos(lib, "efectivo");
    const {page, errors, close} = await lib.open({rows});
    const msg = await entregado(page);
    assert.doesNotMatch(msg, /sin cobrar/i, `el aviso fue «${msg}»`);
    assert.deepEqual(errors, []); await close();
  },
};
