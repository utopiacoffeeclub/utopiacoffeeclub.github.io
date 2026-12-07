// Tienda: «cobrado este mes» cuenta por el mes de Madrid, no por el de UTC
module.exports = {
  "lo cobrado a las 00:30 del día 1 cuenta en este mes": async (lib, assert) => {
    const rows = lib.seedBase(), mes = lib.dayKey().slice(0, 7);
    const t = Date.parse(mes + "-01T00:30:00+01:00"); // día 1 de este mes en Madrid; en UTC aún es el mes anterior
    rows.push({col:"tienda_pedidos", id:"tp1", data:{num:3, cliente:"Marta", items:[{nombre:"Etiopía", f:"250 g", m:"Grano", qty:1, price:13.6}], total:13.6, status:"entregado", pagado:true, pago:"bizum", paidAt:t, deliveredAt:t, createdAt:t - 3600e3}});
    const {page, errors, close} = await lib.open({rows, hash:"tienda"});
    const kpi = (await page.$eval("#tKpis .kpi:last-child", k => k.textContent)).replace(/\s+/g, " ");
    assert.match(kpi, /13,60/, kpi); assert.match(kpi, /1 pedido\b/, kpi);
    assert.deepEqual(errors, []); await close();
  },
};
