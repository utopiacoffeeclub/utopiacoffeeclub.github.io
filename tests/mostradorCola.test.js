// Mostrador, un sábado con cola: cambiar de cliente a medias, red lenta, bono, pedidos del móvil. Total visto = guardado = caja
const cliente = (nombre, veces = 1) => ({col:"clientes", id:nombre.toLowerCase(), data:{nombre, veces, t:1, ultimo:[], toma:{}}});
const bono = (nombre, d = {}) => ({col:"bonos", id:"b" + nombre, data:{k:nombre.toLowerCase(), nombre, total:10, precio:20, tope:2.5, t:1, usos:{}, ...d}});
const datos = (lib, ...mas) => { const rows = lib.seedBase();
  rows.push({col:"turno", id:"actual", data:{open:true, openedAt:Date.now() - 60e3, fondo:150, movs:[]}}, ...mas); return rows; };
const pedidos = page => page.evaluate(() => [...window.__rows.values()].filter(r => r.col === "orders").map(r => r.data));
const txt = s => s.replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
const total = async page => txt(await page.textContent("#cartTotal"));
const lenta = (page, ms) => page.evaluate(ms => { const s = window.utopiaSupabase, from = s.from;
  s.from = t => { const b = from(t), up = b.upsert; b.upsert = r => { up(r); const then = b.then; b.then = (ok, ko) => new Promise(z => setTimeout(z, ms)).then(() => then(ok, ko)); return b; }; return b; }; }, ms);
