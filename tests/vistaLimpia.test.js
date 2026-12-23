// Ajustes → Uso y versión → «Vista limpia de la Cafetera» (por dispositivo): solo los pedidos, sin paneles ni consejos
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
    await page.$$eval("details.ajg", l => l.forEach(d => { d.open = true; }));
    await page.click("#limpiaToggle"); await page.waitForTimeout(200);
    assert.equal(await page.$eval("#limpiaToggle", b => b.getAttribute("aria-pressed")), "true");
    assert.equal(await page.evaluate(() => localStorage.getItem("limpia")), "1");
    assert.deepEqual(errors, []); await close();
  },
  "en la vista limpia sale una línea con el total de cada bebida, sin lo ya tachado": async (lib, assert) => {
    const rows = lib.seedBase(), n = Date.now(), m = rows.find(r => r.col === "menu" && r.id === "hot-latte").data;
    [["a", 2, ""], ["b", 1, "Sin azúcar"]].forEach(([id, qty, note], i) => rows.push({col:"orders", id, data:{num:i+1, customer:id, items:[{id:"hot-latte", name:m.name, qty, price:2.2, station:"barra", note}], total:2.2*qty, pay:"efectivo", status:"nuevo", createdAt:n - 6e4, day:lib.dayKey()}}));
    const {page, errors, close} = await lib.open({rows, role:"barra", width:820, init:[() => localStorage.setItem("limpia", "1"), null]});
    assert.equal((await page.textContent("#barTot")).trim(), "3 " + m.name);
    await page.click('[data-tick="a:0"]'); await page.waitForTimeout(100); assert.equal((await page.textContent("#barTot")).trim(), "1 " + m.name);
    assert.deepEqual(errors, []); await close();
  },
};
