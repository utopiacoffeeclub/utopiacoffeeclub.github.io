// Ayudas de la auditoría de Dinero
const H = 3600e3, D = 24*H;
const datos = (lib, extra = [], conf = {}) => { const rows = lib.seedBase().filter(r => !["cierres","orders","turno","gastos","deudas","fuerte","dinero","tienda_pedidos"].includes(r.col));
  rows.forEach(r => { if (r.col === "config") r.data = {...r.data, cajaFuerte:{saldo:200, desde:Date.now() - 20*D}, dinero:{inicio:Date.now() - 20*D, banco:1000}, ...conf}; }); return rows.concat(extra); };
const cierre = (id, op, cl, d = {}) => ({col:"cierres", id, data:{openedAt:op, closedAt:cl, fondo:150, esperado:150, contado:150, diferencia:0, aCasa:0, queda:{"10":15}, desglose:{"10":15}, ventas:0, pedidos:0, ventasBizum:0, bizumFuera:0, bizumFueraIds:[], movs:[], productos:{}, horas:{}, ...d}});
const turno = (op, d = {}) => ({col:"turno", id:"actual", data:{open:true, openedAt:op, fondo:150, movs:[], ...d}});
const sal = page => page.evaluate(() => { const s = __dinero.saldos(); return {cajon:s.cajon, casa:s.casa, banco:s.banco, total:s.total}; });
const todos = (page, col) => page.evaluate(c => JSON.parse(JSON.stringify([...__rows.values()].filter(r => r.col === c).map(r => ({id:r.id, ...r.data})))), col);
const dos = async (page, s) => { await page.click(s); await page.waitForTimeout(60); await page.click(s); await page.waitForTimeout(450); };
const ir = async (page, h) => { await page.evaluate(h => { location.hash = h; }, h); await page.waitForTimeout(350); };
const abre = async (page, id) => { await page.evaluate(() => { location.hash = "cierre"; document.querySelector("#f-closes").open = true; }); await page.click(`[data-corrige="${id}"]`); await page.waitForTimeout(100); };
const filas = page => page.evaluate(() => JSON.parse(JSON.stringify([...__rows.values()])));
module.exports = {H, D, datos, cierre, turno, sal, todos, dos, ir, abre, filas};
