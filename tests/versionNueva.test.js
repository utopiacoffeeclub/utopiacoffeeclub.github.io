// Al salir una versión nueva la app avisa y se recarga sola, pero nunca con un pedido a medias
const falso = () => { const l = {}; Object.defineProperty(navigator, "serviceWorker", {configurable:true, value:{controller:{}, register:() => Promise.resolve({update:() => Promise.resolve()}), addEventListener:(t, f) => { l[t] = f; }}}); window.__cambia = () => l.controllerchange(); sessionStorage.setItem("cargas", Number(sessionStorage.getItem("cargas")||0) + 1); };
module.exports = {
  "sin nada a medias se recarga; con el ticket empezado, espera": async (lib, a) => {
    const cargas = p => p.evaluate(() => Number(sessionStorage.getItem("cargas")));
    let {page, errors, close} = await lib.open({init:[falso, null]}); await page.waitForTimeout(500); const n = await cargas(page); await page.evaluate(() => __cambia()); a.match(await page.textContent(".toast"), /versión nueva/); await page.waitForTimeout(4000); a.equal(await cargas(page), n + 1); a.deepEqual(errors, []); await close();
    ({page, errors, close} = await lib.open({init:[falso, null]})); await page.waitForTimeout(500); const m = await cargas(page); await page.click('[data-add="hot-latte"]'); await page.evaluate(() => __cambia()); await page.waitForTimeout(4000); a.equal(await cargas(page), m); a.deepEqual(errors, []); await close();
  },
};
