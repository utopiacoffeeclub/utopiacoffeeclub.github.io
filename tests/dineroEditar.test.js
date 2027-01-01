// Dinero → Caja → «Cierres anteriores»: corregir un cierre ya guardado (total contado, Bizum y nota) con historial
const H = 3600e3, T0 = Date.now() - 30*H;
const cierre = (id, horas, extra = {}) => ({col:"cierres", id, data:{openedAt:T0 + (horas - 0.5)*H, closedAt:T0 + horas*H, fondo:150, contado:206.1, esperado:206.1, diferencia:0,
  ventas:60, pedidos:12, aCasa:56.1, ventasBizum:12.5, desglose:{"20":6, "5":10, "2":6, "1":7, "0.5":13, "0.2":36, "0.1":34}, queda:{"20":5, "5":6, "2":6, "1":7, "0.5":13, "0.2":36, "0.1":34}, ...extra}});
function datos(lib, conf = {}, extra = [cierre("c1", 3)]){
  const rows = lib.seedBase().filter(r => r.col !== "cierres");
  rows.forEach(r => { if (r.col === "config") r.data = {...r.data, cajaFuerte:{saldo:200, desde:T0}, dinero:{inicio:T0, banco:1000}, ...conf}; });
  return rows.concat(extra);
}
const doc = (page, id) => page.evaluate(id => JSON.parse(JSON.stringify(__rows.get("cierres|" + id).data)), id);
const saldo = (page, k) => page.evaluate(k => __dinero.saldos()[k], k);
async function abre(page, id){
  await page.evaluate(() => { location.hash = "cierre"; document.querySelector("#f-closes").open = true; });
  await page.click(`[data-corrige="${id}"]`, {timeout:3000}); await page.waitForTimeout(100);
}
async function guarda(page){ await page.click("#corGuardar"); await page.click("#corGuardar"); await page.waitForTimeout(400); }

