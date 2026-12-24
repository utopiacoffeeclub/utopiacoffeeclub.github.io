// Barra de apartados (Dinero y Almacén) en móviles estrechos: todos los botones caben sin cortarse
// (a 360 y 384 px «Lista de la compra» salía como «Lista de la co» y no se veía que se pudiera deslizar)
async function cabe(lib, assert, width){
  const {page, errors, close} = await lib.open({width});
  for (const g of ["almacen", "dinero"]){
    await page.click(`nav.tabs [data-group="${g}"]`); await page.waitForTimeout(200);
    const r = await page.$eval("#subNav", n => {
      const nb = n.getBoundingClientRect();
      return {sw:n.scrollWidth, cw:n.clientWidth,
        fuera:[...n.querySelectorAll("button")].filter(b => b.offsetParent).filter(b => {
          const x = b.getBoundingClientRect(); return x.right > nb.right + 0.5 || x.left < nb.left - 0.5 || b.scrollWidth > b.clientWidth;
        }).map(b => b.textContent)};
    });
    assert.ok(r.sw <= r.cw, `${g} a ${width} px: la barra se sale (${r.sw} de ${r.cw})`);
    assert.deepEqual(r.fuera, [], `${g} a ${width} px: apartados cortados`);
  }
  assert.deepEqual(errors, []); await close();
}
module.exports = {
  "a 360 px caben todos los apartados de Almacén y Dinero": (lib, assert) => cabe(lib, assert, 360),
  "a 384 px (S26) caben todos los apartados de Almacén y Dinero": (lib, assert) => cabe(lib, assert, 384),
};
