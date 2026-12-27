// El matcha es de Tranquilo: su nombre y su logo salen en la carta A4, y no queda nada del proveedor anterior
const fs = require("fs"), path = require("path"), R = path.join(__dirname, "..");
module.exports = {
  "la carta A4 lleva el logo de Tranquilo, cargado, y nada del de antes": async (lib, a) => {
    a.equal(fs.existsSync(path.join(R, "logos/tesuko.png")), false); a.doesNotMatch(fs.readFileSync(path.join(R, "index.html"), "utf8"), /tesuko/i);
    const rows = lib.seedBase(), c = rows.find(r => r.col === "config" && r.id === "app");
    c.data.cartaOrigen = {marcas:{cafe:"Puchero", matcha:"Tranquilo", chai:"Chy chai", limitada:"Oatly"}, logos:{cafe:"logos/puchero.png", matcha:"logos/tranquilo.png", chai:"logos/chy.png", limitada:"logos/oatly.png"},
      filas:[{k:"cafe", n:"Espresso", origen:"Kenia Nyota", proceso:"Lavado"}, {k:"matcha", n:"Matcha", origen:"Japón · Yabukita", proceso:"Primera cosecha"}, {k:"chai", n:"Chai", origen:"Masala chai", proceso:""}]};
    const {page, errors, close} = await lib.open({rows, width:820, hash:"carta"});
    const [w] = await Promise.all([page.context().waitForEvent("page"), page.evaluate(() => { const b = document.createElement("button"); b.dataset.printmenu = "1"; document.body.append(b); b.click(); })]);
    await w.waitForTimeout(1200); await w.setViewportSize({width:820, height:1180});
    const l = await w.$$eval('img[src*="tranquilo"]', x => x.map(i => [i.alt, i.naturalWidth > 0])); a.ok(l.length); a.ok(l.every(([alt, ok]) => alt === "Tranquilo" && ok)); a.match(await w.textContent(".procedencia"), /Yabukita.*Primera cosecha/);
    await w.waitForTimeout(400); await w.screenshot({path:"capturas/carta-a4.png"}); a.deepEqual(errors, []); await close();
  },
  "sin marcas guardadas, el matcha es de Tranquilo": async (lib, a) => {
    const {page, close} = await lib.open({hash:"carta"}); a.equal(await page.inputValue("#mk-matcha"), "Tranquilo"); await close();
  },
};
