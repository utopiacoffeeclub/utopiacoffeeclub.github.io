// La tecla «Enviar» del teclado, al escribir el nombre, solo cierra el teclado: no cobra
module.exports = {
  "Enter en el nombre no envía el pedido y cierra el teclado": async (lib, a) => {
    const {page, errors, close} = await lib.open({}); await page.click('[data-add="hot-latte"]'); await page.fill("#cust", "Ana"); await page.press("#cust", "Enter"); await page.waitForTimeout(500);
    a.equal(await page.evaluate(() => [...__rows.values()].filter(r => r.col === "orders").length), 0);
    a.notEqual(await page.evaluate(() => document.activeElement.id), "cust"); a.equal(await page.inputValue("#cust"), "Ana"); a.equal(await page.getAttribute("#cust", "enterkeyhint"), "done");
    await page.click("#sendBtn"); await page.waitForTimeout(500); a.equal(await page.evaluate(() => [...__rows.values()].filter(r => r.col === "orders").length), 1);
    a.deepEqual(errors, []); await close();
  },
};