module.exports = {
  "corregir el total de 206,10 € a 196,10 €: contado, a casa, diferencia, historial y Casa baja 10 €": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"caja"});
    assert.equal(await saldo(page, "casa"), 25610);
    await abre(page, "c1");
    assert.equal(await page.$eval("#corContado", e => e.value), "206,10");
    await page.fill("#corContado", "196,10");
    await guarda(page);
    const c = await doc(page, "c1");
    assert.equal(c.contado, 196.1); assert.equal(c.aCasa, 46.1); assert.equal(c.diferencia, -10);
    assert.equal(c.ediciones.length, 1); assert.equal(c.ediciones[0].antes.contado, 206.1); assert.equal(c.ediciones[0].antes.aCasa, 56.1);
    assert.ok(c.ediciones[0].antes.desglose, "las piezas de antes quedan en el historial");
    assert.ok(!c.desglose, "las piezas ya no cuadran con el total: se quitan");
    assert.equal(await saldo(page, "casa"), 24610);
    assert.match(await page.$eval("#closesList", e => e.innerText), /corregido/);
    assert.deepEqual(errors, []); await close();
  },
  "corregir el Bizum de 12,50 € a 15 € sube el Banco 2,50 €": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"caja"});
    const antes = await saldo(page, "banco");
    await abre(page, "c1");
    await page.fill("#corBizum", "15");
    await guarda(page);
    const c = await doc(page, "c1");
    assert.equal(c.ventasBizum, 15); assert.equal(c.ediciones[0].antes.ventasBizum, 12.5);
    assert.equal(c.ediciones[0].antes.contado, undefined, "solo guarda lo que cambia");
    assert.ok(c.desglose, "sin tocar el total, las piezas se quedan");
    assert.equal(await saldo(page, "banco") - antes, 250);
    assert.deepEqual(errors, []); await close();
  },
  "corregir un cierre que no es el último avisa de que el cajón siguiente empezó con lo de entonces": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, {}, [cierre("c1", 3), cierre("c2", 6)]), hash:"caja"});
    await abre(page, "c1");
    assert.match(await page.$eval("#corEditor", e => e.innerText), /El cajón del día siguiente empezó con lo que había entonces/);
    await page.click("#corCancelar"); await page.waitForTimeout(100);
    await abre(page, "c2");
    assert.doesNotMatch(await page.$eval("#corEditor", e => e.innerText), /día siguiente/);
    assert.deepEqual(errors, []); await close();
  },
  "con muchos cierres, al tocar «Corregir» el editor queda a la vista": async (lib, assert) => {
    const muchos = Array.from({length:12}, (_, i) => cierre("c" + i, 2 + i*2));
    const {page, errors, close} = await lib.open({rows:datos(lib, {}, muchos), hash:"caja"});
    await abre(page, "c11"); await page.waitForTimeout(500);
    const r = await page.$eval("#corGuardar", e => { const b = e.getBoundingClientRect(); return b.top >= 0 && b.bottom <= innerHeight; });
    assert.equal(r, true);
    assert.deepEqual(errors, []); await close();
  },
  "cancelar no guarda nada": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"caja"});
    await abre(page, "c1");
    await page.fill("#corContado", "100"); await page.fill("#corNota", "prueba");
    await page.click("#corCancelar"); await page.waitForTimeout(300);
    const c = await doc(page, "c1");
    assert.equal(c.contado, 206.1); assert.equal(c.ediciones, undefined); assert.equal(c.nota, undefined);
    assert.equal(await page.$("#corEditor"), null);
    assert.deepEqual(errors, []); await close();
  },
  "si con el total nuevo no llegaba para lo que se quedó en el cajón, no guarda y lo dice": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"caja"});
    await abre(page, "c1");
    await page.fill("#corContado", "140");
    await guarda(page);
    assert.equal((await doc(page, "c1")).contado, 206.1);
    assert.match(await page.$eval(".toast", e => e.textContent), /no llega/);
    assert.deepEqual(errors, []); await close();
  },
  "recontar por piezas: el contador sale cargado y el total sigue a las piezas": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"caja"});
    await abre(page, "c1"); await page.click("#corPiezas summary");
    assert.equal(await page.$eval("#cor-pz-1", e => e.value), "6", "6 billetes de 20 €");
    assert.equal(await page.$eval("#cor-pz-11", e => e.value), "", "sin monedas de 1 c");
    await page.fill("#cor-pz-1", "5");
    assert.equal(await page.$eval("#corContado", e => e.value), "186,10");
    await guarda(page);
    const c = await doc(page, "c1");
    assert.equal(c.contado, 186.1); assert.equal(c.aCasa, 36.1); assert.equal(c.diferencia, -20);
    assert.equal(c.desglose["20"], 5, "las piezas nuevas se guardan");
    assert.equal(c.desglose["5"], 10);
    assert.equal(c.queda["20"], 5, "lo que se quedó en el cajón no cambia");
    assert.equal(c.ediciones[0].antes.desglose["20"], 6, "las piezas de antes quedan en el historial");
    assert.deepEqual(errors, []); await close();
  },
  "recontar por piezas: si faltan piezas de las que se quedaron en el cajón, no guarda y lo dice": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"caja"});
    await abre(page, "c1"); await page.click("#corPiezas summary");
    await page.fill("#cor-pz-3", "5");   // en el cajón se quedaron 6 de 5 €
    await guarda(page);
    const c = await doc(page, "c1");
    assert.equal(c.contado, 206.1); assert.equal(c.desglose["5"], 10);
    assert.match(await page.$eval(".toast", e => e.textContent), /cajón/);
    assert.deepEqual(errors, []); await close();
  },
  "recontar por piezas: enseña qué se quedó en el cajón y qué fue a casa": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"caja"});
    await abre(page, "c1"); await page.click("#corPiezas summary");
    const t = await page.$eval("#corReparto", e => e.innerText);
    assert.match(t, /Se queda en el cajón/i); assert.match(t, /Va a casa/i);
    assert.match(await page.$eval('#corReparto [data-col="cajon"]', e => e.innerText), /5 × 20 €/);
    assert.match(await page.$eval('#corReparto [data-col="casa"]', e => e.innerText), /1 × 20 €/);
    assert.deepEqual(errors, []); await close();
  },
  "mover un billete del cajón a casa: queda y a casa cambian, el total no, y Casa sube 20 €": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"caja"});
    const antes = await saldo(page, "casa");
    await abre(page, "c1"); await page.click("#corPiezas summary");
    await page.click('#corReparto [data-col="cajon"] [data-pz="2000"]');
    assert.match(await page.$eval('#corReparto [data-col="casa"]', e => e.innerText), /2 × 20 €/);
    await guarda(page);
    const c = await doc(page, "c1");
    assert.equal(c.contado, 206.1); assert.equal(c.queda["20"], 4); assert.equal(c.aCasa, 76.1);
    assert.equal(c.desglose["20"], 6, "las piezas contadas no cambian");
    assert.equal(c.ediciones[0].antes.queda["20"], 5); assert.equal(c.ediciones[0].antes.aCasa, 56.1);
    assert.equal(await saldo(page, "casa") - antes, 2000);
    assert.deepEqual(errors, []); await close();
  },
  "mover de casa al cajón: Casa baja": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"caja"});
    await abre(page, "c1"); await page.click("#corPiezas summary");
    await page.click('#corReparto [data-col="casa"] [data-pz="500"]');
    await guarda(page);
    const c = await doc(page, "c1");
    assert.equal(c.queda["5"], 7); assert.equal(c.aCasa, 51.1);
    assert.deepEqual(errors, []); await close();
  },
  "recontar con menos piezas de las que se quedaron: pasándolas a casa sí guarda": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"caja"});
    await abre(page, "c1"); await page.click("#corPiezas summary");
    await page.fill("#cor-pz-3", "5");   // 5 de 5 € (había 10) y en el cajón se quedaron 6
    await page.click('#corReparto [data-col="cajon"] [data-pz="500"]');
    await guarda(page);
    const c = await doc(page, "c1");
    assert.equal(c.contado, 181.1); assert.equal(c.desglose["5"], 5); assert.equal(c.queda["5"], 5);
    assert.equal(c.aCasa, 36.1, "−25 € contados y −5 € en el cajón: a casa 20 € menos");
    assert.deepEqual(errors, []); await close();
  },
  "un cierre sin piezas no enseña el contador": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, {}, [cierre("c1", 3, {desglose:null, queda:null})]), hash:"caja"});
    await abre(page, "c1");
    assert.equal(await page.$("#cor-pz-0"), null);
    assert.deepEqual(errors, []); await close();
  },
  "con el interruptor apagado no sale «Corregir»": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, {nuevoDinero:false}), hash:"caja"});
    await page.evaluate(() => { location.hash = "cierre"; document.querySelector("#f-closes").open = true; });
    assert.equal(await page.$$eval("[data-corrige]", l => l.length), 0);
    assert.deepEqual(errors, []); await close();
  },
};
