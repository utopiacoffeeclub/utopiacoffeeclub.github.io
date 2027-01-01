// Página del cliente: mismas secciones que el Mostrador, Bimbo de año nuevo y el pedido que sube a la cima. Equipo: aspecto nuevo y vuelta al clásico
const {abrir} = require("./pedir");
const P = [["Latte","Cafés"],["Iced latte","Bebidas frías",1],["Moccacino","Fuera de carta"],["Matcha latte","Matcha"],["Iced matcha coco","Bebidas frías",1],["Chai latte","Bebidas calientes"],["Iced chai latte","Bebidas frías",1],["Choco","Bebidas calientes"],["Iced choco","Bebidas frías",1],["Cinnamon roll","Repostería"]].map(([name, group, frio], i) => ({id:"p" + i, name, group, frio:!!frio, order:0, price:2}));
const secs = page => page.$$eval("#menu .grupo", l => l.map(g => [g.querySelector("h2").textContent, [...g.querySelectorAll(".nm")].map(x => x.textContent)]));
module.exports = {
  "clientes: sin «Bebidas frías»; cada una en su sección, las frías al final y marcadas": async (lib, a) => {
    const {page, errors, close} = await abrir(lib, {carta:{productos:P}}); await page.waitForSelector("#menu .grupo");
    a.deepEqual(await secs(page), [["Edición limitada",["Moccacino"]],["Café",["Latte","Iced latte"]],["Matcha",["Matcha latte","Iced matcha coco"]],["Chai",["Chai latte","Iced chai latte"]],["Chocolate",["Choco","Iced choco"]],["Repostería",["Cinnamon roll"]]]);
    a.equal(await page.$$eval("#menu .item.fr", l => l.length), 4); a.deepEqual(errors, []); await close();
  },
  "clientes: Bimbo de año nuevo del 31 de diciembre al 10 de enero de 2027, y solo ese año": async (lib, a) => {
    for (const [fecha, img, feliz] of [["2026-12-30T23:59:00+01:00","navidad-gafas",false],["2026-12-31T00:01:00+01:00","nuevo-fiesta",true],["2027-01-05T12:00:00+01:00","nuevo-fiesta",true],["2027-01-07T12:00:00+01:00","nuevo-fiesta",true],["2027-01-11T00:01:00+01:00","bimbo-portada",false],["2028-01-02T12:00:00+01:00","navidad-gafas",false]]){
      const {page, errors, close} = await abrir(lib, {fecha}); await page.waitForSelector("#vMenu .intro img"); a.equal(await page.$eval("#vMenu .intro img", i => i.getAttribute("src")), `stickers/${img}.webp`, fecha); a.equal(await page.isVisible("#feliz"), feliz, fecha); a.deepEqual(errors, []); await close(); }
  },
  "clientes: el pedido sube por la montaña hasta la cima": async (lib, a) => {
    const y = {}; for (const st of ["porcobrar","nuevo","listo"]){ const {page, errors, close} = await abrir(lib, {estado:{status:st}}); await page.evaluate(() => localStorage.setItem("utopia_pedido", JSON.stringify({id:"p1", token:"tk", t:Date.now() - 6e4}))); await page.reload(); await page.waitForSelector(".sube"); await page.waitForTimeout(1900); y[st] = await page.evaluate(() => Number(document.querySelector("#sYo").getAttribute("transform").match(/,([\d.]+)/)[1])); a.deepEqual(errors, []); await close(); }
    a.ok(y.porcobrar > y.nuevo && y.nuevo > y.listo, JSON.stringify(y)); a.ok(Math.abs(y.listo - 66) < 2, "en la cima");
  },
  "clientes: a 360 px no se sale nada": async (lib, a) => { const {page, close} = await abrir(lib, {width:360, carta:{productos:P, fidelidad:true}}); await page.evaluate(() => localStorage.setItem("utopia_sellos", JSON.stringify({van:6, cada:10}))); await page.reload(); await page.waitForSelector("#menu .grupo"); await page.click('[data-inc="p0"]'); a.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true); await close(); },
  "equipo: se puede volver al aspecto clásico y se recuerda en este aparato": async (lib, a) => {
    const {page, errors, close} = await lib.open({hash:"ajustes"}); const fondo = () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--bg").trim()); a.equal(await fondo(), "#3a0c16");
    await page.$eval("#aj-aparato", d => { d.open = true; }); await page.click("#clasicoToggle"); a.equal(await fondo(), "#f1e9db"); a.equal(await page.evaluate(() => localStorage.getItem("clasico")), "1"); await page.click("#clasicoToggle"); a.equal(await fondo(), "#3a0c16"); a.deepEqual(errors, []); await close();
  },
  "equipo: cada apartado dice para qué es y los nombres caben a 360 px": async (lib, a) => {
    const rows = lib.seedBase(); rows.find(r => r.col === "config").data.dinero = {inicio:Date.now() - 1e6, banco:0};
    const {page, errors, close} = await lib.open({rows, width:360, hash:"caja"}); a.ok(await page.isVisible("#paraQue"));
    a.deepEqual(await page.$$eval("#subNav button:not([hidden])", l => l.filter(b => { const r = b.getBoundingClientRect(); return r.right > innerWidth || r.left < 0; }).map(b => b.textContent)), []); a.deepEqual(errors, []); await close();
  },
  "carta A4: las secciones del Mostrador, sin «Bebidas frías»": async (lib, a) => {
    const {page, errors, close} = await lib.open({hash:"carta"}); const most = await page.evaluate(() => [...document.querySelectorAll("#menuEdit .cartasec")].map(h => h.firstChild.textContent.trim()).filter(x => x !== "Edición limitada"));
    const [pop] = await Promise.all([page.waitForEvent("popup", {timeout:4000}).catch(() => null), page.click("#v-carta [data-printmenu]")]); const src = pop || page; await page.waitForTimeout(500);
    const h2 = pop ? await pop.$$eval(".cols h2", l => l.map(x => x.textContent)) : await page.evaluate(() => { const f = document.querySelector("iframe"); return f ? [...f.contentDocument.querySelectorAll(".cols h2")].map(x => x.textContent) : null; }); a.deepEqual(h2, most); a.deepEqual(errors, []); await close();
  },
};
