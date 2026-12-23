// La caja se queda abierta varios días (se abre un martes por la noche y se usa el sábado): cada venta cuenta en su día y se ve claro desde cuándo está abierta
const {H, D, datos, turno, cierre, ir, todos} = require("./aud_dinero_base");
const hoy0 = () => new Date().setHours(0, 0, 0, 0), limpio = t => t.replace(/\u00a0/g, " ");
const ped = (lib, id, t, total, pay = "efectivo") => ({col:"orders", id, data:{num:1, customer:id, items:[{id:"hot-latte", name:"Hot latte", group:"Cafés", qty:1, price:total, station:"barra"}], total, pay, status:"entregado", createdAt:t, readyAt:t + 6e4, deliveredAt:t + 6e4, day:lib.dayKey(t)}});
const caso = lib => { const abre = hoy0() - 4*D + 20.7*H; return {abre, filas:datos(lib, [turno(abre), ped(lib, "Ana", abre + 6e5, 3), ped(lib, "Leo", Math.max(hoy0() + 1, Date.now() - 6e4), 5, "bizum"), ped(lib, "Eva", Math.max(hoy0() + 2, Date.now() - 5e4), 4)])}; };
const largo = t => new Date(t).toLocaleDateString("es-ES", {weekday:"long"}) + " " + new Date(t).getDate();
const ventas = page => page.$eval("#statKpis", e => e.innerText.replace(/\u00a0/g, " "));
const cierra = async (page, v) => { await ir(page, "cierre"); await page.evaluate(v => { document.querySelector('[data-cm="express"]').click(); const i = document.querySelector("#closeTotal"); i.value = v; i.dispatchEvent(new Event("input", {bubbles:true})); const b = document.querySelector("#closeBtn"); b.click(); b.click(); }, v); await page.waitForTimeout(700); };
module.exports = {
  "se ve desde qué día está abierta en el Mostrador, en Caja y en Cierre, y no se cierra sola": async (lib, a) => {
    const {abre, filas} = caso(lib), {page, errors, close} = await lib.open({rows:filas}), dia = new RegExp(largo(abre));
    a.match(await page.textContent("#bannerTxt"), dia); await page.click("#bannerBtn"); await page.waitForTimeout(300);
    a.equal(await page.isVisible("#v-cierre"), true, "lleva a donde se cierra"); a.match(await page.textContent("#cierreDesde"), dia); a.match(await page.textContent("#v-cierre [data-vieja]"), dia);
    await ir(page, "caja"); a.match(await page.textContent("#shiftSince"), dia); a.match(await page.textContent("#v-caja [data-vieja]"), /QR/);
    a.equal(await page.evaluate(() => __rows.get("turno|actual").data.open), true); a.deepEqual(errors, []); await close();
  },
  "abierta hoy: la hora de siempre y ningún aviso": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, [turno(Math.max(hoy0(), Date.now() - H))]), hash:"caja"});
    a.match(await page.textContent("#shiftSince"), /^desde las /); a.equal(await page.isVisible("#v-caja [data-vieja]"), false); a.deepEqual(errors, []); await close();
  },
  "Datos con la caja abierta: cada venta en su día": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:caso(lib).filas, hash:"datos"});
    a.equal(await page.$$eval("#dayBars .vbar", l => l.length), 2); await page.click('#periodChips [data-p="hoy"]'); a.match(limpio(await ventas(page)), /9,00 €/);
    a.deepEqual(errors, []); await close();
  },
  "al cerrarla, el dinero va en un solo cierre y las ventas siguen en su día": async (lib, a) => {
    const {abre, filas} = caso(lib), {page, errors, close} = await lib.open({rows:filas}); await cierra(page, "157");
    const l = await todos(page, "cierres"), c = l[0]; a.equal(l.length, 1); a.deepEqual([c.ventas, c.ventasBizum, c.esperado, c.diferencia], [12, 5, 157, 0]);
    a.deepEqual(c.dias.map(d => [d.day, d.ventas, d.ventasBizum]), [[lib.dayKey(abre + 6e5), 3, 0], [lib.dayKey(), 9, 5]]);
    a.match(decodeURIComponent(await page.$eval("#resumenWa", e => e.href)), new RegExp(`${largo(abre)}.* al ${largo(Date.now())}`));
    await ir(page, "datos"); a.equal(await page.$$eval("#dayBars .vbar", x => x.length), 2); await page.click('#periodChips [data-p="hoy"]'); a.match(limpio(await ventas(page)), /9,00 €/); a.match(limpio(await ventas(page)), /5,00 € por Bizum/);
    a.deepEqual(errors, []); await close();
  },
  "corregir el Bizum de un cierre de varios días se nota en Datos; los cierres de siempre no llevan días": async (lib, a) => {
    const n = Date.now(), dias = [{day:lib.dayKey(n - 2*D), t:n - 2*D, ventas:3, pedidos:1, ventasBizum:0}, {day:lib.dayKey(n - D), t:n - D, ventas:9, pedidos:2, ventasBizum:5}];
    const {page, errors, close} = await lib.open({rows:datos(lib, [cierre("c1", n - 3*D, n - D + H, {ventas:12, pedidos:3, ventasBizum:7, dias}), turno(Math.max(hoy0(), n - H)), ped(lib, "Ana", Math.max(hoy0() + 1, n - 6e4), 2)]), hash:"datos"});
    a.match(limpio(await ventas(page)), /7,00 € por Bizum/); await cierra(page, "152"); const c = (await todos(page, "cierres")).find(x => x.id !== "c1"); a.equal(c.dias, undefined); a.deepEqual(errors, []); await close();
  },
};
