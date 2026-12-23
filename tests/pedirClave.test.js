// Un corte de red al pedir no duplica: el reintento lleva la misma clave; un pedido distinto, otra
const {abrir} = require("./pedir.js");
module.exports = {
  "tras un corte, repetir manda la misma clave; si cambia el pedido o ya entró, otra": async (lib, a) => {
    const {page, errors, close} = await abrir(lib, {error:"TypeError: Failed to fetch", falla:{pedido_cliente_pago:2}}); await page.click('[data-inc="cafe-solo"]'); await page.fill("#name", "Eva");
    for (let i = 0; i < 2; i++){ await page.click("#order"); await page.waitForTimeout(300); }
    a.match(await page.textContent("#err"), /no saldrá dos veces/);
    await page.click('[data-inc="cafe-solo"]'); await page.click("#order"); await page.waitForTimeout(400);
    const k = await page.evaluate(() => __fake.pedidos.map(x => x.p_clave)); a.equal(k.length, 3); a.equal(k[0], k[1]); a.notEqual(k[1], k[2]); a.match(k[0], /^[0-9a-f]{32}$/);
    a.equal(await page.evaluate(() => localStorage.getItem("utopia_clave")), null); a.deepEqual(errors, []); await close();
  },
  "en Ajustes se cambia el horario de recogida y no deja cerrar antes de abrir": async (lib, a) => {
    const {page, errors, close} = await lib.open({hash:"qr"}); await page.$$eval("details.ajg", l => l.forEach(d => { d.open = true; }));
    a.deepEqual([await page.inputValue("#horaAbre"), await page.inputValue("#horaCierre")], ["09:30", "13:00"]);
    const pon = (s, v) => page.$eval(s, (e, v) => { e.value = v; e.dispatchEvent(new Event("change", {bubbles:true})); }, v);
    await pon("#horaCierre", "13:30"); await page.waitForTimeout(200); a.equal(await page.evaluate(() => __rows.get("config|app").data.horaCierre), "13:30");
    await pon("#horaCierre", "09:00"); await page.waitForTimeout(200); a.equal(await page.inputValue("#horaCierre"), "13:30"); a.deepEqual(errors, []); await close();
  },
};
