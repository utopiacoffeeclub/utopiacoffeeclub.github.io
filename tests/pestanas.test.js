// Pestañas de arriba en móviles estrechos (360 px): letra legible y el globo rojo sin tapar el texto,
// sin cambiar nada a 412 px (S26) ni en el iPad (820 px)
const sinErrores = (assert, errors) => assert.deepEqual(errors, [], "errores de JavaScript en la página");
async function medir(lib, width){
  const {page, errors, close} = await lib.open({width});
  await page.evaluate(() => { for (const id of ["shopBadge","lowBadge"]){ const b = document.getElementById(id); b.textContent = "12"; b.hidden = false; } });
  const m = await page.evaluate(() => {
    const out = {};
    for (const b of document.querySelectorAll(".tabs [data-group]")){
      if (!b.offsetParent) continue;
      const cs = getComputedStyle(b), rg = document.createRange();
      let txt = null; if (b.firstChild.nodeType === 3){ rg.selectNodeContents(b.firstChild); txt = rg.getBoundingClientRect().toJSON(); }
      const g = b.querySelector("b:not([hidden])"), gs = g && getComputedStyle(g);
      out[b.dataset.group] = {fs:parseFloat(cs.fontSize), ls:cs.letterSpacing, pad:cs.padding, btn:b.getBoundingClientRect().toJSON(), txt,
        globo: g && {r:g.getBoundingClientRect().toJSON(), estilo:[gs.top, gs.right, gs.height, gs.fontSize].join(" ")}};
    }
    out.sobra = document.documentElement.scrollWidth - innerWidth;
    return out;
  });
  return {m, errors, close};
}
const corta = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
// Tamaños de las pestañas a 412 y 820 px (a 412 el globo es más pequeño y va más arriba desde la 103, para no tapar el nombre)
const ANTES = {
  412: {grande:20.48, oficina:12.48, globo:"-13px -6px 18px 11.52px"},
  820: {grande:24, oficina:13.6, globo:"-7px -6px 22px 12.8px"},
};
module.exports = {
  "a 360 px Dinero y Almacén se leen y el globo no tapa Mostrador ni Almacén": async (lib, assert) => {
    const {m, errors, close} = await medir(lib, 360);
    assert.ok(m.dinero.fs >= 12, `Dinero a ${m.dinero.fs} px`);
    assert.ok(m.almacen.fs >= 12, `Almacén a ${m.almacen.fs} px`);
    assert.ok(!corta(m.mostrador.globo.r, m.mostrador.txt), "el globo tapa «MOSTRADOR»");
    assert.ok(!corta(m.almacen.globo.r, m.almacen.txt), "el globo tapa «ALMACÉN»");
    for (const g of ["mostrador","cafetera","dinero","almacen"]){ const {txt, btn} = m[g]; assert.ok(txt.left >= btn.left && txt.right <= btn.right, `«${g}» no cabe en su botón`); }
    assert.ok(m.sobra <= 0, `la página se sale ${m.sobra} px`);
    sinErrores(assert, errors); await close();
  },
  "a 412 px y en el iPad (820 px) las pestañas siguen igual": async (lib, assert) => {
    for (const w of [412, 820]){
      const {m, errors, close} = await medir(lib, w), a = ANTES[w];
      assert.equal(m.mostrador.fs, a.grande, `${w}: Mostrador`); assert.equal(m.cafetera.fs, a.grande, `${w}: Cafetera`);
      assert.equal(m.dinero.fs, a.oficina, `${w}: Dinero`); assert.equal(m.almacen.fs, a.oficina, `${w}: Almacén`);
      assert.equal(m.mostrador.globo.estilo, a.globo, `${w}: globo`);
      sinErrores(assert, errors); await close();
    }
  },
};
