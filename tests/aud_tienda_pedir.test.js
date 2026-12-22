// Auditoría de la tienda en pedir.html (clientes): molienda, cesta, envío y seguimiento
const pedir = require("./pedir");
const txt = s => s.replace(/\u00a0/g, " ").replace(/\s+/g, " ");
const datosCliente = async page => { await page.fill("#sName", "Lucía Gómez"); await page.fill("#sMail", "lucia@x.es"); await page.check("#sOk"); };
module.exports = {
  "la molienda elegida es la que se manda, y dos moliendas son dos líneas": async (lib, assert) => {
    const {page, errors, close} = await pedir.abrir(lib, {xmasMolienda:true, hash:"tienda"});
    for (const m of ["Molido fino", "Molido grueso"]){ await page.click('[data-prod="-104"]'); await page.click(`[data-m="${m}"]`); await page.click("#pAdd"); }
    await page.click('[data-linc="-14"]'); assert.match(txt(await page.textContent("#shopTotal")), /134,70 €/);
    await datosCliente(page); await page.click("#shopOrder"); await page.waitForTimeout(400);
    assert.deepEqual(await page.evaluate(() => window.__fake.pedidos[0].p_items), [{v:-14, q:2}, {v:-24, q:1}]);
    assert.ok(await page.isVisible("#shopDone")); assert.deepEqual(errors, []); await close();
  },
  "cambiar de formato mantiene la molienda si existe y si no enseña la que se va a pedir": async (lib, assert) => {
    const {page, errors, close} = await pedir.abrir(lib, {hash:"tienda"});
    await page.click('[data-prod="1"]'); await page.click('[data-m="Molido"]'); await page.click('[data-f="1 kg"]');
    assert.match(txt(await page.textContent('[data-m][aria-pressed="true"]')), /En grano/); assert.match(txt(await page.textContent("#pAdd")), /39,90 €/);
    await page.click("#pAdd"); await page.reload(); await page.waitForTimeout(800);
    assert.equal((await page.$$("#shopLines .line")).length, 1, "la cesta sigue al recargar"); assert.deepEqual(errors, []); await close();
  },
  "doble toque en «Hacer pedido» manda uno solo": async (lib, assert) => {
    const {page, errors, close} = await pedir.abrir(lib, {xmas:true, hash:"tienda"});
    await page.evaluate(() => { const f = window.__rpc.pedido_tienda_correo; window.__rpc.pedido_tienda_correo = async a => { await new Promise(r => setTimeout(r, 400)); return f(a); }; });
    await page.click('[data-prod="-101"]'); await page.click("#pAdd"); await datosCliente(page);
    await page.dblclick("#shopOrder"); await page.waitForTimeout(1000);
    assert.equal(await page.evaluate(() => window.__fake.pedidos.length), 1); assert.deepEqual(errors, []); await close();
  },
  "seguimiento: listo y pagado no dice que pague al recogerlo; con error de red no se pierde": async (lib, assert) => {
    const {page, errors, close} = await pedir.abrir(lib, {hash:"cafe"});
    await page.evaluate(() => { localStorage.setItem("utopia_tienda_pedidos", JSON.stringify([{id:"a", token:"1", t:Date.now()}, {id:"b", token:"2", t:Date.now()}]));
      window.__rpc.estado_tienda = a => a.p_id === "a" ? {data:{status:"preparado", num:3, total:20.9, pagado:true, items:[{qty:1, nombre:"<b>x</b>", f:"", m:"Molido fino"}]}, error:null} : Promise.reject(new TypeError("Failed to fetch")); });
    await page.click("#tabShop"); await page.waitForTimeout(500);
    const t = txt(await page.textContent("#shopMine")); assert.match(t, /Listo para recoger/); assert.match(t, /Ya está pagado/); assert.ok(!/Pagas al recogerlo/.test(t)); assert.match(t, /<b>x<\/b>/);
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem("utopia_tienda_pedidos")).length), 2); assert.deepEqual(errors, []); await close();
  },
  "si algo de la cesta se agota al enviar, se quita y se avisa": async (lib, assert) => {
    const {page, errors, close} = await pedir.abrir(lib, {xmas:true, hash:"tienda"});
    await page.click('[data-prod="-101"]'); await page.click("#pAdd"); await page.click('[data-cat="cafe"]'); await page.click('[data-prod="1"]'); await page.click("#pAdd"); await datosCliente(page);
    await page.evaluate(() => { const t = window.__rpc.tienda_publica; window.__rpc.tienda_publica = () => { const r = t(); r.data.productos = r.data.productos.filter(p => p.id !== -101); return r; }; window.__rpc.pedido_tienda_correo = () => ({data:null, error:{message:"agotado"}}); });
    await page.click("#shopOrder"); await page.waitForTimeout(500);
    assert.equal((await page.$$("#shopLines .line")).length, 1); assert.ok(await page.isVisible("#shopErr")); assert.match(txt(await page.textContent("#shopTotal")), /11,50 €/); assert.deepEqual(errors, []); await close();
  },
};
