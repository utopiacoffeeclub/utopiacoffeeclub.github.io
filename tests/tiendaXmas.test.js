// Tienda (equipo): las Xmas Box salen en la lista de productos y se pueden esconder como los de Puchero
function datos(lib){
  const rows = lib.seedBase();
  rows.push({col:"tienda", id:"catalogo", data:{t:Date.now(), productos:[{id:1, cat:"cafe", nombre:"Brasil", sub:"", img:"icons/icon-192.png", v:[{id:11, f:"250 g", m:"En grano", p:1300}]}]}});
  rows.push({col:"tienda", id:"cajas", data:{productos:[{id:-101, cat:"xmas", grupo:"UTOPÍA XMAS BOX", nombre:"Carbón del bueno", sub:"", img:"img/xmas/carbon.webp", v:[{id:-1, f:"", m:"", p:3090}]}]}});
  return rows;
}
module.exports = {
  "las cajas salen primero en la lista y se pueden esconder": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"tienda"});
    await page.evaluate(() => document.querySelectorAll('#v-tienda details').forEach(d => d.open = true));
    await page.waitForSelector('#tCat [data-thide="-101"]', {timeout:3000});
    const names = await page.$$eval("#tCat .tcat b", bs => bs.map(b => b.textContent));
    assert.deepEqual(names, ["Carbón del bueno", "Brasil"]);
    await page.click('#tCat [data-thide="-101"]'); await page.waitForTimeout(300);
    assert.deepEqual(await page.evaluate(() => window.__rows.get("tienda|ajustes").data.ocultos), [-101]);
    assert.deepEqual(errors, []); await close();
  },
};
