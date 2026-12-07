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
  "Cierre exprés · un total negativo no cierra la caja": async (lib, assert) => {
    const rows = lib.seedBase();
    rows.push({col:"turno", id:"actual", data:{open:true, openedAt:Date.now() - 3600e3, fondo:100, movs:[]}});
    rows.push(...lib.orders(rows, 3));
    const {page, errors, close} = await lib.open({rows, hash:"caja"});
    await page.evaluate(() => { document.querySelector('#closeMode [data-cm="express"]').click(); const i = document.querySelector("#closeTotal"); i.value = "-5"; i.dispatchEvent(new Event("input", {bubbles:true})); });
    await page.evaluate(() => document.querySelector("#closeBtn").click());
    await page.evaluate(() => document.querySelector("#closeBtn").click()); await page.waitForTimeout(400);
    const r = await page.evaluate(() => ({cierres:[...window.__rows.keys()].filter(k => k.startsWith("cierres|")).length, open:window.__rows.get("turno|actual").data.open}));
    assert.equal(r.cierres, 0, "no debe guardar un cierre con el cajón en negativo"); assert.equal(r.open, true);
    assert.deepEqual(errors, []); await close();
  },
  "Gastos · «1.200» son mil doscientos euros, no 1,20 €": async (lib, assert) => {
    const {page, errors, close} = await lib.open({hash:"gastos"});
    const add = (form, campos) => page.evaluate(([form, campos]) => { for (const [id, v] of Object.entries(campos)) document.querySelector("#" + id).value = v; document.querySelector("#" + form).requestSubmit(); }, [form, campos]);
    const ultimo = col => page.evaluate(col => [...window.__rows.values()].filter(r => r.col === col).pop()?.data, col);
    await add("fijoForm", {fConcepto:"Alquiler del local", fImporte:"1.200"}); await page.waitForTimeout(300);
    assert.equal((await ultimo("fijos")).importe, 1200);
    await add("gastoForm", {gConcepto:"Reparar la cafetera", gImporte:"1.234,56"}); await page.waitForTimeout(300);
    assert.equal((await ultimo("gastos")).importe, 1234.56);
    // Lo de siempre sigue igual
    for (const [txt, v] of [["3,80", 3.8], ["3.80", 3.8], ["12,5", 12.5], ["45", 45], ["0,05", 0.05], ["1.5", 1.5]]){
      await add("gastoForm", {gConcepto:"Prueba " + txt, gImporte:txt}); await page.waitForTimeout(250);
      assert.equal((await ultimo("gastos")).importe, v, txt);
    }
    assert.deepEqual(errors, []); await close();
  },
};
