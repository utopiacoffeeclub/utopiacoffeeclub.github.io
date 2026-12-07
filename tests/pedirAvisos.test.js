// Página de clientes: los avisos de error y los cambios de estado del pedido se anuncian (lectores de pantalla)
const {abrir} = require("./pedir");
module.exports = {
  "los errores de la carta y de la tienda se anuncian": async (lib, assert) => {
    const {page, errors, close} = await abrir(lib);
    assert.equal(await page.getAttribute("#err", "role"), "alert");
    assert.equal(await page.getAttribute("#shopErr", "role"), "alert");
    assert.deepEqual(errors, []); await close();
  },
  "pedir sin nombre marca el campo como incorrecto y lo describe": async (lib, assert) => {
    const {page, errors, close} = await abrir(lib);
    await page.click('[data-inc="cafe-solo"]');
    await page.fill("#name", "");
    await page.click("#order");
    assert.equal(await page.getAttribute("#name", "aria-invalid"), "true");
    assert.equal(await page.getAttribute("#name", "aria-describedby"), "err");
    await page.fill("#name", "Begoña Peñín");
    await page.click("#order"); await page.waitForTimeout(200);
    assert.equal(await page.getAttribute("#name", "aria-invalid"), null, "sigue marcado como incorrecto");
    assert.equal(await page.textContent("#sWho"), "Begoña Peñín");
    assert.deepEqual(errors, []); await close();
  },
  "el estado del pedido se anuncia al cambiar": async (lib, assert) => {
    const {page, errors, close} = await abrir(lib);
    assert.equal(await page.getAttribute("#sBox", "aria-live"), "polite");
    assert.deepEqual(errors, []); await close();
  },
};
