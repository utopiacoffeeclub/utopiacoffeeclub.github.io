// Cafetera con cola: cuando una comanda se va, las demás se mueven. El toque que iba a otra no puede caer en la que ocupa su sitio
const ped = (lib, id, seg, notas = ["", ""]) => ({col:"orders", id, data:{num:1, customer:id, items:notas.map((note, i) => ({id:"hot-latte", name:i ? "Iced latte" : "Hot latte", qty:1, price:2.2, station:"barra", note})), total:4.4, pay:"efectivo", status:"nuevo", createdAt:Date.now() - seg*1e3, day:lib.dayKey()}});
const est = (page, id) => page.evaluate(id => window.__rows.get("orders|" + id).data.status, id);
const cola = lib => lib.seedBase().concat(["Ana","Beto","Cris","Dani"].map((x, i) => ped(lib, x, 200 - i)));
const punto = async (page, s) => { const b = await page.locator(s).boundingBox(); return [b.x + 40, b.y + b.height/2]; };
module.exports = {
  "un doble toque en «Listo» no da por lista también la siguiente": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:cola(lib), role:"barra", width:820});
    const p = await punto(page, '[data-done="Ana"]'); await page.mouse.click(...p); await page.waitForFunction(() => document.querySelectorAll("#barGrid .btk").length === 3); await page.mouse.click(...await punto(page, '[data-done="Beto"]')); await page.waitForTimeout(400);
    a.equal(await est(page, "Ana"), "listo"); a.equal(await est(page, "Beto"), "nuevo"); a.match(await page.textContent("#deshaz"), /Ana/);
    await page.click('[data-done="Beto"]'); await page.waitForTimeout(300); a.equal(await est(page, "Beto"), "listo", "pasado el momento, funciona normal"); a.deepEqual(errors, []); await close();
  },
  "si una comanda se va sola justo al tocar otra, no se tacha la bebida de quien ocupa su sitio": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:cola(lib), role:"barra", width:820});
    const p = await punto(page, '[data-tick="Beto:0"]');
    await page.evaluate(() => window.supabase.createClient().from("docs").upsert({...window.__rows.get("orders|Ana"), data:{...window.__rows.get("orders|Ana").data, status:"anulado"}}).then(() => {}));
    await page.waitForFunction(() => document.querySelectorAll("#barGrid .btk").length === 3); await page.mouse.click(...p); await page.waitForTimeout(100);
    a.equal(await page.$$eval("#barGrid .bitem.done", l => l.length), 0); a.match(await page.textContent(".toast"), /toca otra vez/i);
    await page.waitForTimeout(400); await page.click('[data-tick="Beto:0"]'); a.equal(await page.$$eval("#barGrid .bitem.done", l => l.length), 1); a.deepEqual(errors, []); await close();
  },
  "«Listo» con algo sin tachar dice qué faltaba, con su nota; si no se tacha nada, no": async (lib, a) => {
    const rows = lib.seedBase().concat([ped(lib, "Ana", 200, ["", "sin azúcar"]), ped(lib, "Beto", 100)]);
    const {page, errors, close} = await lib.open({rows, role:"barra", width:820});
    await page.click('[data-tick="Ana:0"]'); await page.click('[data-done="Ana"]'); await page.waitForTimeout(500);
    a.match(await page.textContent("#deshaz"), /Sin tachar: Iced latte \(sin azúcar\)/);
    await page.click('[data-done="Beto"]'); await page.waitForTimeout(200); a.doesNotMatch(await page.textContent("#deshaz"), /Sin tachar/); a.deepEqual(errors, []); await close();
  },
};
