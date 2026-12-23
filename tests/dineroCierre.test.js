// Apartado «Cierre» en pasos: cuenta, cuadre, fondo para el próximo día (qué se queda y qué va a casa) y Bizum
const H = 3600e3;
const CAJON_29N = {1:6, 3:10, 4:6, 5:7, 6:13, 7:36, 8:34};   // índice de #d-N → piezas: 6×20 €, 10×5 €, 6×2 €, 7×1 €, 13×50 c, 36×20 c, 34×10 c = 206,10 €
const T0 = Date.now() - 30*H;
function datos(lib, conf = {}, extra = [], abierta = true){
  const rows = lib.seedBase();
  rows.forEach(r => { if (r.col === "config") r.data = {...r.data, cajaFuerte:{saldo:200, desde:T0}, ...conf}; });
  if (abierta) rows.push({col:"turno", id:"actual", data:{open:true, openedAt:Date.now() - H, fondo:150, movs:[]}});
  return rows.concat(extra);
}
const txt = (page, sel) => page.$eval(sel, e => e.innerText.replace(/ /g, " "));
async function cuenta(page, piezas){
  for (const [i, n] of Object.entries(piezas)) await page.fill("#d-" + i, String(n));
  await page.waitForTimeout(100);
}
async function cerrar(page){
  await page.click("#closeBtn"); await page.click("#closeBtn"); await page.waitForTimeout(500);
}
const docs = (page, col) => page.evaluate(c => JSON.parse(JSON.stringify([...__rows.values()].filter(r => r.col === c).map(r => r.data))), col);
const valor = q => Object.entries(q || {}).reduce((s, [d, n]) => s + Math.round(Number(d)*100)*n, 0);
module.exports = {
  "encendido: Dinero enseña «Cierre» y el contador está allí, no en Caja": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"cierre"});
    assert.equal(await page.$eval('#subNav [data-page="cierre"]', b => !b.hidden), true);
    assert.equal(await page.$eval("#v-cierre", v => !v.hidden), true);
    assert.equal(await page.$eval("#denoms", d => !!d.closest("#v-cierre")), true);
    assert.equal(await page.$eval("#closeBtn", d => !!d.closest("#v-cierre")), true);
    assert.equal(await page.$eval("#f-close", f => f.closest("section").hidden), true);
    assert.equal(await page.$$eval("#denoms", l => l.length), 1);
    assert.deepEqual(errors, []); await close();
  },
  "apagado: no hay «Cierre» y Caja cierra como siempre": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, {nuevoDinero:false}), hash:"cierre"});
    assert.equal(await page.$eval('#subNav [data-page="cierre"]', b => b.hidden), true);
    assert.equal(await page.$eval("#v-caja", v => !v.hidden), true);
    assert.equal(await page.$eval("#denoms", d => !!d.closest("#f-close")), true);
    assert.equal(await page.$eval("#f-close", f => f.closest("section").hidden), false);
    await page.click("#f-close summary");
    await page.fill("#d-0", "4");   // 200 €
    await cerrar(page);
    const c = (await docs(page, "cierres")).pop();
    assert.equal(c.contado, 200); assert.equal(c.aCasa, undefined); assert.equal(c.queda, undefined);
    assert.deepEqual(errors, []); await close();
  },
  "al apagar y encender el interruptor, el contador vuelve a Caja y regresa a Cierre": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"equipo"});
    await page.$$eval("details.ajg", l => l.forEach(d => { d.open = true; }));
    await page.click("#dineroToggle"); await page.waitForTimeout(300);
    assert.equal(await page.$eval("#closeBtn", d => !!d.closest("#f-close")), true);
    assert.equal(await page.$eval("#f-close", f => f.closest("section").hidden), false);
    await page.click("#dineroToggle"); await page.waitForTimeout(300);
    assert.equal(await page.$eval("#closeBtn", d => !!d.closest("#v-cierre")), true);
    assert.deepEqual(errors, []); await close();
  },
  "el cajón del 29/11: el paso 3 deja 150,00 € y manda 56,10 € a casa, y el cierre lo guarda": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"cierre"});
    await cuenta(page, CAJON_29N);
    const t = await txt(page, "#cierreReparto");
    assert.match(t, /Se queda en el cajón[\s\S]*150,00 €/i);   // los títulos van en mayúsculas (Bebas)
    assert.match(t, /Va a casa[\s\S]*56,10 €/i);
    await cerrar(page);
    const c = (await docs(page, "cierres")).pop();
    assert.ok(c, "guarda el cierre");
    assert.equal(c.aCasa, 56.1);
    assert.equal(valor(c.queda), 15000);
    assert.ok(Object.keys(c.queda).every(k => ["10","5","2","1","0.5","0.2","0.1","20"].includes(k)), "queda con claves en euros: " + JSON.stringify(c.queda));
    assert.equal(c.contado, 206.1); assert.equal(c.diferencia, 56.1); assert.equal(c.esperado, 150); assert.equal(c.fondo, 150);
    assert.equal(c.desglose["20"], 6);
    assert.deepEqual(errors, []); await close();
  },
  "tocar una pieza de «Va a casa» la pasa al cajón y lo de casa baja": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"cierre"});
    await cuenta(page, CAJON_29N);
    const antes = await page.$eval("#cierreReparto [data-col=casa]", e => Number(e.dataset.tot));
    assert.equal(antes, 5610);
    await page.click('#cierreReparto [data-col=casa] [data-pz="2000"]');
    assert.equal(await page.$eval("#cierreReparto [data-col=casa]", e => Number(e.dataset.tot)), 3610);
    assert.equal(await page.$eval("#cierreReparto [data-col=cajon]", e => Number(e.dataset.tot)), 17000);
    await cerrar(page);
    const c = (await docs(page, "cierres")).pop();
    assert.equal(c.aCasa, 36.1); assert.equal(valor(c.queda), 17000);
    assert.deepEqual(errors, []); await close();
  },
  "con 110 € contados avisa de que faltan 40,00 € y el botón lo apunta de casa al cajón": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"cierre"});
    await cuenta(page, {0:1, 1:3});   // 50 € + 3 × 20 € = 110 €
    const t = await txt(page, "#cierreReparto");
    assert.match(t, /Faltan 40,00 € para el fondo/);
    assert.equal(await page.$eval("#cierreReparto [data-col=casa]", e => Number(e.dataset.tot)), 0);
    await page.click("[data-cfalta]");
    await cerrar(page);
    const c = (await docs(page, "cierres")).pop();
    assert.equal(c.aCasa, 0); assert.equal(valor(c.queda), 11000);
    const f = (await docs(page, "fuerte")).find(m => m.tipo === "salida");
    assert.ok(f, "apunta la salida de casa");
    assert.equal(f.de, "casa"); assert.equal(f.a, "cajon"); assert.equal(f.importe, 40);
    const s = await page.evaluate(() => __dinero.saldos());
    assert.equal(s.cajon, 15000); assert.equal(s.casa, 16000);
    assert.deepEqual(errors, []); await close();
  },
  "tras tocar una pieza (170 € en el cajón), el turno siguiente abre con 170 € y el cajón no cambia": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"cierre"});
    await cuenta(page, CAJON_29N);
    await page.click('#cierreReparto [data-col=casa] [data-pz="2000"]');
    await cerrar(page);
    const antes = (await page.evaluate(() => __dinero.saldos())).cajon;
    assert.equal(antes, 17000);
    await page.evaluate(() => { location.hash = "caja"; }); await page.waitForTimeout(300);
    assert.doesNotMatch(await txt(page, "#fondoHint"), /saca|pasa .* a la caja fuerte/i);
    await page.click("#openBtn"); await page.waitForTimeout(400);
    const t = (await docs(page, "turno"))[0];
    assert.equal(t.open, true); assert.equal(t.fondo, 170);
    assert.equal((await page.evaluate(() => __dinero.saldos())).cajon, antes);
    assert.deepEqual(errors, []); await close();
  },
  "sin caja fuerte, «Faltan 40» con 110 € contados: al abrir, el fondo es 150 €": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, {cajaFuerte:null}), hash:"cierre"});
    await cuenta(page, {0:1, 1:3});
    await page.click("[data-cfalta]");
    await cerrar(page);
    await page.evaluate(() => { location.hash = "caja"; }); await page.waitForTimeout(300);
    await page.click("#openBtn"); await page.waitForTimeout(400);
    assert.equal((await docs(page, "turno"))[0].fondo, 150);
    assert.deepEqual(errors, []); await close();
  },
  "si lo traído de casa llega después de pintar Caja, el fondo de «Abrir caja» se pone al día": async (lib, assert) => {
    const c = {col:"cierres", id:"c1", data:{openedAt:Date.now() - 3*H, closedAt:Date.now() - H, fondo:150, contado:110, esperado:110, diferencia:0, ventas:0, aCasa:0, queda:{"50":1, "20":3}}};
    const {page, errors, close} = await lib.open({rows:datos(lib, {}, [c], false), hash:"caja"});
    assert.equal(await page.$eval("#fondo", i => i.value), "110");
    await page.evaluate(t => supabase.createClient().from("docs").upsert({col:"fuerte", id:"f40", data:{t, tipo:"salida", de:"casa", a:"cajon", importe:40, cierreT:t - 1}}), Date.now() - H + 1);
    await page.waitForTimeout(400);
    assert.equal(await page.$eval("#fondo", i => i.value), "150");
    assert.deepEqual(errors, []); await close();
  },
  "con el interruptor apagado, el fondo al abrir es el de siempre aunque el último cierre tenga aCasa": async (lib, assert) => {
    const c = {col:"cierres", id:"c1", data:{openedAt:Date.now() - 3*H, closedAt:Date.now() - H, fondo:150, contado:206.1, esperado:206.1, diferencia:0, ventas:0, aCasa:36.1, queda:{"20":5}}};
    const {page, errors, close} = await lib.open({rows:datos(lib, {nuevoDinero:false}, [c], false), hash:"caja"});
    await page.click("#openBtn"); await page.waitForTimeout(400);
    assert.equal((await docs(page, "turno"))[0].fondo, 150);
    assert.deepEqual(errors, []); await close();
  },
  "si falla apuntar lo traído de casa, dice que la caja sí se cerró": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"cierre"});
    await cuenta(page, {0:1, 1:3});
    await page.click("[data-cfalta]");
    // La base falsa rechaza lo que se escribe en «fuerte»
    await page.evaluate(() => { const set = __rows.set.bind(__rows); __rows.set = (k, v) => { if (k.startsWith("fuerte|")) throw new Error("sin conexión"); return set(k, v); }; });
    await cerrar(page);
    assert.match(await page.$eval(".toast", e => e.textContent), /Caja cerrada; apunta lo traído de casa desde Cierre/);
    assert.equal((await docs(page, "turno"))[0].open, false);
    assert.equal((await docs(page, "cierres")).length, 1);
    assert.deepEqual(errors, []); await close();
  },
  "lo marcado para apuntar al cerrar no pasa a otro turno si la caja se cierra en otro aparato": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"cierre"});
    await cuenta(page, {0:1, 1:3});
    await page.click("[data-cfalta]");
    assert.equal(await page.$eval("[data-cfalta]", b => b.getAttribute("aria-pressed")), "true");
    // Otro aparato cierra la caja y después se abre otro turno
    const turno = d => page.evaluate(d => supabase.createClient().rpc("merge_doc", {p_col:"turno", p_id:"actual", p_patch:d}), d);
    await turno({open:false, closedAt:Date.now()}); await page.waitForTimeout(300);
    await turno({open:true, openedAt:Date.now(), fondo:150}); await page.waitForTimeout(300);
    assert.equal(await page.$eval("[data-cfalta]", b => b.getAttribute("aria-pressed")), "false");
    assert.deepEqual(errors, []); await close();
  },
  "«Solo el total» con 200 €: van 50 € a casa y no hay piezas": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"cierre"});
    await page.click('#closeMode [data-cm="express"]');
    await page.fill("#closeTotal", "200"); await page.waitForTimeout(100);
    assert.match(await txt(page, "#cierreReparto"), /50,00 €/);
    await cerrar(page);
    const c = (await docs(page, "cierres")).pop();
    assert.equal(c.aCasa, 50); assert.deepEqual(c.queda, {}); assert.equal(c.contado, 200); assert.equal(c.express, true);
    assert.deepEqual(errors, []); await close();
  },
  "cambio de monedas: «Hecho» guarda un cambio de casa al cajón con las piezas y Casa no cambia": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"cierre"});
    await cuenta(page, CAJON_29N);
    assert.match(await txt(page, "#cierreReparto"), /trae de casa/i);
    await page.click("[data-ccambio]");
    await cerrar(page);
    const f = (await docs(page, "fuerte")).find(m => m.tipo === "cambio");
    assert.ok(f, "apunta el cambio");
    assert.equal(f.de, "casa"); assert.equal(f.a, "cajon"); assert.equal(f.importe, 0);
    assert.equal(valor(f.piezas.traer), valor(f.piezas.llevar));
    assert.ok(valor(f.piezas.traer) > 0);
    const s = await page.evaluate(() => __dinero.saldos());
    assert.equal(s.casa, 20000 + 5610); assert.equal(s.cajon, 15000);
    assert.deepEqual(errors, []); await close();
  },
  "después de cerrar, Cierre enseña lo que quedó y deja apuntar lo que falta": async (lib, assert) => {
    const cerrado = {col:"cierres", id:"c1", data:{openedAt:Date.now() - 3*H, closedAt:Date.now() - H, fondo:150, contado:110, esperado:110, diferencia:0, ventas:0, aCasa:0, queda:{"50":1, "20":3}, desglose:{"50":1, "20":3}}};
    const {page, errors, close} = await lib.open({rows:datos(lib, {}, [cerrado], false), hash:"cierre"});
    assert.match(await txt(page, "#cierreCerrada"), /Faltan 40,00 € para el fondo/);
    await page.click("[data-cfalta]"); await page.waitForTimeout(300);
    const f = (await docs(page, "fuerte")).find(m => m.tipo === "salida");
    assert.ok(f && f.importe === 40 && f.de === "casa" && f.a === "cajon");
    assert.equal(await page.$("[data-cfalta]"), null);
    assert.equal((await page.evaluate(() => __dinero.saldos())).cajon, 15000);
    assert.deepEqual(errors, []); await close();
  },
  "lo traído de casa al cajón desde Saldos (sin cierreT) cuenta en Cierre: no vuelve a pedir traerlo": async (lib, assert) => {
    const ct = Date.now() - H;
    const cerrado = {col:"cierres", id:"c1", data:{openedAt:ct - 2*H, closedAt:ct, fondo:150, contado:110, esperado:110, diferencia:0, ventas:0, aCasa:0, queda:{"50":1, "20":3}, desglose:{"50":1, "20":3}}};
    const traido = n => ({col:"fuerte", id:"s" + n, data:{t:ct + 60e3*n, tipo:"salida", de:"casa", a:"cajon", importe:n, concepto:"De casa al cajón"}});
    // Traídos 20 de los 40: falta 20 y el botón propone 20
    let {page, errors, close} = await lib.open({rows:datos(lib, {}, [cerrado, traido(20)], false), hash:"cierre"});
    assert.match(await txt(page, "#cierreCerrada"), /Faltan 20,00 € para el fondo/);
    assert.equal(await page.$eval("[data-cfalta]", b => b.dataset.cfalta), "2000");
    await page.click("[data-cfalta]"); await page.waitForTimeout(300);
    assert.equal((await page.evaluate(() => __dinero.saldos())).cajon, 15000);
    assert.equal((await page.evaluate(() => __dinero.saldos())).casa, 20000 - 4000);
    assert.equal(await page.$("[data-cfalta]"), null);
    assert.deepEqual(errors, []); await close();
    // Traídos los 40: ya no falta nada ni sale el botón
    ({page, errors, close} = await lib.open({rows:datos(lib, {}, [cerrado, traido(40)], false), hash:"cierre"}));
    const t = await txt(page, "#cierreCerrada");
    assert.doesNotMatch(t, /Faltan/);
    assert.match(t, /Traídos de casa 40,00 €/);
    assert.equal(await page.$("[data-cfalta]"), null);
    assert.deepEqual(errors, []); await close();
  },
  "paso 4: el Bizum del turno entra en el banco": async (lib, assert) => {
    const ab = Date.now() - H;
    const rows = datos(lib, {}, [{col:"orders", id:"oa", data:{num:1, customer:"Pepe", items:[], total:4.5, pay:"bizum", status:"entregado", createdAt:ab + 60e3, day:lib.dayKey(ab)}}]);
    const {page, errors, close} = await lib.open({rows, hash:"cierre"});
    assert.match(await txt(page, "#cierreBizum"), /Entran en el banco 4,50 € de Bizum/);
    assert.deepEqual(errors, []); await close();
  },
  "Bizum fuera del turno: el cierre guarda importe e ids, y el banco los cuenta una vez aunque se borren los pedidos": async (lib, assert) => {
    const ab = Date.now() - H, ini = T0;
    const extra = [
      {col:"cierres", id:"c0", data:{openedAt:T0 + H, closedAt:T0 + 3*H, fondo:150, contado:150, ventas:0, ventasBizum:0}},
      {col:"orders", id:"oa", data:{num:1, customer:"Pepe", items:[], total:4, pay:"bizum", status:"entregado", createdAt:ab + 60e3, day:lib.dayKey(ab)}},
      {col:"orders", id:"ov", data:{num:2, customer:"Lu", items:[], total:2, pay:"bizum", metodo:"bizum", paidAt:ab + 120e3, status:"entregado", createdAt:T0 + 2*H, day:lib.dayKey(T0 + 2*H)}},
      {col:"deudas", id:"d1", data:{nombre:"Ana", importe:3, t:T0, pagado:true, pagadoT:ab + 180e3, metodoPago:"bizum"}},
      {col:"tienda_pedidos", id:"t1", data:{cliente:"Eva", total:8, pagado:true, pago:"bizum", paidAt:ab + 240e3, status:"entregado", createdAt:T0}}];
    const rows = datos(lib, {dinero:{inicio:ini, banco:0}}, extra);
    let {page, errors, close} = await lib.open({rows, hash:"cierre"});
    assert.equal((await page.evaluate(() => __dinero.saldos())).banco, 1700);
    await page.click('#closeMode [data-cm="express"]'); await page.fill("#closeTotal", "150");
    await cerrar(page);
    const c = (await docs(page, "cierres")).find(x => x.closedAt > ab);
    assert.equal(c.ventasBizum, 4); assert.equal(c.bizumFuera, 13);
    assert.deepEqual(c.bizumFueraIds.slice().sort(), ["deudas/d1", "orders/ov", "tienda_pedidos/t1"]);
    assert.equal((await page.evaluate(() => __dinero.saldos())).banco, 1700);
    assert.deepEqual(errors, []); await close();
    // Otro día: los pedidos ya se han borrado y la deuda sigue; cada Bizum cuenta una vez
    const despues = rows.filter(r => !(r.col === "orders" || r.col === "turno" || r.col === "tienda_pedidos")).concat([{col:"cierres", id:"c1", data:c}]);
    ({page, errors, close} = await lib.open({rows:despues}));
    assert.equal((await page.evaluate(() => __dinero.saldos())).banco, 1700);
    assert.deepEqual(errors, []); await close();
  },
};
