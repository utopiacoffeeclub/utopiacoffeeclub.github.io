// Mantener pulsado: desactivar productos, uno a uno o varios seguidos desde la lista general
const espera = (page, t = 300) => page.waitForTimeout(t);
async function pulsa(page, sel){ const c = await page.locator(sel).first().boundingBox(); await page.mouse.move(c.x + 20, c.y + c.height/2); await page.mouse.down(); await page.waitForTimeout(700); await page.mouse.up(); await espera(page, 200); }
const disp = (page, id) => page.evaluate(id => window.__rows.get("menu|" + id).data.disponible, id);
module.exports = {
  "desde fuera de un producto: la lista desactiva y activa varios sin cerrarse ni moverse de sitio": async (lib, a) => {
    const {page, errors, close} = await lib.open({});
    await pulsa(page, "#menuGrid .group-h"); await page.click('[data-op="activos"]'); await espera(page, 150);
    const orden = () => page.evaluate(() => [...document.querySelectorAll("#opc [data-opsw]")].map(b => b.dataset.opsw)), antes = await orden(); a.equal(antes.length, await page.evaluate(() => [...window.__rows.values()].filter(r => r.col === "menu").length));
    await page.click('[data-opsw="batch"]'); await espera(page); await page.click('[data-opsw="hot-latte"]'); await espera(page); await page.screenshot({path:"capturas/desactivar.png"});
    a.deepEqual([await disp(page, "batch"), await disp(page, "hot-latte")], [false, false]); a.equal(await page.getAttribute('[data-opsw="batch"]', "aria-pressed"), "false"); a.deepEqual(await orden(), antes);
    await page.click('[data-opsw="batch"]'); await espera(page); a.equal(await disp(page, "batch"), true);
    await page.click('#opc [data-op="cierra"]'); await espera(page, 150); a.equal(await page.$('#menuGrid [data-add="hot-latte"]'), null); a.equal(!!(await page.$('#menuGrid [data-add="batch"]')), true);
    a.deepEqual(errors, []); await close();
  },
  "sobre un producto, el botón dice «Desactivar»": async (lib, a) => {
    const {page, errors, close} = await lib.open({}); await pulsa(page, '[data-add="hot-latte"]');
    a.match(await page.textContent('[data-op="agotado"]'), /^Desactivar/); await page.click('[data-op="agotado"]'); await espera(page); a.equal(await disp(page, "hot-latte"), false); a.deepEqual(errors, []); await close();
  },
};
