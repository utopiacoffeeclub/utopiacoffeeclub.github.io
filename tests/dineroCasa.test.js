// Saldos → «Contar la caja fuerte»: contador por monedas y billetes, diferencia con lo que debería haber y guardar el conteo
const H = 3600e3, T0 = Date.now() - 30*H;
function datos(lib, conf = {}, extra = []){
  const rows = lib.seedBase();
  rows.forEach(r => { if (r.col === "config") r.data = {...r.data, cajaFuerte:{saldo:200, desde:T0}, dinero:{inicio:T0, banco:1000}, ...conf}; });
  return rows.concat(extra);
}
const abierta = () => ({col:"turno", id:"actual", data:{open:true, openedAt:Date.now() - H, fondo:150, movs:[]}});
const eurA = s => Math.round(Number(s.replace(/[^\d,\-−]/g, "").replace("−", "-").replace(",", ".")) * 100);
const tarjeta = (page, k) => page.$eval(`#salKpis [data-sal="${k}"] b`, e => e.textContent).then(t => eurA(t));
const docs = (page, c) => page.evaluate(c => JSON.parse(JSON.stringify([...__rows.values()].filter(r => r.col === c).map(r => r.data))), c);
const txt = (page, sel) => page.$eval(sel, e => e.innerText.replace(/[\s  ]+/g, " "));
// pone n piezas de la denominación d (en euros) en el contador de casa
const pon = async (page, d, n) => { await page.fill(`#casaDenoms [data-cd="${d}"]`, String(n)); await page.waitForTimeout(30); };
async function abre(page){ await page.click("#casaContar"); await page.waitForTimeout(100); }
async function guarda(page){ await page.click("#casaGuardar"); await page.click("#casaGuardar"); await page.waitForTimeout(400); }

