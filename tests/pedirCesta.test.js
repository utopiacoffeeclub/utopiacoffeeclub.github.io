// Página de clientes: no perder la cesta, no repetir pedidos por un corte de red y no perder el sitio en la pantalla
const {abrir} = require("./pedir");
const llena = async page => { await page.click('[data-inc="latte"]'); await page.click('[data-note="latte"][data-t="Sin hielo"]'); await page.fill("#name", "Eva"); };
module.exports = {
  "si cierra la pestaña a medias, al volver sigue la cesta; al pedir se vacía": async (lib, a) => {
    const {page, errors, close} = await abrir(lib); await llena(page); await page.reload(); await page.waitForTimeout(800);
    a.match(await page.textContent("#barTxt"), /1 producto/); a.equal(await page.getAttribute('[data-note="latte"][data-t="Sin hielo"]', "aria-pressed"), "true");
    await page.fill("#name", "Eva"); await page.click("#order"); await page.waitForTimeout(300); a.equal(await page.evaluate(() => localStorage.getItem("utopia_cesta")), null); a.deepEqual(errors, []); await close();
  },
  "la cesta de otro día no aparece": async (lib, a) => {
    const {page, errors, close} = await abrir(lib); await llena(page);
    await page.evaluate(() => { const c = JSON.parse(localStorage.getItem("utopia_cesta")); c.t -= 4 * 3600e3; localStorage.setItem("utopia_cesta", JSON.stringify(c)); }); await page.reload(); await page.waitForTimeout(800);
    a.equal(await page.isVisible("#bar"), false); a.deepEqual(errors, []); await close();
  },
  "si se corta la red al enviar, no se dice que no ha llegado: que pregunte antes de repetir": async (lib, a) => {
    for (const error of ["TypeError: Failed to fetch", "TypeError: Load failed"]){
      const {page, errors, close} = await abrir(lib, {error, falla:{pedido_cliente_pago:1}}); await llena(page); await page.click("#order"); await page.waitForTimeout(300);
      a.match(await page.textContent("#err"), /no sabemos si.*pregunta en el mostrador/i); a.match(await page.textContent("#barTxt"), /1 producto/); a.deepEqual(errors, []); await close();
    }
  },
  "sin conexión no se intenta enviar y se dice que no ha salido": async (lib, a) => {
    const {page, errors, close} = await abrir(lib); await llena(page); await page.context().setOffline(true); await page.click("#order"); await page.waitForTimeout(300);
    a.equal(await page.evaluate(() => __fake.pedidos.length), 0); a.match(await page.textContent("#err"), /no tienes conexión.*no se ha enviado/i); a.deepEqual(errors, []); await close();
  },
  "al pedir, el estado se ve desde arriba; con el pedido listo se puede hacer otro": async (lib, a) => {
    const {page, errors, close} = await abrir(lib, {width:360, estado:{status:"listo"}}); await llena(page); await page.click("#order"); await page.waitForTimeout(300);
    a.equal(await page.evaluate(() => scrollY), 0); a.equal(await page.isVisible("#again"), false); await page.waitForTimeout(5200); a.equal(await page.isVisible("#again"), true);
    await page.click("#again"); await page.waitForTimeout(300); a.equal(await page.isVisible("#vMenu"), true); a.deepEqual(errors, []); await close();
  },
  "al tocar + o − el foco no se pierde (VoiceOver y teclado)": async (lib, a) => {
    const {page, errors, close} = await abrir(lib); await page.focus('[data-inc="matcha"]'); await page.keyboard.press("Enter"); a.equal(await page.evaluate(() => document.activeElement.dataset.inc), "matcha");
    await page.focus('[data-dec="matcha"]'); await page.keyboard.press("Enter"); a.equal(await page.evaluate(() => document.activeElement.dataset.inc), "matcha"); a.deepEqual(errors, []); await close();
  },
};
