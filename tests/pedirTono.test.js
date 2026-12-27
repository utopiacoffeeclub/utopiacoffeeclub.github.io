// Página de clientes: los textos de pago suenan cercanos y siguen diciendo cómo, dónde y cuánto se paga
const {abrir} = require("./pedir");
const T = Date.now() + 40*60e3, seco = /Pásate por caja a pagar|en cuanto pagas|Pasa por caja a pagar|Tu nombre se usa/;
module.exports = {
  "antes y después de pedir, sin sonar a orden": async (lib, a) => {
    const {page, errors, close} = await abrir(lib, {width:360, bizum:"600111222", carta:{franjas:[{t:T, hora:"12:50", llena:false}]}}); await page.click('[data-inc="latte"]');
    const t = await page.textContent("#checkout"); a.doesNotMatch(t, seco); a.match(await page.textContent("#payNote"), /mostrador.*efectivo/); a.match(await page.textContent("#legalNom"), /nombre.*visitas/);
    await page.selectOption("#hora", String(T)); a.match(await page.textContent("#payNote"), /efectivo.*esa hora/); await page.selectOption("#hora", "");
    await page.evaluate(() => document.querySelector("#checkout").scrollIntoView()); await page.waitForTimeout(400); await page.screenshot({path:"capturas/tono-1.png"});
    await page.fill("#name", "Eva"); await page.click("#order"); await page.waitForTimeout(400); const b = await page.textContent("#sBox"); a.doesNotMatch(b, seco); a.match(b, /3,95\s€ en efectivo/); a.match(b, /mostrador/); await page.screenshot({path:"capturas/tono-2.png"});
    a.deepEqual(errors, []); await close();
  },
};
