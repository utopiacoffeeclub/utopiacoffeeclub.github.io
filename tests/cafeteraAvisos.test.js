// Cafetera (iPad): los pedidos con hora entran solos cuando toca, y todo lo que llega a la cafetera avisa
const it = [{id:"hot-latte", name:"Hot latte", qty:1, price:2.2, station:"barra"}];
const ped = (lib, id, data) => ({col:"orders", id, data:{num:1, customer:id, items:it, total:2.2, pay:"efectivo", status:"nuevo", createdAt:Date.now() - 60e3, day:lib.dayKey(), ...data}});
const espia = page => page.evaluate(() => { window.__avisos = 0; let antes = false; new MutationObserver(() => { const f = document.body.classList.contains("flash"); if (f && !antes) window.__avisos++; antes = f; }).observe(document.body, {attributes:true, attributeFilter:["class"]}); });
const avisos = page => page.evaluate(() => window.__avisos);
const cambia = (page, r) => page.evaluate(r => window.supabase.createClient().from("docs").upsert(r).then(() => {}), r);
module.exports = {
  "un pedido para una hora entra en «Ahora toca» y avisa cuando llega su momento, sin que cambie ningún dato": async (lib, a) => {
    const rows = lib.seedBase(); rows.push(ped(lib, "Eva", {recoger:Date.now() + 10*60e3}));
    const {page, errors, close} = await lib.open({rows, role:"barra", width:820, clock:true}); await espia(page);
    a.equal(await page.isVisible("#prodPanel"), false); a.match(await page.textContent("#barGrid .btk"), /Aún no/);
    await page.clock.fastForward(3*60e3); await page.waitForTimeout(300);
    a.equal(await page.isVisible("#prodPanel"), true); a.doesNotMatch(await page.textContent("#barGrid .btk"), /Aún no/); a.match(await page.textContent("#barGrid .btk .mins"), /ahora|hace/);
    a.equal(await avisos(page), 1); await page.clock.fastForward(60e3); await page.waitForTimeout(200); a.equal(await avisos(page), 1, "solo avisa una vez");
    a.deepEqual(errors, []); await close();
  },
  "con la Tienda abierta en el iPad, una comanda nueva suena igual y dice de quién es": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:lib.seedBase(), role:"barra", width:820}); await page.click('.tabs [data-group="tiendaB"]'); await espia(page);
    await cambia(page, ped(lib, "Leo", {})); await page.waitForTimeout(300);
    a.equal(await avisos(page), 1); a.match(await page.textContent(".toast"), /Leo/); a.deepEqual(errors, []); await close();
  },
  "un pedido que el mostrador devuelve a la cafetera también avisa": async (lib, a) => {
    const rows = lib.seedBase(); rows.push(ped(lib, "Ana", {status:"listo"}));
    const {page, errors, close} = await lib.open({rows, role:"barra", width:820}); await espia(page);
    await cambia(page, ped(lib, "Ana", {})); await page.waitForTimeout(300);
    a.equal(await avisos(page), 1); a.equal((await page.$$("#barGrid .btk")).length, 1); a.deepEqual(errors, []); await close();
  },
};
