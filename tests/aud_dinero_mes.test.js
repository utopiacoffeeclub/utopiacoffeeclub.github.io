const {H, datos, cierre, turno} = require("./aud_dinero_base");
const num = s => s.replace(/\s+/g, " ");
module.exports = {
  "una caja abierta el último día del mes y cerrada el día 1 cuenta en un solo mes": async (lib, a) => {
    const d = new Date(), uno = new Date(d.getFullYear(), d.getMonth(), 1).getTime();
    const {page, close} = await lib.open({rows:datos(lib, [cierre("c1", uno - 14*H, uno + 9*H, {ventas:80, pedidos:10})]), hash:"gastos"});
    const f = (await page.$$eval('#mesTabla [data-r="cafe"] td', l => l.map(x => x.textContent))).map(num); await close();
    a.deepEqual(f.slice(0, 2), ["0,00 €", "80,00 €"]);
  },
};