module.exports = {
  "Saldos tiene «Contar la caja fuerte» con las mismas monedas y billetes que el cierre y total en vivo": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"saldos"});
    assert.match(await page.$eval("#casaContar", e => e.textContent), /Contar la caja fuerte/);
    assert.equal(await page.$eval("#casaConteo", e => e.hidden), true, "cerrado hasta tocar el botón");
    await abre(page);
    assert.equal(await page.$eval("#casaConteo", e => !e.hidden), true);
    assert.equal(await page.$$eval("#casaDenoms [data-cd]", l => l.length), 12);
    await pon(page, 50, 2); await pon(page, 0.5, 3);
    assert.match(await txt(page, "#casaArqueo"), /Contado 101,50/);
    assert.deepEqual(errors, []); await close();
  },
  "contar casa no toca el contador del cierre": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, {}, [abierta()]), hash:"saldos"});
    await abre(page); await pon(page, 20, 5);
    await page.evaluate(() => { location.hash = "cierre"; }); await page.waitForTimeout(300);
    assert.equal(await page.$eval("#d-1", e => e.value), "", "el 20 € del cierre sigue vacío");
    assert.deepEqual(errors, []); await close();
  },
  "enseña lo que debería haber y la diferencia: sobran, faltan o cuadra": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"saldos"});
    await abre(page);
    assert.match(await txt(page, "#casaArqueo"), /Debe haber 200,00/);
    await pon(page, 50, 4); await pon(page, 1, 5);
    assert.match(await txt(page, "#casaArqueo"), /Sobran 5,00/);
    await pon(page, 1, 0); await pon(page, 20, 0); await pon(page, 50, 3); await pon(page, 20, 2);
    assert.match(await txt(page, "#casaArqueo"), /Faltan 10,00/);
    await pon(page, 10, 1);
    assert.match(await txt(page, "#casaArqueo"), /Cuadra/);
    assert.deepEqual(errors, []); await close();
  },
  "«Guardar conteo» apunta un cuadre de casa con las piezas y Casa pasa a lo contado": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"saldos"});
    await abre(page); await pon(page, 50, 3); await pon(page, 10, 2); await pon(page, 0.5, 4);
    await guarda(page);
    const f = (await docs(page, "fuerte")).filter(m => m.tipo === "cuadre");
    assert.equal(f.length, 1);
    assert.equal(f[0].a, "casa"); assert.equal(f[0].importe, 172); assert.equal(f[0].concepto, "Caja fuerte contada");
    assert.deepEqual(f[0].piezas, {"50":3, "10":2, "0.5":4});
    assert.equal(await tarjeta(page, "casa"), 17200);
    assert.deepEqual(errors, []); await close();
  },
  "sin piezas no deja guardar": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"saldos"});
    await abre(page); await guarda(page);
    assert.equal((await docs(page, "fuerte")).length, 0);
    assert.match(await page.$eval(".toast", e => e.textContent), /Cuenta/);
    assert.deepEqual(errors, []); await close();
  },
  "con la caja abierta avisa en una línea pero deja guardar": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, {}, [abierta()]), hash:"saldos"});
    await abre(page);
    assert.equal(await page.$eval("#casaAviso", e => !e.hidden), true);
    await pon(page, 20, 1); await guarda(page);
    assert.equal((await docs(page, "fuerte")).filter(m => m.tipo === "cuadre").length, 1);
    assert.deepEqual(errors, []); await close();
  },
  "casa sin empezar: el conteo la pone en marcha con lo contado": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, {cajaFuerte:null}), hash:"saldos"});
    await abre(page); await pon(page, 50, 1);
    assert.match(await txt(page, "#casaArqueo"), /Contado 50,00/);
    await guarda(page);
    assert.equal(await tarjeta(page, "casa"), 5000);
    assert.deepEqual(errors, []); await close();
  },
  "con el interruptor apagado no aparece el contador": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, {nuevoDinero:false}), hash:"fuerte"});
    assert.equal(await page.$eval("#casaContar", e => e.offsetParent === null), true);
    assert.deepEqual(errors, []); await close();
  },
  "casaPiezas(): último conteo, menos lo traído al cajón y más lo que fue a casa en cierres posteriores": async (lib, assert) => {
    const conteo = {col:"fuerte", id:"c1", data:{t:T0 + H, tipo:"cuadre", a:"casa", importe:70, piezas:{"20":2, "1":30}, concepto:"Caja fuerte contada"}};
    const cambio = {col:"fuerte", id:"c2", data:{t:T0 + 2*H, tipo:"cambio", de:"casa", a:"cajon", importe:0, piezas:{traer:{"1":20}, llevar:{"20":1}}}};
    const cierre = {col:"cierres", id:"k1", data:{openedAt:T0 + 2.5*H, closedAt:T0 + 3*H, contado:45, fondo:150, esperado:45, diferencia:0, ventas:0, pedidos:0, aCasa:40, desglose:{"20":4, "1":5}, queda:{"20":2, "1":5}}};
    let r = await lib.open({rows:datos(lib), hash:"saldos"});
    assert.equal(await r.page.evaluate(() => __dinero.casaPiezas()), null, "sin conteo no se saben las piezas");
    await r.close();
    r = await lib.open({rows:datos(lib, {}, [conteo, cambio]), hash:"saldos"});
    assert.deepEqual(await r.page.evaluate(() => __dinero.casaPiezas()), {100:10, 2000:3});
    await r.close();
    r = await lib.open({rows:datos(lib, {}, [conteo, cambio, cierre]), hash:"saldos"});
    assert.deepEqual(await r.page.evaluate(() => __dinero.casaPiezas()), {100:10, 2000:5});
    await r.close();
    const soloTotal = {col:"cierres", id:"k2", data:{openedAt:T0 + 3.5*H, closedAt:T0 + 4*H, contado:200, fondo:150, esperado:200, diferencia:0, ventas:0, pedidos:0, aCasa:50}};
    r = await lib.open({rows:datos(lib, {}, [conteo, cierre, soloTotal]), hash:"saldos"});
    assert.equal(await r.page.evaluate(() => __dinero.casaPiezas()), null, "un cierre sin piezas después del conteo: ya no se saben");
    assert.deepEqual(r.errors, []); await r.close();
  },
  "Cierre paso 3: si en casa no hay las monedas del cambio, avisa «En casa solo hay…»": async (lib, assert) => {
    const CAJON_29N = {1:6, 3:10, 4:6, 5:7, 6:13, 7:36, 8:34};
    const conteo = piezas => ({col:"fuerte", id:"c1", data:{t:T0 + H, tipo:"cuadre", a:"casa", importe:200, piezas, concepto:"Caja fuerte contada"}});
    const paso3 = async extra => {
      const {page, errors, close} = await lib.open({rows:datos(lib, {}, [abierta(), ...extra]), hash:"cierre"});
      for (const [i, n] of Object.entries(CAJON_29N)) await page.fill("#d-" + i, String(n));
      await page.waitForTimeout(150);
      const t = await txt(page, "#cierreReparto"); assert.deepEqual(errors, []); await close(); return t;
    };
    // en casa hay 3 de 1 € y este cierre manda otra a casa: 4, y para el fondo hay que traer 20
    assert.match(await paso3([conteo({"50":2, "1":3})]), /En casa solo hay 4 monedas de 1 € \(hacen falta 20\)/);
    assert.match(await paso3([conteo({"50":2, "1":3})]), /Trae de casa/, "sigue diciendo qué traer: es un aviso, no bloquea");
    assert.doesNotMatch(await paso3([]), /En casa/, "sin conteo de casa no se avisa");
    assert.doesNotMatch(await paso3([conteo({"2":50, "1":50, "0.5":50, "0.2":100, "0.1":100})]), /En casa/, "con monedas de sobra no se avisa");
  },
};
