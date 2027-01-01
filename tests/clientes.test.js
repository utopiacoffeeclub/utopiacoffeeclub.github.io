// Ficha de cliente, bono de cafés y resumen del día por WhatsApp
const n = Date.now(), H = 36e5, D = 24*H;
const datos = (lib, extra = []) => { const rows = lib.seedBase(); Object.assign(rows.find(r => r.col === "config").data, {dinero:{inicio:n - 10*H, banco:100}, cajaFuerte:{saldo:0, desde:n - 10*H}});
  rows.push({col:"turno", id:"actual", data:{open:true, openedAt:n - 60e3, fondo:150, movs:[]}}, ...extra); return rows; };
const todos = (page, c) => page.evaluate(c => [...window.__rows.values()].filter(r => r.col === c).map(r => ({id:r.id, ...r.data})), c);
const txt = s => s.replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
const ficha = async (page, q) => { await page.evaluate(() => { location.hash = "clientes"; document.querySelector("#f-clientes").open = true; }); await page.fill("#fiBusca", q); await page.waitForTimeout(200); await page.click("#fiLista [data-ficha]"); await page.waitForTimeout(200); };
const bono = (d = {}) => ({col:"bonos", id:"b1", data:{k:"ana", nombre:"Ana", total:10, precio:20, tope:2.5, t:n - 5*D, usos:{x:8}, ...d}});
module.exports = {
  "la ficha dice cuánto viene, qué gasta por fechas, qué toma y qué debe": async (lib, a) => {
    const cierre = (id, dias, mins) => ({col:"cierres", id, data:{openedAt:n - dias*D, closedAt:n - dias*D + 3*H, ventas:10, pedidos:2, contado:150, mins, productos:{}}});
    const {page, errors, close} = await lib.open({rows:datos(lib, [cierre("c1", 5, [[600, 440, "ana"], [610, 220, "luis"]]), cierre("c2", 50, [[600, 300, "ana"]]),
      {col:"clientes", id:"ana", data:{nombre:"Ana", veces:3, t:n - 5*D, ultimo:[{id:"hot-latte", name:"Hot latte", qty:2, note:""}], toma:{"hot-latte":5, "batch":1}}},
      {col:"deudas", id:"d1", data:{nombre:"Ana", importe:4, concepto:"Matcha", t:n - 5*D, pagado:false}}]), hash:"caja"});
    await ficha(page, "ana"); await page.click('[data-fiper="30"]'); await page.waitForTimeout(100); let t = txt(await page.textContent("#fiLista"));
    a.match(t, /1 visita/); a.match(t, /4,40 €/); a.match(t, /Debe 4,00 €/); a.match(t, /Hot latte/);
    await page.click('[data-fiper="0"]'); await page.waitForTimeout(100); t = txt(await page.textContent("#fiLista")); a.match(t, /2 visitas/); a.match(t, /7,40 €/);
    a.deepEqual(errors, []); await close();
  },
  "vender un bono entra en la caja de hoy y queda en la ficha": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"caja"}); await ficha(page, "Ana"); await page.click("#f-bonoNuevo summary");
    await page.fill("#boN", "10"); await page.fill("#boP", "20"); await page.fill("#boT", "2,50"); await page.click('[data-bovende="efectivo"]'); await page.click('[data-bovende="efectivo"]'); await page.waitForTimeout(500);
    const [b] = await todos(page, "bonos"), [o] = await todos(page, "orders"); a.deepEqual([b.k, b.total, b.precio, b.tope], ["ana", 10, 20, 2.5]); a.deepEqual([o.total, o.pay, o.status, o.bonoVenta], [20, "efectivo", "entregado", b.id]);
    a.equal(await page.evaluate(() => __dinero.saldos().cajon), 17000); a.match(txt(await page.textContent("#fiLista")), /quedan 10 de 10/); a.deepEqual(errors, []); await close();
  },
  "pagar con el bono descuenta las que quedan y el resto se cobra; anular las devuelve": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, [bono()])});
    for (let i = 0; i < 3; i++) await page.click('[data-add="hot-latte"]'); await page.fill("#cust", "Ana"); await page.waitForTimeout(150);
    a.match(txt(await page.textContent("#bonoBox")), /quedan 2/); await page.click("#bonoBox button"); await page.waitForTimeout(100);
    a.equal(txt(await page.textContent("#cartTotal")), "6,60 € 2,20 €"); await page.click("#sendBtn"); await page.waitForTimeout(500);
    let [o] = await todos(page, "orders"), [b] = await todos(page, "bonos"); a.equal(o.total, 2.2); a.equal(o.items.reduce((s, i) => s + i.qty, 0), 3); a.deepEqual(b.usos, {x:8, [o.id]:2});
    await page.click("#cust"); await page.fill("#cust", "Ana"); a.equal(await page.isVisible("#bonoBox button"), false);
    await page.fill("#cust", ""); await page.click('#modeBar [data-mode="entregar"]'); await page.click(`#pendList [data-cancel]`).catch(() => {}); await page.click(`#pendList [data-cancel]`).catch(() => {}); await page.waitForTimeout(500);
    [o] = await todos(page, "orders"); [b] = await todos(page, "bonos"); a.equal(o.status, "anulado"); a.equal(b.usos[o.id], 0); a.deepEqual(errors, []); await close();
  },
  "el bono cubre hasta su tope: una bebida más cara y los extras pagan la diferencia": async (lib, a) => {
    const rows = datos(lib, [bono({tope:2})]); rows.find(r => r.col === "config").data.extras = [{id:"avena", n:"Avena", p:0.4}];
    const {page, errors, close} = await lib.open({rows}); await page.click('[data-add="hot-latte"]'); await page.click('[data-ex="avena"]'); await page.fill("#cust", "Ana"); await page.waitForTimeout(100); await page.click("#bonoBox button"); await page.waitForTimeout(100);
    a.equal(txt(await page.textContent("#cartTotal")), "2,60 € 0,60 €"); a.deepEqual(errors, []); await close();
  },
  "sin red también se gasta el bono, una sola vez": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, [bono()])}); await page.context().setOffline(true);
    await page.click('[data-add="hot-latte"]'); await page.fill("#cust", "Ana"); await page.waitForTimeout(100); await page.click("#bonoBox button"); await page.click("#sendBtn"); await page.waitForTimeout(400);
    await page.click('[data-add="hot-latte"]'); await page.fill("#cust", "Ana"); await page.waitForTimeout(100); a.match(txt(await page.textContent("#bonoBox")), /queda 1/);
    await page.context().setOffline(false); await page.waitForTimeout(1500); const [b] = await todos(page, "bonos"); a.equal(Object.values(b.usos).reduce((x, y) => x + y, 0), 9); a.deepEqual(errors, []); await close();
  },
  "tras cerrar, el resumen sale listo para WhatsApp": async (lib, a) => {
    const rows = datos(lib, [{col:"deudas", id:"d1", data:{nombre:"Pepe", importe:4, concepto:"Matcha", t:n - 5*D, pagado:false}}, {col:"cierres", id:"c1", data:{openedAt:n - 3*H, closedAt:n - 120e3, fondo:150, ventas:24, ventasBizum:10, pedidos:9, contado:164, esperado:164, diferencia:0, aCasa:14, queda:{}, desc:{n:1, c:100}, productos:{"hot-latte":{name:"Hot latte", qty:7, c:1540}, "batch":{name:"Batch", qty:2, c:500}}}}]);
    rows.find(r => r.col === "turno").data = {open:false}; const {page, errors, close} = await lib.open({rows, hash:"cierre"});
    const h = await page.getAttribute("#resumenWa", "href"); a.match(h, /^https:\/\/wa\.me\/\?text=/); const t = txt(decodeURIComponent(h.split("text=")[1]));
    a.match(t, /24,00 €/); a.match(t, /9 pedidos/); a.match(t, /10,00 € Bizum/); a.match(t, /Hot latte 7/); a.match(t, /Pepe 4,00 €/); a.match(t, /1,00 € en descuentos/); a.deepEqual(errors, []); await close();
  },
};
