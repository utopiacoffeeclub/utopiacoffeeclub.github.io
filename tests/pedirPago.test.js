// Página de clientes: lo que se dice del pago tiene que ser verdad (hora elegida, Bizum y pedidos sin cobrar)
const {abrir} = require("./pedir");
const T = Date.now() + 40*60e3, carta = {franjas:[{t:T, hora:"11:00", llena:false}]};
const plano = s => s.replace(/\s+/g, " ");
const pide = async (page, bizum) => { await page.click('[data-inc="cafe-solo"]'); await page.fill("#name", "Eva"); if (await page.isVisible("#hora")) await page.selectOption("#hora", String(T)); if (bizum) await page.click("#payAlt"); };
module.exports = {
  "para una hora y en efectivo: explica qué pasa si pagas antes o al llegar": async (lib, a) => {
    const {page, errors, close} = await abrir(lib, {carta}); await pide(page);
    a.match(await page.textContent("#payNote"), /pagas antes/); await page.click("#order"); await page.waitForTimeout(300);
    a.match(plano(await page.textContent("#sBox")), /Para las.*3,95 € en efectivo.*pagas antes/); a.deepEqual(errors, []); await close();
  },
  "para una hora y por Bizum: no promete empezar en cuanto llegue": async (lib, a) => {
    const {page, errors, close} = await abrir(lib, {carta, bizum:"600111222"}); await pide(page, true);
    a.match(await page.textContent("#payNote"), /para esa hora/); a.doesNotMatch(await page.textContent("#payNote"), /Empezamos/); await page.click("#order"); await page.waitForTimeout(300);
    const t = plano(await page.textContent("#sBox")); a.match(t, /Haz un Bizum de 3,95 €/); a.match(t, /para esa hora/); a.doesNotMatch(t, /empezamos/); a.deepEqual(errors, []); await close();
  },
  "si se prepara sin cobrar, el cliente ve lo que le queda por pagar": async (lib, a) => {
    for (const status of ["nuevo", "listo"]){
      const {page, errors, close} = await abrir(lib, {estado:{status, pendiente:true}}); await pide(page); await page.click("#order"); await page.waitForTimeout(5500);
      a.match(plano(await page.textContent("#sBox")), /Pagas 3,95 € al recogerlo/, status); a.deepEqual(errors, []); await close();
    }
  },
  "si ya está cobrado no pide que pague": async (lib, a) => {
    const {page, errors, close} = await abrir(lib, {estado:{status:"listo", pendiente:false}}); await pide(page); await page.click("#order"); await page.waitForTimeout(5500);
    a.doesNotMatch(await page.textContent("#sBox"), /Pagas/); a.deepEqual(errors, []); await close();
  },
};
