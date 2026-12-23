// Página de clientes: con un pedido reservado para más tarde se puede pedir otra cosa sin perder de vista el primero
const {abrir} = require("./pedir");
const T = Math.ceil(Date.now()/6e5)*6e5 + 36e5;
// base inventada: guarda cada pedido con su estado, y sigue al recargar
const base = () => { const lee = () => JSON.parse(sessionStorage.getItem("base") || "[]"), pon = l => sessionStorage.setItem("base", JSON.stringify(l)); window.__base = {lee, pon};
  window.__rpc.pedido_cliente_pago = a => { const l = lee(), id = "w" + (l.length + 1); l.push({id, status:"porcobrar", num:l.length + 1, customer:a.p_nombre, total:1.3, items:[{name:"Café solo", qty:1}], metodo:"efectivo", recoger:a.p_recoger || null}); pon(l); return {data:{id, token:"t", num:l.length, total:1.3, metodo:"efectivo"}, error:null}; };
  window.__rpc.estado_pedido = a => { if (window.__corte) return {data:null, error:{message:"x", incierto:true}}; return {data:lee().find(p => p.id === a.p_id) || null, error:null}; }; };
const monta = async lib => { const x = await abrir(lib, {carta:{franjas:[{t:T, hora:"11:10", llena:false}]}}); await x.page.addInitScript(base); await x.page.reload(); await x.page.waitForTimeout(800); return x; };
const pide = async (page, hora) => { await page.click('[data-inc="cafe-solo"]'); await page.fill("#name", "Eva"); if (hora) await page.selectOption("#hora", String(T)); await page.click("#order"); await page.waitForTimeout(300); };
const estado = (page, id, st) => page.evaluate(([id, st]) => { const l = __base.lee(); l.find(p => p.id === id).status = st; __base.pon(l); document.dispatchEvent(new Event("visibilitychange")); }, [id, st]).then(() => page.waitForTimeout(300));
module.exports = {
  "reservado para luego: se puede pedir otro, se ven los dos y se pasa de uno a otro": async (lib, a) => {
    const {page, errors, close} = await monta(lib); await pide(page, true); await page.click("#again"); await page.waitForTimeout(300);
    a.equal(await page.isVisible("#vMenu"), true); a.match(await page.textContent("#otros"), /nº 001.*Para las \d\d:\d\d.*sin pagar/s);
    await pide(page); a.match(await page.textContent("#sNum"), /002/); a.match(await page.textContent("#otros"), /001/);
    await page.click("#otros button"); await page.waitForTimeout(300); a.match(await page.textContent("#sNum"), /001/); a.match(await page.textContent("#otros"), /002/);
    await page.reload(); await page.waitForTimeout(900); a.match(await page.textContent("#sNum"), /001/); a.match(await page.textContent("#otros"), /002/); a.deepEqual(errors, []); await close();
  },
  "cuando el apartado está listo se avisa aunque se esté mirando otra cosa, y al entregarlo desaparece": async (lib, a) => {
    const {page, errors, close} = await monta(lib); await pide(page, true); await page.click("#again"); await page.waitForTimeout(300); await page.evaluate(() => { window.__vib = 0; navigator.vibrate = () => { __vib++; return true; }; });
    await estado(page, "w1", "listo"); a.match(await page.textContent("#otros"), /listo/i); a.equal(await page.evaluate(() => __vib), 1); await estado(page, "w1", "listo"); a.equal(await page.evaluate(() => __vib), 1, "avisa dos veces");
    await estado(page, "w1", "entregado"); a.equal(await page.isVisible("#otros"), false); a.deepEqual(errors, []); await close();
  },
  "sin cobertura el apartado no se pierde, y al abrirlo se dice que no se puede ver": async (lib, a) => {
    const {page, errors, close} = await monta(lib); await pide(page, true); await page.click("#again"); await page.waitForTimeout(300); await estado(page, "w1", "nuevo");
    await page.evaluate(() => { window.__corte = true; document.dispatchEvent(new Event("visibilitychange")); }); await page.waitForTimeout(200); a.match(await page.textContent("#otros"), /001/);
    await page.click("#otros button"); await page.waitForTimeout(300); a.match(await page.textContent("#loading"), /tu pedido/); a.equal(await page.isVisible("#vMenu"), false);
    await page.evaluate(() => { window.__corte = false; }); await page.click("#retry"); await page.waitForTimeout(300); a.match(await page.textContent("#sNum"), /001/); a.deepEqual(errors, []); await close();
  },
  "sin hora reservada todo sigue igual: hasta que esté listo no sale «Hacer otro pedido»": async (lib, a) => {
    const {page, errors, close} = await monta(lib); await pide(page); a.equal(await page.isVisible("#again"), false); await estado(page, "w1", "listo"); a.equal(await page.isVisible("#again"), true); await page.click("#again"); await page.waitForTimeout(300); a.equal(await page.isVisible("#otros"), false); a.deepEqual(errors, []); await close();
  },
};
