// Mostrador: extras a un toque (con precio si lo tienen), líneas distintas de la misma bebida, descuentos y pago repartido
const datos = (lib, conf = {}) => { const rows = lib.seedBase(); rows.find(r => r.col === "config").data.extras = [{id:"avena", n:"Leche de avena", p:0.4}, {id:"sinhielo", n:"Sin hielo", p:0}];
  Object.assign(rows.find(r => r.col === "config").data, conf);
  rows.push({col:"turno", id:"actual", data:{open:true, openedAt:Date.now() - 60e3, fondo:150, movs:[]}}); return rows; };
const pedidos = page => page.evaluate(() => [...window.__rows.values()].filter(r => r.col === "orders").map(r => r.data));
const txt = s => s.replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
const total = async page => txt(await page.textContent("#cartTotal"));
module.exports = {
  "un extra se marca con un toque, suma su precio y llega a la cafetera como nota": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib)});
    await page.click('[data-add="hot-latte"]'); await page.click('#cartLines [data-ex="avena"]'); await page.waitForTimeout(100);
    assert.equal(await page.getAttribute('#cartLines [data-ex="avena"]', "aria-pressed"), "true"); assert.equal(await total(page), "2,60 €");
    // tocar otra vez el latte en la carta: otro sin extras, en su propia línea
    await page.click('[data-add="hot-latte"]'); await page.waitForTimeout(100);
    assert.equal((await page.$$("#cartLines .tline")).length, 2); assert.equal(await total(page), "4,80 €");
    assert.equal(txt(await page.textContent('[data-add="hot-latte"] .badge')), "2");
    await page.fill("#cust", "Ana"); await page.click("#sendBtn"); await page.waitForTimeout(500);
    const [o] = await pedidos(page); assert.equal(o.total, 4.8);
    assert.deepEqual(o.items.map(i => [i.id, i.qty, i.price, i.note]), [["hot-latte", 1, 2.6, "Leche de avena"], ["hot-latte", 1, 2.2, ""]]);
    assert.deepEqual(o.items[0].extras, [{id:"avena", n:"Leche de avena", p:0.4}]);
    assert.deepEqual(errors, []); await close();
  },
  "los extras se editan en Almacén → Carta": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"carta"});
    await page.click("#f-extras summary"); await page.fill("#exN", "Extra de café"); await page.fill("#exP", "0,60"); await page.click("#exAdd"); await page.waitForTimeout(300);
    let ex = await page.evaluate(() => window.__rows.get("config|app").data.extras); assert.deepEqual(ex.map(x => [x.n, x.p]), [["Leche de avena", 0.4], ["Sin hielo", 0], ["Extra de café", 0.6]]);
    await page.click('[data-exdel="sinhielo"]'); await page.click('[data-exdel="sinhielo"]'); await page.waitForTimeout(300);
    ex = await page.evaluate(() => window.__rows.get("config|app").data.extras); assert.equal(ex.length, 2);
    assert.deepEqual(errors, []); await close();
  },
  "un descuento baja el total, se guarda con su motivo y sale en el resumen del cierre": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib)});
    await page.click('[data-add="hot-latte"]'); await page.click('[data-add="hot-latte"]');
    await page.click("#dtoBtn"); await page.click('#dtoBox [data-dto="50"]'); await page.fill("#dtoMot", "Amigo"); assert.equal(await total(page), "4,40 € 2,20 €");
    await page.fill("#dtoEur", "1"); assert.equal(await total(page), "4,40 € 3,40 €");
    await page.fill("#cust", "Ana"); await page.click("#sendBtn"); await page.waitForTimeout(500);
    const [o] = await pedidos(page); assert.equal(o.total, 3.4); assert.equal(o.descuento, 1); assert.equal(o.descMotivo, "Amigo");
    // el siguiente cliente va sin descuento
    await page.click('[data-add="hot-latte"]'); assert.equal(await total(page), "2,20 €"); assert.equal(await page.isVisible("#dtoBox"), false);
    await page.evaluate(() => { location.hash = "caja"; }); await page.waitForTimeout(500);
    assert.match(txt(await page.textContent("#v-caja")), /1,00 € en descuentos/);
    assert.deepEqual(errors, []); await close();
  },
  "pago repartido: parte por Bizum y el resto en efectivo con sus vueltas; caja y banco cuadran": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, {dinero:{inicio:Date.now() - 36e5, banco:100}, cajaFuerte:{saldo:0, desde:Date.now() - 36e5}})});
    await page.click('[data-add="hot-latte"]'); await page.click('[data-add="hot-latte"]');
    await page.click('#paySeg [data-pay="mixto"]'); await page.fill("#bizParte", "1,40"); await page.waitForTimeout(100);
    assert.match(txt(await page.textContent("#mixRest")), /3,00 €/);
    await page.fill("#recv", "5"); assert.equal(txt(await page.textContent("#changeAmt")), "2,00 €");
    await page.fill("#cust", "Ana"); await page.click("#sendBtn"); await page.waitForTimeout(500);
    const [o] = await pedidos(page); assert.equal(o.pay, "mixto"); assert.equal(o.parteBizum, 1.4); assert.equal(o.change, 2); assert.equal(o.received, 5);
    const s = await page.evaluate(() => { const s = __dinero.saldos(); return {cajon:s.cajon, banco:s.banco}; }); assert.deepEqual(s, {cajon:15300, banco:10140});
    assert.deepEqual(errors, []); await close();
  },
  "la parte de Bizum no puede ser todo ni cero, y tocar una bebida la suma": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib)});
    await page.click('[data-add="hot-latte"]'); await page.click('[data-add="hot-latte"]'); await page.click('#paySeg [data-pay="mixto"]');
    await page.fill("#cust", "Ana"); await page.click("#sendBtn"); await page.waitForTimeout(200); assert.equal((await pedidos(page)).length, 0);
    await page.click('#mixArea [data-mixit]'); assert.equal(await page.inputValue("#bizParte"), "2,20");
    await page.click("#sendBtn"); await page.waitForTimeout(400); const [o] = await pedidos(page); assert.equal(o.parteBizum, 2.2); assert.equal(o.received, 2.2);
    assert.deepEqual(errors, []); await close();
  },
  "un extra que gasta: baja el stock, cuenta en el coste y el cierre lo recuerda; sin elegirlo, todo igual": async (lib, assert) => {
    for (const con of [true, false]){
      const n = Date.now(), rows = datos(lib, {extras:[{id:"avena", n:"Leche de avena", p:0.4, ...(con ? {ins:"avena", por:"leche"} : {})}]}), ins = id => rows.find(r => r.col === "insumos" && r.id === id).data;
      Object.assign(ins("leche"), {stockContado:5000, fechaConteo:n - 30e3, paquete:1000, precioPaquete:1}); rows.push({col:"insumos", id:"avena", data:{nombre:"Bebida de avena", unidad:"ml", paquete:1000, precioPaquete:2, minimo:0, stockContado:3000, fechaConteo:n - 30e3}});
      const {page, errors, close} = await lib.open({rows}), quedan = async () => { await page.evaluate(() => { location.hash = "inventario"; }); await page.waitForTimeout(300); return [await page.textContent('.icard:has([data-buy="leche"]) .pn'), await page.textContent('.icard:has([data-buy="avena"]) .pn')].map(t => /quedan ([\d,.]+ \w+)/.exec(txt(t))[1]); };
      await page.click('[data-add="hot-latte"]'); await page.click('[data-add="hot-latte"]'); await page.click('#cartLines [data-ex="avena"]'); await page.click('[data-add="hot-latte"]');   // 2 con avena y 1 normal, 200 ml cada uno
      assert.equal(await total(page), "7,40 €"); await page.fill("#cust", "Ana"); await page.click("#sendBtn"); await page.waitForTimeout(500);
      assert.deepEqual(await quedan(), con ? ["4,8 l", "2,6 l"] : ["4,4 l", "3 l"]);
      await page.evaluate(() => { location.hash = "gastos"; }); await page.waitForTimeout(400); assert.match(txt(await page.textContent("#v-gastos")), con ? /1,00 € ?coste de lo vendido/ : /0,60 € ?coste de lo vendido/);
      await page.evaluate(() => { location.hash = "cierre"; }); await page.waitForTimeout(300); await page.click('[data-cm="express"]'); await page.fill("#closeTotal", "157,40"); await page.evaluate(() => { document.querySelector("#closeBtn").click(); document.querySelector("#closeBtn").click(); }); await page.waitForTimeout(700);
      const c = (await page.evaluate(() => [...window.__rows.values()].filter(r => r.col === "cierres").map(r => r.data)))[0]; assert.deepEqual(c.productos["hot-latte"].ex, {avena:2}); assert.equal(c.ventas, 7.4);
      assert.deepEqual(await quedan(), con ? ["4,8 l", "2,6 l"] : ["4,4 l", "3 l"], "tras cerrar, lo mismo"); assert.deepEqual(errors, []); await close();
    }
  },
  "en Extras se elige qué gasta, cuánto y en vez de qué, y dice lo que se gana": async (lib, assert) => {
    const rows = datos(lib); Object.assign(rows.find(r => r.id === "leche" && r.col === "insumos").data, {paquete:1000, precioPaquete:1}); Object.assign(rows.find(r => r.id === "coco" && r.col === "insumos").data, {paquete:1000, precioPaquete:2});
    const {page, errors, close} = await lib.open({rows, hash:"carta"}); await page.click("#f-extras summary"); const s = k => `[data-exg="${k}"][data-exid="avena"]`, ex = () => page.evaluate(() => window.__rows.get("config|app").data.extras[0]);
    assert.equal(await page.isVisible(s("cant")), false); await page.selectOption(s("ins"), "coco"); await page.waitForTimeout(200); assert.match(await page.textContent("#exList"), /Pon cuánto gasta/);
    await page.selectOption(s("por"), "leche"); await page.waitForTimeout(200); assert.match(txt(await page.textContent("#exList")), /cuesta 0,\d+ € más y cobráis 0,40 €: ganáis 0,\d+ €/);
    await page.fill(s("cant"), "50"); await page.press(s("cant"), "Tab"); await page.waitForTimeout(200); assert.deepEqual(await ex(), {id:"avena", n:"Leche de avena", p:0.4, ins:"coco", por:"leche", cant:50});
    await page.fill(s("cant"), "x"); await page.press(s("cant"), "Tab"); await page.waitForTimeout(200); assert.equal(await page.inputValue(s("cant")), "50");
    await page.fill("#exN", "Leche de avena"); await page.fill("#exP", "0,60"); await page.click("#exAdd"); await page.waitForTimeout(200); assert.equal((await page.evaluate(() => window.__rows.get("config|app").data.extras)).find(x => x.id.includes("avena")).ins, "coco", "cambiar el precio no olvida lo que gasta");
    await page.selectOption('#exList [data-exg="ins"] >> nth=1', ""); await page.waitForTimeout(200); assert.deepEqual((await page.evaluate(() => window.__rows.get("config|app").data.extras))[1].ins, undefined);
    assert.deepEqual(errors, []); await close();
  },
};
