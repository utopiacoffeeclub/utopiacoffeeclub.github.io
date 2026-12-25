// Intentos de romper el bono en euros: sin red, con descuento, con otro bono, con una cifra mal puesta
const {base} = require("./dos.js");
const n = Date.now(), D = 864e5;
const datos = (lib, extra = []) => lib.seedBase().concat(extra, [{col:"turno", id:"actual", data:{open:true, openedAt:n - 60e3, fondo:150, movs:[]}}]);
const saldo = (c, d = {}) => ({col:"bonos", id:"s1", data:{k:"pechis", nombre:"Pechis", saldo:true, total:0, t:n - D, cargas:{m1:c}, usos:{}, ...d}});
const bebidas = {col:"bonos", id:"b1", data:{k:"pechis", nombre:"Pechis", total:10, precio:20, tope:2.5, t:n - 2*D, usos:{}}};
const todos = (page, col) => page.evaluate(c => [...window.__rows.values()].filter(r => r.col === c).map(r => ({id:r.id, ...r.data})), col);
const txt = s => s.replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
const ve = async (page, s) => txt(await page.textContent(s));
const doble = async (page, s) => { await page.click(s); await page.click(s); await page.waitForTimeout(500); };
const espera = (page, t = 550) => page.waitForTimeout(t);
const ficha = async page => { if (!(await page.isVisible("#fiBusca"))) await page.click("#f-clientes > summary"); await page.fill("#fiBusca", "Pechis"); await page.click('[data-ficha="pechis"]'); };
const pon = async (page, nombre, ...ids) => { for (const id of ids) await page.click(`[data-add="${id}"]`); await page.fill("#cust", nombre); await espera(page, 100); };
module.exports = {
  "sin red, una carga nueva se suma a lo que ya tenía y al volver no se pierde nada": async (lib, a) => {
    const b = base(datos(lib, [saldo(1000)])), {page, errors, close} = await b.abrir(lib, {hash:"caja"});
    await ficha(page); await page.click("#f-saldoNuevo summary");
    await page.context().setOffline(true); await page.fill("#saE", "5"); await doble(page, '[data-savende="efectivo"]');
    a.match(await ve(page, "#fiLista"), /Saldo: 15,00 €/);
    await page.context().setOffline(false); await espera(page, 1500);
    a.match(await ve(page, "#fiLista"), /Saldo: 15,00 €/); a.equal(Object.values(b.dato("bonos|s1").cargas).reduce((x, y) => x + y, 0), 1500); a.equal(b.todos("orders").length, 1);
    a.deepEqual(errors, []); await close();
  },
  "con descuento, el saldo solo paga lo que cuesta ya rebajado": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, [saldo(2000)])});
    await pon(page, "Pechis", "hot-latte", "hot-latte"); await page.click("#bonoBox button"); await page.click("#dtoBtn"); await page.click('[data-dto="10"]'); await espera(page, 100);
    a.match(await ve(page, "#bonoBox"), /paga 3,96 € · quedan 16,04 €/); a.match(await ve(page, "#cartTotal"), /0,00 €$/);
    await page.click("#sendBtn"); await espera(page);
    const [o] = await todos(page, "orders"), [b] = await todos(page, "bonos");
    a.deepEqual([o.total, o.descuento, o.bonoN, b.usos[o.id]], [0, .44, 396, 396]); a.equal(Math.round(o.items.reduce((s, i) => s + i.qty*i.price*100, 0)), 44);
    a.deepEqual(errors, []); await close();
  },
  "descuento, saldo que no llega y pago repartido: los céntimos cuadran": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, [saldo(333)])});
    await pon(page, "Pechis", "hot-latte", "hot-latte", "hot-latte"); await page.click("#bonoBox button"); await page.click("#dtoBtn"); await page.click('[data-dto="10"]'); await espera(page, 100);
    await page.click('[data-pay="mixto"]'); await page.fill("#bizParte", "1,01"); await page.click("#sendBtn"); await espera(page);
    const [o] = await todos(page, "orders");   // 6,60 − 0,66 − 3,33 = 2,61
    a.deepEqual([o.total, o.descuento, o.bonoN, o.parteBizum, o.pay], [2.61, .66, 333, 1.01, "mixto"]); a.equal(Math.round(o.items.reduce((s, i) => s + i.qty*i.price*100, 0)) - 66, 261);
    a.deepEqual(errors, []); await close();
  },
  "con bono de bebidas y saldo se elige cuál usar, y nunca se queda sin salida": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, [saldo(1000), bebidas])});
    await pon(page, "Pechis", "hot-latte");
    a.match(await ve(page, "#bonoBox"), /Bono de Pechis: quedan 10\s*Usar el bono\s*Saldo de Pechis: 10,00 €\s*Usar el saldo/); await page.screenshot({path:"capturas/saldo-dos.png", fullPage:true});
    await page.click('#bonoBox [data-bono="s1"]'); await espera(page, 100); a.match(await ve(page, "#bonoBox"), /paga 2,20 €/);
    await page.click('#bonoBox [data-bono="b1"]'); await espera(page, 100); a.match(await ve(page, "#bonoBox"), /paga 1 · quedan 9/);
    await page.click('#menuGrid [data-add]:has-text("Carrot cake")'); await page.click('[data-dec="hot-latte"]'); await espera(page, 100);   // ya no hay bebida: el de bebidas no paga nada
    await page.click('#bonoBox [data-bono="s1"]'); await page.click("#sendBtn"); await espera(page);
    const [o] = await todos(page, "orders"), bs = await todos(page, "bonos"); a.deepEqual([o.total, o.bonoId, o.bonoN], [0, "s1", 300]); a.deepEqual(bs.find(b => b.id === "b1").usos, {});
    a.deepEqual(errors, []); await close();
  },
  "una cifra mal puesta y ya gastada en parte se corrige: solo cambia el saldo": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, [saldo(0, {cargas:{"dado-x":10000}, usos:{o9:220}})]), hash:"caja"});
    await ficha(page); await page.click("#f-saldoReal summary"); await espera(page, 100); await page.screenshot({path:"capturas/saldo-corregir.png"});
    await page.fill("#saReal", "7,80"); await doble(page, "[data-sareal]");
    a.match(await ve(page, "#fiLista"), /Saldo: 7,80 €/); a.equal((await todos(page, "orders")).length, 0); a.deepEqual((await todos(page, "turno"))[0].movs, []);
    await page.fill("#saReal", "7,80"); await doble(page, "[data-sareal]"); a.equal(Object.keys((await todos(page, "bonos"))[0].cargas).length, 2, "la misma cifra no apunta nada");
    a.deepEqual(errors, []); await close();
  },
  "un nombre sin letras ni números no puede guardar las vueltas en un bono que nadie encontraría": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib)});
    await pon(page, "☺", "hot-latte"); await page.fill("#recv", "10"); a.equal(await page.isVisible("#saldoRow"), false);
    await page.fill("#cust", "Ana"); await espera(page, 100); a.equal(await page.isVisible("#saldoRow"), true);
    a.deepEqual(errors, []); await close();
  },
};
