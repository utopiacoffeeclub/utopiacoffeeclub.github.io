// Página de clientes: quien lee el QR dos veces tiene dos pestañas; la vieja no invita a pedir otra vez lo ya pedido.
// Y si se corta la red en la tienda y recarga, vuelve todo lo escrito para repetir el mismo envío
const {abrir, fake} = require("./pedir");
const {servidor, carta} = require("./pedirRpc.test.js").ayuda;
const otra = async (page, hash = "") => { const p = await page.context().newPage(); await p.addInitScript(fake, {xmas:1}); await p.goto("https://app.test/pedir.html" + hash); await p.waitForTimeout(800); return p; };
const vuelve = async p => { await p.bringToFront(); await p.evaluate(() => document.dispatchEvent(new Event("visibilitychange"))); await p.waitForTimeout(1200); };
module.exports = {
  "cafetería: pedido hecho en otra pestaña; al volver a la vieja se ve ese pedido, no la cesta": async (lib, a) => {
    const {page, errors, close} = await abrir(lib, {xmas:1}); await page.click('[data-inc="latte"]');
    const p2 = await otra(page); await p2.fill("#name", "Eva"); await p2.click("#order"); await p2.waitForTimeout(400); a.equal(await p2.isVisible("#vStatus"), true);
    await vuelve(page); a.equal(await page.isVisible("#vStatus"), true); a.equal(await page.isVisible("#order"), false); a.deepEqual(errors, []); await close();
  },
  "tienda: pedido hecho en otra pestaña; la vieja se queda con la cesta vacía, y lo añadido en una se ve en la otra": async (lib, a) => {
    const {page, errors, close} = await abrir(lib, {xmas:1, hash:"tienda"}); await page.click('[data-prod="-101"]'); await page.click("#pAdd");
    const p2 = await otra(page, "#tienda"); await p2.click('#shopLines [data-linc]'); await vuelve(page); a.match(await page.textContent("#shopLines .step"), /2/);
    await p2.bringToFront(); await p2.fill("#sName", "Eva"); await p2.fill("#sMail", "eva@x.es"); await p2.check("#sOk"); await p2.click("#shopOrder"); await p2.waitForTimeout(400); a.equal(await p2.isVisible("#shopDone"), true);
    await vuelve(page); a.equal(await page.isVisible("#shopOrder"), false); a.deepEqual(errors, []); await close();
  },
  "tienda: tras un corte y recargar vuelven nombre, correo y nota, y se manda la misma clave": async (lib, a) => {
    const v = []; let malo = true; const tienda = {abierta:true, recogida:"", productos:[{id:1, cat:"xmas", nombre:"El Gordo", img:"icons/icon-192.png", v:[{id:-6, f:"", m:"", p:7490}]}]};
    const s = servidor((fn, x) => fn === "carta_publica" ? {data:carta} : fn === "tienda_publica" ? {data:tienda} : fn === "pedido_tienda_correo" ? (v.push(x), malo ? {status:504, crudo:""} : {data:{id:"t", token:"x", num:9, total:74.9}}) : {data:null});
    const {page, errors, close} = await lib.open({file:"pedir.html", hash:"tienda", real:s.f});
    await page.click('[data-prod="1"]'); await page.click("#pAdd"); await page.fill("#sName", "Eva"); await page.fill("#sMail", "eva@x.es"); await page.fill("#sNote", "cambia la tableta"); await page.check("#sOk"); await page.click("#shopOrder"); await page.waitForTimeout(300);
    await page.reload(); await page.waitForTimeout(900); malo = false;
    a.deepEqual([await page.inputValue("#sName"), await page.inputValue("#sMail"), await page.inputValue("#sNote")], ["Eva", "eva@x.es", "cambia la tableta"]);
    await page.check("#sOk"); await page.click("#shopOrder"); await page.waitForTimeout(400);
    a.equal(await page.isVisible("#shopDone"), true); a.equal(new Set(v.map(x => x.p_clave)).size, 1); a.deepEqual(errors, []); await close();
  },
};
