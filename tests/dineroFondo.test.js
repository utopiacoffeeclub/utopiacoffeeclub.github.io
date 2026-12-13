// Fondo ideal de 150 €, reparto del cierre y cambio de monedas (funciones puras, en céntimos)
module.exports = {
  "el fondo ideal vale 150 €": async (lib, assert) => {
    const {page, errors, close} = await lib.open({});
    assert.equal(await page.evaluate(() => __fondo.piezasValor(__fondo.FONDO_A)), 15000);
    assert.deepEqual(await page.evaluate(() => __fondo.fondoPiezas()), {1000:4, 500:6, 200:15, 100:20, 50:30, 20:50, 10:50});
    assert.deepEqual(errors, []); await close();
  },
  "con de sobra, queda el fondo ideal y el resto va a casa": async (lib, assert) => {
    const {page, errors, close} = await lib.open({});
    const r = await page.evaluate(() => __fondo.repartoCierre({5000:1, 2000:3, 1000:4, 500:6, 200:15, 100:20, 50:30, 20:50, 10:50}));
    assert.deepEqual(r.queda, {1000:4, 500:6, 200:15, 100:20, 50:30, 20:50, 10:50});
    assert.equal(r.aCasaC, 11000); assert.equal(r.falta, 0);
    assert.deepEqual(r.aCasa, {5000:1, 2000:3});
    assert.deepEqual(errors, []); await close();
  },
  "el cajón real del 29/11 deja justo 150 € y manda 56,10 € a casa": async (lib, assert) => {
    const {page, errors, close} = await lib.open({});
    const r = await page.evaluate(() => { const have = {2000:6, 500:10, 200:6, 100:7, 50:13, 20:36, 10:34}; const r = __fondo.repartoCierre(have);
      const suma = {}; [r.queda, r.aCasa].forEach(m => Object.entries(m).forEach(([k,n]) => suma[k] = (suma[k]||0) + n));
      return {v:__fondo.piezasValor(r.queda), aCasaC:r.aCasaC, falta:r.falta, suma, have}; });
    assert.equal(r.v, 15000); assert.equal(r.aCasaC, 5610); assert.equal(r.falta, 0);
    assert.deepEqual(r.suma, r.have);   // no se inventa ni se pierde ninguna pieza
    assert.deepEqual(errors, []); await close();
  },
  "con menos de 150 € todo se queda y falta lo que falta": async (lib, assert) => {
    const {page, errors, close} = await lib.open({});
    const r = await page.evaluate(() => __fondo.repartoCierre({2000:5, 100:10}));
    assert.equal(r.falta, 4000); assert.equal(r.aCasaC, 0);
    assert.deepEqual(r.queda, {2000:5, 100:10}); assert.deepEqual(r.aCasa, {});
    assert.deepEqual(errors, []); await close();
  },
  "cambio de monedas: trae paquetes de 10 y lleva billetes por el mismo valor": async (lib, assert) => {
    const {page, errors, close} = await lib.open({});
    const r = await page.evaluate(() => { const c = __fondo.cambioFondo({1000:4, 500:6, 200:15, 100:0, 50:30, 20:50, 10:50, 2000:1}); return {traer:c.traer, llevar:c.llevar, okC:c.okC, v:__fondo.piezasValor(c.llevar)}; });
    assert.equal(r.traer[100], 20); assert.equal(r.v, 2000); assert.equal(r.okC, true);
    assert.deepEqual(errors, []); await close();
  },
  "cambio de monedas: si ya está el fondo, no hay nada que mover; si no cuadra, okC falso": async (lib, assert) => {
    const {page, errors, close} = await lib.open({});
    const a = await page.evaluate(() => __fondo.cambioFondo(__fondo.fondoPiezas()));
    assert.deepEqual(a, {traer:{}, llevar:{}, okC:true});
    const b = await page.evaluate(() => __fondo.cambioFondo({1000:4, 500:6, 200:15, 100:0, 50:30, 20:50, 10:50}));   // faltan monedas y no sobra ningún billete
    assert.equal(b.okC, false);
    assert.deepEqual(errors, []); await close();
  },
  "si no hay combinación exacta de 150 €, deja la cantidad más pequeña que llegue": async (lib, assert) => {
    const {page, errors, close} = await lib.open({});
    const a = await page.evaluate(() => { const r = __fondo.repartoCierre({2000:9}); return {v:__fondo.piezasValor(r.queda), c:r.aCasaC, f:r.falta}; });
    assert.deepEqual(a, {v:16000, c:2000, f:0});
    const b = await page.evaluate(() => { const r = __fondo.repartoCierre({2000:8}); return {v:__fondo.piezasValor(r.queda), c:r.aCasaC, f:r.falta}; });
    assert.deepEqual(b, {v:16000, c:0, f:0});
    const c = await page.evaluate(() => __fondo.repartoCierre({2000:7, 500:1}));   // 145 €
    assert.equal(c.falta, 500); assert.equal(c.aCasaC, 0);
    assert.deepEqual(errors, []); await close();
  },
  "fondoPiezas normaliza a números lo guardado en la configuración": async (lib, assert) => {
    const rows = lib.seedBase(); rows.find(r => r.col === "config").data.fondoPiezas = {"100": 10, "50": "4", "20": -3, "10": "x"};
    const {page, errors, close} = await lib.open({rows});
    assert.deepEqual(await page.evaluate(() => { const f = __fondo.fondoPiezas(); return {c:f[100], v:__fondo.piezasValor(f), k:Object.keys(f).map(Number)}; }), {c:10, v:1200, k:[50,100]});
    assert.deepEqual(errors, []); await close();
  },
};
