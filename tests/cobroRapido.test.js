// Barra de abajo del Mostrador: cobrar en efectivo a un toque (justo o con un billete); el segundo toque confirma
const datos = lib => { const rows = lib.seedBase(); rows.push({col:"turno", id:"actual", data:{open:true, openedAt:Date.now() - 60e3, fondo:150, movs:[]}}); return rows; };
const pedido = page => page.evaluate(() => { const r = [...window.__rows.values()].filter(r => r.col === "orders"); return r.length === 1 ? r[0].data : r.length; });
const txt = s => s.replace(/\u00a0/g, " ").trim();
module.exports = {
  "tocar 5 € enseña las vueltas y el segundo toque cobra y envía, sin escribir nombre": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib)});
    await page.click('[data-add="hot-latte"]'); await page.waitForTimeout(150);
    await page.click('#rapido [data-rap="500"]'); await page.waitForTimeout(150);
    assert.match(txt(await page.textContent('#rapido [data-rap="500"]')), /vueltas 2,80 €/i);
    assert.equal(await pedido(page), 0, "con un toque no se cobra");
    await page.click('#rapido [data-rap="500"]'); await page.waitForTimeout(600);
    const o = await pedido(page);
    assert.equal(o.pay, "efectivo"); assert.equal(o.received, 5); assert.equal(o.change, 2.8); assert.equal(o.customer, "Nº 1");
    assert.equal(await page.isVisible("#cartBar"), false);
    assert.deepEqual(errors, []); await close();
  },
  "Justo cobra el importe exacto y respeta el nombre escrito": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib)});
    await page.click('[data-add="hot-latte"]'); await page.fill("#cust", "Pablo"); await page.waitForTimeout(150);
    await page.click('#rapido [data-rap="exact"]'); await page.click('#rapido [data-rap="exact"]'); await page.waitForTimeout(600);
    const o = await pedido(page);
    assert.equal(o.customer, "Pablo"); assert.equal(o.change, 0); assert.equal(o.received, o.total);
    assert.deepEqual(errors, []); await close();
  },
  "si se añade algo entre los dos toques, hay que volver a confirmar": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib)});
    await page.click('[data-add="hot-latte"]'); await page.click('#rapido [data-rap="1000"]');
    await page.click('[data-add="hot-latte"]'); await page.waitForTimeout(150);
    await page.click('#rapido [data-rap="1000"]'); await page.waitForTimeout(400);
    assert.equal(await pedido(page), 0);
    assert.match(txt(await page.textContent('#rapido [data-rap="1000"]')), /vueltas 5,60 €/i);
    assert.deepEqual(errors, []); await close();
  },
};
