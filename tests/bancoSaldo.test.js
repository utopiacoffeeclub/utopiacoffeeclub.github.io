// Saldos → Banco: el saldo real se puede poner siempre, también cuando ya se empezó con una cifra equivocada
const n = Date.now(), H = 36e5;
const datos = (lib, extra = []) => { const rows = lib.seedBase(); Object.assign(rows.find(r => r.col === "config").data, {dinero:{inicio:n - 100*H, banco:5, bancoAntes:0, bancoDesde:n - 90*H}, cajaFuerte:{saldo:100, desde:n - 100*H}}); return rows.concat(extra); };
const txt = s => s.replace(/\u00a0/g, " ").replace(/\s+/g, " ");
const cuadres = page => page.evaluate(() => [...window.__rows.values()].filter(r => r.col === "dinero").map(r => r.data));
module.exports = {
  "con el banco ya empezado hay un botón en la tarjeta para poner el saldo real": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"saldos"});
    a.match(txt(await page.textContent('[data-sal="banco"]')), /5,00 €/); a.equal(await page.isVisible("#bancoReal"), false);
    await page.click("[data-bancoreal]"); a.equal(await page.evaluate(() => document.activeElement.id), "bancoReal");
    await page.screenshot({path:"capturas/banco-saldo.png"});
    await page.fill("#bancoReal", "1.250,40"); await page.click("#bancoRealBtn"); await page.waitForTimeout(500);
    a.match(txt(await page.textContent('[data-sal="banco"]')), /1\.?250,40 €/); a.equal(await page.isVisible("#bancoReal"), false);
    const l = await cuadres(page); a.deepEqual(l.map(x => [x.tipo, x.a, x.importe]), [["cuadre", "banco", 1250.4]]);
    a.deepEqual(errors, []); await close();
  },
  "sin una cifra no guarda nada y lo dice; volver a tocar el botón lo cierra": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"saldos"});
    await page.click("[data-bancoreal]"); await page.click("#bancoRealBtn"); await page.waitForTimeout(200); a.deepEqual(await cuadres(page), []); a.equal(await page.isVisible("#bancoReal"), true);
    await page.click("[data-bancoreal]"); a.equal(await page.isVisible("#bancoReal"), false); a.deepEqual(errors, []); await close();
  },
};
