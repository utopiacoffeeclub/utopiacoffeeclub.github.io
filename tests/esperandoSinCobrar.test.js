// Mostrador → «Esperando a la cafetera»: un pedido sin cobrar lleva la etiqueta «SIN COBRAR · X €»,
// igual que en «Para entregar», para cobrarlo mientras se espera la bebida
function datos(lib){
  const rows = lib.seedBase(), m = rows.find(r => r.col === "menu" && r.id === "hot-latte");
  const o = (id, num, customer, pay) => ({col:"orders", id, data:{num, customer, items:[{id:m.id, name:m.data.name, qty:2, price:m.data.price, station:"barra"}],
    total:m.data.price*2, status:"nuevo", pay, createdAt:Date.now() - 60e3*num, day:lib.dayKey()}});
  rows.push(o("e1", 1, "Belén", "pendiente"), o("e2", 2, "Pablo", "efectivo"));
  return rows;
}
async function entregar(page){ await page.click('#modeBar [data-mode="entregar"]'); await page.waitForTimeout(200); }
module.exports = {
  "en Esperando a la cafetera el pedido sin cobrar lleva «SIN COBRAR · importe» y el cobrado no": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib)});
    await entregar(page);
    const tags = await page.$$eval("#pendList .pend", els => els.map(e => { const t = e.querySelector(".unpaidtag"); return [e.querySelector(".pname").textContent, t ? t.textContent : null]; }));
    const belen = tags.find(t => t[0].startsWith("Belén")), pablo = tags.find(t => t[0].startsWith("Pablo"));
    assert.ok(belen, "falta el pedido de Belén"); assert.ok(pablo, "falta el pedido de Pablo");
    assert.equal(belen[1] && belen[1].replace(/\s/g, " "), "SIN COBRAR · 4,40 €");
    assert.equal(pablo[1], null, "un pedido cobrado no lleva la etiqueta");
    assert.deepEqual(errors, []); await close();
  },
};
