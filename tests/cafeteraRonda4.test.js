// Cafetera y Almacén, ronda 4: anulados a medio hacer, bonos que no se preparan, y cifras de Almacén que se puedan corregir
const n = Date.now(), dato = (page, k) => page.evaluate(k => window.__rows.get(k)?.data, k);
const todos = (page, c) => page.evaluate(c => [...window.__rows.values()].filter(r => r.col === c).map(r => r.data), c);
const cambia = (page, r) => page.evaluate(r => window.supabase.createClient().from("docs").upsert(r).then(() => {}), r);
const ped = (lib, id, d = {}) => ({col:"orders", id, data:{num:7, customer:id, items:[{id:"hot-latte", name:"Hot latte", qty:1, price:2.2, station:"barra"}], total:2.2, pay:"efectivo", status:"nuevo", createdAt:n - 60e3, day:lib.dayKey(), ...d}});
const bonoIt = [{id:"bono", name:"Saldo de 20,00 €", group:"Bonos", station:"cocina", note:"", qty:1, price:20}];
const turno = {col:"turno", id:"actual", data:{open:true, openedAt:n - 36e5, fondo:150, movs:[]}};
const leche = (lib, d) => { const rows = lib.seedBase(); Object.assign(rows.find(r => r.col === "insumos" && r.id === "leche").data, {stockContado:2000, fechaConteo:n - 36e5, paquete:1000, precioPaquete:1.2, ...d}); return rows; };
const doble = async (page, s) => { await page.click(s); await page.click(s); await page.waitForTimeout(400); };
module.exports = {
  "si anulan un pedido que está en la cafetera, se avisa de quién es": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:lib.seedBase().concat([ped(lib, "Ana"), ped(lib, "Beto", {status:"listo"})]), role:"barra", width:820});
    await page.click('[data-tick="Ana:0"]'); await page.click('[data-tick="Ana:0"]');
    await cambia(page, ped(lib, "Ana", {status:"anulado"})); await page.waitForTimeout(300);
    a.match(await page.textContent(".toast"), /Anulado: #007 Ana/); a.equal(await page.$$eval("#barGrid .btk", l => l.length), 0); await page.screenshot({path:"capturas/anulado-820.png"});
    await page.evaluate(() => { document.querySelector(".toast").textContent = ""; }); await cambia(page, ped(lib, "Beto", {status:"anulado"})); await page.waitForTimeout(300);
    a.equal(await page.textContent(".toast"), "", "lo que ya estaba hecho no avisa"); a.deepEqual(errors, []); await close();
  },
  "la venta de un bono no se puede mandar a Para entregar ni a la cafetera; un pedido normal sí": async (lib, a) => {
    const rows = lib.seedBase().concat([turno, ped(lib, "Pechis", {status:"entregado", items:bonoIt, total:20, bonoVenta:"s1", bonoCarga:2000}), ped(lib, "Ana", {status:"entregado"})]);
    const {page, errors, close} = await lib.open({rows}); await page.click('#modeBar [data-mode="entregar"]'); await page.click("#doneSec summary");
    await page.click('[data-fin="Pechis"]'); a.equal(!!(await page.$('[data-undo="Pechis"]')), false); a.ok(await page.$('[data-cancel="Pechis"]'));
    await page.click('[data-fin="Ana"]'); a.ok(await page.$('[data-undo="Ana"]')); a.deepEqual(errors, []); await close();
  },
  "los bonos vendidos no salen en «Para tener listo hoy» ni como «sin receta», y no gastan existencias": async (lib, a) => {
    const prod = {bono:{name:"Saldo de 20,00 €", group:"Bonos", station:"cocina", qty:3, c:6000}, "carrot-cake":{name:"Carrot cake", group:"Repostería", station:"cocina", qty:2, c:600}};
    const rows = leche(lib).concat([{col:"cierres", id:"c1", data:{openedAt:n - 2*36e5, closedAt:n - 1000, ventas:66, pedidos:5, productos:prod, horas:{}}}]); rows.find(r => r.col === "config").data.miseHoy = true;
    const {page, errors, close} = await lib.open({rows, hash:"barra"}); const t = await page.textContent("#miseBox"); a.match(t, /Carrot cake/); a.doesNotMatch(t, /Saldo|Bono/);
    await page.evaluate(() => { location.hash = "gastos"; }); await page.waitForTimeout(200); a.match(await page.textContent("#profitKpis"), /· 2 sin receta/, "solo los 2 dulces, no los 3 bonos");
    await page.evaluate(() => { location.hash = "inventario"; }); await page.waitForTimeout(200); a.match(await page.textContent('.icard:has([data-buy="leche"])'), /quedan 2 l/);
    a.deepEqual(errors, []); await close();
  },
  "una compra mal apuntada se deshace: vuelve el stock de antes y se quita su gasto": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:leche(lib), hash:"inventario"}); const b = '[data-uncompra="leche"]', i = () => dato(page, "insumos|leche");
    a.equal(!!(await page.$(b)), false);
    await page.fill("#i-leche-b", "2"); await page.click('[data-buy="leche"]'); await page.waitForTimeout(1200); await page.fill("#i-leche-b", "30"); await page.click('[data-buy="leche"]'); await page.waitForTimeout(3000);
    a.equal((await i()).stockContado, 34000); a.equal((await todos(page, "gastos")).length, 2); await page.screenshot({path:"capturas/deshacer-compra-412.png"});
    await doble(page, b); a.equal((await i()).stockContado, 4000); a.deepEqual((await todos(page, "gastos")).map(g => g.importe), [2.4]);
    await page.waitForTimeout(1200); await doble(page, b); const x = await i(); a.deepEqual([x.stockContado, x.fechaConteo, x.compras], [2000, n - 36e5, []]); a.equal((await todos(page, "gastos")).length, 0);
    a.equal(!!(await page.$(b)), false); a.deepEqual(errors, []); await close();
  },
  "deshacer una compra sin haber contado antes lo deja sin contar; si se contó después, el conteo no cambia": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:leche(lib, {stockContado:null, fechaConteo:null}), hash:"inventario"}); const b = '[data-uncompra="leche"]';
    await page.click('[data-buy="leche"]'); await page.waitForTimeout(1200); await doble(page, b); a.equal((await dato(page, "insumos|leche")).stockContado, null);
    await page.waitForTimeout(1200); await page.click('[data-buy="leche"]'); await page.waitForTimeout(1200); await page.click('[data-insedit="leche"]'); await page.fill("#i-leche-c", "700"); await page.click('[data-count="leche"]'); await page.waitForTimeout(300);
    await doble(page, b); a.equal((await dato(page, "insumos|leche")).stockContado, 700); a.equal((await todos(page, "gastos")).length, 0); a.deepEqual(errors, []); await close();
  },
  "sin red también se deshace, y al volver no queda ni la compra ni el gasto": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:leche(lib), hash:"inventario"}); await page.context().setOffline(true);
    await page.click('[data-buy="leche"]'); await page.waitForTimeout(1200); await doble(page, '[data-uncompra="leche"]'); a.match(await page.textContent('.icard:has([data-buy="leche"])'), /quedan 2 l/);
    await page.context().setOffline(false); await page.waitForTimeout(1500);
    a.equal((await dato(page, "insumos|leche")).stockContado, 2000); a.equal((await todos(page, "gastos")).length, 0); a.deepEqual(errors, []); await close();
  },
  "la unidad de un suministro se puede corregir después de crearlo": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:leche(lib), hash:"inventario"}); await page.click('[data-insedit="leche"]');
    a.equal(await page.inputValue("#i-leche-u"), "ml"); await page.screenshot({path:"capturas/unidad-412.png"}); await page.selectOption("#i-leche-u", "g"); await page.waitForTimeout(200);
    a.equal((await dato(page, "insumos|leche")).unidad, "g"); a.match(await page.textContent(".toast"), /no se convierten/);
    await page.evaluate(() => document.activeElement.blur()); await page.waitForTimeout(200); a.match(await page.textContent('.icard:has([data-buy="leche"])'), /quedan 2 kg/); a.deepEqual(errors, []); await close();
  },
  "sin red, cargar más saldo suma a lo que ya tenía y no lo tapa": async (lib, a) => {
    const rows = lib.seedBase().concat([turno, {col:"bonos", id:"s1", data:{k:"pechis", nombre:"Pechis", saldo:true, total:0, t:n - 864e5, cargas:{m1:1000}, usos:{}}}]);
    const {page, errors, close} = await lib.open({rows}); await page.fill("#cust", "Pechis"); await page.click("#venderBono"); await page.waitForTimeout(500); await page.context().setOffline(true);
    await page.fill("#saE", "5"); await doble(page, '[data-savende="efectivo"]'); const t = async () => (await page.textContent("#fiLista")).replace(/\u00a0/g, " ");
    a.match(await t(), /Saldo: 15,00 €/); await page.context().setOffline(false); await page.waitForTimeout(1500);
    a.match(await t(), /Saldo: 15,00 €/); a.deepEqual(Object.values((await dato(page, "bonos|s1")).cargas), [1000, 500]); a.deepEqual(errors, []); await close();
  },
};
