// Página de clientes: Bizum sin líos y «Repetir» sin perder lo que ya se había elegido
const {abrir} = require("./pedir");
const plano = s => s.replace(/\s+/g, " ");
module.exports = {
  "el Bizum pide el nombre en el concepto y, al cancelar, avisa a quien ya lo haya hecho": async (lib, a) => {
    const {page, errors, close} = await abrir(lib, {bizum:"34600111222", estado:{metodo:"bizum", bizum:"34600111222"}}); await page.click('[data-inc="cafe-solo"]'); await page.fill("#name", "<Eva>"); await page.click("#payAlt"); await page.click("#order"); await page.waitForTimeout(300);
    const t = plano(await page.textContent("#sBox")); a.match(t, /Pon «<Eva>» en el concepto/); a.match(t, /600 11 12 22/); a.equal(await page.getAttribute("#sBox [data-copy]", "data-copy"), "600111222");
    await page.click("#cancel"); a.match(await page.textContent("#cancel"), /ya has hecho el Bizum, no canceles/); a.deepEqual(errors, []); await close();
  },
  "«Repetir» suma a lo que ya llevas, sin pasar de los límites": async (lib, a) => {
    const {page, errors, close} = await abrir(lib, {ultimo:[{id:"latte", qty:9, note:"Sin hielo"}]}); await page.click('[data-inc="matcha"]'); await page.click('[data-inc="latte"]'); await page.click('[data-inc="latte"]'); await page.click("#repetir button");
    a.match(await page.textContent("#barTxt"), /11 productos/); a.deepEqual(errors, []); await close();
  },
};
