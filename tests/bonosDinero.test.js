// Los bonos en euros cuadran en caja, cierre, banco, Datos e informe; y Saldos dice cuánto queda por gastar
const {H, D, datos, turno, cierre, sal, todos, dos, ir} = require("./aud_dinero_base");
const n = Date.now(), txt = s => s.replace(/\u00a0/g, " ").replace(/\s+/g, " ");
const bono = (id, d) => ({col:"bonos", id, data:{t:n - D, usos:{}, ...d}});
const vende = async (page, quien, euros, m) => { await ir(page, "caja"); await page.evaluate(() => { location.hash = "clientes"; document.querySelector("#f-clientes").open = true; }); await page.fill("#fiBusca", quien); await page.waitForTimeout(150);
  await page.click(`[data-ficha="${quien.toLowerCase()}"]`); await page.evaluate(() => { document.querySelector("#f-saldoNuevo").open = true; }); await page.fill("#saE", euros); await dos(page, `[data-savende="${m}"]`); };
module.exports = {
  "ventas de saldo en efectivo y Bizum, vueltas guardadas, gasto y anulación: todo cuadra hasta el informe": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, [turno(n - H)], {bizum:"600111222"}), hash:"caja"});
    await vende(page, "Ana", "20", "efectivo"); await vende(page, "Luis", "15", "bizum"); await vende(page, "Eva", "30", "efectivo");
    await ir(page, "pedidos"); await page.click('[data-add="hot-latte"]'); await page.fill("#cust", "Pechis"); await page.fill("#recv", "10"); await page.check("#saldoChk"); await page.click("#sendBtn"); await page.waitForTimeout(700);   // 2,20 + 7,80 al bono
    await page.click('[data-add="hot-latte"]'); await page.fill("#cust", "Ana"); await page.waitForTimeout(100); await page.click("#bonoBox button"); await page.click("#sendBtn"); await page.waitForTimeout(700);   // lo paga el saldo
    const eva = (await todos(page, "orders")).find(o => o.customer === "Eva"); await page.click('#modeBar [data-mode="entregar"]'); await page.click("#doneSum"); await page.click(`[data-fin="${eva.id}"]`); await dos(page, `[data-cancel="${eva.id}"]`);
    a.deepEqual(await sal(page), {cajon:15000 + 2000 + 1000, casa:20000, banco:100000 + 1500, total:139500});
    await ir(page, "saldos"); const t = txt(await page.textContent("#salBonos")); a.match(t, /40,60 €/); a.match(t, /3 clientes/); await page.screenshot({path:"capturas/saldos-bonos.png"});
    await ir(page, "cierre"); await page.click('[data-cm="express"]'); await page.fill("#closeTotal", "180"); await dos(page, "#closeBtn"); await page.waitForTimeout(700);
    const c = (await todos(page, "cierres"))[0]; a.deepEqual([c.ventas, c.ventasBizum, c.esperado, c.diferencia], [45, 15, 180, 0]);
    a.deepEqual(await sal(page), {cajon:15000, casa:23000, banco:101500, total:139500});
    a.match(decodeURIComponent(await page.getAttribute("#resumenWa", "href")), /\nBonos 3/);
    await ir(page, "datos"); a.match(txt(await page.textContent("#statKpis")), /45,00 €ventas · 15,00 € por Bizum/); a.match(txt(await page.textContent("#topBars")), /Bonos3 · 42,80 €/);
    await page.evaluate(() => { window.JSZip = {}; window.UtopiaInforme = {build:async (_, d) => { window.__inf = d; return new Blob(["x"]); }}; document.querySelector("#xlsBtn").click(); }); await page.waitForTimeout(400);
    const d = await page.evaluate(() => window.__inf); a.equal(d.kpis.ventas, 45); a.deepEqual(d.cierres.map(x => [x[4], x[5], x[10]]), [[45, 15, 180]]); a.deepEqual(d.productos.find(x => x[0] === "Bonos").slice(1, 4), ["Bonos", 3, 42.8]); a.equal(Math.round(d.productos.reduce((x, y) => x + y[3]*100, 0)), 4500);
    a.deepEqual(errors, []); await close();
  },
  "Saldos suma lo que queda de los bonos en euros y de bebidas, sin los anulados ni los gastados": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, [bono("s1", {k:"pechis", nombre:"Pechis", saldo:true, total:0, cargas:{x:1310}, usos:{o:220}}), bono("b1", {k:"ana", nombre:"Ana", total:10, precio:20, tope:2.5, usos:{o:8}}),
      bono("b2", {k:"eva", nombre:"Eva", total:10, precio:20, tope:2.5, anulado:true}), bono("s2", {k:"luis", nombre:"Luis", saldo:true, total:0, cargas:{x:500}, usos:{o:500}})]), hash:"saldos"});
    const t = txt(await page.textContent("#salBonos")); a.match(t, /10,90 €/); a.match(t, /2 bebidas/); a.match(t, /2 clientes/);
    a.deepEqual(errors, []); await close();
  },
  "sin bonos pendientes no sale nada": async (lib, a) => {
    const {page, close} = await lib.open({rows:datos(lib, []), hash:"saldos"}); a.equal(await page.isVisible("#salBonos"), false); await close();
  },
  "sin red, cargar más saldo suma al que ya tenía": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, [turno(n - H), bono("s1", {k:"pechis", nombre:"Pechis", saldo:true, total:0, cargas:{x:1000}, usos:{o:220}})]), hash:"caja"});
    await page.context().setOffline(true); await vende(page, "Pechis", "5", "efectivo");
    a.match(txt(await page.textContent("#fiLista")), /Saldo: 12,80 €/); await page.context().setOffline(false); await page.waitForTimeout(2500);
    a.equal(Object.values((await todos(page, "bonos"))[0].cargas).reduce((x, y) => x + y, 0), 1500); a.equal((await sal(page)).cajon, 15500);
    a.deepEqual(errors, []); await close();
  },
  "anular un saldo vendido en una caja ya cerrada ofrece apuntar la devolución y deja el bono a cero": async (lib, a) => {
    const v = {col:"orders", id:"v1", data:{num:1, customer:"Eva", items:[{id:"bono", name:"Saldo de 30,00 €", group:"Bonos", station:"cocina", note:"", qty:1, price:30}], total:30, pay:"efectivo", metodo:"efectivo", received:30, status:"entregado", deliveredAt:n - 40e3, bonoVenta:"s1", bonoCarga:3000, createdAt:n - 40e3, day:lib.dayKey(n - 40e3)}};
    const {page, errors, close} = await lib.open({rows:datos(lib, [v, bono("s1", {k:"eva", nombre:"Eva", saldo:true, total:0, cargas:{v1:3000}}), cierre("c1", n - H, n - 20e3, {ventas:30, pedidos:1, esperado:180, contado:180, aCasa:30}), turno(n - 10e3)])});
    await page.click('#modeBar [data-mode="entregar"]'); await page.click("#doneSum"); await page.click('[data-fin="v1"]'); await dos(page, '[data-cancel="v1"]');
    a.equal((await todos(page, "bonos"))[0].cargas.v1, 0); await page.click("#v-pedidos [data-devsale]"); await page.waitForTimeout(500); a.equal((await sal(page)).cajon, 12000);
    a.deepEqual(errors, []); await close();
  },
};
