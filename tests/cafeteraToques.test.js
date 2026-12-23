// Cafetera con cola: ningún toque se pierde ni se queda sin arreglo
const ped = (lib, id, data = {}) => ({col:"orders", id, data:{num:1, customer:id, items:[{id:"hot-latte", name:"Hot latte", qty:1, price:2.2, station:"barra"}, {id:"iced-latte", name:"Iced latte", qty:1, price:2.2, station:"barra"}], total:4.4, pay:"efectivo", status:"nuevo", createdAt:Date.now() - 60e3, day:lib.dayKey(), ...data}});
const cambia = (page, r) => page.evaluate(r => window.supabase.createClient().from("docs").upsert(r).then(() => {}), r);
const est = (page, id) => page.evaluate(id => window.__rows.get("orders|" + id).data.status, id);
const hecho = page => page.$eval('[data-tick="Ana:0"]', b => b.classList.contains("done"));
module.exports = {
  "si «Listo» se toca sin querer, «Deshacer» lo devuelve con lo que ya estaba tachado": async (lib, a) => {
    const rows = lib.seedBase(); rows.push(ped(lib, "Ana"));
    const {page, errors, close} = await lib.open({rows, role:"barra", width:820});
    await page.click('[data-tick="Ana:0"]'); await page.click('[data-done="Ana"]'); await page.waitForTimeout(300); a.equal(await est(page, "Ana"), "listo");
    a.match(await page.textContent("#deshaz"), /Ana/); await page.click("#deshaz button"); await page.waitForTimeout(300);
    a.equal(await est(page, "Ana"), "nuevo"); a.equal(await hecho(page), true); a.equal(await page.isVisible("#deshaz"), false); a.deepEqual(errors, []); await close();
  },
  "si el mostrador ya lo ha entregado, «Deshacer» no lo resucita": async (lib, a) => {
    const rows = lib.seedBase(); rows.push(ped(lib, "Ana"));
    const {page, errors, close} = await lib.open({rows, role:"barra", width:820});
    await page.click('[data-done="Ana"]'); await page.waitForTimeout(300); await cambia(page, ped(lib, "Ana", {status:"entregado", deliveredAt:Date.now()})); await page.waitForTimeout(300);
    if (await page.isVisible("#deshaz button")) await page.click("#deshaz button"); await page.waitForTimeout(300); a.equal(await est(page, "Ana"), "entregado"); a.deepEqual(errors, []); await close();
  },
  "si entra otra comanda justo con el dedo puesto, el toque cuenta": async (lib, a) => {
    const rows = lib.seedBase(); rows.push(ped(lib, "Ana"));
    const {page, errors, close} = await lib.open({rows, role:"barra", width:820});
    const b = await (await page.$('[data-tick="Ana:0"]')).boundingBox(); await page.mouse.move(b.x + 40, b.y + 20); await page.mouse.down();
    await cambia(page, ped(lib, "Leo", {num:2, createdAt:Date.now()})); await page.waitForTimeout(300); await page.mouse.up(); await page.waitForTimeout(100);
    a.equal((await page.$$("#barGrid .btk")).length, 2); a.equal(await hecho(page), true); a.deepEqual(errors, []); await close();
  },
  "lo tachado sigue tachado si el iPad recarga la app": async (lib, a) => {
    const rows = lib.seedBase(); rows.push(ped(lib, "Ana"));
    const {page, errors, close} = await lib.open({rows, role:"barra", width:820});
    await page.click('[data-tick="Ana:0"]'); await page.reload(); await page.waitForTimeout(1000); a.equal(await hecho(page), true);
    await page.click('[data-tick="Ana:0"]'); await page.reload(); await page.waitForTimeout(1000); a.equal(await hecho(page), false); a.deepEqual(errors, []); await close();
  },
  "las tarjetas que se conservan siguen poniendo al día sus minutos y su orden": async (lib, a) => {
    const rows = lib.seedBase(); rows.push(ped(lib, "Ana"), ped(lib, "Leo", {createdAt:Date.now() - 30e3}));
    const {page, errors, close} = await lib.open({rows, role:"barra", width:820, clock:true});
    await page.clock.fastForward(5*60e3); await cambia(page, ped(lib, "Eva", {createdAt:Date.now() - 5*60e3})); await page.waitForTimeout(300);
    a.deepEqual(await page.$$eval("#barGrid .name", l => l.map(x => x.textContent)), ["Eva", "Ana", "Leo"]);
    a.equal(await page.$$eval("#barGrid .btk.late", l => l.length), 3); a.match(await page.textContent('#barGrid .btk:nth-child(2) .mins'), /hace 6 min/); a.deepEqual(errors, []); await close();
  },
};
