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
};
