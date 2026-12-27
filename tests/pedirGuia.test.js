// Página de clientes: embudo suave. Elige → a tu gusto (nota y opciones, opcional) → repasa y pide
const {abrir} = require("./pedir");
const P = [{id:"latte", name:"Latte", price:2.2, group:"Cafés", order:1}, {id:"iced", name:"Iced latte", price:2.5, group:"Cafés", order:2, frio:true}, {id:"solo", name:"Espresso", price:2.2, group:"Cafés", order:3},
  {id:"mcoco", name:"Iced matcha coco", price:3.5, group:"Matcha", order:1, frio:true}, {id:"roll", name:"Cinnamon roll", price:2.5, group:"Repostería", order:1}];
const carta = {productos:P}, tags = (page, id) => page.$$eval(`[data-note="${id}"]`, l => l.map(b => b.dataset.t));
const paso = page => page.textContent('#pasos [aria-current="step"]');
const notas = page => page.evaluate(() => Object.fromEntries(__fake.pedidos[0].p_items.map(i => [i.id, i.note])));
module.exports = {
  "al elegir un latte sale la guía con ejemplo, sin tapar nada ni abrir el teclado; la nota llega al pedido": async (lib, a) => {
    const {page, errors, close} = await abrir(lib, {width:360, carta}); a.match(await paso(page), /Elige/);
    await page.click('[data-inc="latte"]'); await page.waitForTimeout(300); a.match(await page.getAttribute('[data-libre="latte"]', "placeholder"), /leche de coco/); a.equal(await page.evaluate(() => document.activeElement.tagName), "BUTTON"); a.match(await paso(page), /gusto/);
    await page.screenshot({path:"capturas/guia-1.png"});
    await page.click('[data-note="latte"][data-t="Leche de coco"]'); await page.fill('[data-libre="latte"]', "templado, por favor"); await page.screenshot({path:"capturas/guia-2.png"});
    await page.click("#toCheckout"); await page.waitForTimeout(1200); a.match(await paso(page), /Pide/); a.match(await page.textContent("#repaso"), /1× Latte.*Leche de coco, templado, por favor/s); await page.screenshot({path:"capturas/guia-3.png"});
    a.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await page.fill("#name", "Eva"); await page.click("#order"); await page.waitForTimeout(300); a.deepEqual(await notas(page), {latte:"Leche de coco, templado, por favor"}); a.deepEqual(errors, []); await close();
  },
  "es opcional: se pide igual sin tocar la guía": async (lib, a) => {
    const {page, errors, close} = await abrir(lib, {carta}); await page.click('[data-inc="latte"]'); await page.fill("#name", "Eva"); await page.click("#order"); await page.waitForTimeout(300); a.deepEqual(await notas(page), {latte:""}); a.deepEqual(errors, []); await close();
  },
  "cada producto con lo suyo: hielo en frías, coco solo si no lo lleva y nada en repostería": async (lib, a) => {
    const {page, errors, close} = await abrir(lib, {carta});
    const mira = async id => { await page.click(`[data-inc="${id}"]`); return tags(page, id); };
    a.deepEqual(await mira("latte"), ["Leche de coco", "Sin azúcar"]); a.deepEqual(await mira("iced"), ["Leche de coco", "Sin azúcar", "Sin hielo", "Poco hielo"]); a.equal((await mira("mcoco")).includes("Leche de coco"), false); a.equal((await mira("solo")).includes("Leche de coco"), false);
    a.deepEqual(await mira("roll"), []); a.equal(await page.$('[data-libre="roll"]'), null);
    await page.click('[data-inc="iced"]'); await page.click('[data-t="Sin hielo"]'); await page.click('[data-t="Sin azúcar"]'); await page.click('[data-t="Poco hielo"]');
    a.match(await page.textContent("#repaso"), /Iced latte.*Sin azúcar, Poco hielo/s); a.doesNotMatch(await page.textContent("#repaso"), /Sin hielo/); a.deepEqual(errors, []); await close();
  },
  "solo hay una guía abierta: la anterior se pliega con su nota y se puede cambiar, también desde el repaso": async (lib, a) => {
    const {page, errors, close} = await abrir(lib, {carta}); await page.click('[data-inc="latte"]'); await page.fill('[data-libre="latte"]', "corto de café"); await page.click('[data-inc="solo"]');
    a.equal(await page.$$eval("[data-libre]", l => l.length), 1); a.match(await page.textContent('#menu [data-guia="latte"]'), /corto de café/); await page.click('#menu [data-guia="latte"]'); a.equal(await page.inputValue('[data-libre="latte"]'), "corto de café");
    await page.click('#repaso [data-guia="solo"]'); await page.fill('#repaso [data-libre="solo"]', "con leche aparte"); await page.fill("#name", "Eva"); await page.click("#order"); await page.waitForTimeout(300);
    a.deepEqual(await notas(page), {latte:"corto de café", solo:"con leche aparte"}); a.deepEqual(errors, []); await close();
  },
  "con dos iguales explica cómo pedirlos distintos, y la nota nunca pasa de 60": async (lib, a) => {
    const {page, errors, close} = await abrir(lib, {carta}); await page.click('[data-inc="iced"]'); await page.click('[data-inc="iced"]'); a.match(await page.textContent("#menu .guia"), /los 2/); a.match(await page.getAttribute('[data-libre="iced"]', "placeholder"), /uno .*otro/);
    await page.click('[data-libre="iced"]'); await page.keyboard.type("x".repeat(80)); for (const t of ["Leche de coco", "Sin azúcar", "Sin hielo"]) await page.click(`[data-t="${t}"]`, {force:true, timeout:800}).catch(() => {});
    await page.fill("#name", "Eva"); await page.click("#order"); await page.waitForTimeout(300); a.ok((await notas(page)).iced.length <= 60); a.deepEqual(errors, []); await close();
  },
  "si la carta cambia mientras escribe, no pierde el texto ni el sitio": async (lib, a) => {
    const {page, errors, close} = await abrir(lib, {carta}); await page.click('[data-inc="latte"]'); await page.click('[data-libre="latte"]'); await page.keyboard.type("con leche ");
    await page.evaluate(() => { const f = __rpc.carta_publica; __rpc.carta_publica = () => { const r = f(); r.data.productos = r.data.productos.filter(p => p.id !== "roll"); return r; }; document.dispatchEvent(new Event("visibilitychange")); }); await page.waitForTimeout(300);
    await page.keyboard.type("de coco"); a.equal(await page.inputValue('[data-libre="latte"]'), "con leche de coco"); a.match(await page.textContent("#repaso"), /con leche de coco/); a.deepEqual(errors, []); await close();
  },
};
