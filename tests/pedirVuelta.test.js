// Página de clientes: cerrar la pestaña y volver con un pedido en curso (o con la cesta a medias)
const {abrir} = require("./pedir");
const conPedido = async (lib, o = {}, falla = 0) => {
  const x = await abrir(lib, o);
  await x.page.addInitScript(([n]) => {
    localStorage.setItem("utopia_pedido", JSON.stringify({id:"p1", token:"tk", t:Date.now() - 60e3}));
    const f = window.__rpc.estado_pedido; let q = n;
    window.__rpc.estado_pedido = a => q-- > 0 ? {data:null, error:{message:"TypeError: Failed to fetch", code:""}} : f(a);
  }, [falla]);
  await x.page.reload(); await x.page.waitForTimeout(900);
  return x;
};
module.exports = {
  "al volver con un pedido en curso se ve su estado": async (lib, a) => {
    const {page, errors, close} = await conPedido(lib, {estado:{status:"nuevo"}});
    a.equal(await page.isVisible("#vStatus"), true, "se queda en «Cargando la carta…»"); a.match(await page.textContent("#sBox"), /Lo estamos preparando/);
    a.deepEqual(errors, []); await close();
  },
  "al volver sin cobertura no se pierde el pedido: lo dice y lo recupera solo": async (lib, a) => {
    const {page, errors, close} = await conPedido(lib, {estado:{status:"nuevo"}}, 1);
    a.equal(await page.isVisible("#vMenu"), false, "enseña la carta como si no hubiera pedido"); a.match(await page.textContent("#loading"), /tu pedido.*conexión/i);
    a.ok(await page.evaluate(() => localStorage.getItem("utopia_pedido")), "el pedido se ha borrado del móvil");
    await page.click("#retry"); await page.waitForTimeout(300); a.equal(await page.isVisible("#vStatus"), true); a.equal(await page.isVisible("#retry"), false);
    a.deepEqual(errors, []); await close();
  },
  "si se va la red mientras espera, se avisa de que puede no estar al día, y se quita al volver": async (lib, a) => {
    const {page, errors, close} = await conPedido(lib, {estado:{status:"nuevo"}}); const mira = async () => { await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange"))); await page.waitForTimeout(150); };
    await page.evaluate(() => { window.__buena = __rpc.estado_pedido; __rpc.estado_pedido = () => ({data:null, error:{message:"TypeError: Failed to fetch"}}); }); await mira(); await mira();
    a.equal(await page.isVisible("#sRed"), true); await page.evaluate(() => { __rpc.estado_pedido = __buena; }); await mira(); a.equal(await page.isVisible("#sRed"), false); a.deepEqual(errors, []); await close();
  },
};
