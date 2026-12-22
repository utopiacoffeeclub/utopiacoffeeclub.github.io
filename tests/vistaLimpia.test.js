// Ajustes → Equipo → «Cafetera: vista limpia» (por dispositivo): solo los pedidos, sin paneles ni consejos
const vis = (page, s) => page.isVisible(s);
module.exports = {
  "con la vista limpia solo quedan los pedidos y «Mostrar todo» la quita": async (lib, assert) => {
    const rows = lib.seedBase(); rows.push(...lib.orders(rows, 8));
    const {page, errors, close} = await lib.open({rows, role:"barra", width:820, init:[() => localStorage.setItem("limpia", "1"), null]});
    assert.equal(await page.$$eval("#barGrid .btk", l => l.length), 8);
    for (const s of ["#prodPanel", "#f-stock", "#goCarta"]) assert.equal(await vis(page, s), false, s + " no se ve");
    assert.equal(await vis(page, "#barGrid [data-done]"), true, "el botón Listo sigue");
    await page.click("#limpiaBtn"); await page.waitForTimeout(200);
    for (const s of ["#prodPanel", "#f-stock", "#goCarta"]) assert.equal(await vis(page, s), true, s + " vuelve");
    assert.deepEqual(errors, []); await close();
  },
  "el interruptor de Ajustes la enciende solo en este aparato": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:lib.seedBase(), hash:"equipo"});
    assert.equal(await page.$eval("#limpiaToggle", b => b.getAttribute("aria-pressed")), "false");
    await page.click("#limpiaToggle"); await page.waitForTimeout(200);
    assert.equal(await page.$eval("#limpiaToggle", b => b.getAttribute("aria-pressed")), "true");
    assert.equal(await page.evaluate(() => localStorage.getItem("limpia")), "1");
    assert.deepEqual(errors, []); await close();
  },
};
