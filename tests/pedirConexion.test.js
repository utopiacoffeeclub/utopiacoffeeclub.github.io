// Página de clientes: si la carta o la tienda no cargan (sin cobertura), se dice claro y se puede reintentar
const {abrir} = require("./pedir");
module.exports = {
  "la carta carga y se puede añadir un café": async (lib, assert) => {
    const {page, errors, close} = await abrir(lib);
    await page.click('[data-inc="cafe-solo"]');
    assert.equal((await page.textContent("#barTxt")).replace(/\s/g, " "), "1 producto · 1,30 €");
    assert.deepEqual(errors, []); await close();
  },
  "sin conexión la carta avisa y el botón Reintentar la carga": async (lib, assert) => {
    const {page, errors, close} = await abrir(lib, {falla:{carta_publica:1}});
    assert.match(await page.textContent("#loading"), /conexión/);
    await page.click("#retry", {timeout:2000});
    await page.waitForTimeout(300);
    assert.equal(await page.isVisible("#vMenu"), true, "la carta no aparece al reintentar");
    assert.equal(await page.isVisible("#retry"), false);
    assert.deepEqual(errors, []); await close();
  },
  "al volver la conexión la carta se carga sola": async (lib, assert) => {
    const {page, errors, close} = await abrir(lib, {falla:{carta_publica:1}});
    await page.evaluate(() => window.dispatchEvent(new Event("online")));
    await page.waitForTimeout(300);
    assert.equal(await page.isVisible("#vMenu"), true);
    assert.deepEqual(errors, []); await close();
  },
  "sin conexión la tienda se puede reintentar": async (lib, assert) => {
    const {page, errors, close} = await abrir(lib, {hash:"tienda", falla:{tienda_publica:1}});
    assert.match(await page.textContent("#shopLoading"), /conexión/);
    await page.click("#shopRetry", {timeout:2000});
    await page.waitForTimeout(300);
    assert.equal(await page.isVisible("#shopBody"), true, "la tienda no aparece al reintentar");
    assert.deepEqual(errors, []); await close();
  },
};
