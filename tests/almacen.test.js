// Almacén: comprar, contar, agotados, extras y costes, también sin red y con pedidos entrando a la vez
const dato = (page, k) => page.evaluate(k => window.__rows.get(k)?.data, k);
const todos = (page, c) => page.evaluate(c => [...window.__rows.values()].filter(r => r.col === c).map(r => r.data), c);
const red = async (page, on) => { await page.context().setOffline(!on); await page.waitForTimeout(on ? 1200 : 100); };
const datos = (lib, conf = {}) => { const rows = lib.seedBase(); Object.assign(rows.find(r => r.col === "config").data, conf);
  Object.assign(rows.find(r => r.col === "insumos" && r.id === "leche").data, {stockContado:2000, fechaConteo:Date.now() - 36e5, paquete:1000, precioPaquete:1.2}); return rows; };
const entraPedido = page => page.evaluate(() => window.claude.use("db").then(db => db.collection("orders").doc("zz").set({num:99, customer:"Eva", items:[], total:1, status:"nuevo", pay:"efectivo", createdAt:Date.now(), day:"2026-01-01"})));
module.exports = {
  "«Compré» sin red: se ve ya y al volver queda una vez en stock y una en gastos": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"inventario"}); await red(page, false);
    await page.fill("#i-leche-b", "3"); await page.click('[data-buy="leche"]'); await page.waitForTimeout(300);
    a.match(await page.textContent('.icard:has([data-buy="leche"])'), /quedan 5 l/); a.match(await page.textContent(".toast"), /sin conexión/);
    await red(page, true);
    const i = await dato(page, "insumos|leche"), g = await todos(page, "gastos");
    a.equal(i.stockContado, 5000); a.deepEqual(i.compras.map(c => c.paquetes), [3]); a.deepEqual(g.map(x => [x.importe, x.origen]), [[3.6, "compra"]]);
    a.deepEqual(errors, []); await close();
  },
  "si el gasto no llega, no hay que repetir la compra: se envía solo": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"inventario", init:[() => {
      let s; Object.defineProperty(window, "supabase", {configurable:true, get: () => s, set(v){ s = {createClient: (...x) => { const c = v.createClient(...x), f = c.from; let falla = 1;
        c.from = (...y) => { const b = f(...y), up = b.upsert; b.upsert = r => { if (r.col === "gastos" && falla-- > 0) return Promise.resolve({error:{message:"Failed to fetch"}}); return up(r); }; return b; }; return c; }}; }});
    }, null]});
    await page.click('[data-buy="leche"]'); await page.waitForTimeout(400);
    a.doesNotMatch(await page.textContent(".toast"), /No se pudo/); await page.waitForTimeout(3500);
    a.equal((await dato(page, "insumos|leche")).stockContado, 3000); a.equal((await todos(page, "gastos")).length, 1);
    a.deepEqual(errors, []); await close();
  },
  "dos toques seguidos en «Compré» apuntan una sola compra": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"inventario"});
    await page.dblclick('[data-buy="leche"]'); await page.waitForTimeout(400);
    a.equal((await todos(page, "gastos")).length, 1); a.equal((await dato(page, "insumos|leche")).stockContado, 3000);
    await page.waitForTimeout(900); await page.click('[data-buy="leche"]'); await page.waitForTimeout(300); a.equal((await todos(page, "gastos")).length, 2, "otra compra después sí cuenta");
    a.deepEqual(errors, []); await close();
  },
  "lista de la compra sin red: lo marcado se apunta una vez": async (lib, a) => {
    const rows = datos(lib); rows.find(r => r.id === "leche" && r.col === "insumos").data.stockContado = 0; rows.find(r => r.id === "leche" && r.col === "insumos").data.minimo = 500;
    const {page, errors, close} = await lib.open({rows, hash:"compra"}); await red(page, false);
    await page.check('[data-shop="leche"]'); await page.dblclick("#shopBuy"); await page.waitForTimeout(300); await red(page, true);
    a.equal((await todos(page, "gastos")).length, 1); a.equal((await dato(page, "insumos|leche")).stockContado, 1000);
    a.deepEqual(errors, []); await close();
  },
  "contar y marcar agotado sin red se guardan y se envían al volver": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"inventario"}); await red(page, false);
    await page.click('[data-insedit="leche"]'); await page.fill("#i-leche-c", "700"); await page.click('[data-count="leche"]'); await page.waitForTimeout(200);
    a.match(await page.textContent('.icard:has([data-buy="leche"])'), /quedan 700 ml/); a.equal((await dato(page, "insumos|leche")).stockContado, 2000, "aún no se ha enviado");
    await page.evaluate(() => { location.hash = "carta"; }); await page.waitForTimeout(200);
    await page.click('[data-toggle="disponible"][data-id="batch"]'); await page.waitForTimeout(200);
    a.equal(await page.getAttribute('[data-toggle="disponible"][data-id="batch"]', "aria-pressed"), "false");
    await red(page, true);
    a.equal((await dato(page, "insumos|leche")).stockContado, 700); a.equal((await dato(page, "menu|batch")).disponible, false);
    a.deepEqual(errors, []); await close();
  },
  "lo que estás escribiendo (paquetes, conteo) no se borra porque entre un pedido": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"inventario"});
    await page.click('[data-insedit="leche"]'); await page.fill("#i-leche-b", "4"); await page.fill("#i-leche-c", "900"); await page.evaluate(() => document.activeElement.blur());
    await entraPedido(page); await page.waitForTimeout(300);
    a.deepEqual([await page.inputValue("#i-leche-b"), await page.inputValue("#i-leche-c")], ["4", "900"]);
    await page.click('[data-buy="leche"]'); await page.waitForTimeout(300);
    a.equal((await dato(page, "insumos|leche")).stockContado, 6000); a.equal(await page.inputValue("#i-leche-b"), "1", "tras apuntar vuelve a 1");
    a.deepEqual(errors, []); await close();
  },
  "con ratón: cambiar un precio y pulsar otro botón funciona a la primera": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"carta", width:1180});
    await page.click('[data-recipe="batch"]'); await page.fill("#m-batch-price", "2,70"); await page.click('[data-recipe="batch"]', {delay:120}); await page.waitForTimeout(200);
    a.equal((await dato(page, "menu|batch")).price, 2.7); a.equal(await page.isVisible("#m-batch-price"), false, "se cierra con un clic");
    a.deepEqual(errors, []); await close();
  },
  "el precio de un extra se cambia en su fila, sin reordenar, y el ticket abierto lo coge": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib)});
    await page.click('[data-add="hot-latte"]'); await page.click('[data-ex="avena"]'); const t0 = await page.textContent("#cartSum");
    await page.evaluate(() => { location.hash = "carta"; }); await page.waitForTimeout(200); await page.click("#f-extras summary");
    const orden = () => page.$$eval("#exList .exrow b", l => l.map(x => x.textContent)); const antes = await orden();
    await page.fill('[data-exprecio="avena"]', "0,50"); await page.press('[data-exprecio="avena"]', "Tab"); await page.waitForTimeout(300);
    a.equal((await dato(page, "config|app")).extras.find(x => x.id === "avena").p, 0.5); a.deepEqual(await orden(), antes);
    await page.fill('[data-exprecio="avena"]', "abc"); await page.press('[data-exprecio="avena"]', "Tab"); await page.waitForTimeout(200); a.equal(await page.inputValue('[data-exprecio="avena"]'), "0,50");
    await page.evaluate(() => { location.hash = "pedidos"; }); await page.waitForTimeout(200);
    const n = s => Number(s.match(/([\d,]+)\s*€/)[1].replace(",", ".")); a.equal(Math.round((n(await page.textContent("#cartSum")) - n(t0))*100), 50);
    a.deepEqual(errors, []); await close();
  },
  "escandallo: cambiar precio y cantidad del mismo paquete se compara con el coste de antes": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"escandallos"});   // antes 1,20 €/1000 ml
    await page.fill('[data-esc="leche"][data-f="precioPaquete"]', "3"); await page.press('[data-esc="leche"][data-f="precioPaquete"]', "Tab"); await page.waitForTimeout(200);
    await page.fill('[data-esc="leche"][data-f="paquete"]', "2000"); await page.press('[data-esc="leche"][data-f="paquete"]', "Tab"); await page.waitForTimeout(200);
    a.equal((await dato(page, "insumos|leche")).costeAnterior, 0.0012); await page.evaluate(() => document.activeElement.blur()); await page.waitForTimeout(200); a.match(await page.textContent('tr:has([data-esc="leche"])'), /▲ 25%/);
    a.deepEqual(errors, []); await close();
  },
  "en el móvil, Escandallos enseña sin deslizar lo pagado, lo que trae y el coste": async (lib, a) => {
    for (const width of [360, 412]){
      const {page, errors, close} = await lib.open({rows:datos(lib), hash:"escandallos", width});
      const t = await page.$eval("#escTable", e => ({ancho:e.scrollWidth, caja:e.parentElement.clientWidth, campo:Math.min(...[...e.querySelectorAll("input")].map(x => x.getBoundingClientRect().width))}));
      a.ok(t.ancho <= t.caja, `la tabla mide ${t.ancho} y caben ${t.caja}`); a.ok(t.campo >= 60, "campo " + t.campo); a.deepEqual(errors, []); await close();
    }
  },
  "la lista de la compra no dice que no hace falta nada cuando faltan datos": async (lib, a) => {
    let {page, errors, close} = await lib.open({hash:"compra"}); a.match(await page.textContent("#shopList"), /Faltan datos/); a.doesNotMatch(await page.textContent("#shopList"), /No hace falta|Os llega/); a.deepEqual(errors, []); await close();
    const rows = datos(lib); rows.find(r => r.col === "insumos" && r.id === "leche").data.minimo = 100;
    ({page, errors, close} = await lib.open({rows, hash:"compra"})); a.match(await page.textContent("#shopList"), /Os llega: Leche/); a.match(await page.textContent("#shopList"), /Faltan datos de: Bebida de coco/); a.deepEqual(errors, []); await close();
  },
  "al borrar un suministro que se usa en recetas, lo avisa antes": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"inventario"});
    await page.click('[data-insedit="leche"]'); await page.click('[data-delins="leche"]'); a.match(await page.textContent('[data-delins="leche"]'), /Lo usan \d+ recetas/);
    a.ok(await dato(page, "insumos|leche")); await page.click('[data-delins="leche"]'); await page.waitForTimeout(200); a.equal(await dato(page, "insumos|leche"), undefined); a.deepEqual(errors, []); await close();
  },
  "con la red lenta, dos toques en «Añadir producto» crean uno solo": async (lib, a) => {
    const {page, errors, close} = await lib.open({hash:"carta", init:[() => { let s; Object.defineProperty(window, "supabase", {configurable:true, get: () => s, set(v){ s = {createClient: (...x) => { const c = v.createClient(...x), f = c.from;
      c.from = (...y) => { const b = f(...y), up = b.upsert; b.upsert = r => ({then: (ok, ko) => new Promise(z => setTimeout(() => z(up(r)), 400)).then(ok, ko)}); return b; }; return c; }}; }}); }, null]});
    await page.$$eval("#v-carta details", l => l.forEach(d => { d.open = true; })); await page.fill("#nName", "Flat white"); await page.fill("#nPrice", "2,60");
    await page.dblclick('#addForm button[type="submit"]'); await page.waitForTimeout(1000);
    a.equal((await todos(page, "menu")).filter(m => m.name === "Flat white").length, 1); a.equal(await page.inputValue("#nName"), ""); a.equal(await page.isEnabled('#addForm button[type="submit"]'), true);
    a.deepEqual(errors, []); await close();
  },
  "«Compré» sin saber cuánto trae el paquete abre la ficha en ese campo": async (lib, a) => {
    const {page, errors, close} = await lib.open({hash:"inventario"}); await page.click('[data-buy="leche"]'); await page.waitForTimeout(200);
    a.equal(await page.evaluate(() => document.activeElement.id), "i-leche-k"); a.equal((await todos(page, "gastos")).length, 0); a.deepEqual(errors, []); await close();
  },
  "lista de la compra: se marca tocando la casilla o el nombre, con 44 px": async (lib, a) => {
    const rows = datos(lib); Object.assign(rows.find(r => r.col === "insumos" && r.id === "leche").data, {stockContado:0, minimo:500});
    const {page, errors, close} = await lib.open({rows, hash:"compra"});
    const b = await page.$eval('label:has([data-shop="leche"])', e => e.getBoundingClientRect().toJSON()); a.ok(b.height >= 44 && b.width >= 44, `${b.width}×${b.height}`);
    await page.click('label:has([data-shop="leche"]) b'); await page.waitForTimeout(100); a.equal(await page.isChecked('[data-shop="leche"]'), true); a.equal(await page.isEnabled("#shopBuy"), true);
    a.deepEqual(errors, []); await close();
  },
  "«¿Seguro?»: si entra un pedido y el botón vuelve a su texto, no borra con un solo toque": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"carta"}); const b = '[data-del="batch"]';
    await page.click('[data-recipe="batch"]'); await page.click(b); a.equal(await page.textContent(b), "¿Seguro?"); await entraPedido(page); await page.waitForTimeout(300); a.equal(await page.textContent(b), "Borrar producto");
    await page.click(b); await page.waitForTimeout(150); a.ok(await dato(page, "menu|batch"), "sigue ahí"); a.equal(await page.textContent(b), "¿Seguro?");
    await page.click(b); await page.waitForTimeout(150); a.equal(await dato(page, "menu|batch"), undefined); a.deepEqual(errors, []); await close();
  },
  "lista del finde: 2 días si no se ha tocado, y sale de las últimas ventas aunque lleven semanas cerrados": async (lib, a) => {
    for (const dias of [3, 40]){
      const rows = datos(lib), n = Date.now(), t = n - dias*864e5; rows.push({col:"cierres", id:"c1", data:{openedAt:t - 36e5, closedAt:t, fondo:150, contado:150, ventas:44, pedidos:20, movs:[], horas:{}, productos:{"hot-latte":{name:"Hot latte", qty:20, c:4400}}}});
      const {page, errors, close} = await lib.open({rows, hash:"compra"}); a.equal(await page.inputValue("#shopDays"), "2");
      a.match((await page.textContent('#shopList tr:has([data-shop="leche"])')).replace(/\u00a0/g, " "), /8 paquetes \(8 l\).*gastáis 4 l\/día · quedan 2 l/); a.deepEqual(errors, []); await close();   // 4 l × 2 + 2 de mínimo − 2
    }
  },
  "en el súper: lo marcado y los paquetes que te llevas siguen al reabrir la app, y se apunta eso": async (lib, a) => {
    const rows = datos(lib); Object.assign(rows.find(r => r.col === "insumos" && r.id === "leche").data, {stockContado:0, minimo:2000});
    const {page, errors, close} = await lib.open({rows, hash:"compra"}); await page.check('[data-shop="leche"]'); await page.fill('[data-shopn="leche"]', "5"); await page.press('[data-shopn="leche"]', "Tab"); await page.waitForTimeout(150);
    a.match(await page.textContent("#shopCount"), /6,00/); await page.reload(); await page.waitForTimeout(1000); a.equal(await page.isChecked('[data-shop="leche"]'), true); a.equal(await page.inputValue('[data-shopn="leche"]'), "5");
    await page.click("#shopBuy"); await page.waitForTimeout(400); a.equal((await dato(page, "insumos|leche")).stockContado, 5000); a.deepEqual((await todos(page, "gastos")).map(g => g.importe), [6]);
    a.deepEqual(errors, []); await close();
  },
  "«Enviar lista» abre el menú de compartir del móvil; cancelar no copia nada": async (lib, a) => {
    const rows = datos(lib); Object.assign(rows.find(r => r.col === "insumos" && r.id === "leche").data, {stockContado:0, minimo:2000});
    const {page, errors, close} = await lib.open({rows, hash:"compra", init:[() => { navigator.share = d => { window.__comp = d.text; return Promise.reject(new DOMException("x", "AbortError")); }; }, null]});
    a.equal(await page.textContent("#shopCopy"), "Enviar lista"); await page.click("#shopCopy"); await page.waitForTimeout(200); a.match(await page.evaluate(() => window.__comp), /- Leche: 2 paquetes \(2 l\)/); a.equal(await page.isVisible(".toast"), false); a.deepEqual(errors, []); await close();
  },
};
