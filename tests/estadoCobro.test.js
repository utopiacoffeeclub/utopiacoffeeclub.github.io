// Auditoría: pedido del móvil cobrado a medias, nombres, estado que se queda entre clientes, anulaciones
const turno = (min = 60) => ({col:"turno", id:"actual", data:{open:true, openedAt:Date.now() - min*60e3, fondo:150, movs:[]}});
const ped = (lib, id, customer, min, d = {}) => { const t = Date.now() - min*60e3; return {col:"orders", id, data:{num:Number(id.replace(/\D/g, "")) || 1, customer, items:[{id:"hot-latte", name:"Hot latte", qty:1, price:2.2, station:"barra"}], total:2.2, pay:"pendiente", status:"entregado", createdAt:t, day:lib.dayKey(t), ...d}}; };
const pedidos = page => page.evaluate(() => [...window.__rows.values()].filter(r => r.col === "orders").map(r => r.data));
const remoto = (page, id, d) => page.evaluate(([id, d]) => window.utopiaSupabase.rpc("merge_doc", {p_col:"orders", p_id:id, p_patch:d}), [id, d]);
module.exports = {
  "pedido del móvil cobrado en otro aparato mientras lo cobras: no se crea otro": async (lib, assert) => {
    const rows = lib.seedBase(); rows.push(turno(), ped(lib, "w1", "Luis", 2, {status:"porcobrar", metodo:"bizum", pay:null}));
    const {page, errors, close} = await lib.open({rows});
    await page.click('[data-webpay="w1"]'); await page.waitForTimeout(300);
    await remoto(page, "w1", {status:"nuevo", pay:"bizum"}); await page.waitForTimeout(400);
    await page.click("#sendBtn"); await page.waitForTimeout(500);
    assert.equal((await pedidos(page)).length, 1); assert.deepEqual(errors, []); await close();
  },
  "dos «Nº 3» de días distintos no son la misma persona": async (lib, assert) => {
    const rows = lib.seedBase(); rows.push(turno(), ped(lib, "a3", "Nº 3", 1500), ped(lib, "b3", "Nº 3", 1));
    const {page, errors, close} = await lib.open({rows});
    assert.equal(await page.textContent("#unpaidCount"), "2 personas"); assert.deepEqual(errors, []); await close();
  },
  "«Dejarlo» en un pedido del móvil no deja la invitación puesta al siguiente cliente": async (lib, assert) => {
    const rows = lib.seedBase(); rows.push(turno(), ped(lib, "w1", "Luis", 2, {status:"porcobrar", pay:null}));
    const {page, errors, close} = await lib.open({rows});
    await page.click('[data-webpay="w1"]'); await page.click("#invBtn"); await page.click("#webStop"); await page.waitForTimeout(150);
    await page.click('[data-add="hot-latte"]'); await page.fill("#cust", "Eva"); await page.click("#sendBtn"); await page.waitForTimeout(400);
    assert.equal((await pedidos(page)).find(o => o.customer === "Eva").total, 2.2); assert.deepEqual(errors, []); await close();
  },
  "vaciar la comanda a mano quita la invitación": async (lib, assert) => {
    const rows = lib.seedBase(); rows.push(turno());
    const {page, errors, close} = await lib.open({rows});
    await page.click('[data-add="hot-latte"]'); await page.click("#invBtn"); await page.click('[data-dec="hot-latte"]');
    await page.click('[data-add="hot-latte"]'); await page.fill("#cust", "Eva"); await page.click("#sendBtn"); await page.waitForTimeout(400);
    assert.equal((await pedidos(page))[0].total, 2.2); assert.deepEqual(errors, []); await close();
  },
  "anular un pedido de antes de abrir que se cobró en esta caja quita su entrada": async (lib, assert) => {
    const rows = lib.seedBase(); const t = turno(1); rows.push(t, ped(lib, "o1", "Miguel", 3));
    const {page, errors, close} = await lib.open({rows});
    await page.click("#f-unpaid summary"); await page.click('[data-who="miguel"] .pname'); await page.click("[data-upcharge]"); await page.waitForTimeout(400);
    await page.click("#doneSum"); await page.click('[data-fin="o1"] .pname'); await page.click('[data-cancel="o1"]'); await page.click('[data-cancel="o1"]'); await page.waitForTimeout(500);
    const r = await page.evaluate(() => [window.__rows.get("orders|o1").data.status, window.__rows.get("turno|actual").data.movs]);
    assert.equal(r[0], "anulado"); assert.equal(r[1].reduce((s, m) => s + (m.tipo === "entrada" ? 1 : -1)*m.importe, 0), 0); assert.deepEqual(errors, []); await close();
  },
  "nombres y notas con comillas o HTML no rompen Mostrador, solo, cierre ni Cafetera": async (lib, assert) => {
    const mal = `<img src=x onerror="window.__xss=1">"'&\\ ]`;
    for (const [role, hash] of [["caja", ""], ["barra", ""], ["caja", "cierre"]]){
      const rows = lib.seedBase(); rows.push(turno(), ped(lib, "o1", mal, 2, {status:"nuevo"}), ped(lib, "o2", mal, 3, {status:"listo"}), ped(lib, "o3", mal, 4), ped(lib, "o4", mal, 5, {status:"porcobrar"}));
      rows.filter(r => r.col === "orders").forEach(r => { r.data.items[0].note = mal; r.data.items[0].name = mal; });
      const {page, errors, close} = await lib.open({rows, role, hash, init:[() => localStorage.setItem("solo", "1"), null]});
      if (role === "caja" && !hash){ await page.click("#f-unpaid summary"); await page.click("[data-who] .pname"); await page.waitForTimeout(100); await page.click("[data-upcharge]"); await page.waitForTimeout(500);
        assert.ok((await pedidos(page)).filter(o => o.status !== "porcobrar").every(o => o.pay === "efectivo")); await page.click("#soloCola [data-soloopen]"); }
      if (hash) await page.click("[data-repcobra]");
      await page.waitForTimeout(200);
      assert.equal(await page.evaluate(() => window.__xss || document.querySelectorAll('img[src="x"]').length), 0); assert.deepEqual(errors, []); await close();
    }
  },
  "Cafetera: tachar, destachar antes de 2 s y Listo seguido de volver a cafetera": async (lib, assert) => {
    const rows = lib.seedBase(); rows.push(turno(), ped(lib, "o1", "Ana", 2, {status:"nuevo"}));
    const {page, errors, close} = await lib.open({rows, role:"barra", width:820, init:[() => localStorage.setItem("limpia", "1"), null]});
    await page.click("[data-tick]"); await page.waitForTimeout(500); await page.click("[data-tick]"); await page.waitForTimeout(2200);
    assert.equal((await pedidos(page))[0].status, "nuevo");
    await page.click("[data-done]"); await page.waitForTimeout(300); assert.equal((await pedidos(page))[0].status, "listo");
    await remoto(page, "o1", {status:"nuevo", readyAt:null}); await page.waitForTimeout(300);
    assert.equal(await page.isEnabled("[data-done]"), true); await page.click("[data-tick]"); await page.waitForTimeout(2500);
    assert.equal((await pedidos(page))[0].status, "listo"); assert.deepEqual(errors, []); await close();
  },
};
