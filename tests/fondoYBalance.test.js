// Saldos: volver a montar el fondo del cajón (monedas dentro, billetes fuera) y gráfico del dinero total día a día
const n = Date.now(), D = 864e5, H = 36e5;
const QUEDA = {20:1, 10:5, 5:4, 2:7, 1:28, 0.5:26, 0.2:18, 0.1:19};   // 150,50 €: el cajón real del 27/12
const val = p => Math.round(Object.entries(p).reduce((s,[d,k]) => s + d*100*k, 0));
const cierre = (id, t, d) => ({col:"cierres", id, data:{openedAt:t - 3*H, closedAt:t, fondo:150, ventas:50, pedidos:5, ventasBizum:0, ventasDebe:0, movs:[], aCasa:0, ...d}});
function datos(lib, {casa = 300, extra = [], ab = false} = {}){
  const rows = lib.seedBase(); Object.assign(rows.find(r => r.col === "config").data, {fondoHabitual:150, dinero:{inicio:n - 9*D, banco:100, bancoDesde:n - 5*D}, cajaFuerte:{saldo:casa, desde:n - 8*D}});
  rows.push(cierre("k0", n - 6*D, {contado:190, aCasa:40, desglose:{50:3, 20:2}, queda:{50:3}}), cierre("k1", n - D, {contado:val(QUEDA)/100, desglose:QUEDA, queda:QUEDA}));
  if (ab) rows.push({col:"turno", id:"actual", data:{open:true, openedAt:n - 60e3, fondo:150, movs:[]}});
  return rows.concat(extra);
}
const todos = (page, c) => page.evaluate(c => [...window.__rows.values()].filter(r => r.col === c).map(r => ({id:r.id, ...r.data})), c);
const sal = page => page.evaluate(() => { const s = __dinero.saldos(); return [s.cajon, s.casa, s.banco, s.total]; });
const ve = async (page, s) => (await page.textContent(s)).replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
const espera = (page, t = 600) => page.waitForTimeout(t);
module.exports = {
  "volver a montar el fondo: viene con el reparto ideal, dice qué meter y qué quitar, y el total no cambia": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"caja"});
    const antes = await sal(page); await page.click("#fondoIr"); await espera(page);
    a.equal(await page.isVisible("#fondoDenoms"), true); a.equal(await page.inputValue('[data-fd="10"]'), "4"); a.equal(await page.inputValue('[data-fd="0.1"]'), "50");
    const t = await ve(page, "#fondoPlan"); a.match(t, /150,00 €/); a.match(t, /Mete/); a.match(t, /Quita/); await page.screenshot({path:"capturas/fondo-montar.png"});
    await page.click("#fondoGuardar"); await page.click("#fondoGuardar"); await espera(page);
    const d = await sal(page), [m] = await todos(page, "fuerte"); a.equal(d[0], 15000); a.equal(d[3], antes[3]); a.equal(d[1] - antes[1], antes[0] - 15000);
    a.equal(m.tipo, "fondo"); a.equal(m.piezas.traer["0.1"], 31); a.equal(m.piezas.llevar["20"], 1);
    a.match(await ve(page, '[data-pieza="10"]'), /^50 ×/); a.doesNotMatch(await ve(page, "#salKpis"), /faltan/);
    await page.evaluate(() => { location.hash = "cierre"; }); await espera(page, 300); a.match(await ve(page, "#cierreCerrada"), /monedas del fondo están completas/);
    a.deepEqual(errors, []); await close();
  },
  "se puede dejar otra cantidad: la diferencia sale de casa, y repetirlo corrige lo anterior": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"saldos"}); const antes = await sal(page);
    await page.click("#fondoMontar"); await page.fill('[data-fd="50"]', "1"); a.match(await ve(page, "#fondoPlan"), /200,00 €/); await page.click("#fondoGuardar"); await page.click("#fondoGuardar"); await espera(page);
    let d = await sal(page); a.deepEqual([d[0], d[3]], [20000, antes[3]]);
    await page.click("#fondoMontar"); await page.fill('[data-fd="50"]', "0"); await page.click("#fondoGuardar"); await page.click("#fondoGuardar"); await espera(page);
    d = await sal(page); a.deepEqual([d[0], d[3]], [15000, antes[3]]); a.deepEqual(errors, []); await close();
  },
  "con la caja abierta no se monta: dice que la cierres antes": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, {ab:true}), hash:"saldos"});
    await page.click("#fondoMontar"); await espera(page, 200); a.equal(await page.isVisible("#fondoGuardar"), false); a.match(await ve(page, "#fondoBox"), /cierra la caja/i); a.deepEqual(errors, []); await close();
  },
  "el gráfico enseña el total de cada día y al tocar un día dice cuánto había en cada sitio": async (lib, a) => {
    const extra = [{col:"gastos", id:"g1", data:{fecha:lib.dayKey(n - 3*D), t:n - 3*D, importe:30, concepto:"Café", categoria:"Café y matcha", origen:"manual", desde:"casa"}}];
    const {page, errors, close} = await lib.open({rows:datos(lib, {extra}), hash:"saldos"});
    a.equal(await page.isVisible("#balSvg svg"), true); const s = await sal(page), eur = c => (c/100).toFixed(2).replace(".", ",");
    a.match(await ve(page, "#balDia"), new RegExp(eur(s[3])));
    const serie = await page.evaluate(() => __dinero.balance().map(p => [p.day, p.casa, p.cajon, p.banco, p.total])); a.equal(serie.length, 9); a.equal(serie.at(-1)[4], s[3]);
    const dia = k => serie.find(p => p[0] === lib.dayKey(n - k*D)); a.deepEqual(dia(7).slice(1), [30000, 15000, null, 45000]); a.deepEqual(dia(6).slice(1, 3), [34000, 15000]); a.equal(dia(4)[1], 34000); a.equal(dia(3)[1], 31000); a.equal(dia(4)[3], 10000);
    await page.locator("#balSvg svg").scrollIntoViewIfNeeded(); const c = await page.locator("#balSvg svg").boundingBox(); await page.mouse.click(c.x + c.width*0.1, c.y + c.height/2); a.match(await ve(page, "#balDia"), /450,00 €.*cajón 150,00 €.*casa 300,00 €/);
    a.match(await ve(page, "#balRes"), /Vendido.*100,00 €.*Gastado.*30,00 €.*70,00 €/); await page.locator("#balSec").scrollIntoViewIfNeeded(); await page.screenshot({path:"capturas/balance.png"});
    a.equal((await sal(page))[3], s[3], "mirar el pasado no toca los saldos de hoy"); a.deepEqual(errors, []); await close();
  },
};
