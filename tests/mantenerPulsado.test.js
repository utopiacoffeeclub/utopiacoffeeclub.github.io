// Mostrador con la caja cerrada: mantener pulsado un producto abre sus opciones; fuera, las generales. Con la caja abierta no cambia nada
const n = Date.now();
const abierta = {col:"turno", id:"actual", data:{open:true, openedAt:n - 60e3, fondo:150, movs:[]}};
const espera = (page, t = 400) => page.waitForTimeout(t);
async function pulsa(page, sel, ms = 700, mueve = 0){
  await page.locator(sel).first().scrollIntoViewIfNeeded(); const c = await page.locator(sel).first().boundingBox(), x = c.x + Math.min(30, c.width/2), y = c.y + c.height/2;
  await page.mouse.move(x, y); await page.mouse.down(); if (mueve) await page.mouse.move(x, y + mueve); await page.waitForTimeout(ms); await page.mouse.up(); await espera(page, 200);
}
const menu = (page, id) => page.evaluate(id => window.__rows.get("menu|" + id).data, id);
const cfg = page => page.evaluate(() => [...window.__rows.values()].find(r => r.col === "config").data);
const grid = page => page.evaluate(() => [...document.querySelectorAll("#menuGrid .group-h")].map(h => [h.textContent, [...h.nextElementSibling.querySelectorAll("[data-add]")].map(b => b.dataset.add)]));
const abierto = page => page.evaluate(() => document.querySelector("#opc").open);
const vacio = page => page.evaluate(() => !document.querySelector("#menuGrid .badge"));
module.exports = {
  "producto: se abre sin añadirlo al ticket y se cambian nombre, precio, sección y agotado": async (lib, a) => {
    const {page, errors, close} = await lib.open({});
    await pulsa(page, '[data-add="hot-latte"]'); a.equal(await abierto(page), true); a.equal(await vacio(page), true, "no se añade al ticket"); await page.screenshot({path:"capturas/pulsar-producto.png"});
    await page.fill("#opN", "Latte grande"); await page.fill("#opP", "2,60"); await page.selectOption("#opS", "Chai"); await page.click("#opGuarda"); await espera(page);
    let m = await menu(page, "hot-latte"); a.deepEqual([m.name, m.price, m.seccion], ["Latte grande", 2.6, "Chai"]); a.equal(await abierto(page), false);
    a.equal((await grid(page)).find(g => g[0] === "Chai")[1].includes("hot-latte"), true);
    await pulsa(page, '[data-add="hot-latte"]'); await page.click('[data-op="agotado"]'); await espera(page); a.equal((await menu(page, "hot-latte")).disponible, false); a.equal(await page.$('[data-add="hot-latte"]'), null);
    a.deepEqual(errors, []); await close();
  },
  "producto: precio no válido no guarda; «Receta y más» lleva a su ficha en Almacén": async (lib, a) => {
    const {page, errors, close} = await lib.open({}); const antes = await menu(page, "batch");
    await pulsa(page, '[data-add="batch"]'); await page.fill("#opP", "abc"); await page.click("#opGuarda"); await espera(page, 200); a.equal(await abierto(page), true); a.deepEqual(await menu(page, "batch"), antes);
    await page.click('[data-op="receta"]'); await espera(page, 500); a.equal(await page.isVisible("#m-batch-price"), true); a.equal(await abierto(page), false);
    a.deepEqual(errors, []); await close();
  },
  "fuera de un producto: opciones generales, nuevo producto y volver a poner un agotado": async (lib, a) => {
    const rows = lib.seedBase(); rows.find(r => r.id === "batch").data.disponible = false; const {page, errors, close} = await lib.open({rows});
    await pulsa(page, "#menuGrid .group-h"); a.equal(await abierto(page), true); await page.click('[data-opon="batch"]'); await espera(page); a.equal((await menu(page, "batch")).disponible, true);
    if (!(await abierto(page))) await pulsa(page, "#menuGrid .group-h"); await page.click('[data-op="nuevo"]'); await espera(page, 500); a.equal(await page.evaluate(() => document.activeElement.id), "nName");
    a.deepEqual(errors, []); await close();
  },
  "reorganizar: se suben secciones y productos, se guarda para los dos aparatos y se puede volver a lo más vendido": async (lib, a) => {
    const {page, errors, close} = await lib.open({}); const g0 = await grid(page), sec = g0.at(-1)[0], [s1, l1] = g0.find(g => g[1].length > 1);
    await pulsa(page, "#menuGrid .group-h"); await page.click('[data-op="orden"]'); await espera(page, 150); await page.screenshot({path:"capturas/reorganizar.png"});
    for (let i = 1; i < g0.length; i++) await page.click(`[data-sube="s|${sec}"]`); await page.click(`[data-baja="p|${l1[0]}"]`); await page.click('[data-op="guardaOrden"]'); await espera(page);
    const g1 = await grid(page); a.equal(g1[0][0], sec); a.deepEqual(g1.find(g => g[0] === s1)[1].slice(0, 2), [l1[1], l1[0]]); a.equal((await cfg(page)).ordenMostrador.secs[0], sec);
    await pulsa(page, "#menuGrid .group-h"); await page.click('[data-op="orden"]'); await page.click('[data-op="ordenVentas"]'); await espera(page); a.deepEqual(await grid(page), g0);
    a.deepEqual(errors, []); await close();
  },
  "con la caja abierta, mantener pulsado añade como siempre; y con ella cerrada, un toque corto o deslizar no abre nada": async (lib, a) => {
    let {page, errors, close} = await lib.open({rows:lib.seedBase().concat([abierta])});
    await pulsa(page, '[data-add="hot-latte"]'); a.equal(await abierto(page), false); a.equal(await vacio(page), false); await pulsa(page, "#menuGrid .group-h"); a.equal(await abierto(page), false); a.deepEqual(errors, []); await close();
    ({page, errors, close} = await lib.open({})); await pulsa(page, '[data-add="hot-latte"]', 80); a.equal(await abierto(page), false); a.equal(await vacio(page), false);
    await pulsa(page, "#menuGrid .group-h", 700, 40); a.equal(await abierto(page), false); a.deepEqual(errors, []); await close();
  },
};
