// Página de clientes en el iPhone (Safari 15 a 17): cosas que ahí no funcionaban o no se veían
const {abrir} = require("./pedir");
module.exports = {
  "la ficha del producto cabe en pantalla sin usar medidas que Safari 15.0-15.3 no entiende": async (lib, a) => {
    const {page, errors, close} = await abrir(lib, {hash:"tienda", xmas:true}); await page.setViewportSize({width:320, height:330}); await page.click('[data-prod="-101"]'); await page.waitForTimeout(300);
    a.equal(await page.evaluate(() => [...document.styleSheets].some(s => [...s.cssRules].some(r => /\d(dvh|svh|lvh)/.test(r.cssText)))), false, "sin alternativa, la ficha se saldría por arriba");
    const r = await page.$eval(".psheet", e => ({top:e.getBoundingClientRect().top, corta:e.scrollHeight > e.clientHeight})); a.ok(r.top > 0, "se sale por arriba"); a.ok(r.corta, "no se puede desplazar"); a.deepEqual(errors, []); await close();
  },
  "si el navegador no deja copiar, el número de Bizum queda seleccionado de verdad": async (lib, a) => {
    const {page, errors, close} = await abrir(lib, {bizum:"600111222"}); await page.evaluate(() => Object.defineProperty(navigator, "clipboard", {value:{writeText:() => Promise.reject(new Error("no"))}}));
    await page.click('[data-inc="cafe-solo"]'); await page.fill("#name", "Eva"); await page.click("#payAlt"); await page.evaluate(() => { const f = __rpc.pedido_cliente_pago; __rpc.pedido_cliente_pago = a => { const r = f(a); r.data.bizum = "600111222"; return r; }; }); await page.click("#order"); await page.waitForTimeout(300);
    a.equal(await page.$eval(".bz strong", e => { const s = getComputedStyle(e); return s.userSelect || s.webkitUserSelect; }), "text"); await page.click(".copy"); a.equal((await page.evaluate(() => getSelection().toString())).replace(/\s/g, ""), "600111222"); a.deepEqual(errors, []); await close();
  },
  "el sonido de «listo» se prepara con el toque completo (Safari no lo permite solo con apoyar el dedo)": async (lib, a) => {
    const {page, close} = await abrir(lib); const n = await page.evaluate(() => { let n = 0; window.AudioContext = window.webkitAudioContext = class { constructor(){ this.state = "suspended"; } resume(){ n++; } }; document.body.dispatchEvent(new MouseEvent("click", {bubbles:true})); return n; }); a.equal(n, 1); await close();
  },
  "Xmas Box: dónde y cuándo se recoge se lee antes de elegir caja, con el texto que ponen en Ajustes": async (lib, a) => {
    const {page, close} = await abrir(lib, {hash:"tienda", xmas:true}); a.match(await page.textContent("#shopPick"), /Recógelo en Utopía\./); await close();
  },
  "cerrado: no manda al mostrador si puede que el local no esté abierto": async (lib, a) => {
    const {page, close} = await abrir(lib, {abierto:false}); a.match(await page.textContent("#vClosed"), /Si estamos abiertos/); await close();
  },
};
