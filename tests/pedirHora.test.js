// Página de clientes: espera real, pedir para una hora, sellos y repetir el pedido
const {abrir} = require("./pedir.js");
const T = Date.now() + 40*60e3;
const mas = {espera:{delante:3, min:8}, fidelidad:true, franjas:[{t:T, hora:"11:00", llena:true}, {t:T + 600e3, hora:"11:10", llena:false}]};
module.exports = {
  "dice cuántos pedidos hay delante y cuánto tarda, antes y después de pedir": async (lib, a) => {
    const {page, errors, close} = await abrir(lib, {carta:mas, estado:{status:"nuevo", espera:{delante:2, min:6}}});
    a.match(await page.textContent("#espera"), /3 pedidos delante.*unos 8 min/); await page.click('[data-inc="cafe-solo"]'); await page.fill("#name", "Eva"); await page.click("#order"); await page.waitForTimeout(5500);
    a.match(await page.textContent("#sBox"), /2 pedidos delante.*unos 6 min/s); a.deepEqual(errors, []); await close();
  },
  "se puede pedir para una hora libre; la llena no se puede elegir": async (lib, a) => {
    const {page, errors, close} = await abrir(lib, {carta:mas}); await page.click('[data-inc="cafe-solo"]');
    a.equal(await page.$eval(`#hora option[value="${T}"]`, o => o.disabled), true); await page.selectOption("#hora", String(T + 600e3)); await page.fill("#name", "Eva"); await page.click("#order"); await page.waitForTimeout(300);
    a.equal(await page.evaluate(() => __fake.pedidos[0].p_recoger), T + 600e3); a.match(await page.textContent("#sBox"), /Para las/); a.deepEqual(errors, []); await close();
  },
  "sin hora elegida no se manda (vale con la base anterior), y sin franjas no sale el selector": async (lib, a) => {
    const {page, close} = await abrir(lib, {}); await page.click('[data-inc="cafe-solo"]'); a.equal(await page.isVisible("#hora"), false); a.equal(await page.isVisible("#espera"), false);
    await page.fill("#name", "Eva"); await page.click("#order"); await page.waitForTimeout(300); a.equal(await page.evaluate(() => "p_recoger" in __fake.pedidos[0]), false); await close();
  },
  "la tarjeta de sellos dice cuánto falta para la gratis y se queda en el móvil": async (lib, a) => {
    const {page, errors, close} = await abrir(lib, {carta:mas, estado:{status:"entregado", sellos:{van:7, cada:10}}}); await page.click('[data-inc="cafe-solo"]'); await page.fill("#name", "Eva"); await page.click("#order"); await page.waitForTimeout(5500);
    a.match(await page.textContent("#sellosSt"), /Te faltan 2 visitas/); a.equal((await page.$$("#sellosSt .sello.on")).length, 7);
    await page.click("#again"); await page.waitForTimeout(300); a.match(await page.textContent("#sellos"), /Te faltan 2/); a.deepEqual(errors, []); await close();
  },
  "repetir el último pedido, sin lo que ya no hay": async (lib, a) => {
    const {page, errors, close} = await abrir(lib, {ultimo:[{id:"latte", qty:2, note:"Sin hielo"}, {id:"yanohay", qty:1, note:""}]});
    a.match(await page.textContent("#repetir"), /2× Latte helado/); await page.click("#repetir button"); a.match(await page.textContent("#barTxt"), /2 productos/); a.equal(await page.getAttribute('[data-note="latte"][data-t="Sin hielo"]', "aria-pressed"), "true"); a.deepEqual(errors, []); await close();
  },
  "en la app: el pedido con hora no va retrasado, espera su turno y se puede preparar sin cobrar": async (lib, a) => {
    const rows = lib.seedBase(), n = Date.now(), it = [{id:"hot-latte", name:"Hot latte", qty:1, price:2.2, station:"barra"}], R = n + 60*60e3;
    rows.push({col:"turno", id:"actual", data:{open:true, openedAt:n - 36e5, fondo:150, movs:[]}}, {col:"orders", id:"w1", data:{num:1, customer:"Eva", items:it, total:2.2, pay:"efectivo", metodo:"efectivo", status:"porcobrar", origen:"web", token:"x", createdAt:n - 40*60e3, recoger:R, day:lib.dayKey()}},
      {col:"orders", id:"o2", data:{num:2, customer:"Leo", items:it, total:2.2, pay:"efectivo", status:"nuevo", createdAt:n - 60e3, day:lib.dayKey()}});
    const {page, errors, close} = await lib.open({rows}); a.match(await page.textContent("#webList"), /Para las \d\d:\d\d/); a.equal(await page.isVisible("#webBadge"), true);
    await page.click('[data-websin="w1"]'); await page.click('[data-websin="w1"]'); await page.waitForTimeout(400); const o = await page.evaluate(() => __rows.get("orders|w1").data); a.deepEqual([o.status, o.pay, o.recoger], ["nuevo", "pendiente", R]);
    await page.evaluate(() => { location.hash = "barra"; }); await page.waitForTimeout(300); const t = await page.$$eval("#barGrid .btk", l => l.map(x => x.textContent.replace(/\s+/g, " "))); a.match(t[0], /Leo/); a.match(t[1], /Eva.*Para las/); a.deepEqual(errors, []); await close();
  },
};
