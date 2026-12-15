// Tienda: apartado «Xmas Box» con las cajas de Navidad (productos propios, no de Puchero)
const {abrir} = require("./pedir");
module.exports = {
  "si hay cajas, la tienda abre en «Xmas Box» y es la primera pestaña": async (lib, assert) => {
    const {page, errors, close} = await abrir(lib, {hash:"tienda", xmas:true});
    await page.waitForSelector("#shopCats button");
    const cats = await page.$$eval("#shopCats button", bs => bs.map(b => [b.textContent, b.getAttribute("aria-pressed")]));
    assert.deepEqual(cats[0], ["Xmas Box", "true"], "Xmas Box no es la primera ni está elegida: " + JSON.stringify(cats));
    const txt = await page.textContent("#shopList");
    assert.ok(txt.includes("Carbón del bueno") && txt.includes("30,90"), "no sale la caja con su precio");
    assert.ok(!txt.includes("Brasil Cerrado"), "en Xmas Box salen productos de café");
    assert.equal(await page.$eval('[data-prod="-101"] img', i => getComputedStyle(i).objectFit), "contain", "la foto de la caja se recorta");
    assert.deepEqual(errors, []); await close();
  },
  "sin cajas no aparece el apartado y se abre en Café": async (lib, assert) => {
    const {page, errors, close} = await abrir(lib, {hash:"tienda"});
    await page.waitForSelector("#shopCats button");
    const cats = await page.$$eval("#shopCats button", bs => bs.map(b => b.textContent));
    assert.ok(!cats.includes("Xmas Box")); assert.equal(cats[0], "Café");
    assert.deepEqual(errors, []); await close();
  },
  "se puede pedir una caja y se manda su variación": async (lib, assert) => {
    const {page, errors, close} = await abrir(lib, {hash:"tienda", xmas:true});
    await page.click('[data-prod="-101"]'); await page.waitForSelector(".psheet");
    assert.equal(await page.$$eval(".psheet [data-f], .psheet [data-m]", x => x.length), 0, "la caja enseña formato o molienda");
    await page.click("#pAdd");
    await page.fill("#sName", "Lucía Pérez"); await page.fill("#sMail", "lucia@example.com"); await page.check("#sOk");
    await page.click("#shopOrder"); await page.waitForSelector("#shopDone:not([hidden])");
    const sent = await page.evaluate(() => window.__fake.pedidos.at(-1));
    assert.deepEqual(sent.p_items, [{v:-1, q:1}]);
    assert.ok((await page.textContent("#dItems")).includes("Carbón del bueno"));
    assert.deepEqual(errors, []); await close();
  },
  "en las cajas con café se elige la molienda y se manda esa variación": async (lib, assert) => {
    const {page, errors, close} = await abrir(lib, {hash:"tienda", xmas:true, xmasMolienda:true});
    await page.click('[data-prod="-104"]'); await page.waitForSelector(".psheet");
    const ms = await page.$$eval(".psheet [data-m]", bs => bs.map(b => [b.textContent, b.getAttribute("aria-pressed")]));
    assert.deepEqual(ms, [["En grano","true"],["Molido fino","false"],["Molido grueso","false"]]);
    await page.click('.psheet [data-m="Molido grueso"]'); await page.click("#pAdd");
    assert.ok((await page.textContent("#shopLines")).includes("Molido grueso"));
    await page.fill("#sName", "Lucía Pérez"); await page.fill("#sMail", "lucia@example.com"); await page.check("#sOk");
    await page.click("#shopOrder"); await page.waitForSelector("#shopDone:not([hidden])");
    assert.deepEqual((await page.evaluate(() => window.__fake.pedidos.at(-1))).p_items, [{v:-24, q:1}]);
    assert.deepEqual(errors, []); await close();
  },
  "Xmas Box lleva su cabecera navideña con luces, y el botón su gorro": async (lib, assert) => {
    const {page, errors, close} = await abrir(lib, {hash:"tienda", xmas:true});
    await page.waitForSelector(".xmasban");
    assert.ok((await page.textContent(".xmasban")).includes("Utopía Xmas Box"));
    assert.ok(await page.$$eval(".xmasban .bulbs i", x => x.length) >= 10, "faltan las luces");
    assert.equal(await page.$$eval('#shopCats [data-cat="xmas"] svg', x => x.length), 1, "el botón no lleva gorro");
    await page.click('#shopCats [data-cat="cafe"]');
    assert.equal(await page.$$eval(".xmasban", x => x.length), 0, "la cabecera sale también en Café");
    assert.deepEqual(errors, []); await close();
  },
  "con «reducir movimiento» las luces no parpadean": async (lib, assert) => {
    const {page, errors, close} = await abrir(lib, {hash:"tienda", xmas:true});
    await page.emulateMedia({reducedMotion:"reduce"});
    await page.waitForSelector(".xmasban .bulbs i");
    assert.equal(await page.$eval(".xmasban .bulbs i", i => getComputedStyle(i).animationName), "none");
    assert.deepEqual(errors, []); await close();
  },
};
