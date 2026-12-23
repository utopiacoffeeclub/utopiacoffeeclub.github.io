// Mostrador → «Esperando a la cafetera» a 360 px: con «SIN COBRAR · X €», «Anular» y el tiempo siguen
// en la línea del número (la etiqueta baja bajo el nombre) y nada se sale de la tarjeta
function datos(lib){
  const rows = lib.seedBase(), m = rows.find(r => r.col === "menu" && r.id === "hot-latte");
  rows.push({col:"orders", id:"e1", data:{num:1, customer:"Lucía", items:[{id:m.id, name:m.data.name, qty:1, price:m.data.price, station:"barra"}],
    total:m.data.price, status:"nuevo", pay:"pendiente", createdAt:Date.now() - 14*60e3, day:lib.dayKey()}});
  return rows;
}
module.exports = {
  "a 360 px, un pedido sin cobrar en Esperando deja «Anular» y el tiempo en la línea del número": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), width:360});
    await page.click('#modeBar [data-mode="entregar"]'); await page.waitForTimeout(200);
    const r = await page.$eval("#pendList .pend", el => {
      const b = x => x.getBoundingClientRect();
      return {card:b(el), num:b(el.querySelector(".num")), tag:b(el.querySelector(".unpaidtag")),
        mins:b(el.querySelector(".mins")), anular:b(el.querySelector("[data-cancel]"))};
    });
    assert.ok(r.anular.top < r.num.bottom, `«Anular» baja de línea (arriba en ${r.anular.top}, el número acaba en ${r.num.bottom})`);
    assert.ok(r.mins.top < r.num.bottom, "el tiempo baja de línea");
    assert.ok(r.tag.right <= r.card.right && r.tag.left >= r.card.left, "la etiqueta se sale de la tarjeta");
    assert.ok(r.tag.right <= r.mins.left || r.tag.top >= r.mins.bottom, "la etiqueta se monta sobre el tiempo");
    assert.deepEqual(errors, []); await close();
  },
};
