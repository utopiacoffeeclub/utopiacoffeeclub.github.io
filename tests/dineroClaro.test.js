// Dinero se entiende sin saber de contabilidad: ni alarmas antes de contar, ni palabras raras, ni dos beneficios distintos sin explicar
const {H, D, datos, turno, cierre, ir} = require("./aud_dinero_base");
const txt = (page, s) => page.$eval(s, e => e.innerText.replace(/\u00a0/g, " "));
module.exports = {
  "Cierre sin contar todavía: no dice que falta dinero ni manda traerlo de casa": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, [turno(Date.now() - H)]), hash:"cierre"});
    a.doesNotMatch(await txt(page, "#v-cierre"), /Faltan/i); a.match(await txt(page, "#arqueo"), /Sin contar/i);
    await page.fill("#d-1", "7"); await page.waitForTimeout(100); a.match(await txt(page, "#arqueo"), /Faltan 10,00 €/i); a.match(await txt(page, "#cierreReparto"), /Se queda en el cajón/i); a.deepEqual(errors, []); await close();
  },
  "Saldos con la caja abierta: las piezas del cierre pasado no salen en rojo": async (lib, a) => {
    const n = Date.now(), {page, errors, close} = await lib.open({rows:datos(lib, [cierre("c1", n - 2*D, n - 2*D + H), turno(n - H)]), hash:"saldos"});
    a.equal(await page.$$eval("#salKpis .corta", l => l.length), 0); a.doesNotMatch(await txt(page, "#salKpis"), /faltan/i); a.deepEqual(errors, []); await close();
  },
  "Saldos: cada acción dice qué le pasa al dinero": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"saldos"}), vistos = new Set();
    for (const v of await page.$$eval("#salAcc option", l => l.map(o => o.value))){ await page.selectOption("#salAcc", v); const t = await txt(page, "#salExplica"); a.ok(t.length > 20, v); vistos.add(t); }
    a.equal(vistos.size, 6); a.deepEqual(errors, []); await close();
  },
  "Gastos y Datos: el beneficio de la cafetería dice que es sin la tienda, y sin «punto de equilibrio» ni «ticket medio»": async (lib, a) => {
    const n = Date.now(), {page, errors, close} = await lib.open({rows:datos(lib, [cierre("c1", n - 2*H, n - H, {ventas:50, pedidos:20}), {col:"fijos", id:"f1", data:{concepto:"Alquiler", categoria:"Alquiler", importe:100}}]), hash:"gastos"});
    a.match(await txt(page, "#profitKpis"), /sin la tienda/i); a.match(await txt(page, "#profitSugs"), /Para no perder dinero/i); a.doesNotMatch(await txt(page, "#v-gastos"), /punto de equilibrio|ticket medio/i);
    await ir(page, "datos"); a.doesNotMatch(await txt(page, "#v-datos"), /ticket medio/i); a.deepEqual(errors, []); await close();
  },
};
