// Almacén → Carta: por las mismas secciones que el Mostrador, en compacto, y lo agotado aparte al final
const secs = page => page.evaluate(() => [...document.querySelectorAll("#menuEdit .cartasec")].map(h => [h.firstChild.textContent.trim(), [...h.nextElementSibling.querySelectorAll("[data-recipe]")].map(b => b.dataset.recipe)]));
module.exports = {
  "la carta va por secciones, como en el Mostrador, y lo agotado queda aparte y plegado": async (lib, a) => {
    const rows = lib.seedBase(); rows.find(r => r.id === "batch").data.disponible = false;
    const {page, errors, close} = await lib.open({rows, width:1180, height:820});
    const most = await page.evaluate(() => [...document.querySelectorAll("#menuGrid .group-h")].map(h => [h.textContent, [...h.nextElementSibling.querySelectorAll("[data-add]")].map(b => b.dataset.add)]));
    await page.evaluate(() => { location.hash = "carta"; }); await page.waitForTimeout(400);
    a.deepEqual(await secs(page), most); await page.screenshot({path:"capturas/carta-ipad.png"});
    a.equal(await page.isVisible('[data-recipe="batch"]'), false); a.match(await page.textContent("#cartaOff summary"), /Agotados.*1/);
    await page.click("#cartaOff summary"); await page.click('[data-toggle="disponible"][data-id="batch"]'); await page.waitForTimeout(300); a.equal(await page.$("#cartaOff"), null); a.equal((await secs(page)).some(s => s[1].includes("batch")), true);
    await page.setViewportSize({width:412, height:900}); await page.waitForTimeout(200); await page.screenshot({path:"capturas/carta-movil.png"}); a.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    a.deepEqual(errors, []); await close();
  },
  "«Edición limitada» y «En carta A4» siguen estando, dentro de Editar, y la lista de agotados no se cierra sola": async (lib, a) => {
    const rows = lib.seedBase(); ["batch", "cold-brew"].forEach(id => { rows.find(r => r.id === id).data.disponible = false; });
    const {page, errors, close} = await lib.open({rows, hash:"carta"}); const m = id => page.evaluate(id => window.__rows.get("menu|" + id).data, id);
    a.equal(await page.$('[data-toggle="especial"]'), null); await page.click('[data-recipe="hot-latte"]'); await page.click('[data-toggle="enCarta"][data-id="hot-latte"]'); await page.waitForTimeout(250); a.equal((await m("hot-latte")).enCarta, false);
    a.match(await page.textContent('.pcard:has([data-recipe="hot-latte"]) .pn'), /no sale en la carta A4/);
    await page.click('[data-toggle="especial"][data-id="hot-latte"]'); await page.waitForTimeout(250); a.equal((await m("hot-latte")).especial, true); a.equal((await secs(page))[0][0], "Edición limitada");
    await page.click("#cartaOff summary"); await page.click('[data-toggle="disponible"][data-id="batch"]'); await page.waitForTimeout(300); a.equal(await page.isVisible('[data-recipe="cold-brew"]'), true);
    a.deepEqual(errors, []); await close();
  },
};
