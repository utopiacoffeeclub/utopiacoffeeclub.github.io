// Página de clientes: con la carta abierta mucho rato no se enseñan esperas, horas ni productos que ya no valen
const {abrir} = require("./pedir");
const T = Date.now() + 40*60e3;
const carta = {espera:{delante:3, min:8}, franjas:[{t:T, hora:"11:00", llena:false}, {t:T + 600e3, hora:"11:10", llena:false}]};
const cambia = (page, extra, quita) => page.evaluate(([extra, quita]) => { const f = window.__rpc.carta_publica; window.__rpc.carta_publica = () => { const r = f(); Object.assign(r.data, extra); r.data.productos = r.data.productos.filter(p => p.id !== quita); return r; }; }, [extra, quita]);
const vuelve = async page => { await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange"))); await page.waitForTimeout(300); };
module.exports = {
  "la espera se pone al día sola cada minuto y no se pierde lo que se está pidiendo": async (lib, a) => {
    const {page, errors, close} = await lib.open({file:"pedir.html", clock:true, init:[require("./pedir").fake, {carta}]});
    await page.click('[data-inc="cafe-solo"]'); await page.fill("#name", "Eva"); await cambia(page, {espera:{delante:1, min:4}});
    await page.clock.fastForward(61e3); await page.waitForTimeout(300);
    a.match(await page.textContent("#espera"), /1 pedido delante.*4 min/); a.match(await page.textContent("#barTxt"), /1 producto/); a.equal(await page.inputValue("#name"), "Eva"); a.equal(await page.evaluate(() => document.activeElement.id), "name");
    a.deepEqual(errors, []); await close();
  },
  "si la hora elegida deja de estar libre se avisa y no se pide «lo antes posible» sin querer": async (lib, a) => {
    const {page, errors, close} = await abrir(lib, {carta}); await page.click('[data-inc="cafe-solo"]'); await page.fill("#name", "Eva"); await page.selectOption("#hora", String(T));
    await cambia(page, {franjas:[{t:T + 600e3, hora:"11:10", llena:false}]}); await vuelve(page);
    a.match(await page.textContent("#aviso"), /\d\d:\d\d.*ya no/); await page.click("#order"); await page.waitForTimeout(300);
    a.equal(await page.evaluate(() => __fake.pedidos.length), 0, "se ha pedido sin hora"); a.match(await page.textContent("#err"), /hora/);
    await page.selectOption("#hora", ""); a.match(await page.textContent("#payNote"), /nos ponemos con tu pedido/); await page.click("#order"); await page.waitForTimeout(300); a.equal(await page.evaluate(() => __fake.pedidos.length), 1);
    a.deepEqual(errors, []); await close();
  },
  "si el servidor rechaza la hora, hay que elegir otra": async (lib, a) => {
    const {page, errors, close} = await abrir(lib, {carta, error:"franja", falla:{pedido_cliente_pago:1}}); await page.click('[data-inc="cafe-solo"]'); await page.fill("#name", "Eva"); await page.selectOption("#hora", String(T));
    await cambia(page, {franjas:[{t:T, hora:"11:00", llena:true}, {t:T + 600e3, hora:"11:10", llena:false}]}); await page.click("#order"); await page.waitForTimeout(300);
    a.match(await page.textContent("#err"), /hora ya no está libre/); await page.click("#order"); await page.waitForTimeout(300); a.equal(await page.evaluate(() => __fake.pedidos.length), 1, "el segundo toque pide sin hora");
    a.deepEqual(errors, []); await close();
  },
  "si se agota lo único que llevaba, se dice qué ha pasado": async (lib, a) => {
    const {page, errors, close} = await abrir(lib, {error:"agotado", falla:{pedido_cliente_pago:1}}); await page.click('[data-inc="matcha"]'); await page.fill("#name", "Eva"); await cambia(page, {}, "matcha"); await page.click("#order"); await page.waitForTimeout(400);
    a.equal(await page.isVisible("#aviso"), true, "la pantalla se queda sin explicación"); a.match(await page.textContent("#aviso"), /agotado.*Matcha latte/i); a.equal(await page.getAttribute("#aviso", "role"), "alert");
    const y = await page.$eval("#aviso", e => e.getBoundingClientRect().top); a.ok(y >= 0 && y < 800, "el aviso no se ve en la pantalla");
    await page.click('[data-inc="latte"]'); a.equal(await page.isVisible("#aviso"), false); a.deepEqual(errors, []); await close();
  },
  "si estaba cerrado y abren, la carta aparece al volver a mirar": async (lib, a) => {
    const {page, errors, close} = await abrir(lib, {abierto:false}); a.equal(await page.isVisible("#vClosed"), true); await cambia(page, {abierto:true}); await vuelve(page);
    a.equal(await page.isVisible("#vMenu"), true); a.deepEqual(errors, []); await close();
  },
};
