// Una mañana con cola y bonos en euros, con dos aparatos: al final cuadran el cajón, el Bizum, las ventas y los saldos
const {base} = require("./dos.js");
const n = Date.now();
const txt = s => s.replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
const espera = (page, t = 600) => page.waitForTimeout(t);
const suma = o => Object.values(o || {}).reduce((a, x) => a + x, 0), queda = b => suma(b.cargas) - suma(b.usos);
const pon = async (page, nombre, ...ids) => { for (const id of ids) await page.click(`#menuGrid [data-add="${id}"]`); await page.fill("#cust", nombre); await espera(page, 100); };
const abierta = {col:"turno", id:"actual", data:{open:true, openedAt:n - 60e3, fondo:150, movs:[]}};
const saldo = c => ({col:"bonos", id:"s1", data:{k:"pechis", nombre:"Pechis", saldo:true, total:0, t:n - 864e5, cargas:{m1:c}, usos:{}}});
module.exports = {
  "mañana con cola: vueltas al bono, gastarlo, sin red, pedido del móvil y anular; todo cuadra": async (lib, a) => {
    const web = {col:"orders", id:"w1", data:{num:1, customer:"Lola", origen:"web", metodo:"bizum", pay:"pendiente", status:"porcobrar", total:3, items:[{id:"carrot-cake", name:"Carrot cake", qty:1, price:3, station:"cocina"}], createdAt:n - 30e3, day:lib.dayKey(n)}};
    const b = base(lib.seedBase().concat([abierta, web])), {page, errors, close} = await b.abrir(lib);
    await pon(page, "Lola", "hot-latte"); await page.fill("#recv", "10"); await page.check("#saldoChk"); await page.dblclick("#sendBtn"); await espera(page, 900);   // 2,20 + 7,80 a su bono
    a.equal(b.todos("bonos").length, 1); a.equal(b.todos("orders").length, 3); a.equal(queda(b.todos("bonos")[0]), 780);
    await page.click('[data-webpay="w1"]'); await espera(page, 200); a.match(txt(await page.textContent("#bonoBox")), /7,80 €/);   // el pedido del móvil lo paga el saldo
    await page.click("#bonoBox button"); await page.dblclick("#sendBtn"); await espera(page, 900);
    a.deepEqual([b.dato("orders|w1").total, b.dato("orders|w1").status, b.dato("orders|w1").bonoN], [0, "entregado", 300]); a.equal(queda(b.todos("bonos")[0]), 480);
    await pon(page, "Lola", "hot-latte"); await page.click("#bonoBox button"); await espera(page, 100); await page.fill("#cust", "Ana"); await espera(page, 100);   // cambia de cliente: Ana paga lo suyo
    a.match(txt(await page.textContent("#cartTotal")), /^2,20 €$/); await page.click("#sendBtn"); await espera(page, 900); a.equal(queda(b.todos("bonos")[0]), 480);
    await page.context().setOffline(true);   // sin red: gasta 4,40 y luego lo que queda (0,40) y el resto por Bizum
    await pon(page, "Lola", "hot-latte", "hot-latte"); await page.click("#bonoBox button"); await page.click("#sendBtn"); await espera(page);
    await pon(page, "Lola", "hot-latte"); a.match(txt(await page.textContent("#bonoBox")), /0,40 €/); await page.click("#bonoBox button"); await page.click('[data-pay="bizum"]'); await page.click("#sendBtn"); await espera(page);
    await page.context().setOffline(false); await espera(page, 2500);
    a.equal(queda(b.todos("bonos")[0]), 0);
    const os = b.todos("orders").filter(o => o.status !== "anulado"), ef = os.filter(o => o.pay === "efectivo").reduce((s, o) => s + Math.round(o.total*100), 0), bz = os.filter(o => o.pay === "bizum").reduce((s, o) => s + Math.round(o.total*100), 0);
    a.deepEqual([os.length, ef, bz], [6, 1220, 180]);   // cajón: 10,00 de Lola + 2,20 de Ana; Bizum: 1,80
    a.equal(new Set(os.map(o => o.num)).size, 6, "ningún número repetido");
    const u = os.find(o => o.pay === "bizum"); await page.click('#modeBar [data-mode="entregar"]'); await page.click(`#pendList [data-cancel="${u.id}"]`); await page.click(`#pendList [data-cancel="${u.id}"]`); await espera(page, 800);
    a.equal(queda(b.todos("bonos")[0]), 40); a.match(txt(await page.textContent(".toast")), /vuelven 0,40 € a su saldo · devuelve 1,80 €/);
    await page.click("#doneSum"); await page.click(`[data-fin="${u.id}"]`); await page.click(`[data-restore="${u.id}"]`); await espera(page, 800); a.equal(queda(b.todos("bonos")[0]), 0);
    a.deepEqual(errors, []); await close();
  },
  "dos aparatos gastan el mismo saldo a la vez: la siguiente carga lo compensa y se ve": async (lib, a) => {
    const b = base(lib.seedBase().concat([abierta, saldo(300)])), A = await b.abrir(lib), B = await b.abrir(lib);
    for (const x of [A, B]){ await pon(x.page, "Pechis", "hot-latte"); await x.page.click("#bonoBox button"); await espera(x.page, 100); }
    await B.page.context().setOffline(true); await A.page.click("#sendBtn"); await B.page.click("#sendBtn"); await espera(A.page); await B.page.context().setOffline(false); await espera(B.page, 2000);
    a.equal(queda(b.dato("bonos|s1")), -140);
    await A.page.fill("#cust", "Pechis"); await A.page.click("#venderBono"); await espera(A.page); a.match(txt(await A.page.textContent("#fiLista")), /Saldo: -1,40 €/);
    await A.page.fill("#saE", "10"); await A.page.click('[data-savende="efectivo"]'); await A.page.click('[data-savende="efectivo"]'); await espera(A.page, 800);
    a.equal(b.todos("bonos").length, 1); a.equal(queda(b.dato("bonos|s1")), 860);
    a.deepEqual([...A.errors, ...B.errors], []); await A.close(); await B.close();
  },
  "dos aparatos sin red le abren el bono a la vez: queda uno solo con las dos cargas": async (lib, a) => {
    const b = base(lib.seedBase().concat([abierta])), A = await b.abrir(lib), B = await b.abrir(lib);
    await A.page.context().setOffline(true); await B.page.context().setOffline(true);
    for (const x of [A, B]){ await pon(x.page, "Pechis", "hot-latte"); await x.page.fill("#recv", "5"); await x.page.check("#saldoChk"); await x.page.click("#sendBtn"); await espera(x.page); }
    await A.page.context().setOffline(false); await espera(A.page, 1500); await B.page.context().setOffline(false); await espera(B.page, 1500);
    a.deepEqual(b.todos("bonos").map(queda), [560]); await A.page.reload(); await espera(A.page, 1000);
    await pon(A.page, "Pechis", "hot-latte", "hot-latte"); a.match(txt(await A.page.textContent("#bonoBox")), /5,60 €/); await A.page.click("#bonoBox button"); await A.page.click("#sendBtn"); await espera(A.page, 900);
    a.equal(b.todos("bonos").reduce((s, x) => s + queda(x), 0), 120);
    a.deepEqual([...A.errors, ...B.errors], []); await A.close(); await B.close();
  },
};
