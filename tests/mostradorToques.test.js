// Mostrador a 412 y 360 px: zonas de toque de 44 px sin pisarse, y Invitación/Descuento encendidos con marca además del color
module.exports = {
  "ticket: «Usar nº», «Quitar» y extras se tocan en 44 px de alto y cada punto es de su botón": async (lib, assert) => {
    for (const width of [412, 360]){
      const rows = lib.seedBase(); rows.push({col:"bonos", id:"b", data:{k:"ana", nombre:"Ana", total:10, precio:20, tope:2.5, t:1, usos:{}}});
      const {page, errors, close} = await lib.open({rows, width}); await page.setViewportSize({width, height:2200});
      await page.click('[data-add="iced-latte"]'); await page.click('[data-add="hot-latte"]'); await page.fill("#cust", "Ana"); await page.click("#bonoBox button"); await page.waitForTimeout(300);
      const mal = await page.evaluate(() => [...document.querySelectorAll("#useNum, #bonoBox button, #cartLines .exchips button")].filter(b => {
        const r = b.getBoundingClientRect(), x = r.left + r.width/2, c = r.top + r.height/2;
        return ![c - 21.5, c, c + 21.5].every(y => b.contains(document.elementFromPoint(x, y)));
      }).map(b => b.textContent));
      assert.deepEqual(mal, [], width + " px"); assert.deepEqual(errors, []); await close();
    }
  },
  "Invitación, Consumo propio y Descuento: encendido lleva ✓ y otro fondo, en claro y oscuro, sin salirse": async (lib, assert) => {
    for (const dark of [false, true]) for (const id of ["invBtn", "casaBtn", "dtoBtn"]){
      const {page, errors, close} = await lib.open({width:360, dark}); await page.click('[data-add="hot-latte"]');
      const est = () => page.$eval("#" + id, b => [getComputedStyle(b, "::before").display !== "none" && getComputedStyle(b, "::before").content, getComputedStyle(b).backgroundColor]);
      const off = await est(), alto = await page.$eval("#ticketSec .toggles", e => e.offsetHeight); await page.click("#" + id); await page.waitForTimeout(200); const on = await est();
      assert.equal(off[0], false); assert.match(String(on[0]), /✓/); assert.notEqual(on[1], off[1]);
      assert.deepEqual(await page.$eval("#ticketSec .toggles", e => [e.offsetHeight, [...e.children].every(b => b.scrollWidth <= b.clientWidth && b.getBoundingClientRect().right <= e.getBoundingClientRect().right + 1)]), [alto, true]);
      assert.deepEqual(errors, []); await close();
    }
  },
};
