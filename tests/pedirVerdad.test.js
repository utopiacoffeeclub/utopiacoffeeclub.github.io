// Página de clientes: privacidad, sellos, tienda y borrado dicen lo que pasa de verdad
const {abrir} = require("./pedir");
const plano = s => s.replace(/\s+/g, " ");
module.exports = {
  "privacidad: dice que se guardan las visitas y los importes, y qué queda en el móvil": async (lib, a) => {
    const {page, errors, close} = await lib.open({file:"privacidad.html", width:360}); const t = plano(await page.textContent("main"));
    a.match(t, /fecha y (el )?importe de tus visitas/); a.match(t, /último pedido/); a.match(t, /tarjeta de sellos/); a.match(t, /sin pagar/); a.doesNotMatch(t, /No hacemos perfiles/);
    a.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); a.deepEqual(errors, []); await close();
  },
  "al pedir no se promete borrar el nombre a los pocos días, haya sellos o no": async (lib, a) => {
    for (const fidelidad of [true, false]){ const {page, close} = await abrir(lib, {carta:{fidelidad}}); const t = await page.textContent("#legalNom"); a.doesNotMatch(t, /se borra/); a.match(t, /visitas/); await close(); }
  },
  "cuando toca la gratis se dice que se descuenta en caja": async (lib, a) => {
    const {page, errors, close} = await abrir(lib, {carta:{fidelidad:true}}); await page.evaluate(() => localStorage.setItem("utopia_sellos", JSON.stringify({van:9, cada:10}))); await page.reload(); await page.waitForTimeout(800);
    a.match(await page.textContent("#sellos"), /próxima bebida es gratis.*en caja/); a.deepEqual(errors, []); await close();
  },
  "tienda: si se agota lo único de la cesta, se explica": async (lib, a) => {
    const {page, errors, close} = await abrir(lib, {xmas:true, hash:"tienda"}); await page.click('[data-prod="-101"]'); await page.click("#pAdd"); await page.fill("#sName", "Eva"); await page.fill("#sMail", "eva@x.es"); await page.check("#sOk");
    await page.evaluate(() => { const t = __rpc.tienda_publica; __rpc.tienda_publica = () => { const r = t(); r.data.productos = r.data.productos.filter(p => p.id !== -101); return r; }; __rpc.pedido_tienda_correo = () => ({data:null, error:{message:"agotado"}}); });
    await page.click("#shopOrder"); await page.waitForTimeout(500); a.equal(await page.isVisible("#shopErr"), true, "la cesta desaparece sin explicación"); a.match(await page.textContent("#shopErr"), /agotar|disponible/); a.deepEqual(errors, []); await close();
  },
  "tienda: un corte de red al enviar no dice que no ha llegado": async (lib, a) => {
    const {page, errors, close} = await abrir(lib, {xmas:true, hash:"tienda"}); await page.click('[data-prod="-101"]'); await page.click("#pAdd"); await page.fill("#sName", "Eva"); await page.fill("#sMail", "eva@x.es"); await page.check("#sOk");
    await page.evaluate(() => { __rpc.pedido_tienda_correo = () => ({data:null, error:{message:"TypeError: Load failed"}}); }); await page.click("#shopOrder"); await page.waitForTimeout(300);
    a.match(await page.textContent("#shopErr"), /no sabemos si/); a.deepEqual(errors, []); await close();
  },
  "borrar los datos con un pedido en curso avisa de que dejará de verlo": async (lib, a) => {
    const {page, errors, close} = await abrir(lib); await page.click('[data-inc="cafe-solo"]'); await page.fill("#name", "Eva"); await page.click("#order"); await page.waitForTimeout(300); await page.click("#wipe");
    a.match(await page.textContent("#wipe"), /pedido en curso/); a.deepEqual(errors, []); await close();
  },
};
