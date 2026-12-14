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
};
