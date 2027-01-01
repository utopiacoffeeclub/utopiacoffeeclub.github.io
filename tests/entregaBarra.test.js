// La cafetera entrega: quien acaba la bebida la da por entregada. Al mostrador solo pasa lo que le toca
const n = Date.now();
const B = (q, name = "Latte") => ({id:"hot-latte", name, qty:q, price:2.2, station:"barra", group:"Cafés", note:""}), C = {id:"carrot-cake", name:"Carrot cake", qty:1, price:3, station:"cocina", group:"Repostería", note:""};
const filas = (lib, peds, on) => { const r = lib.seedBase().filter(x => !["orders","turno"].includes(x.col)), c = r.find(x => x.col === "config").data; if (on === undefined) delete c.entregaBarra; else c.entregaBarra = on;
  r.push({col:"turno", id:"actual", data:{open:true, openedAt:n - 36e5, fondo:150, movs:[]}}); return r.concat(peds.map((p, i) => ({col:"orders", id:"p" + i, data:{num:i + 1, customer:["Ana","Leo","Eva"][i], items:[B(1)], total:2.2, pay:"efectivo", metodo:"efectivo", status:"nuevo", createdAt:n - 3e5 + i, day:lib.dayKey(), entregados:[], readyAt:null, deliveredAt:null, ...p}}))); };
const dato = (page, i = 0) => page.evaluate(i => window.__rows.get("orders|p" + i).data, i), espera = (page, t = 300) => page.waitForTimeout(t);
module.exports = {
  "un toque en «Entregado» lo cierra del todo y cuenta la espera; se puede deshacer": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:filas(lib, [{}, {}]), hash:"barra", width:820}); await page.screenshot({path:"capturas/cafetera-entrega.png"});
    await page.click('[data-done="p0"][data-dar="1"]'); await espera(page); let o = await dato(page); a.equal(o.status, "entregado"); a.ok(o.readyAt > 0 && o.deliveredAt >= o.readyAt); a.match(await page.textContent("#deshaz"), /Entregado: #001 Ana/);
    await page.click("#deshaz button"); await espera(page); o = await dato(page); a.deepEqual([o.status, o.readyAt, o.deliveredAt, o.entregados], ["nuevo", null, null, []]); a.ok(await page.$('[data-done="p0"]')); a.deepEqual(errors, []); await close();
  },
  "con bollería sin dar, al mostrador solo le queda la bollería": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:filas(lib, [{items:[B(1), C], total:5.2}]), hash:"barra"}); await page.click('[data-done="p0"][data-dar="1"]'); await espera(page);
    let o = await dato(page); a.equal(o.status, "listo"); a.deepEqual(o.entregados, [0]); a.match(await page.textContent("#deshaz"), /Carrot cake/);
    await page.click('.tabs [data-group="mostrador"]'); await page.click('#modeBar [data-mode="entregar"]'); await espera(page); a.match(await page.textContent("#readyList"), /Latte.*Entregado.*Carrot cake/s); await page.click('[data-give="p0"]'); await espera(page); a.equal((await dato(page)).status, "entregado"); a.deepEqual(errors, []); await close();
  },
  "si la bollería ya se dio al cobrar, se cierra con el toque de la cafetera": async (lib, a) => {
    const {page, close} = await lib.open({rows:filas(lib, [{items:[B(1), C], entregados:[1]}]), hash:"barra"}); await page.click('[data-done="p0"][data-dar="1"]'); await espera(page); a.equal((await dato(page)).status, "entregado"); await close();
  },
  "pedido del QR o para más tarde: lo primero es avisar al cliente, y entregar sigue a un toque": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:filas(lib, [{origen:"web", token:"x"}, {origen:"web", token:"y"}]), hash:"barra"}); a.match(await page.textContent('[data-done="p0"].go'), /avisar al cliente/i);
    await page.click('[data-done="p0"].go'); await espera(page); a.equal((await dato(page)).status, "listo"); await espera(page, 500); await page.click('[data-done="p1"][data-dar="1"]'); await espera(page); a.equal((await dato(page, 1)).status, "entregado"); a.deepEqual(errors, []); await close();
  },
  "al tachar la última bebida se cierra solo; y «Lo da el mostrador» lo deja en Para entregar": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:filas(lib, [{}, {}]), hash:"barra", width:820}); await page.click('[data-tick="p0:0"]'); await espera(page, 2500); a.equal((await dato(page)).status, "entregado");
    await page.click('[data-done="p1"]:not([data-dar])'); await espera(page); a.equal((await dato(page, 1)).status, "listo"); a.deepEqual(errors, []); await close();
  },
  "desde el mostrador también se puede entregar lo que espera a la cafetera, y queda sin cobrar si lo estaba": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:filas(lib, [{pay:"pendiente", metodo:"pendiente"}])}); await page.click('#modeBar [data-mode="entregar"]'); await page.click('#pendList [data-deliver="p0"]'); await espera(page);
    const o = await dato(page); a.deepEqual([o.status, o.pay], ["entregado", "pendiente"]); a.ok(o.readyAt > 0); a.deepEqual(errors, []); await close();
  },
  "se puede volver a como estaba en Ajustes → Cafetera": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:filas(lib, [{}]), hash:"ajustes"}); await page.click("#aj-cafetera summary"); a.equal(await page.getAttribute("#entregaToggle", "aria-pressed"), "true"); await page.click("#entregaToggle"); await espera(page);
    a.equal(await page.evaluate(() => window.__rows.get("config|app").data.entregaBarra), false); await page.click('.tabs [data-group="cafetera"]'); await espera(page); a.equal(await page.$('[data-dar]'), null); await page.click('[data-done="p0"]'); await espera(page); a.equal((await dato(page)).status, "listo"); a.deepEqual(errors, []); await close();
  },
};
