// Mostrador: el aviso «… más de 5 min en la cafetera» se lee de un vistazo aunque vayan tarde muchos pedidos
// (antes juntaba todos los nombres con comas: con 8 pedidos tapaba media pantalla)
function datos(lib, nombres){
  const rows = lib.seedBase(), m = rows.find(r => r.col === "menu" && r.id === "hot-latte");
  nombres.forEach((n, i) => rows.push({col:"orders", id:"t"+i, data:{num:i+1, customer:n, items:[{id:m.id, name:m.data.name, qty:1, price:m.data.price, station:"barra"}],
    total:m.data.price, status:"nuevo", pay:"efectivo", createdAt:Date.now() - (8*60e3 + i*1000), day:lib.dayKey()}}));
  return rows;
}
async function aviso(lib, nombres){
  const {page, errors, close} = await lib.open({rows:datos(lib, nombres), clock:true});
  await page.clock.fastForward("00:31");
  const t = await page.$eval(".toast", e => e.textContent);
  return {t, errors, close};
}
module.exports = {
  "dos pedidos tarde: «Lucía y Pablo llevan…»": async (lib, assert) => {
    const {t, errors, close} = await aviso(lib, ["Lucía", "Pablo"]);
    assert.equal(t, "Lucía y Pablo llevan más de 5 min en la cafetera: echa una mano");
    assert.deepEqual(errors, []); await close();
  },
  "uno solo: «Lucía lleva…»": async (lib, assert) => {
    const {t, errors, close} = await aviso(lib, ["Lucía"]);
    assert.equal(t, "Lucía lleva más de 5 min en la cafetera: echa una mano");
    assert.deepEqual(errors, []); await close();
  },
  "muchos pedidos tarde: tres nombres y «N más»": async (lib, assert) => {
    const {t, errors, close} = await aviso(lib, ["Lucía", "Pablo", "Belén", "Martha", "Cristian", "Ana"]);
    assert.equal(t, "Lucía, Pablo, Belén y 3 más llevan más de 5 min en la cafetera: echa una mano");
    assert.deepEqual(errors, []); await close();
  },
};
