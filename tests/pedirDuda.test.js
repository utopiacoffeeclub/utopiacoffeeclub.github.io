// Página de clientes: si no se sabe si el pedido entró, se dice, y repetirlo no lo duplica. Servidor inventado con rpc.js de verdad
const {servidor, carta} = require("./pedirRpc.test.js").ayuda;
const {abrir} = require("./pedir");
const T = Math.ceil(Date.now()/6e5)*6e5 + 36e5, HORA = {...carta, franjas:[{t:T, hora:"11:10", llena:false}]};
const bien = {data:{id:"w1", token:"t", num:1, total:1.3, metodo:"efectivo"}};
const pide = async (page, hora) => { await page.click('[data-inc="solo"]'); await page.fill("#name", "Eva"); if (hora) await page.selectOption("#hora", String(hora)); await page.click("#order"); await page.waitForTimeout(300); };
const claves = s => s.vistas.filter(v => v.url.endsWith("/pedido_cliente_pago")).map(v => JSON.parse(v.cuerpo).p_clave);
const tienda = {abierta:true, recogida:"Recogida los fines de semana que abrimos.", productos:[{id:1, cat:"xmas", grupo:"UTOPÍA XMAS BOX", nombre:"El Gordo", img:"icons/icon-192.png", v:[{id:-6, f:"", m:"", p:7490}]}]};
const llena = async page => { await page.click('[data-prod="1"]'); await page.click("#pAdd"); await page.fill("#sName", "Eva"); await page.fill("#sMail", "eva@x.es"); await page.check("#sOk"); await page.click("#shopOrder"); await page.waitForTimeout(300); };
module.exports = {
  "cafetería: error 504, respuesta vacía o rota: no se dice que no se envió y el reintento lleva la misma clave": async (lib, a) => {
    for (const malo of [{status:504, crudo:"<html>"}, {status:502, data:{message:"An invalid response was received from the upstream server"}}, {crudo:""}, {crudo:"{\"id\":"}]){
      const s = servidor((fn, p, n) => fn === "carta_publica" ? {data:carta} : fn === "pedido_cliente_pago" ? (n === 1 ? malo : bien) : null), {page, errors, close} = await lib.open({file:"pedir.html", real:s.f});
      await pide(page); a.match(await page.textContent("#err"), /no saldrá dos veces/, JSON.stringify(malo)); await page.click("#order"); await page.waitForTimeout(300);
      const k = claves(s); a.equal(k.length, 2); a.equal(k[0], k[1], "clave distinta: pedido duplicado con " + JSON.stringify(malo)); a.match(await page.textContent("#sNum"), /001/); a.deepEqual(errors, []); await close();
    }
  },
  "cafetería: tras un corte y recargar vuelven el nombre y la hora, y se repite el mismo envío aunque esa hora ya esté llena": async (lib, a) => {
    let c = HORA; const s = servidor((fn, p, n) => fn === "carta_publica" ? {data:c} : fn === "pedido_cliente_pago" ? (n === 1 ? null : bien) : null), {page, errors, close} = await lib.open({file:"pedir.html", real:s.f});
    await pide(page, T); c = {...carta, franjas:[{t:T, hora:"11:10", llena:true}]}; await page.reload(); await page.waitForTimeout(900);
    a.equal(await page.inputValue("#name"), "Eva"); a.equal(await page.inputValue("#hora"), String(T)); a.match(await page.textContent("#aviso"), /no saldrá dos veces/);
    await page.click("#order"); await page.waitForTimeout(300); const k = claves(s); a.equal(k.length, 2); a.equal(k[0], k[1]); a.deepEqual(errors, []); await close();
  },
  "cafetería: sin conexión después de un corte no se dice que no se ha enviado": async (lib, a) => {
    const s = servidor(fn => fn === "carta_publica" ? {data:carta} : null), {page, close} = await lib.open({file:"pedir.html", real:s.f}); await pide(page);
    await page.evaluate(() => Object.defineProperty(navigator, "onLine", {get:() => false})); await page.click("#order"); await page.waitForTimeout(200); a.doesNotMatch(await page.textContent("#err"), /no se ha enviado/); a.match(await page.textContent("#err"), /no saldrá dos veces/); await close();
  },
  "cafetería: si se corta al cancelar no se asegura que sigue en pie": async (lib, a) => {
    const s = servidor(fn => fn === "carta_publica" ? {data:carta} : fn === "pedido_cliente_pago" ? bien : null), {page, errors, close} = await lib.open({file:"pedir.html", real:s.f}); await pide(page);
    await page.click("#cancel"); await page.click("#cancel"); await page.waitForTimeout(300); a.match(await page.textContent("#cancelErr"), /no sabemos si/); a.deepEqual(errors, []); await close();
  },
  "seguimiento: una respuesta vieja que llega tarde no deshace el «listo»": async (lib, a) => {
    const {page, errors, close} = await abrir(lib, {estado:{status:"listo"}}); await page.click('[data-inc="cafe-solo"]'); await page.fill("#name", "Eva"); await page.click("#order"); await page.waitForTimeout(200);
    await page.evaluate(async () => { const f = __rpc.estado_pedido, mira = () => document.dispatchEvent(new Event("visibilitychange")); __rpc.estado_pedido = async () => { await new Promise(r => setTimeout(r, 500)); return {data:{status:"nuevo", num:7, items:[]}, error:null}; }; mira(); __rpc.estado_pedido = f; mira(); await new Promise(r => setTimeout(r, 900)); });
    a.match(await page.textContent("#sBox"), /está listo/); a.deepEqual(errors, []); await close();
  },
  "tienda: con un 504 o una respuesta vacía se puede repetir sin duplicar, y al volver a abrir se recuerda": async (lib, a) => {
    for (const malo of [{status:504, crudo:""}, {crudo:""}]){
      const s = servidor(fn => fn === "carta_publica" ? {data:carta} : fn === "tienda_publica" ? {data:tienda} : malo), {page, errors, close} = await lib.open({file:"pedir.html", hash:"tienda", real:s.f});
      await llena(page); a.match(await page.textContent("#shopErr"), /no sabemos si/); a.equal(await page.textContent("#shopOrder"), "Enviarlo otra vez");
      await page.reload(); await page.waitForTimeout(900); a.match(await page.textContent("#shopErr"), /no sabemos si/); a.equal(await page.isVisible("#shopErr"), true); a.deepEqual(errors, []); await close();
    }
  },
  "tienda: repetir tras un corte manda la misma clave, también al recargar; otro pedido lleva otra": async (lib, a) => {
    const claves = []; let malo = true;
    const s = servidor((fn, x) => fn === "carta_publica" ? {data:carta} : fn === "tienda_publica" ? {data:tienda} : fn === "pedido_tienda_correo" ? (claves.push(x && x.p_clave), malo ? {status:504, crudo:""} : {data:{id:"t-1", token:"x", num:9, total:13}}) : {data:null});
    const {page, errors, close} = await lib.open({file:"pedir.html", hash:"tienda", real:s.f}); await llena(page); a.match(await page.textContent("#shopErr"), /sin cambiar nada.*no saldrá dos veces/);
    await page.click("#shopOrder"); await page.waitForTimeout(400); malo = false; await page.click("#shopOrder"); await page.waitForTimeout(500);
    a.equal(await page.isVisible("#shopDone"), true); a.equal(new Set(claves).size, 1); a.match(claves[0], /^[0-9a-f]{32}$/); a.equal(claves.length >= 3, true);
    a.equal(await page.evaluate(() => localStorage.getItem("utopia_tienda_clave")), "null"); a.deepEqual(errors, []); await close();
  },
};
