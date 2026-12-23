// Pedidos abiertos de días anteriores: salen aparte en «De otros días», sin contar ni avisar; se pueden archivar
// (interruptor en Ajustes → Equipo, encendido por defecto)
function datos(lib, conf){
  const rows = lib.seedBase(), now = Date.now(), ayer = now - 26*3600e3;
  if (conf) rows.forEach(r => { if (r.col === "config") r.data = {...r.data, ...conf}; });
  const latte = {id:"iced-latte", name:"Iced latte", qty:1, price:2.5, station:"barra"}, tarta = {id:"carrot-cake", name:"Carrot cake", qty:1, price:3, station:"cocina"};
  rows.push({col:"orders", id:"a1", data:{num:41, customer:"Maximiliano", items:[latte, tarta], total:5.5, status:"nuevo", pay:"pendiente", createdAt:ayer, day:lib.dayKey(ayer)}});
  rows.push({col:"orders", id:"a2", data:{num:42, customer:"Eustaquio", items:[latte], total:2.5, status:"listo", pay:"efectivo", createdAt:ayer + 60e3, readyAt:ayer + 120e3, day:lib.dayKey(ayer)}});
  rows.push({col:"orders", id:"h1", data:{num:1, customer:"Belén", items:[latte], total:2.5, status:"listo", pay:"efectivo", createdAt:now - 2*60e3, readyAt:now - 60e3, day:lib.dayKey(now)}});
  rows.push({col:"orders", id:"h2", data:{num:2, customer:"Nuria", items:[latte], total:2.5, status:"nuevo", pay:"efectivo", createdAt:now - 60e3, day:lib.dayKey(now)}});
  return rows;
}
async function entregar(page){ await page.click('#modeBar [data-mode="entregar"]'); await page.waitForTimeout(200); }
const txt = (page, sel) => page.$eval(sel, e => e.textContent).catch(() => "");
const fila = (page, id) => page.evaluate(id => JSON.parse(JSON.stringify(window.__rows.get("orders|" + id).data)), id);
module.exports = {
  "por defecto, los pedidos de ayer salen aparte en «De otros días», cerrado, al final de Para entregar": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib)});
    await entregar(page);
    const ready = await txt(page, "#readyList"), pend = await txt(page, "#pendList");
    assert.ok(ready.includes("Belén"), "el pedido de hoy sigue en Para entregar");
    assert.ok(!ready.includes("Eustaquio"), "el listo de ayer no se mezcla con los de hoy");
    assert.ok(pend.includes("Nuria") && !pend.includes("Maximiliano"), "en Esperando a la cafetera solo los de hoy: " + pend);
    assert.equal(await page.$eval("#pendCount", e => e.textContent), "1");
    assert.equal(await page.$eval("#readyCount", e => e.textContent), "1");
    assert.equal(await page.$eval("#modeBadge", e => e.textContent), "1", "el contador de Entregar no cuenta los de ayer");
    assert.equal(await page.$eval("#otrosSec", e => !e.hidden && !!e.offsetParent), true, "se ve el apartado");
    assert.equal(await page.$eval("#otrosSec", e => !!e.closest("#readySec")), true, "está dentro de Para entregar");
    assert.match(await txt(page, "#otrosSec summary"), /De otros días \(2\)/);
    assert.equal(await page.$eval("#f-otros", e => e.open), false, "cerrado por defecto");
    const otros = await txt(page, "#otrosList");
    assert.ok(otros.includes("Maximiliano") && otros.includes("Eustaquio"), otros);
    assert.match(otros, /ayer \d\d:\d\d|\d\d\/\d\d/, "con la fecha");
    assert.deepEqual(errors, []); await close();
  },
  "en la Cafetera no salen los pedidos de otros días ni cuentan": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), role:"barra", width:820, hash:"barra"});
    const g = await txt(page, "#barGrid");
    assert.ok(g.includes("Nuria"), "el de hoy sí sale");
    assert.ok(!g.includes("Maximiliano"), "el de ayer no sale en la Cafetera");
    assert.equal(await page.$eval("#barCount", e => e.textContent), "1");
    assert.deepEqual(errors, []); await close();
  },
  "los pedidos de ayer no hacen saltar el aviso de «más de 5 min»": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), clock:true});
    await page.clock.fastForward("00:31");
    const t = await txt(page, ".toast");
    assert.ok(!/Maximiliano/.test(t), "aviso: " + t);
    assert.equal(await page.$eval("#pendList", e => e.querySelector(".late") === null), true);
    assert.deepEqual(errors, []); await close();
  },
  "«Archivar todos» avisa de lo que queda sin cobrar y con otro toque los archiva sin tocar el cobro": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib)});
    await entregar(page);
    await page.click("#f-otros summary"); await page.waitForTimeout(150);
    await page.click("#otrosArchivar"); await page.waitForTimeout(150);
    const aviso = await txt(page, "#otrosArchivar");
    assert.match(aviso, /sin cobrar/i, aviso); assert.ok(aviso.includes("5,50"), "dice cuánto queda sin cobrar: " + aviso);
    assert.equal((await fila(page, "a1")).status, "nuevo", "con un solo toque no archiva");
    await page.click("#otrosArchivar"); await page.waitForTimeout(600);
    const a1 = await fila(page, "a1"), a2 = await fila(page, "a2"), h1 = await fila(page, "h1"), h2 = await fila(page, "h2");
    assert.equal(a1.status, "entregado"); assert.equal(a2.status, "entregado");
    assert.equal(a1.pay, "pendiente", "sigue sin cobrar"); assert.equal(a2.pay, "efectivo");
    assert.equal(a1.total, 5.5);
    assert.equal(h1.status, "listo", "el de hoy no se toca"); assert.equal(h2.status, "nuevo");
    assert.equal(await page.$eval("#otrosSec", e => e.hidden), true, "ya no queda nada de otros días");
    assert.ok((await txt(page, "#readyList")).includes("Belén"));
    assert.deepEqual(errors, []); await close();
  },
  "si todos están cobrados, «Archivar todos» pide el segundo toque sin hablar de cobros": async (lib, assert) => {
    const rows = datos(lib); rows.find(r => r.id === "a1").data.pay = "efectivo";
    const {page, errors, close} = await lib.open({rows});
    await entregar(page);
    await page.click("#f-otros summary"); await page.waitForTimeout(150);
    await page.click("#otrosArchivar"); await page.waitForTimeout(150);
    const aviso = await txt(page, "#otrosArchivar");
    assert.doesNotMatch(aviso, /sin cobrar/i); assert.match(aviso, /otra vez/i, aviso);
    await page.click("#otrosArchivar"); await page.waitForTimeout(600);
    assert.equal((await fila(page, "a1")).status, "entregado");
    assert.deepEqual(errors, []); await close();
  },
  "con el interruptor apagado todo sale como antes, mezclado": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, {otrosDias:false})});
    await entregar(page);
    assert.ok((await txt(page, "#readyList")).includes("Eustaquio"));
    assert.ok((await txt(page, "#pendList")).includes("Maximiliano"));
    assert.equal(await page.$eval("#readyCount", e => e.textContent), "2");
    assert.equal(await page.$eval("#modeBadge", e => e.textContent), "3");
    assert.equal(await page.$eval("#otrosSec", e => e.hidden), true);
    assert.deepEqual(errors, []); await close();
  },
  "el interruptor de Ajustes → Equipo está encendido por defecto y se puede apagar": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"equipo"});
    assert.match(await txt(page, "#otrosToggle"), /Separar los pedidos de otros días/);
    assert.equal(await page.$eval("#otrosToggle", b => b.getAttribute("aria-pressed")), "true");
    await page.$$eval("details.ajg", l => l.forEach(d => { d.open = true; }));
    await page.click("#otrosToggle"); await page.waitForTimeout(300);
    assert.equal(await page.$eval("#otrosToggle", b => b.getAttribute("aria-pressed")), "false");
    assert.equal(await page.evaluate(() => window.__rows.get("config|app").data.otrosDias), false);
    await page.evaluate(() => location.hash = "pedidos"); await page.waitForTimeout(300);
    await entregar(page);
    assert.ok((await txt(page, "#readyList")).includes("Eustaquio"), "apagado, vuelve a salir mezclado");
    assert.deepEqual(errors, []); await close();
  },
};
