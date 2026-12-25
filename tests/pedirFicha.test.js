// Tienda: la ficha de producto lleva el foco dentro al abrirse y lo devuelve al cerrarse
const {abrir} = require("./pedir");
module.exports = {
  "abrir la ficha pone el foco dentro y cerrarla lo devuelve al producto": async (lib, assert) => {
    const {page, errors, close} = await abrir(lib, {hash:"tienda"});
    await page.focus('[data-prod="1"]'); await page.keyboard.press("Enter");
    await page.waitForSelector(".psheet");
    assert.equal(await page.evaluate(() => !!document.activeElement.closest(".psheet")), true, "el foco no está en la ficha");
    await page.keyboard.press("Escape");
    assert.equal(await page.evaluate(() => document.activeElement.dataset.prod), "1");
    assert.deepEqual(errors, []); await close();
  },
  "al añadir, y al elegir formato, el foco no se pierde": async (lib, assert) => {
    const {page, errors, close} = await abrir(lib, {hash:"tienda"});
    await page.focus('[data-prod="1"]'); await page.keyboard.press("Enter");
    await page.waitForSelector(".psheet");
    await page.focus('.psheet [data-f="1 kg"]'); await page.keyboard.press("Enter");
    assert.equal(await page.evaluate(() => document.activeElement.dataset.f), "1 kg", "el foco se va al elegir formato");
    await page.focus("#pAdd"); await page.keyboard.press("Enter");
    assert.equal(await page.evaluate(() => document.activeElement.dataset.prod), "1");
    assert.deepEqual(errors, []); await close();
  },
  "el botón «atrás» del móvil cierra la ficha y no se va de la página": async (lib, a) => {
    const {page, errors, close} = await require("./pedir").abrir(lib, {xmas:1, hash:"tienda"});
    for (let n = 0; n < 2; n++){ await page.click('[data-prod="-101"]'); a.equal(await page.isVisible(".psheet"), true); await page.evaluate(() => history.back()); await page.waitForTimeout(400); a.match(page.url(), /pedir\.html#tienda/); a.equal(await page.isVisible(".psheet"), false); }
    await page.click('[data-prod="-101"]'); await page.click("#pAdd"); await page.click('[data-prod="-101"]'); a.equal(await page.isVisible(".psheet"), true); await page.click("#pClose");
    a.equal(await page.isVisible("#shopOrder"), true); a.equal(await page.getAttribute("#tabShop", "aria-selected"), "true"); a.deepEqual(errors, []); await close();
  },
};
