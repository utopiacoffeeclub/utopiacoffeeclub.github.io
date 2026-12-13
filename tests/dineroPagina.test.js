// Apartado «Saldos»: tarjetas de Cajón, Casa y Banco, acciones para mover dinero e historial
const H = 3600e3, T0 = Date.now() - 30*H;
function datos(lib, conf = {}, extra = []){
  const rows = lib.seedBase();
  rows.forEach(r => { if (r.col === "config") r.data = {...r.data, cajaFuerte:{saldo:200, desde:T0}, dinero:{inicio:T0, banco:1000}, ...conf}; });
  return rows.concat(extra);
}
const abierta = (fondo = 150, desde = Date.now() - H) => ({col:"turno", id:"actual", data:{open:true, openedAt:desde, fondo, movs:[]}});
const eurA = s => Math.round(Number(s.replace(/[^\d,\-−]/g, "").replace("−", "-").replace(",", ".")) * 100);
const norm = s => s.replace(/[\s\u00a0\u202f]+/g, " ").trim();
// en céntimos, para no depender de los espacios y separadores del formato
const tarjeta = (page, k) => page.$eval(`#salKpis [data-sal="${k}"] b`, e => e.textContent).then(t => eurA(t));
const docs = (page, c) => page.evaluate(c => JSON.parse(JSON.stringify([...__rows.values()].filter(r => r.col === c).map(r => r.data))), c);
async function apunta(page, acc, sitio, importe, concepto){
  await page.selectOption("#salAcc", acc); await page.waitForTimeout(50);
  if (sitio) await page.click(`#salSitio [data-sitio="${sitio}"]`);
  await page.fill("#salAmt", importe);
  if (concepto) await page.fill("#salTxt", concepto);
  await page.click("#salBtn"); await page.click("#salBtn"); await page.waitForTimeout(400);
}
module.exports = {
  "con el nuevo dinero, «Saldos» sustituye a «Caja fuerte» y el enlace antiguo #fuerte lleva a Saldos": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"fuerte"});
    assert.equal(await page.$eval("#v-saldos", v => !v.hidden), true);
    assert.equal(await page.$eval('#subNav [data-page="fuerte"]', b => b.hidden), true);
    assert.equal(await page.$eval('#subNav [data-page="saldos"]', b => b.getAttribute("aria-pressed")), "true");
    assert.deepEqual(errors, []); await close();
  },
  "apagado, #saldos lleva a la caja fuerte de siempre": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, {nuevoDinero:false}), hash:"saldos"});
    assert.equal(await page.$eval("#v-caja", v => !v.hidden), true);
    assert.equal(await page.$eval('#subNav [data-page="saldos"]', b => b.hidden), true);
    assert.deepEqual(errors, []); await close();
  },
  "tres tarjetas y el total es la suma de las tres": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"saldos"});
    assert.equal(await tarjeta(page, "casa"), 20000);
    assert.equal(await tarjeta(page, "banco"), 100000);
    const [cj, cs, bn, tt] = await Promise.all(["cajon","casa","banco","total"].map(k => tarjeta(page, k)));
    assert.equal(tt, cj + cs + bn);
    assert.deepEqual(errors, []); await close();
  },
  "Ingresar en el banco 150 €: Casa 50 € y Banco 1150 €, con un solo movimiento guardado": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"saldos"});
    await apunta(page, "ingreso", null, "150");
    assert.equal(await tarjeta(page, "casa"), 5000);
    assert.equal(await tarjeta(page, "banco"), 115000);
    const f = await docs(page, "fuerte");
    assert.equal(f.length, 1); assert.equal(f[0].de, "casa"); assert.equal(f[0].a, "banco"); assert.equal(f[0].importe, 150);
    assert.equal((await docs(page, "dinero")).length, 0);
    assert.deepEqual(errors, []); await close();
  },
  "Pagar a un proveedor 30 € desde el banco: Banco 970 € y sale en Gastos": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"saldos"});
    await apunta(page, "pago", "banco", "30", "Café Puchero");
    assert.equal(await tarjeta(page, "banco"), 97000);
    assert.equal(await tarjeta(page, "casa"), 20000);
    const g = (await docs(page, "gastos")).find(x => x.concepto === "Café Puchero");
    assert.ok(g, "guarda el gasto"); assert.equal(g.desde, "banco"); assert.equal(g.importe, 30);
    await page.evaluate(() => { location.hash = "gastos"; }); await page.waitForTimeout(300);
    assert.match(await page.$eval("#gastosList", e => e.textContent), /Café Puchero/);
    assert.deepEqual(errors, []); await close();
  },
  "ingresar 150, pagar 30 desde el banco y cuadrar el banco a 1100 €": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"saldos"});
    await apunta(page, "ingreso", null, "150");
    await apunta(page, "pago", "banco", "30", "Leche");
    assert.equal(await tarjeta(page, "banco"), 112000);
    await apunta(page, "cuadre", "banco", "1100");
    assert.equal(await tarjeta(page, "banco"), 110000);
    const d = (await docs(page, "dinero")).find(x => x.tipo === "cuadre");
    assert.equal(d.a, "banco"); assert.equal(d.importe, 1100);
    assert.deepEqual(errors, []); await close();
  },
  "importe vacío, cero o negativo no guarda nada": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"saldos"});
    for (const v of ["", "0", "-5", "abc"]) await apunta(page, "ingreso", null, v);
    await apunta(page, "pago", "banco", "-3");
    assert.equal((await docs(page, "fuerte")).length, 0);
    assert.equal((await docs(page, "dinero")).length, 0);
    assert.equal((await docs(page, "gastos")).filter(g => g.desde).length, 0);
    assert.equal(await tarjeta(page, "casa"), 20000);
    assert.deepEqual(errors, []); await close();
  },
  "Sacar beneficios del banco y meter dinero en casa": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"saldos"});
    await apunta(page, "beneficio", "banco", "100");
    await apunta(page, "entrada", "casa", "20,50");
    assert.equal(await tarjeta(page, "banco"), 90000);
    assert.equal(await tarjeta(page, "casa"), 22050);
    const b = (await docs(page, "dinero"))[0], c = (await docs(page, "fuerte"))[0];
    assert.equal(b.de, "banco"); assert.equal(b.a, "fuera");
    assert.equal(c.de, "fuera"); assert.equal(c.a, "casa");
    assert.deepEqual(errors, []); await close();
  },
  "Cuadrar Casa con lo contado": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"saldos"});
    await apunta(page, "cuadre", "casa", "185");
    assert.equal(await tarjeta(page, "casa"), 18500);
    assert.deepEqual(errors, []); await close();
  },
  "banco sin empezar: formulario «Saldo real del banco hoy» y desde ahí cuenta (sin Bizum anteriores)": async (lib, assert) => {
    const rows = datos(lib, {dinero:{inicio:T0}}, [
      {col:"deudas", id:"d1", data:{nombre:"Ana", importe:3, t:T0, pagado:true, pagadoT:Date.now() - H, metodoPago:"bizum"}}]);
    const {page, errors, close} = await lib.open({rows, hash:"saldos"});
    assert.match(await page.$eval("#v-saldos", e => e.innerText), /Saldo real del banco hoy/i);
    await page.fill("#bancoIni", "500"); await page.click("#bancoIniBtn"); await page.waitForTimeout(400);
    assert.equal(await tarjeta(page, "banco"), 50000);
    assert.deepEqual(errors, []); await close();
  },
  "la tarjeta Cajón enseña las piezas y marca en rojo las que van cortas": async (lib, assert) => {
    const rows = datos(lib, {}, [{col:"cierres", id:"c1", data:{openedAt:T0 + H, closedAt:T0 + 5*H, fondo:150, contado:200, aCasa:50, ventas:0, ventasBizum:0, movs:[],
      queda:{"20":1, "10":4, "5":6, "2":15, "1":10, "0.5":30, "0.2":50, "0.1":50}}}]);
    const {page, errors, close} = await lib.open({rows, hash:"saldos"});
    const corta = await page.$$eval('#salKpis [data-sal="cajon"] [data-pieza].corta', l => l.map(e => e.dataset.pieza));
    assert.deepEqual(corta, ["100"]);
    assert.equal(await page.$$eval('#salKpis [data-sal="cajon"] [data-pieza]', l => l.length) >= 7, true);
    assert.deepEqual(errors, []); await close();
  },
  "Llevar cambio al cajón con la caja cerrada: «Hecho» lo apunta y las monedas quedan completas": async (lib, assert) => {
    const rows = datos(lib, {}, [{col:"cierres", id:"c1", data:{openedAt:T0 + H, closedAt:T0 + 5*H, fondo:150, contado:200, aCasa:50, ventas:0, ventasBizum:0, movs:[],
      queda:{"10":5, "5":6, "2":15, "1":10, "0.5":30, "0.2":50, "0.1":50}}}]);
    const {page, errors, close} = await lib.open({rows, hash:"saldos"});
    await page.selectOption("#salAcc", "cambio"); await page.waitForTimeout(100);
    assert.match(await page.$eval("#salCambio", e => e.innerText), /paquete de 10 monedas de 1 €/);
    await page.click("#salCambio [data-ccambio]"); await page.click("#salCambio [data-ccambio]"); await page.waitForTimeout(400);
    const f = (await docs(page, "fuerte")).find(m => m.tipo === "cambio");
    assert.ok(f, "guarda el cambio"); assert.deepEqual(f.piezas, {traer:{"1":10}, llevar:{"10":1}});
    assert.equal(await page.$$eval('#salKpis [data-sal="cajon"] [data-pieza].corta', l => l.length), 0);
    assert.match(await page.$eval("#salCambio", e => e.innerText), /completas/);
    assert.deepEqual(errors, []); await close();
  },
  "con la caja abierta avisa al mover dinero de Casa (no al cuadrar el banco)": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, {}, [abierta()]), hash:"saldos"});
    await page.selectOption("#salAcc", "entrada"); await page.click('#salSitio [data-sitio="casa"]'); await page.waitForTimeout(50);
    assert.equal(await page.$eval("#salAviso", e => !e.hidden), true);
    assert.match(await page.$eval("#salAviso", e => e.textContent), /ya va a Casa/);
    await page.selectOption("#salAcc", "cuadre"); await page.click('#salSitio [data-sitio="banco"]'); await page.waitForTimeout(50);
    assert.equal(await page.$eval("#salAviso", e => e.hidden), true);
    assert.deepEqual(errors, []); await close();
  },
  "con la caja abierta, llevar dinero de casa al cajón entra en el turno (una sola vez)": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, {}, [abierta()]), hash:"saldos"});
    await apunta(page, "cambio", null, "20");
    assert.equal(await tarjeta(page, "casa"), 18000);
    assert.equal(await tarjeta(page, "cajon"), 17000);
    assert.equal((await docs(page, "fuerte")).length, 0);
    const t = (await docs(page, "turno"))[0];
    assert.equal(t.movs.length, 1); assert.equal(t.movs[0].tipo, "entrada");
    assert.deepEqual(errors, []); await close();
  },
  "cuadre del banco con la caja abierta: solo cuentan los Bizum cobrados después": async (lib, assert) => {
    const now = Date.now(), ab = now - H;
    const rows = datos(lib, {}, [abierta(150, ab),
      {col:"dinero", id:"q1", data:{t:now - 30*60e3, tipo:"cuadre", a:"banco", importe:1100, antes:4}},
      {col:"orders", id:"oa", data:{num:1, customer:"Pepe", items:[], total:4, pay:"bizum", status:"entregado", createdAt:now - 45*60e3, day:lib.dayKey(now)}},
      {col:"orders", id:"ob", data:{num:2, customer:"Lu", items:[], total:2, pay:"bizum", status:"entregado", createdAt:now - 10*60e3, day:lib.dayKey(now)}}]);
    const {page, errors, close} = await lib.open({rows, hash:"saldos"});
    assert.equal((await page.evaluate(() => __dinero.saldos())).banco, 110200);
    assert.deepEqual(errors, []); await close();
  },
  "cuadre del banco a mitad de turno: al cerrar ese turno su Bizum anterior al cuadre no se suma otra vez": async (lib, assert) => {
    const now = Date.now(), ab = now - 2*H;
    const rows = datos(lib, {}, [
      {col:"cierres", id:"c9", data:{openedAt:ab, closedAt:now - 5*60e3, fondo:150, contado:150, aCasa:0, ventas:6, ventasBizum:6, movs:[]}},
      {col:"dinero", id:"q1", data:{t:now - H, tipo:"cuadre", a:"banco", importe:1100, antes:4}}]);
    const {page, errors, close} = await lib.open({rows, hash:"saldos"});
    assert.equal((await page.evaluate(() => __dinero.saldos())).banco, 110200);
    assert.deepEqual(errors, []); await close();
  },
  "al cuadrar el banco con la caja abierta se guarda el Bizum que ya había": async (lib, assert) => {
    const now = Date.now();
    const rows = datos(lib, {}, [abierta(150, now - H),
      {col:"orders", id:"oa", data:{num:1, customer:"Pepe", items:[], total:4, pay:"bizum", status:"entregado", createdAt:now - 45*60e3, day:lib.dayKey(now)}}]);
    const {page, errors, close} = await lib.open({rows, hash:"saldos"});
    await apunta(page, "cuadre", "banco", "1100");
    const d = (await docs(page, "dinero")).find(x => x.tipo === "cuadre");
    assert.equal(d.antes, 4);
    assert.equal(await tarjeta(page, "banco"), 110000);
    assert.deepEqual(errors, []); await close();
  },
  "historial con filtro por sitio": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"saldos"});
    await apunta(page, "pago", "banco", "30", "Vasos");
    await page.click('#salFiltro [data-hf="casa"]'); await page.waitForTimeout(100);
    assert.doesNotMatch(await page.$eval("#salHist", e => e.innerText), /Vasos/);
    await page.click('#salFiltro [data-hf="banco"]'); await page.waitForTimeout(100);
    assert.match(await page.$eval("#salHist", e => e.innerText), /Vasos/);
    assert.deepEqual(errors, []); await close();
  },
  "Apuntar: si cambias la acción, el sitio o el importe tras el primer toque, hay que confirmar otra vez": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"saldos"});
    await page.selectOption("#salAcc", "ingreso"); await page.fill("#salAmt", "150");
    await page.click("#salBtn");                                   // primer toque: pide confirmar «Ingresar 150 €»
    await page.selectOption("#salAcc", "beneficio"); await page.click('#salSitio [data-sitio="casa"]');
    await page.click("#salBtn"); await page.waitForTimeout(300);   // otra acción: no se guarda sin confirmar
    assert.equal((await docs(page, "fuerte")).length, 0, "no guarda una acción que no se ha confirmado");
    assert.match(await page.$eval("#salBtn", e => e.textContent), /\?/);
    await page.fill("#salAmt", "90");
    await page.click("#salBtn"); await page.waitForTimeout(300);   // otro importe: tampoco
    assert.equal((await docs(page, "fuerte")).length, 0, "no guarda otro importe sin confirmar");
    await page.click('#salSitio [data-sitio="banco"]');
    await page.click("#salBtn"); await page.waitForTimeout(300);   // otro sitio: tampoco
    assert.equal((await docs(page, "dinero")).length, 0, "no guarda otro sitio sin confirmar");
    await page.click("#salBtn"); await page.waitForTimeout(400);   // ahora sí, confirmado
    const d = await docs(page, "dinero");
    assert.equal(d.length, 1); assert.equal(d[0].tipo, "beneficio"); assert.equal(d[0].de, "banco"); assert.equal(d[0].importe, 90);
    assert.equal((await docs(page, "fuerte")).length, 0);
    assert.deepEqual(errors, []); await close();
  },
  "Llevar cambio al cajón con la caja cerrada y falta para el fondo: solo el botón «Traigo», sin campo ni «Apuntar»": async (lib, assert) => {
    const rows = datos(lib, {}, [{col:"cierres", id:"c1", data:{openedAt:T0 + H, closedAt:T0 + 5*H, fondo:150, contado:110, aCasa:0, ventas:0, ventasBizum:0, movs:[],
      queda:{"50":1, "20":3}, desglose:{"50":1, "20":3}}}]);
    const {page, errors, close} = await lib.open({rows, hash:"saldos"});
    await page.selectOption("#salAcc", "cambio"); await page.waitForTimeout(100);
    assert.match(norm(await page.$eval("#salCambio", e => e.innerText)), /Traigo 40,00 € de casa/);
    assert.equal(await page.$eval("#salBtn", e => e.offsetParent === null), true, "sin «Apuntar»");
    assert.equal(await page.$eval("#salAmt", e => e.offsetParent === null), true, "sin campo de importe");
    await page.click("#salCambio [data-cfalta]"); await page.click("#salCambio [data-cfalta]"); await page.waitForTimeout(400);
    const f = (await docs(page, "fuerte")).filter(m => m.tipo === "salida");
    assert.equal(f.length, 1); assert.equal(f[0].importe, 40);
    assert.equal(await tarjeta(page, "cajon"), 15000); assert.equal(await tarjeta(page, "casa"), 16000);
    assert.equal(await page.$("#salCambio [data-cfalta]"), null);
    assert.equal(await page.$eval("#salBtn", e => e.offsetParent !== null), true, "con el fondo completo vuelve «Apuntar»");
    await page.selectOption("#salAcc", "ingreso"); await page.waitForTimeout(50);
    assert.equal(await page.$eval("#salAmt", e => e.offsetParent !== null), true, "las otras acciones siguen con su campo");
    assert.deepEqual(errors, []); await close();
  },
};
