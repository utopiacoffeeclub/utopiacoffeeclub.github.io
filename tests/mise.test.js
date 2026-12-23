// Cafetera: «Para tener listo hoy» apagado por defecto; se enciende en Ajustes → Equipo
const visible = page => page.$eval("#f-mise", e => !!e.offsetParent);
module.exports = {
  "por defecto no sale «Para tener listo hoy» en la Cafetera": async (lib, assert) => {
    const {page, errors, close} = await lib.open({hash:"barra"});
    assert.equal(await visible(page), false);
    assert.deepEqual(errors, []); await close();
  },
  "si ya estaba encendido, sale al abrir la app": async (lib, assert) => {
    const rows = lib.seedBase(); rows.forEach(r => { if (r.col === "config") r.data = {...r.data, miseHoy:true}; });
    const {page, errors, close} = await lib.open({rows, hash:"barra"});
    assert.equal(await visible(page), true);
    assert.deepEqual(errors, []); await close();
  },
  "con el interruptor de Ajustes → Equipo vuelve a salir": async (lib, assert) => {
    const {page, errors, close} = await lib.open({hash:"equipo"});
    assert.equal(await page.$eval("#miseToggle", b => b.getAttribute("aria-pressed")), "false");
    await page.$$eval("details.ajg", l => l.forEach(d => { d.open = true; }));
    await page.click("#miseToggle"); await page.waitForTimeout(300);
    assert.equal(await page.$eval("#miseToggle", b => b.getAttribute("aria-pressed")), "true");
    await page.evaluate(() => location.hash = "barra"); await page.waitForTimeout(200);
    assert.equal(await visible(page), true);
    assert.deepEqual(errors, []); await close();
  },
};
