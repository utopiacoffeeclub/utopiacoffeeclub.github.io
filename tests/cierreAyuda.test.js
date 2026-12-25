// Cierre: el fondo inicial se puede corregir con la caja abierta, y si falta o sobra mucho dice qué repasar
const {H, datos, cierre, turno, todos, dos, abre, sal} = require("./aud_dinero_base");
const n = Date.now(), txt = s => s.replace(/\u00a0/g, " ").replace(/\s+/g, " ");
const ped = (id, num, quien, total, t, pay = "efectivo") => ({col:"orders", id, data:{num, customer:quien, items:[{id:"hot-latte", name:"Hot latte", qty:1, price:total, station:"barra"}], total, status:"entregado", pay, createdAt:t, day:"x"}});
const movs = [{mid:"a", t:n - 3*H, tipo:"entrada", importe:86, concepto:"Tienda Puchero nº 016: Silvia", tienda:true, tiendaId:"t1"}, {mid:"b", t:n - 2*H, tipo:"salida", importe:36, concepto:"Leche", gastoId:"g1"}];
const cuenta = async (page, v) => { await page.click('[data-cm="express"]'); await page.fill("#closeTotal", v); await page.waitForTimeout(100); };
module.exports = {
  "el fondo inicial mal puesto se corrige con la caja abierta y no toca ventas ni apuntes": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, [turno(n - 4*H, {movs}), ped("o1", 1, "Ana", 4, n - H)]), hash:"caja"});
    a.match(txt(await page.textContent("#cashStats")), /204,00 € ?debe haber/);
    await page.click("#fondoFix summary"); await page.click("#fondoForm button"); await page.waitForTimeout(100); a.equal((await todos(page, "turno"))[0].fondo, 150, "vacío no guarda");
    await page.fill("#fondoReal", "64"); await page.screenshot({path:"capturas/fondo-corregir.png", fullPage:true}); await page.click("#fondoForm button"); await page.waitForTimeout(500);
    const t = (await todos(page, "turno"))[0]; a.equal(t.fondo, 64); a.equal(t.movs.length, 2); a.equal(t.openedAt, n - 4*H); a.equal(t.open, true);
    a.match(txt(await page.textContent("#cashStats")), /118,00 € ?debe haber/); a.equal((await sal(page)).cajon, 11800);
    a.deepEqual(errors, []); await close();
  },
  "si faltan 86 € dice qué cobro coincide, las salidas y el fondo; si cuadra o falta poco, nada": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, [turno(n - 4*H, {movs}), ped("o1", 1, "Ana", 4, n - H), ped("o2", 2, "Marcos", 86, n - H, "bizum"), {col:"gastos", id:"g2", data:{concepto:"Hielo", importe:12, desde:"casa", origen:"manual", fecha:lib.dayKey(), t:n - H}}]), hash:"cierre"});
    a.equal(await page.isVisible("#cierrePistas"), false, "sin contar no dice nada");
    await cuenta(page, "118"); a.match(txt(await page.textContent("#cierrePistas summary")), /Faltan 86,00 €/); await page.click("#cierrePistas summary");
    let t = txt(await page.textContent("#cierrePistas")); a.match(t, /Falta justo lo de Tienda Puchero nº 016: Silvia \(86,00 €\)/); a.match(t, /Leche \(36,00 €\)/); a.match(t, /empezó con 150,00 €/); a.doesNotMatch(t, /Marcos/); a.match(t, /pagados de casa: Hielo \(12,00 €\)/);
    await page.locator("#cierreP2").screenshot({path:"capturas/cierre-pistas.png"});
    await page.fill("#closeTotal", "150"); await page.waitForTimeout(100); t = txt(await page.textContent("#cierrePistas")); a.match(t, /más grandes en efectivo: .*Silvia.*Ana #001/); a.equal(await page.$eval("#cierrePistas", e => e.open), true);
    await page.fill("#closeTotal", "240"); await page.waitForTimeout(100); a.match(txt(await page.textContent("#cierrePistas")), /Sobra justo lo de Leche/);
    for (const v of ["204", "202"]){ await page.fill("#closeTotal", v); await page.waitForTimeout(100); a.equal(await page.isVisible("#cierrePistas"), false); }
    a.deepEqual(errors, []); await close();
  },
  "un cierre ya guardado con descuadre también dice qué repasar, al corregirlo": async (lib, a) => {
    const c = cierre("c1", n - 30*H, n - 25*H, {esperado:204, contado:118, diferencia:-86, aCasa:0, queda:{}, desglose:null, movs}), ok = cierre("c2", n - 50*H, n - 45*H);
    const {page, errors, close} = await lib.open({rows:datos(lib, [c, ok, ped("o1", 1, "Ana", 4, n - 26*H), ped("o9", 9, "Hoy", 86, n - H)]), hash:"caja"});
    await abre(page, "c1"); await page.click("#corPistas summary"); const t = txt(await page.textContent("#corPistas")); a.match(t, /Falta justo lo de Tienda/); a.doesNotMatch(t, /Hoy/); a.doesNotMatch(t, /se corrige en Caja/);
    await page.locator("#corEditor").screenshot({path:"capturas/corregir-pistas.png"});
    await abre(page, "c2"); a.equal(await page.$("#corPistas"), null);
    a.deepEqual(errors, []); await close();
  },
};
