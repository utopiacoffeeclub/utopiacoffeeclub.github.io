// Importes imposibles en Dinero, Almacén y Ajustes: lo que no tiene sentido no se guarda
const menuRow = (page, id) => page.evaluate(id => window.__rows.get("menu|" + id)?.data, id);
module.exports = {
  "Carta · un precio negativo no se guarda (añadir ni editar)": async (lib, assert) => {
    const {page, errors, close} = await lib.open({hash:"carta"});
    const antes = await page.evaluate(() => [...window.__rows.keys()].filter(k => k.startsWith("menu|")).length);
    await page.evaluate(() => { document.querySelector("#nName").value = "Matcha raro"; document.querySelector("#nPrice").value = "-3,50"; document.querySelector("#addForm").requestSubmit(); });
    await page.waitForTimeout(300);
    assert.equal(await page.evaluate(() => [...window.__rows.keys()].filter(k => k.startsWith("menu|")).length), antes, "no debe añadir un producto con precio negativo");
    // Editar el precio de un producto que ya existe
    const id = await page.evaluate(() => [...window.__rows.values()].find(r => r.col === "menu").id);
    const precio = (await menuRow(page, id)).price;
    await page.click(`[data-recipe="${id}"]`);
    await page.fill(`#m-${id}-price`, "-2");
    await page.dispatchEvent(`#m-${id}-price`, "change"); await page.waitForTimeout(300);
    assert.equal((await menuRow(page, id)).price, precio, "el precio no debe pasar a negativo");
    assert.deepEqual(errors, []); await close();
  },
};
