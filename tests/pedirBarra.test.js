// Página de clientes: la barra flotante no tapa el formulario, y las horas se acaban al llegar la hora de cierre
const {abrir} = require("./pedir");
const muchos = Array.from({length:16}, (_, i) => ({id:"c" + i, name:"Café " + i, price:2, group:"Cafés", order:i}));
const T = Date.now() + 40*60e3;
module.exports = {
  "cafetería: la barra se ve en la carta, se aparta con el formulario delante y vuelve al subir": async (lib, a) => {
    for (const width of [360, 820]){
      const {page, errors, close} = await abrir(lib, {width, carta:{productos:muchos}}); await page.click('[data-inc="c0"]'); await page.waitForTimeout(400); a.equal(await page.isVisible("#bar"), true);
      const alto = await page.evaluate(() => document.documentElement.scrollHeight); await page.click("#toCheckout"); await page.waitForTimeout(1200); a.equal(await page.isVisible("#bar"), false, "tapa el formulario");
      a.equal(await page.evaluate(() => document.documentElement.scrollHeight), alto, "la página salta"); await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(500); a.equal(await page.isVisible("#bar"), true); a.deepEqual(errors, []); await close();
    }
  },
  "tienda: igual": async (lib, a) => {
    const {page, errors, close} = await abrir(lib, {width:360, xmas:true, hash:"tienda"}); await page.evaluate(() => { document.querySelector("#shopList").style.minHeight = "1500px"; });
    await page.click('[data-prod="-101"]'); await page.click("#pAdd"); await page.waitForTimeout(400); a.equal(await page.isVisible("#shopBar"), true);
    await page.click("#shopToCheckout"); await page.waitForTimeout(1200); a.equal(await page.isVisible("#shopBar"), false); a.deepEqual(errors, []); await close();
  },
  "fuera de horario no sale el selector; si la hora elegida se queda sin horario hay que confirmar": async (lib, a) => {
    const {page, errors, close} = await abrir(lib, {carta:{franjas:[{t:T, hora:"12:50", llena:false}]}}); await page.click('[data-inc="cafe-solo"]'); await page.fill("#name", "Eva"); await page.selectOption("#hora", String(T));
    await page.evaluate(async () => { const f = __rpc.carta_publica; __rpc.carta_publica = () => { const r = f(); r.data.franjas = []; return r; }; document.dispatchEvent(new Event("visibilitychange")); }); await page.waitForTimeout(300);
    await page.click("#order"); await page.waitForTimeout(200); a.equal(await page.evaluate(() => __fake.pedidos.length), 0, "pasa solo a «lo antes posible»"); a.equal(await page.isVisible("#hora"), true);
    await page.selectOption("#hora", ""); await page.click("#order"); await page.waitForTimeout(300); a.equal(await page.evaluate(() => "p_recoger" in __fake.pedidos[0]), false); a.deepEqual(errors, []); await close();
  },
};
