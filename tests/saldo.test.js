// Bono en euros (saldo): se carga por adelantado, paga cualquier cosa de la carta y se puede cargar con las vueltas
const n = Date.now(), D = 864e5;
function datos(lib, extra = [], abierta = true){
  const rows = lib.seedBase().concat(extra);
  if (abierta) rows.push({col:"turno", id:"actual", data:{open:true, openedAt:n - 60e3, fondo:150, movs:[]}});
  return rows;
}
const saldo = (c, d = {}) => ({col:"bonos", id:"s1", data:{k:"pechis", nombre:"Pechis", saldo:true, total:0, t:n - D, cargas:{m1:c}, usos:{}, ...d}});
const todos = (page, col) => page.evaluate(c => [...window.__rows.values()].filter(r => r.col === c).map(r => ({id:r.id, ...r.data})), col);
const txt = s => s.replace(/\u00a0/g, " ").replace(/\s+/g, " ");
const doble = async (page, s) => { await page.click(s); await page.click(s); await page.waitForTimeout(500); };
const espera = (page, t = 550) => page.waitForTimeout(t);
module.exports = {
  "desde el Mostrador se abre la ficha del cliente y se le vende saldo: entra en la caja y en ventas": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib)});
    await page.fill("#cust", "Pechis"); await page.click("#venderBono"); await espera(page);
    a.equal(await page.isVisible("#saE"), true); await page.screenshot({path:"capturas/saldo-vender.png"});
    await page.fill("#saE", "10"); await doble(page, '[data-savende="efectivo"]');
    const [b] = await todos(page, "bonos"), [o] = await todos(page, "orders");
    a.deepEqual([b.k, b.saldo, b.total, b.cargas], ["pechis", true, 0, {[o.id]:1000}]);
    a.deepEqual([o.total, o.pay, o.status, o.bonoVenta, o.bonoCarga], [10, "efectivo", "entregado", b.id, 1000]);
    a.match(txt(await page.textContent("#fiLista")), /Saldo: 10,00 €/);
    await page.fill("#saE", "5"); await doble(page, '[data-savende="efectivo"]');   // otra carga se suma al mismo
    const l = await todos(page, "bonos"); a.equal(l.length, 1); a.equal(Object.values(l[0].cargas).reduce((x, y) => x + y, 0), 1500); a.match(txt(await page.textContent("#fiLista")), /Saldo: 15,00 €/);
    a.deepEqual(errors, []); await close();
  },
  "dinero que ya habían dado: con la caja cerrada, sin tocar caja ni ventas, y se puede quitar": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, [], false), hash:"caja"});
    await page.evaluate(() => { location.hash = "clientes"; }); await page.waitForTimeout(150); await page.fill("#fiBusca", "Pechis"); await page.click('[data-ficha="pechis"]'); await page.click("#f-saldoNuevo summary");
    a.equal(await page.$('[data-savende="efectivo"]'), null, "cobrar pide la caja abierta");
    await page.fill("#saE", "13,10"); await doble(page, '[data-savende="dado"]');
    a.equal((await todos(page, "orders")).length, 0); let [b] = await todos(page, "bonos"); a.deepEqual(Object.values(b.cargas), [1310]);
    a.match(txt(await page.textContent("#fiLista")), /Saldo: 13,10 €/);
    await doble(page, "[data-saquita]"); [b] = await todos(page, "bonos"); a.deepEqual(Object.values(b.cargas), [0]);
    a.deepEqual(errors, []); await close();
  },
  "el saldo paga bebidas y comida, y si no llega se cobra el resto; anular lo devuelve": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, [saldo(550)])});
    for (let i = 0; i < 2; i++) await page.click('[data-add="hot-latte"]');
    await page.click('#menuGrid [data-add]:has-text("Carrot cake")');   // 2 × 2,20 + 3,00 = 7,40
    await page.fill("#cust", "Pechis"); await espera(page, 100); a.match(txt(await page.textContent("#bonoBox")), /Saldo de Pechis: 5,50 €/);
    await page.click("#bonoBox button"); await espera(page, 100); a.match(txt(await page.textContent("#cartTotal")), /1,90 €$/); a.match(txt(await page.textContent("#bonoBox")), /paga 5,50 € · quedan 0,00 €/);
    await page.screenshot({path:"capturas/saldo-usar.png"});
    await page.click("#sendBtn"); await espera(page);
    let [o] = await todos(page, "orders"), [b] = await todos(page, "bonos");
    a.deepEqual([o.total, o.bonoId, o.bonoN], [1.9, "s1", 550]); a.equal(o.items.reduce((s, i) => s + i.qty, 0), 3); a.equal(Math.round(o.items.reduce((s, i) => s + i.qty*i.price*100, 0)), 190); a.equal(b.usos[o.id], 550);
    await page.fill("#cust", "Pechis"); a.equal(txt(await page.textContent("#bonoBox")), "");
    await page.fill("#cust", ""); await page.click('#modeBar [data-mode="entregar"]'); await doble(page, "#pendList [data-cancel]"); [b] = await todos(page, "bonos"); a.equal(b.usos[o.id], 0);
    a.deepEqual(errors, []); await close();
  },
  "las vueltas de un ticket se guardan como saldo y la caja cuadra": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib)});
    await page.click('[data-add="hot-latte"]'); await page.fill("#cust", "Pechis"); await page.fill("#recv", "10"); await espera(page, 100);
    await page.check("#saldoChk"); await page.click("#sendBtn"); await espera(page, 800);
    const os = await todos(page, "orders"), [b] = await todos(page, "bonos"); a.equal(os.length, 2); a.equal(Math.round(os.reduce((s, o) => s + o.total*100, 0)), 1000);
    a.equal(new Set(os.map(o => o.num)).size, 2); a.equal(os.find(o => !o.bonoVenta).change, 0, "no se le dan vueltas"); a.deepEqual(Object.values(b.cargas), [780]);
    await page.click('[data-add="hot-latte"]'); await page.fill("#recv", "10"); await page.click("#useNum"); await espera(page, 100); a.equal(await page.isVisible("#saldoRow"), false, "sin nombre no hay saldo");
    a.deepEqual(errors, []); await close();
  },
  "en Sin cobrar, lo que da de más se guarda como saldo": async (lib, a) => {
    const o = {col:"orders", id:"c1", data:{num:3, customer:"Pechis", items:[{id:"hot-latte", name:"Latte", qty:1, price:2.2, station:"barra"}], total:2.2, status:"entregado", pay:"pendiente", createdAt:n - 3*D, day:lib.dayKey(n - 3*D)}};
    const {page, errors, close} = await lib.open({rows:datos(lib, [o])});
    await page.click("#f-unpaid summary"); await page.click('[data-who="pechis"] .pname'); await espera(page, 150);
    a.equal(await page.isVisible("#upSaldoRow"), false); await page.fill("#upRecv", "20"); await page.check("#upSaldo"); await page.click("[data-upcharge]"); await espera(page, 800);
    const [b] = await todos(page, "bonos"), v = (await todos(page, "orders")).find(x => x.bonoVenta), movs = (await todos(page, "turno"))[0].movs;
    a.deepEqual(Object.values(b.cargas), [1780]); a.deepEqual([v.total, v.pay], [17.8, "efectivo"]); a.equal(movs.length, 1); a.equal(movs[0].importe, 2.2);
    a.deepEqual(errors, []); await close();
  },
  "una carga ya gastada en parte no se puede anular: lo dice y no toca nada": async (lib, a) => {
    const v = {col:"orders", id:"v1", data:{num:1, customer:"Pechis", items:[{id:"bono", name:"Saldo de 10,00 €", group:"Bonos", station:"cocina", note:"", qty:1, price:10}], total:10, pay:"efectivo", metodo:"efectivo", received:10, status:"entregado", deliveredAt:n - 30e3, bonoVenta:"s1", bonoCarga:1000, createdAt:n - 30e3, day:lib.dayKey(n)}};
    const {page, errors, close} = await lib.open({rows:datos(lib, [v, saldo(0, {cargas:{v1:1000}, usos:{x:220}})])});
    await page.click('#modeBar [data-mode="entregar"]'); await page.click("#doneSum"); await page.click('[data-fin="v1"]'); await espera(page, 100);
    await doble(page, '[data-cancel="v1"]');
    a.equal((await todos(page, "orders"))[0].status, "entregado"); a.equal((await todos(page, "bonos"))[0].cargas.v1, 1000);
    a.deepEqual(errors, []); await close();
  },
};
