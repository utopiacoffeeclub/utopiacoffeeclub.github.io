// Al salir una versión nueva la app avisa y se recarga sola, pero nunca con un pedido a medias
const falso = () => { const l = {}; Object.defineProperty(navigator, "serviceWorker", {configurable:true, value:{controller:{}, register:() => Promise.resolve({update:() => Promise.resolve()}), addEventListener:(t, f) => { l[t] = f; }}}); window.__cambia = () => l.controllerchange(); sessionStorage.setItem("cargas", Number(sessionStorage.getItem("cargas")||0) + 1); };
module.exports = {
  "sin nada a medias se recarga; con el ticket empezado, espera": async (lib, a) => {
    const cargas = p => p.evaluate(() => Number(sessionStorage.getItem("cargas")));
    let {page, errors, close} = await lib.open({init:[falso, null]}); await page.waitForTimeout(500); const n = await cargas(page); await page.evaluate(() => __cambia()); a.match(await page.textContent(".toast"), /versión nueva/); await page.waitForTimeout(4000); a.equal(await cargas(page), n + 1); a.deepEqual(errors, []); await close();
    ({page, errors, close} = await lib.open({init:[falso, null]})); await page.waitForTimeout(500); const m = await cargas(page); await page.click('[data-add="hot-latte"]'); await page.evaluate(() => __cambia()); await page.waitForTimeout(4000); a.equal(await cargas(page), m); a.deepEqual(errors, []); await close();
  },
  "nunca a mitad de algo: caja a medio contar, formularios escritos o un cobro abierto; al terminar, sí": async (lib, a) => {
    const rows = lib.seedBase(), n = Date.now(); rows.push({col:"turno", id:"actual", data:{open:true, openedAt:n - 36e5, fondo:150, movs:[]}}, ...lib.orders(rows, 2, {pend:i => i === 0}));
    const {page, errors, close} = await lib.open({rows, hash:"cierre"}), ocupado = () => page.evaluate(() => { document.activeElement.blur(); return utopiaApp.busy(); }), ve = async h => { await page.evaluate(h => { location.hash = h; }, h); await page.waitForTimeout(250); };
    a.equal(await ocupado(), false, "recién abierta");
    await page.fill("#d-3", "2"); a.equal(await ocupado(), true, "caja a medio contar"); await ve("pedidos"); a.equal(await ocupado(), true, "aunque se mire otra pestaña"); await ve("cierre"); await page.fill("#d-3", ""); a.equal(await ocupado(), false);
    await page.fill("#cierreNota", "Falta cambio"); a.equal(await ocupado(), true, "nota del cierre"); await page.fill("#cierreNota", ""); a.equal(await ocupado(), false);
    await ve("caja"); if (!await page.isVisible("#movAmt")) await page.evaluate(() => document.querySelector("#movAmt").closest("details").open = true);
    await page.fill("#movAmt", "3"); await page.fill("#movTxt", "Hielo"); a.equal(await ocupado(), true, "movimiento sin apuntar"); await page.click("#movBtn"); await page.waitForTimeout(500); a.equal(await ocupado(), false, "ya apuntado");
    await ve("pedidos"); await page.evaluate(() => document.querySelector("[data-who]").click()); a.equal(await ocupado(), true, "cobrando lo pendiente"); await page.evaluate(() => document.querySelector("[data-who]").click()); a.equal(await ocupado(), false);
    await ve("inventario"); await page.click('[data-insedit="leche"]'); await page.fill("#i-leche-c", "900"); a.equal(await ocupado(), true, "conteo sin guardar"); await page.click('[data-count="leche"]'); await page.waitForTimeout(400); a.equal(await ocupado(), false, "conteo guardado");
    await ve("compra"); await page.fill("#shopDays", "2"); await page.waitForTimeout(300); a.equal(await ocupado(), false, "los días se guardan solos");
    a.deepEqual(errors, []); await close();
  },
};
