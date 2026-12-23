// Ajustes → «Trabajo solo» (por dispositivo): al cobrar se abre el pedido para prepararlo y entregarlo, y luego el siguiente
const latte = rows => rows.find(r => r.col === "menu" && r.id === "hot-latte");
async function cobrar(page, nombre){
  await page.click('[data-add="hot-latte"]'); await page.waitForTimeout(100);
  await page.fill("#cust", nombre); await page.fill("#recv", "20"); await page.waitForTimeout(150);
  await page.click("#sendBtn"); await page.waitForTimeout(600);
}
const soloInit = [() => localStorage.setItem("solo", "1"), null];
module.exports = {
  "con Trabajo solo, al cobrar se abre el pedido; se tacha y Entregado vuelve a pedido nuevo": async (lib, assert) => {
    const rows = lib.seedBase(); assert.ok(latte(rows), "la carta de prueba tiene hot-latte");
    const {page, errors, close} = await lib.open({rows, init:soloInit});
    await cobrar(page, "Lucía");
    assert.equal(await page.isVisible("#soloPanel"), true, "se abre el panel del pedido");
    assert.ok((await page.textContent("#soloPanel")).includes("Lucía"));
    assert.equal(await page.isVisible("#menuGrid"), false, "mientras preparas no se ve la carta");
    await page.click("#soloPanel [data-solotick]"); await page.waitForTimeout(150);
    assert.equal(await page.$eval("#soloPanel [data-solotick]", b => b.getAttribute("aria-pressed")), "true");
    await page.click("#soloPanel [data-solodone]"); await page.waitForTimeout(600);
    const o = await page.evaluate(() => [...window.__rows.values()].find(r => r.col === "orders" && r.data.customer === "Lucía").data);
    assert.equal(o.status, "entregado"); assert.ok(o.deliveredAt && o.readyAt);
    assert.equal(await page.isVisible("#soloPanel"), false);
    assert.equal(await page.isVisible("#menuGrid"), true, "vuelve a la pantalla de pedido nuevo");
    assert.deepEqual(errors, []); await close();
  },
  "Lo preparo luego lo deja esperando y Preparar lo vuelve a abrir": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:lib.seedBase(), init:soloInit});
    await cobrar(page, "Pablo");
    await page.click("#soloPanel [data-soloclose]"); await page.waitForTimeout(300);
    assert.equal(await page.isVisible("#soloPanel"), false);
    const o = await page.evaluate(() => [...window.__rows.values()].find(r => r.col === "orders" && r.data.customer === "Pablo"));
    assert.equal(o.data.status, "nuevo");
    await page.click('#modeBar [data-mode="entregar"]'); await page.waitForTimeout(200);
    await page.click(`#pendList [data-soloopen="${o.id}"]`); await page.waitForTimeout(300);
    assert.equal(await page.isVisible("#soloPanel"), true);
    assert.deepEqual(errors, []); await close();
  },
  "sin Trabajo solo todo sigue igual y el interruptor de Ajustes lo activa": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:lib.seedBase()});
    await cobrar(page, "Ana");
    assert.equal(await page.isVisible("#soloPanel"), false);
    assert.equal(await page.$("#soloToggle") !== null, true);
    await page.$eval("#soloToggle", b => b.click()); await page.waitForTimeout(200);
    assert.equal(await page.evaluate(() => localStorage.getItem("solo")), "1");
    assert.equal(await page.$eval("#soloToggle", b => b.getAttribute("aria-pressed")), "true");
    assert.deepEqual(errors, []); await close();
  },
  "con cola: al entregar se abre solo el siguiente que espera, y se puede saltar de uno a otro": async (lib, assert) => {
    const rows = lib.seedBase(), now = Date.now(), m = latte(rows);
    [["q1","Ana",9],["q2","Luis",5]].forEach(([id, customer, min], i) => rows.push({col:"orders", id, data:{num:i+1, customer, items:[{id:m.id, name:m.data.name, qty:1, price:2.2, station:"barra"}], total:2.2, pay:"efectivo", status:"nuevo", createdAt:now - min*60e3, day:lib.dayKey()}}));
    const {page, errors, close} = await lib.open({rows, init:soloInit});
    assert.match(await page.textContent("#soloCola"), /2 esperando/);
    await page.click("#soloCola [data-soloopen]"); await page.waitForTimeout(200);
    assert.equal(await page.$eval("#soloPanel .name", e => e.textContent), "Ana", "primero el que más espera");
    await page.click('#soloPanel [data-soloopen="q2"]'); await page.waitForTimeout(200);
    assert.equal(await page.$eval("#soloPanel .name", e => e.textContent), "Luis");
    await page.click("#soloPanel [data-solodone]"); await page.waitForTimeout(500);
    assert.equal(await page.$eval("#soloPanel .name", e => e.textContent), "Ana");
    await page.click("#soloPanel [data-solodone]"); await page.waitForTimeout(500);
    assert.equal(await page.isVisible("#soloPanel"), false); assert.equal(await page.isVisible("#menuGrid"), true);
    assert.deepEqual(errors, []); await close();
  },
  "un pedido para más tarde no se abre solo al entregar, y dice su hora": async (lib, assert) => {
    const rows = lib.seedBase(), now = Date.now(), m = latte(rows);
    [["q1","Ana",0],["q2","Tarde",now + 60*60e3]].forEach(([id, customer, recoger], i) => rows.push({col:"orders", id, data:{num:i+1, customer, items:[{id:m.id, name:m.data.name, qty:1, price:2.2, station:"barra"}], total:2.2, pay:"efectivo", status:"nuevo", createdAt:now - 5*60e3, day:lib.dayKey(), ...(recoger ? {recoger} : {})}}));
    const {page, errors, close} = await lib.open({rows, init:soloInit});
    await page.click("#soloCola [data-soloopen]"); await page.waitForTimeout(200);
    assert.match(await page.textContent("#soloPanel [data-solodone]"), /pedido nuevo/); assert.match(await page.textContent('#soloPanel [data-soloopen="q2"]'), /para las/);
    await page.click("#soloPanel [data-solodone]"); await page.waitForTimeout(400);
    assert.equal(await page.isVisible("#soloPanel"), false); assert.match(await page.textContent("#soloCola"), /Preparar a Tarde \(\d/);
    assert.deepEqual(errors, []); await close();
  },
};
