// Sin internet: caja, gastos, deudas y tienda también se guardan en el móvil y se envían al volver, una sola vez
const n = Date.now(), H = 36e5;
const datos = (lib, extra = []) => { const rows = lib.seedBase(); Object.assign(rows.find(r => r.col === "config").data, {dinero:{inicio:n - 10*H, banco:100}, cajaFuerte:{saldo:0, desde:n - 10*H}});
  rows.push({col:"turno", id:"actual", data:{open:true, openedAt:n - H, fondo:150, movs:[]}}, ...extra); return rows; };
const tie = {col:"tienda_pedidos", id:"t1", data:{num:7, cliente:"Silvia", items:[{nombre:"Kenia", cat:"cafe", pid:1, vid:2, f:"250g", m:"Fina", qty:1, price:13}], total:13, status:"nuevo", pagado:false, createdAt:n - H}};
const dato = (page, k) => page.evaluate(k => window.__rows.get(k)?.data, k);
const todos = (page, c) => page.evaluate(c => [...window.__rows.values()].filter(r => r.col === c).map(r => r.data), c);
const red = async (page, on) => { await page.context().setOffline(!on); await page.waitForTimeout(on ? 1200 : 100); };
const abre = (page, s) => page.evaluate(s => { let e = document.querySelector(s); while (e){ if (e.tagName === "DETAILS") e.open = true; e = e.parentElement; } }, s);
const dos = async (page, s) => { await page.click(s); await page.click(s); await page.waitForTimeout(400); };
const cajon = page => page.evaluate(() => window.__dinero.saldos().cajon);
module.exports = {
  "sin red: cobrar en efectivo un pedido de tienda se ve cobrado, cuenta en el cajón y se envía una vez": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, [tie]), hash:"tienda"}); await red(page, false);
    await page.click('[data-tcobrar="t1"][data-m="efectivo"]'); await page.click('[data-tcharge="t1"]'); await page.waitForTimeout(400);
    a.equal(await page.$('[data-tcobrar="t1"]'), null, "sale cobrado"); a.equal(await cajon(page), 16300);
    a.equal((await dato(page, "tienda_pedidos|t1")).pagado, false);
    await page.click('[data-tentregar="t1"]'); await page.waitForTimeout(300);
    await red(page, true);
    const t = await dato(page, "tienda_pedidos|t1"), m = (await dato(page, "turno|actual")).movs;
    a.deepEqual([t.pagado, t.pago, t.status], [true, "efectivo", "entregado"]); a.deepEqual(m.map(x => [x.importe, x.tiendaId]), [[13, "t1"]]);
    a.equal(await cajon(page), 16300); a.deepEqual(errors, []); await close();
  },
  "sin red: un gasto del cajón queda apuntado en gastos y en caja": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"gastos"}); await red(page, false); await abre(page, "#gastoForm");
    await page.fill("#gConcepto", "Leche"); await page.fill("#gImporte", "6"); await page.click('#gDesde [data-desde="cajon"]'); await page.$eval("#gastoForm", f => f.requestSubmit()); await page.waitForTimeout(400);
    a.equal(await page.inputValue("#gConcepto"), ""); a.equal(await cajon(page), 14400); a.equal((await todos(page, "gastos")).length, 0);
    await red(page, true); const g = await todos(page, "gastos"), m = (await dato(page, "turno|actual")).movs;
    a.equal(g.length, 1); a.deepEqual(m.map(x => [x.tipo, x.importe]), [["salida", 6]]); a.ok(m[0].gastoId); a.deepEqual(errors, []); await close();
  },
  "sin red: propina, apunte de caja, y quitarlo antes de que se envíe": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"caja"}); await red(page, false); await abre(page, "#movBtn"); await abre(page, "#tipQuick");
    await page.click("#tipQuick [data-tip]"); await page.waitForTimeout(200); const p = (await cajon(page)) - 15000; a.ok(p > 0);
    await page.fill("#movAmt", "3"); await page.fill("#movTxt", "Hielo"); if (await page.isVisible("#movGasto")) await page.uncheck("#movGasto"); await page.click("#movBtn"); await page.waitForTimeout(300);
    a.equal(await page.inputValue("#movAmt"), ""); await dos(page, "#movList [data-delmov]"); a.equal(await cajon(page), 15000 + p);
    await red(page, true); const t = await dato(page, "turno|actual"); a.equal(t.movs.length, 0); a.equal(t.propinas.length, 1); a.deepEqual(errors, []); await close();
  },
  "sin red: cobrar una deuda la quita de la lista y al volver entra en la caja": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, [{col:"deudas", id:"d1", data:{nombre:"Pepe", importe:10, concepto:"Cafés", t:n - 5*H, pagado:false}}]), hash:"caja"}); await red(page, false); await abre(page, "#debtList");
    await dos(page, '[data-debtpay="d1"][data-m="efectivo"]'); a.equal(await page.$('[data-debtpay="d1"]'), null);
    await red(page, true); a.equal((await dato(page, "deudas|d1")).pagado, true); a.deepEqual((await dato(page, "turno|actual")).movs.map(x => x.importe), [10]); a.deepEqual(errors, []); await close();
  },
  "si el otro aparato cierra la caja mientras no hay red, el apunte no se pierde en silencio": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, [tie]), hash:"tienda"}); await red(page, false);
    await page.click('[data-tcobrar="t1"][data-m="efectivo"]'); await page.click('[data-tcharge="t1"]'); await page.waitForTimeout(300);
    await page.evaluate(() => { window.__rows.get("turno|actual").data = {open:false, closedAt:Date.now()}; });
    await red(page, true); a.match((await page.textContent("#noEnviado")).replace(/\u00a0/g, " "), /Silvia.*13,00 €/s);
    await page.click("#noEnviado button"); a.equal(await page.isVisible("#noEnviado"), false); a.deepEqual(errors, []); await close();
  },
  "con cambios sin enviar no se puede cerrar la caja": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, [tie]), hash:"tienda"}); await red(page, false);
    await page.click('[data-tcobrar="t1"][data-m="efectivo"]'); await page.click('[data-tcharge="t1"]'); await page.waitForTimeout(300);
    await page.evaluate(() => { location.hash = "cierre"; }); await page.waitForTimeout(300);
    await page.evaluate(() => { document.querySelector('[data-cm="express"]').click(); const i = document.querySelector("#closeTotal"); i.value = "163"; i.dispatchEvent(new Event("input", {bubbles:true})); const b = document.querySelector("#closeBtn"); b.click(); b.click(); });
    await page.waitForTimeout(300); a.match(await page.textContent(".toast"), /sin enviar/); a.equal((await todos(page, "cierres")).length, 0); a.deepEqual(errors, []); await close();
  },
};
