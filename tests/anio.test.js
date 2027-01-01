// Panel 2027: la cima (inversión recuperada), objetos, ganancias y metas propias
const n = Date.now(), D = 864e5;
const METAS = {inv:2000, rec:900, recT:n - D, colchon:500, bebidas:100, cafe:400, tienda:200};
function filas(lib, {metas = METAS, casa = 600, extra = []} = {}){
  const rows = lib.seedBase(), c = rows.find(r => r.col === "config").data;
  Object.assign(c, {fondoHabitual:150, dinero:{inicio:n - 9*D, banco:50, bancoDesde:n - 5*D}, cajaFuerte:{saldo:casa, desde:n - 8*D}}); if (metas) c.metas = metas;
  const m = new Date(); m.setDate(1); m.setHours(12,0,0,0); const t0 = Math.min(m.getTime(), n - 1000), cierre = (id, t, v, q) => ({col:"cierres", id, data:{openedAt:t - 36e5, closedAt:t, fondo:150, contado:150, aCasa:0, ventas:v, pedidos:q, ventasBizum:0, ventasDebe:0, movs:[], horas:{}, productos:{"hot-latte":{name:"Latte", group:"Cafés", station:"barra", qty:q, c:v*100}, gal:{name:"Galleta", group:"Repostería", station:"cocina", qty:9, c:0}}}});
  const p = new Date(m); p.setMonth(p.getMonth() - 1);
  rows.push(cierre("a1", t0, 100, 40), cierre("a0", p.getTime(), 220, 90)); return rows.concat(extra);
}
const benef = (id, importe, concepto, t = n - 6e4) => ({col:"fuerte", id, data:{t, tipo:"beneficio", de:"casa", a:"fuera", importe, concepto}});
const txt = async (page, s) => (await page.textContent(s)).replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
const fin = page => page.waitForTimeout(2100);
module.exports = {
  "la cima: lo recuperado antes más lo que sacáis «para la inversión», no otros beneficios": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:filas(lib, {extra:[benef("b1", 100, "Recuperar inversión"), benef("b2", 40, "Cena"), benef("b3", 70, "Recuperar inversión", n - 3*D)]}), hash:"anio"}); await fin(page);
    a.equal(await page.evaluate(() => scrollY), 0, "se abre arriba del todo"); a.match(await txt(page, "#cimaPct"), /^50\s?%$/); const t = await txt(page, "#cima"); a.match(t, /1\.?000,00 € de 2\.?000,00 €/); a.match(t, /faltan 1\.?000,00 €/i);
    const y = await page.evaluate(() => Number(document.querySelector("#cimaYo").getAttribute("transform").match(/,([\d.]+)/)[1])); a.ok(y > 60 && y < 260, "va por la mitad: " + y);
    await page.screenshot({path:"capturas/anio-1.png"}); await page.screenshot({path:"capturas/anio-todo.png", fullPage:true});
    a.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true); a.deepEqual(errors, []); await close();
  },
  "objetos del mes: bebidas sin repostería, y tocarlos responde": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:filas(lib), hash:"anio"}); await fin(page);
    a.match(await txt(page, '[data-obj="bebidas"]'), /40\s?de 100/); a.match(await txt(page, '[data-obj="cafe"]'), /100,00 €.*400/);
    a.equal(await page.$eval('[data-obj="bebidas"]', e => e.style.getPropertyValue("--p")), "0.4");
    await page.click('[data-obj="bebidas"]'); a.equal(await page.$eval('[data-obj="bebidas"]', e => e.classList.contains("toca")), true); a.deepEqual(errors, []); await close();
  },
  "cuánto se puede sacar: solo lo que pasa del colchón, y el botón lleva a Saldos sin apuntar nada": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:filas(lib), hash:"anio"}); await fin(page);
    a.match(await txt(page, "#cimaSacar"), /300,00 €/);   // 150 + 600 + 50 − 500
    await page.click("#cimaIr"); await page.waitForTimeout(400); a.equal(await page.inputValue("#salAcc"), "beneficio"); a.equal(await page.inputValue("#salTxt"), "Recuperar inversión"); a.equal(await page.inputValue("#salAmt"), "300");
    a.equal(await page.evaluate(() => [...window.__rows.values()].filter(r => r.col === "fuerte").length), 0); a.deepEqual(errors, []); await close();
    const b = await lib.open({rows:filas(lib, {casa:100}), hash:"anio"}); await fin(b.page); a.match(await txt(b.page, "#cimaSacar"), /200,00 €.*500/); a.equal(await b.page.$("#cimaIr"), null); await b.close();
  },
  "sin metas invita a ponerlas; se guardan y la cima sube": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:filas(lib, {metas:null}), hash:"anio"}); await fin(page); a.match(await txt(page, "#cima"), /Pon vuestra meta/);
    await page.click("#metasAbrir"); await page.fill("#mt-inv", "1000"); await page.fill("#mt-rec", "250"); await page.fill("#mt-bebidas", "80"); await page.click("#metasGuardar"); await fin(page);
    a.match(await txt(page, "#cimaPct"), /^25\s?%$/); const m = await page.evaluate(() => window.__rows.get("config|app").data); a.deepEqual([m.metas.inv, m.metas.rec, m.metas.bebidas, m.metas.colchon], [1000, 250, 80, 500]); a.ok(m.metas.recT > 0); a.equal(m.fondoHabitual, 150); a.deepEqual(errors, []); await close();
  },
  "ganancias: una barra por mes con el mismo dato que Gastos, y al tocar da el detalle": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:filas(lib), hash:"anio"}); await fin(page); a.equal((await page.$$("#gana [data-mes]")).length, 2);
    await page.click('#gana [data-mes="-1"]'); a.match(await txt(page, "#ganaTxt"), /220,00 €/); const t = await txt(page, "#ganaTxt"); await page.click('#subNav [data-page="gastos"]'); await page.click("#mPrev"); await page.waitForTimeout(300); a.ok(t.includes(await txt(page, '#mesTabla [data-r="limpio"] td')), t); a.deepEqual(errors, []); await close();
  },
  "en un móvil estrecho y en oscuro cabe todo, y sin movimiento si el aparato lo pide": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:filas(lib), hash:"saldos", width:360, dark:true}); await page.emulateMedia({reducedMotion:"reduce", colorScheme:"dark"}); await page.click('#subNav [data-page="anio"]'); await page.waitForTimeout(150);
    a.match(await txt(page, "#cimaPct"), /^45/); a.deepEqual(await page.$$eval("#panelAnio > *", l => l.filter(e => e.getBoundingClientRect().right > innerWidth - 15).map(e => e.id)), [], "nada se sale del panel"); a.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true); a.deepEqual(await page.$$eval("#panelAnio button", l => l.filter(b => b.offsetHeight < 44).length), 0);
    await page.click("#metasAbrir"); await page.screenshot({path:"capturas/anio-metas.png"}); a.deepEqual(errors, []); await close();
  },
  "el menú sigue al dedo y vuelve al apartado abierto": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:filas(lib), hash:"gastos", width:820}); await page.waitForTimeout(500);
    const pos = () => page.evaluate(() => { const g = document.querySelector("#subNav .gota").getBoundingClientRect(); return [...document.querySelectorAll("#subNav [data-page]:not([hidden])")].filter(b => Math.abs(b.getBoundingClientRect().left - g.left) < 3).map(b => b.dataset.page)[0]; });
    a.equal(await pos(), "gastos"); await page.hover('#subNav [data-page="saldos"]'); await page.waitForTimeout(500); a.equal(await pos(), "saldos"); await page.mouse.move(400, 700); await page.waitForTimeout(500); a.equal(await pos(), "gastos");
    await page.click('#subNav [data-page="anio"]'); await page.waitForTimeout(600); a.equal(await pos(), "anio"); await fin(page); await page.screenshot({path:"capturas/anio-ipad.png", fullPage:true}); a.deepEqual(errors, []); await close();
  },
  "campamentos: se ven en la montaña, dice cuál es el próximo y lo celebra una sola vez al llegar": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:filas(lib), hash:"anio"}); await fin(page);   // 900 de 2000: 45 %
    a.deepEqual(await page.$$eval("#cima .campo", l => l.map(g => [g.textContent.trim(), g.classList.contains("ya")])), [["25", true], ["50", false], ["75", false]]);
    a.match(await txt(page, "#cimaSacar .prox"), /Próximo campamento, el 50\s?%: a 100,00 €/); a.equal(await page.$(".fiesta"), null, "los que ya estaban no se celebran");
    const sube = (id, importe) => page.evaluate(([id, importe]) => window.supabase.createClient().from("docs").upsert({col:"fuerte", id, data:{t:Date.now(), tipo:"beneficio", de:"casa", a:"fuera", importe, concepto:"Recuperar inversión"}}), [id, importe]);
    await sube("b9", 120); await page.waitForSelector(".fiesta", {state:"attached", timeout:4000}); await page.waitForTimeout(900); await page.screenshot({path:"capturas/anio-fiesta.png"}); await page.waitForTimeout(5000); a.equal(await page.$(".fiesta"), null);
    a.match(await txt(page, "#cimaSacar .prox"), /el 75\s?%: a 480,00 €/); await page.click('#subNav [data-page="gastos"]'); await page.click('#subNav [data-page="anio"]'); await page.waitForTimeout(2300); a.equal(await page.$(".fiesta"), null, "solo una vez"); a.deepEqual(errors, []); await close();
  },
  "récords: mejor día, más bebidas en un día y la bebida estrella, sin contar repostería": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:filas(lib), hash:"anio"}); await fin(page); const t = await txt(page, "#records");
    a.match(t, /Vuestro mejor día.*220,00 €/); a.match(t, /Más bebidas en un día.*90/); a.match(t, /La más pedida.*Latte/); a.match(t, /130/); a.doesNotMatch(t, /Galleta/); await page.$eval("#records", e => e.scrollIntoView()); await page.waitForTimeout(300); await page.screenshot({path:"capturas/anio-records.png"}); a.deepEqual(errors, []); await close();
    const v = await lib.open({hash:"anio"}); await fin(v.page); a.equal(await v.page.isVisible("#records"), false, "sin ventas no sale"); await v.close();
  },
  "al cerrar la caja sale cómo ha ido el día, con su puesto, y lleva al panel": async (lib, a) => {
    const c = (id, t, v) => ({col:"cierres", id, data:{openedAt:t, closedAt:t, fondo:150, contado:150, aCasa:0, ventas:v, pedidos:12, ventasBizum:0, ventasDebe:0, movs:[], horas:{}, productos:{}}});
    const rows = lib.seedBase(); Object.assign(rows.find(r => r.col === "config").data, {dinero:{inicio:n - 30*D, banco:0}}); rows.push(c("d1", n - 9*D, 90), c("d2", n - 7*D, 60), c("d3", Date.now() - 1000, 80));
    const {page, errors, close} = await lib.open({rows, hash:"cierre"}); const t = await txt(page, "#cierreCerrada .dia"); a.match(t, /80,00 €/); a.match(t, /12 pedidos/); a.match(t, /2\.º mejor día de 3/); await page.screenshot({path:"capturas/cierre-dia.png"});
    await page.click("#cierreCerrada .dia [data-cgo]"); await page.waitForTimeout(300); a.equal(await page.isVisible("#panelAnio"), true); a.deepEqual(errors, []); await close();
    const v = await lib.open({rows:rows.filter(r => r.id !== "d3"), hash:"cierre"}); a.equal(await v.page.$("#cierreCerrada .dia"), null, "otro día no sale"); await v.close();
  },
};
