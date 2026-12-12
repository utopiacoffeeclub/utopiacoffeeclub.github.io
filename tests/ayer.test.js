// Pedidos que se quedaron abiertos de otro día: el tiempo se lee sin hacer cuentas
function datos(lib, hace){
  const rows = lib.seedBase(), t = Date.now() - hace;
  // Con «Separar los pedidos de otros días» encendido, los de ayer ya no salen en la Cafetera (ver otrosDias.test.js);
  // aquí se mira cómo se lee la hora cuando sí salen, con el interruptor apagado
  rows.forEach(r => { if (r.col === "config") r.data = {...r.data, otrosDias:false}; });
  rows.push({col:"orders", id:"viejo", data:{num:12, customer:"Maximiliano", items:[{id:"iced-latte", name:"Iced latte", qty:1, price:2.5, station:"barra"}],
    total:2.5, status:"nuevo", pay:"efectivo", createdAt:t, day:lib.dayKey(t)}});
  return rows;
}
module.exports = {
  "un pedido de hace más de un día no sale como «hace 1560 min»": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, 26*3600e3), hash:"barra"});
    const txt = await page.$eval("#barGrid .btk .mins", e => e.textContent);
    assert.doesNotMatch(txt, /\d{3,} min/);
    assert.ok(txt.length <= 14, "cabe en la tarjeta: " + txt);
    assert.deepEqual(errors, []); await close();
  },
  "un pedido de hace hora y media se lee en horas": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, 90*60e3), hash:"pedidos"});
    // (si son las 00:xx, hace hora y media fue ayer)
    const ayer = lib.dayKey(Date.now() - 90*60e3) !== lib.dayKey();
    assert.match(await page.$eval("#pendList .mins", e => e.textContent), ayer ? /^ayer \d\d:\d\d$/ : /^hace 1 h 30 min$/);
    assert.deepEqual(errors, []); await close();
  },
};
