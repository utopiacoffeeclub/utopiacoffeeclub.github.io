// Los dos aparatos apuntan en la caja en el mismo instante: no se pierde ninguno
const {base} = require("./dos"), H = 36e5;
const propina = p => p.evaluate(() => document.querySelector("#tipQuick [data-tip]").click());
module.exports = {
  "dos propinas a la vez, una en cada aparato: quedan las dos, y lo quitado no vuelve": async (lib, a) => {
    const n = Date.now(), filas = lib.seedBase(); filas.push({col:"turno", id:"actual", data:{open:true, openedAt:n - H, fondo:150, movs:[]}});
    const B = base(filas, 120), M = await B.abrir(lib, {hash:"caja"}), L = await B.abrir(lib, {role:"ambos", width:820, hash:"caja"});
    await Promise.all([propina(M.page), propina(L.page)]); await M.page.waitForTimeout(5000);
    a.equal((B.dato("turno|actual").propinas || []).length, 2);
    await M.page.evaluate(() => { let e = document.querySelector("#movBtn"); while (e){ if (e.tagName === "DETAILS") e.open = true; e = e.parentElement; } }); await M.page.fill("#movAmt", "3"); if (await M.page.isVisible("#movGasto")) await M.page.uncheck("#movGasto"); await M.page.click("#movBtn"); await M.page.waitForTimeout(500);
    await M.page.click("#movList [data-delmov]"); await M.page.click("#movList [data-delmov]"); await M.page.waitForTimeout(4000);
    a.equal(B.dato("turno|actual").movs.length, 0); a.equal(B.dato("turno|actual").propinas.length, 2); a.deepEqual([...M.errors, ...L.errors], []); await M.close(); await L.close();
  },
  "se cierra la caja justo después de dos apuntes a la vez: el que se pisó no se pierde en silencio": async (lib, a) => {
    const n = Date.now(), filas = lib.seedBase(); filas.push({col:"turno", id:"actual", data:{open:true, openedAt:n - H, fondo:150, movs:[]}});
    const B = base(filas, 120), M = await B.abrir(lib, {hash:"caja"}), L = await B.abrir(lib, {role:"ambos", width:820, hash:"cierre"});
    const prop = (p, i) => p.evaluate(i => document.querySelectorAll("#tipQuick [data-tip]")[i].click(), i);
    await Promise.all([prop(M.page, 0), prop(L.page, 1)]); await M.page.waitForTimeout(450);
    await L.page.evaluate(() => { document.querySelector('[data-cm="express"]').click(); const i = document.querySelector("#closeTotal"); i.value = "150,15"; i.dispatchEvent(new Event("input", {bubbles:true})); const b = document.querySelector("#closeBtn"); b.click(); b.click(); });
    await M.page.waitForTimeout(6000); const [c] = B.todos("cierres"), aviso = (await M.page.textContent("#noEnviado")) + (await L.page.textContent("#noEnviado"));
    a.ok(c, "se cierra"); a.ok(c.propinas === 0.15 || /Propina/.test(aviso), `propinas ${c.propinas}, aviso «${aviso}»`); a.ok(!(c.propinas === 0.15 && aviso), "si está todo, no avisa"); a.deepEqual([...M.errors, ...L.errors], []); await M.close(); await L.close();
  },
  "al cerrar cuenta la venta del otro aparato aunque aquí no haya llegado el aviso": async (lib, a) => {
    const n = Date.now(), filas = lib.seedBase(); filas.push({col:"turno", id:"actual", data:{open:true, openedAt:n - H, fondo:150, movs:[]}});
    const B = base(filas), M = await B.abrir(lib, {hash:"cierre"}); await M.page.evaluate(() => { window.__aviso = null; });
    await B.pon("orders", "o1", {num:1, customer:"Ana", items:[{id:"hot-latte", name:"Hot latte", qty:1, price:2.2, station:"barra"}], total:2.2, pay:"efectivo", status:"entregado", createdAt:n, day:lib.dayKey()});
    await M.page.evaluate(() => { document.querySelector('[data-cm="express"]').click(); const i = document.querySelector("#closeTotal"); i.value = "152,20"; i.dispatchEvent(new Event("input", {bubbles:true})); const b = document.querySelector("#closeBtn"); b.click(); b.click(); });
    await M.page.waitForTimeout(1200); const [c] = B.todos("cierres"); a.deepEqual([c.ventas, c.diferencia], [2.2, 0]); a.deepEqual(M.errors, []); await M.close();
  },
};
