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
  "Caja · no abre con un fondo negativo": async (lib, assert) => {
    const rows = lib.seedBase();
    rows.push({col:"turno", id:"actual", data:{open:false, closedAt:Date.now() - 86400e3}});
    const {page, errors, close} = await lib.open({rows, hash:"caja"});
    await page.fill("#fondo", "-20"); await page.click("#openBtn"); await page.waitForTimeout(300);
    assert.notEqual((await page.evaluate(() => window.__rows.get("turno|actual").data)).open, true, "no debe abrir la caja con fondo negativo");
    await page.fill("#fondo", "95,50"); await page.click("#openBtn"); await page.waitForTimeout(300);
    const t = await page.evaluate(() => window.__rows.get("turno|actual").data);
    assert.equal(t.open, true); assert.equal(t.fondo, 95.5);
    assert.deepEqual(errors, []); await close();
  },
};
