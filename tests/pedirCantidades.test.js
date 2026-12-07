// Página de clientes: los límites (10 de cada cosa, 20 en total) se ven antes de pedir, no con un error al final
const {abrir} = require("./pedir");
const toca = async (page, sel, n) => { for (let i = 0; i < n; i++) await page.click(sel); };
module.exports = {
  "al llegar a 10 de una cosa el + se desactiva y se explica": async (lib, assert) => {
    const {page, errors, close} = await abrir(lib);
    await toca(page, '[data-inc="cafe-solo"]', 10);
    assert.equal(await page.isDisabled('[data-inc="cafe-solo"]'), true, "el + sigue activo con 10");
    assert.match(await page.textContent("#limit"), /10 de cada/);
    assert.equal(await page.isDisabled('[data-inc="matcha"]'), false);
    assert.deepEqual(errors, []); await close();
  },
  "con 20 en total no se puede añadir más": async (lib, assert) => {
    const {page, errors, close} = await abrir(lib);
    await toca(page, '[data-inc="cafe-solo"]', 10);
    await toca(page, '[data-inc="latte"]', 10);
    assert.equal(await page.isDisabled('[data-inc="matcha"]'), true);
    assert.match(await page.textContent("#limit"), /20 en total/);
    await page.click('[data-dec="latte"]');
    assert.equal(await page.isDisabled('[data-inc="matcha"]'), false);
    assert.deepEqual(errors, []); await close();
  },
};
