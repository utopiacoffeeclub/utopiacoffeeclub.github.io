// Página de clientes: si «Cancelar pedido» no llega (sin cobertura), se dice claro que NO se ha cancelado
const {abrir} = require("./pedir");
async function pedirYCancelar(page){
  await page.click('[data-inc="cafe-solo"]');
  await page.fill("#name", "Lucía");
  await page.click("#order"); await page.waitForTimeout(300);
  await page.click("#cancel"); await page.click("#cancel"); await page.waitForTimeout(300);
}
module.exports = {
  "sin conexión al cancelar avisa de que el pedido NO se ha cancelado": async (lib, assert) => {
    const {page, errors, close} = await abrir(lib, {falla:{cancelar_pedido:1}});
    await pedirYCancelar(page);
    assert.equal(await page.isVisible("#cancelErr"), true, "no sale ningún aviso");
    assert.equal(await page.getAttribute("#cancelErr", "role"), "alert");
    assert.match(await page.textContent("#cancelErr"), /no se ha cancelado/i);
    assert.match(await page.textContent("#cancelErr"), /mostrador/);
    assert.equal(await page.isVisible("#cancel"), true, "el botón para reintentar desaparece");
    assert.equal(await page.textContent("#cancel"), "Cancelar pedido");
    assert.deepEqual(errors, []); await close();
  },
  "si el servidor contesta con error también avisa": async (lib, assert) => {
    const {page, errors, close} = await abrir(lib, {falla:{cancelar_pedido_error:1}});
    await pedirYCancelar(page);
    assert.equal(await page.isVisible("#cancelErr"), true, "no sale ningún aviso");
    assert.deepEqual(errors, []); await close();
  },
  "al reintentar con conexión se cancela y el aviso se va": async (lib, assert) => {
    const {page, errors, close} = await abrir(lib, {falla:{cancelar_pedido:1}});
    await pedirYCancelar(page);
    await page.click("#cancel"); await page.click("#cancel"); await page.waitForTimeout(300);
    assert.match(await page.textContent("#sBox"), /Pedido cancelado/);
    assert.equal(await page.isVisible("#cancelErr"), false, "el aviso sigue visible");
    assert.deepEqual(errors, []); await close();
  },
};