const web = (lib, d) => ({col:"orders", id:"w1", data:{num:7, customer:"Eva", items:[{id:"cafe-solo", name:"Café solo", qty:1, price:1.5, station:"barra"}], total:1.5, status:"porcobrar", web:true, metodo:"efectivo", createdAt:Date.now() - 60e3, day:lib.dayKey(), ...d}});
module.exports = {
  "el bono y el regalo de un cliente no pasan solos al siguiente nombre": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, bono("Ana"), bono("Luis"), cliente("Eva", 9), cliente("Sara", 9))});
    await page.click('[data-add="hot-latte"]');
    await page.fill("#cust", "Ana"); await page.click("#bonoBox button"); assert.equal(await total(page), "2,20 € 0,00 €");
    await page.fill("#cust", "Luis"); assert.equal(await total(page), "2,20 €");
    await page.fill("#cust", "Eva"); await page.click("[data-loyal]"); assert.equal(await total(page), "2,20 € 0,00 €");
    await page.fill("#cust", "Sara"); assert.equal(await total(page), "2,20 €");
    assert.deepEqual(errors, []); await close();
  },
  "todo pagado con el bono: no se puede dejar «sin cobrar» un pedido de 0 €": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, bono("Ana"))});
    await page.click('[data-add="hot-latte"]'); await page.fill("#cust", "Ana"); await page.click('#paySeg [data-pay="mixto"]'); await page.click("#bonoBox button");
    assert.equal(await page.isVisible("#sendLater"), false); assert.equal(await page.isVisible("#paySeg"), false); assert.equal(await page.isVisible("#mixArea"), false);
    await page.click("#sendBtn"); await page.waitForTimeout(400);
    const [o] = await pedidos(page); assert.equal(o.total, 0); assert.equal(o.pay, "efectivo"); assert.equal(o.bonoN, 1);
    assert.deepEqual(errors, []); await close();
  },
  "red lenta: lo que se apunta al siguiente mientras se guarda no se borra": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib)}); await lenta(page, 2500);
    await page.click('[data-add="hot-latte"]'); await page.fill("#cust", "Ana"); await page.click("#sendBtn"); await page.waitForTimeout(500);
    await page.click('[data-add="iced-latte"]'); await page.fill("#cust", "Luis"); await page.waitForTimeout(3500);
    assert.equal(await page.inputValue("#cust"), "Luis"); assert.equal((await page.$$("#cartLines .tline")).length, 1);
    await page.click("#sendBtn"); await page.waitForTimeout(3500);
    assert.deepEqual((await pedidos(page)).map(o => [o.num, o.customer, o.items.map(i => i.id).join()]), [[1, "Ana", "hot-latte"], [2, "Luis", "iced-latte"]]);
    assert.deepEqual(errors, []); await close();
  },
  "si la base rechaza el pedido, el ticket vuelve entero; si ya hay otro, queda apuntado arriba": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib)});
    const falla = ms => page.evaluate(ms => { const s = window.utopiaSupabase, from = s.__from || (s.__from = s.from);
      s.from = t => { const b = from(t); b.upsert = () => { b.then = (ok, ko) => new Promise(z => setTimeout(z, ms)).then(() => ok({error:{code:"42501", message:"permission denied"}})); return b; }; return b; }; }, ms);
    await falla(50); await page.click('[data-add="hot-latte"]'); await page.click('#cartLines [data-ex="avena"]'); await page.fill("#cust", "Ana"); await page.click("#dtoBtn"); await page.fill("#dtoEur", "1"); await page.fill("#recv", "5");
    await page.click("#sendBtn"); await page.waitForTimeout(500);
    assert.equal(await page.isVisible("#sendErr"), true); assert.equal(await page.inputValue("#cust"), "Ana"); assert.equal(await page.inputValue("#recv"), "5"); assert.equal(await total(page), "2,20 € 1,20 €");
    await falla(1000); await page.click("#sendBtn"); await page.waitForTimeout(500); await page.click('[data-add="iced-latte"]'); await page.waitForTimeout(1300);
    assert.match(txt(await page.textContent("#noEnviado")), /Pedido de Ana: 1,20 €/); assert.match(txt(await page.textContent("#cartLines")), /Iced latte/i);
    assert.deepEqual(errors, []); await close();
  },
  "doble toque en Cobrado: un pedido y nada en el ticket del siguiente": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib)});
    await page.click('[data-add="hot-latte"]'); await page.fill("#cust", "Ana"); await page.$eval("#sendBtn", e => e.scrollIntoView({block:"center"})); await page.waitForTimeout(500);
    const b = await (await page.$("#sendBtn")).boundingBox(); await page.mouse.click(b.x + 80, b.y + 15); await page.waitForTimeout(180); await page.mouse.click(b.x + 80, b.y + 15); await page.waitForTimeout(500);
    assert.equal((await pedidos(page)).length, 1); assert.equal((await page.$$("#cartLines .tline")).length, 0);
    assert.deepEqual(errors, []); await close();
  },
  "sin conexión: el aviso también dice las vueltas, y al volver hay un solo pedido con todo": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, bono("Ana"))});
    await page.context().setOffline(true); await page.click('[data-add="hot-latte"]'); await page.click('[data-add="iced-latte"]'); await page.click('[data-add="carrot-cake"]');
    await page.fill("#cust", "Ana"); await page.click("#bonoBox button"); await page.click("#dtoBtn"); await page.fill("#dtoEur", "0,50");
    assert.equal(await total(page), "7,70 € 2,50 €"); await page.click('#paySeg [data-pay="mixto"]'); await page.fill("#bizParte", "1"); await page.fill("#recv", "5"); await page.click("#sendBtn"); await page.waitForTimeout(500);
    assert.match(txt(await page.textContent(".toast")), /sin conexión.*vueltas 3,50 €/); assert.equal((await pedidos(page)).length, 0);
    await page.context().setOffline(false); await page.waitForTimeout(1500);
    const l = await pedidos(page); assert.equal(l.length, 1); assert.deepEqual([l[0].total, l[0].parteBizum, l[0].received, l[0].change, l[0].descuento, l[0].bonoN], [2.5, 1, 5, 3.5, 0.5, 2]);
    assert.equal(await page.evaluate(() => Object.values(window.__rows.get("bonos|bAna").data.usos).reduce((a, x) => a + x, 0)), 2);
    assert.deepEqual(errors, []); await close();
  },
  "Bizum del móvil: avisa si le tocaba una gratis, sin tocar el importe": async (lib, assert) => {
    for (const [veces, toca] of [[9, true], [3, false]]){
      const {page, errors, close} = await lib.open({rows:datos(lib, cliente("Eva", veces), web(lib, {metodo:"bizum"}))});
      assert.equal(/A Eva le toca gratis \(visita 10\)/.test(txt(await page.textContent("#webList"))), toca);
      await page.click("[data-webbizum]"); await page.click("[data-webbizum]"); await page.waitForTimeout(400);
      assert.equal(/le tocaba una gratis/.test(await page.textContent(".toast")), toca);
      const [o] = await pedidos(page); assert.equal(o.total, 1.5); assert.equal(o.pay, "bizum");
      assert.deepEqual(errors, []); await close();
    }
  },
  "al vaciar el ticket no se queda lo que daba el anterior": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib)});
    await page.click('[data-add="hot-latte"]'); await page.fill("#recv", "20"); await page.click("#cartLines [data-dec]");
    await page.click('[data-add="hot-latte"]'); assert.equal(await page.inputValue("#recv"), ""); assert.equal(txt(await page.textContent("#changeAmt")), "0,00 €");
    assert.deepEqual(errors, []); await close();
  },
  "cobrar un pedido del móvil con un ticket a medias pide confirmar antes de borrarlo": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, web(lib))});
    await page.click('[data-add="hot-latte"]'); await page.click('[data-webpay="w1"]'); await page.waitForTimeout(150);
    assert.match(txt(await page.textContent("#cartLines")), /Hot latte/i);
    await page.click('[data-webpay="w1"]'); await page.waitForTimeout(200); assert.equal(await page.inputValue("#cust"), "Eva");
    assert.deepEqual(errors, []); await close();
  },
  "móvil para más tarde con cosas de solo servir: se cobra y espera en Para entregar": async (lib, assert) => {
    const hora = Date.now() + 60*60e3;
    for (const metodo of ["bizum", "efectivo"]){
      const {page, errors, close} = await lib.open({rows:datos(lib, web(lib, {metodo, recoger:hora, items:[{id:"cookie", name:"Cookie", qty:1, price:1.5, station:"cocina"}]}), {col:"menu", id:"cookie", data:{name:"Cookie", price:1.5, group:"Repostería", station:"cocina"}})});
      if (metodo === "bizum"){ await page.click("[data-webbizum]"); await page.click("[data-webbizum]"); }
      else { await page.click("[data-webpay]"); await page.waitForTimeout(100); await page.click("#sendBtn"); }
      await page.waitForTimeout(500);
      const [o] = await pedidos(page); assert.equal(o.pay, metodo); assert.equal(o.total, 1.5); assert.equal(o.status, "listo", metodo);
      await page.click('#modeBar [data-mode="entregar"]'); assert.match(txt(await page.textContent("#readyList")), /Para las/);
      assert.deepEqual(errors, []); await close();
    }
  },
  "tocar otra vez una bebida que lleva nota abre otra línea sin la nota": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib)});
    await page.click('[data-add="hot-latte"]'); await page.click("[data-opennote]"); await page.fill("[data-note]", "muy caliente"); await page.click('[data-add="hot-latte"]');
    await page.fill("#cust", "Ana"); await page.click("#sendBtn"); await page.waitForTimeout(400);
    const [o] = await pedidos(page); assert.deepEqual(o.items.map(i => [i.qty, i.note]), [[1, "muy caliente"], [1, ""]]); assert.equal(o.total, 4.4);
    assert.deepEqual(errors, []); await close();
  },
  "«Usar nº» y luego escribir el nombre: cuenta el nombre, con su bono": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, bono("Ana"))});
    await page.click('[data-add="hot-latte"]'); await page.click("#useNum"); await page.fill("#cust", "Ana");
    assert.equal(await page.getAttribute("#useNum", "aria-pressed"), "false"); assert.equal(await page.isVisible("#bonoBox button"), true);
    assert.deepEqual(errors, []); await close();
  },
  "el aviso rojo se quita al corregir": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib)});
    await page.click('[data-add="hot-latte"]'); await page.click("#sendBtn"); assert.equal(await page.isVisible("#sendErr"), true);
    await page.fill("#cust", "Ana"); assert.equal(await page.isVisible("#sendErr"), false);
    assert.deepEqual(errors, []); await close();
  },
};
