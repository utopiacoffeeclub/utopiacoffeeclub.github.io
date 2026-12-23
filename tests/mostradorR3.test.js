// Mostrador, ronda 3: agotado con el ticket abierto, precio que vio el cliente del móvil, bono al recuperar y «Repartido»
const bono = (nombre, d = {}) => ({col:"bonos", id:"b" + nombre, data:{k:nombre.toLowerCase(), nombre, total:10, precio:20, tope:2.5, t:1, usos:{}, ...d}});
const datos = (lib, ...mas) => { const rows = lib.seedBase();
  rows.push({col:"turno", id:"actual", data:{open:true, openedAt:Date.now() - 3600e3, fondo:150, movs:[]}}, ...mas); return rows; };
const web = (lib, d) => ({col:"orders", id:"w1", data:{num:7, customer:"Eva", items:[{id:"hot-latte", name:"Hot latte", qty:2, price:2, station:"barra"}], total:4, status:"porcobrar", origen:"web", metodo:"efectivo", createdAt:Date.now() - 60e3, day:lib.dayKey(), ...d}});
const pedidos = page => page.evaluate(() => [...window.__rows.values()].filter(r => r.col === "orders").map(r => r.data));
const txt = s => s.replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
const leer = async (page, s) => txt(await page.textContent(s));
const carta = (page, id, d) => page.evaluate(([id, d]) => window.utopiaSupabase.rpc("merge_doc", {p_col:"menu", p_id:id, p_patch:d}), [id, d]);
const chips = page => page.$$eval("#mixChips [data-mixit]", l => l.map(b => b.textContent.replace(/\u00a0/g, " ")));
module.exports = {
  "si algo del ticket se agota, avisa al momento y queda marcado en su línea": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib)});
    await page.click('[data-add="hot-latte"]'); await page.click('[data-add="iced-latte"]');
    await carta(page, "hot-latte", {disponible:false}); await page.waitForTimeout(300);
    assert.match(await leer(page, ".toast"), /Hot latte.*agotad/i);
    const l = (await page.$$eval("#cartLines .tline", l => l.map(x => x.textContent)));
    assert.match(l[0], /Agotado/); assert.doesNotMatch(l[1], /Agotado/);
    assert.deepEqual(errors, []); await close();
  },
  "pedido del móvil con algo agotado: la tarjeta lo dice antes de dar el Bizum por recibido": async (lib, assert) => {
    const rows = datos(lib, web(lib, {metodo:"bizum"})); rows.find(r => r.id === "hot-latte").data.disponible = false;
    const {page, errors, close} = await lib.open({rows});
    assert.match(await leer(page, "#webList .lines"), /Hot latte.*Agotado/i);
    assert.deepEqual(errors, []); await close();
  },
  "pedido del móvil: se cobra el precio que vio el cliente, y lo añadido después al de hoy": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, web(lib))});   // lo vio a 2 €; en la carta está a 2,20 €
    await page.click('[data-webpay="w1"]'); await page.waitForTimeout(200);
    assert.equal(await leer(page, "#cartTotal"), "4,00 €"); assert.match(await leer(page, "#cartLines"), /ahora 2,20 €/);
    await page.click('[data-add="hot-latte"]'); assert.equal(await leer(page, "#cartTotal"), "6,20 €");
    await page.click("#sendBtn"); await page.waitForTimeout(500);
    const [o] = await pedidos(page); assert.equal(o.total, 6.2); assert.deepEqual(o.items.map(i => [i.qty, i.price]), [[2, 2], [1, 2.2]]);
    assert.deepEqual(errors, []); await close();
  },
  "pedido del móvil a otro precio pagado con bono: nunca sale un precio negativo": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, web(lib), bono("Eva"))});
    await page.click('[data-webpay="w1"]'); await page.waitForTimeout(200); await page.click("#bonoBox button");
    assert.equal(await leer(page, "#cartTotal"), "4,00 € 0,00 €"); await page.click("#sendBtn"); await page.waitForTimeout(500);
    const [o] = await pedidos(page); assert.equal(o.total, 0); assert.deepEqual(o.items.map(i => i.price), [0]);
    assert.deepEqual(errors, []); await close();
  },
  "recuperar un anulado de bono no deja el bono en negativo: si ya se ha gastado, no lo recupera y lo dice": async (lib, assert) => {
    for (const [otros, vale] of [[9, false], [8, true]]){
      const a = {col:"orders", id:"a1", data:{num:1, customer:"Ana", items:[{id:"hot-latte", name:"Hot latte", qty:2, price:0, precioCarta:2.2, bono:true, station:"barra"}], total:0, pay:"efectivo", bonoId:"bAna", bonoN:2, status:"anulado", prevStatus:"nuevo", cancelledAt:Date.now(), createdAt:Date.now() - 60e3, day:lib.dayKey()}};
      const {page, errors, close} = await lib.open({rows:datos(lib, a, bono("Ana", {usos:{a1:0, x:otros}}))});
      await page.click('#modeBar [data-mode="entregar"]'); await page.evaluate(() => { document.querySelector("#doneBox").open = true; });
      await page.click('#doneList [data-fin="a1"] .pname'); if (vale) await page.click('#doneList [data-restore="a1"]'); else assert.equal(await page.$('#doneList [data-restore="a1"]'), null); await page.waitForTimeout(500);
      const [o] = await pedidos(page), usos = await page.evaluate(() => window.__rows.get("bonos|bAna").data.usos);
      assert.equal(o.status, vale ? "nuevo" : "anulado"); assert.equal(usos.a1, vale ? 2 : 0);
      if (!vale){ assert.match(await leer(page, "#doneList"), /Al bono de Ana solo le queda 1/);
        assert.ok(await page.$eval("#doneList .acts span", e => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect().right <= e.closest(".pend").getBoundingClientRect().right; }), "el motivo se sale de la tarjeta"); }
      assert.deepEqual(errors, []); await close();
    }
  },
  "Repartido: los botones suman lo que paga cada uno, ya con bono y descuento": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, bono("Ana", {usos:{x:9}}))});
    await page.click('[data-add="hot-latte"]'); await page.click('[data-add="iced-matcha-coco"]'); await page.fill("#cust", "Ana"); await page.click('#paySeg [data-pay="mixto"]');
    assert.deepEqual(await chips(page), ["+ Hot latte 2,20 €", "+ Iced matcha coco 3,50 €"]);
    await page.click("#bonoBox button"); assert.deepEqual(await chips(page), ["+ Hot latte 2,20 €", "+ Iced matcha coco 1,00 €"]);
    await page.click("#dtoBtn"); await page.click('[data-dto="50"]'); assert.deepEqual(await chips(page), ["+ Hot latte 1,10 €", "+ Iced matcha coco 0,50 €"]);
    await page.click('#mixChips [data-mixit]'); assert.equal(await page.inputValue("#bizParte"), "1,10"); assert.match(await leer(page, "#mixRest"), /0,50 €/);
    assert.deepEqual(errors, []); await close();
  },
  "con Bizum o Repartido elegido, la barra de abajo no ofrece cobrar en efectivo": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib)});
    await page.click('[data-add="hot-latte"]'); assert.ok(await page.$("#rapido button"));
    for (const m of ["bizum", "mixto"]){ await page.click(`#paySeg [data-pay="${m}"]`); assert.equal(await page.$("#rapido button"), null, m); }
    await page.click('#paySeg [data-pay="efectivo"]'); assert.ok(await page.$("#rapido button"));
    assert.deepEqual(errors, []); await close();
  },
  "a 360 px, «+ Nota» cabe en la fila de los extras y el número de la pestaña no pisa el aviso": async (lib, assert) => {
    const t = {col:"tienda_pedidos", id:"t1", data:{num:1, cliente:"Leo", items:[], total:10, status:"nuevo", createdAt:Date.now()}};
    const {page, errors, close} = await lib.open({rows:datos(lib, t), width:360});
    const r = s => page.$eval(s, e => { const g = document.createRange(); g.selectNodeContents(e); const b = g.getBoundingClientRect(), c = e.getBoundingClientRect(); return {top:c.top, bottom:b.bottom}; });
    assert.ok((await r("#notice")).bottom <= (await r("#shopBadge")).top, "el número pisa el aviso");
    await page.click('[data-add="hot-latte"]');
    const y = await page.$$eval("#cartLines .exchips button", l => l.map(b => Math.round(b.getBoundingClientRect().top + b.offsetHeight/2)));
    assert.equal(new Set(y).size, 1); assert.deepEqual(errors, []); await close();
  },
  "las vueltas siguen a la vista mientras se cuentan (8 s), en un aviso ancho; los demás avisos duran lo de siempre": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), width:360});
    const cobra = async da => { await page.click('[data-add="hot-latte"]'); await page.fill("#cust", "Ana"); await page.fill("#recv", da); await page.click("#sendBtn"); };
    await cobra("20"); await page.waitForTimeout(6000);
    assert.equal(await page.isVisible(".toast"), true); assert.match(await leer(page, ".toast"), /vueltas 17,80 €/);
    assert.ok((await (await page.$(".toast")).boundingBox()).width > 250);
    await cobra(""); await page.waitForTimeout(3200); assert.equal(await page.isVisible(".toast"), false);
    assert.deepEqual(errors, []); await close();
  },
  "el botón de cobrar dice lo que va a pasar: a 0 € no pone «Cobrado», y sin bebidas de cafetera no la nombra": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, bono("Ana"), web(lib))});
    const b = () => leer(page, "#sendBtn");
    await page.click('[data-add="carrot-cake"]'); assert.equal(await b(), "Cobrado");
    await page.click('[data-add="hot-latte"]'); assert.equal(await b(), "Cobrado · enviar a cafetera");
    await page.click("#invBtn"); assert.equal(await b(), "Sin cobro · enviar a cafetera"); await page.click("#invBtn");
    await page.click("#cartLines [data-dec]"); await page.fill("#cust", "Ana"); await page.click("#bonoBox button"); assert.equal(await b(), "Sin cobro · enviar a cafetera");
    await page.click("#cartLines [data-dec]"); await page.click('[data-webpay="w1"]'); await page.waitForTimeout(200); assert.equal(await b(), "Cobrado · pasar a cafetera");
    assert.deepEqual(errors, []); await close();
  },
  "recuperar un pedido del móvil anulado antes de cobrarlo lo devuelve a «Pedidos del móvil», no lo da por cobrado": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, web(lib))});
    await page.click('[data-webcancel="w1"]'); await page.click('[data-webcancel="w1"]'); await page.waitForTimeout(400);
    await page.evaluate(() => { document.querySelector("#doneBox").open = true; });
    await page.click('#doneList [data-fin="w1"] .pname'); await page.click('#doneList [data-restore="w1"]'); await page.waitForTimeout(400);
    const [o] = await pedidos(page); assert.equal(o.status, "porcobrar"); assert.equal(o.canceladoPor, null);
    assert.ok(await page.$('#webList [data-webpay="w1"]')); assert.deepEqual(errors, []); await close();
  },
};
