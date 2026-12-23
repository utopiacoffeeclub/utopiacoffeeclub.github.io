// Tienda: recuperar un pedido cancelado. Vuelve a donde estaba y no toca la caja por su cuenta
const H = 36e5, n = Date.now();
const tie = (id, data = {}) => ({col:"tienda_pedidos", id, data:{num:7, cliente:id, items:[{nombre:"Kenia", cat:"cafe", pid:1, vid:2, f:"250g", m:"Fina", qty:1, price:13}], total:13, status:"nuevo", pagado:false, createdAt:n - H, ...data}});
const mov = {t:n - H/2, tipo:"entrada", importe:13, concepto:"Tienda Puchero nº 007: Silvia", tienda:true, tiendaId:"Silvia"};
const datos = (lib, movs, ...t) => { const rows = lib.seedBase(); rows.push({col:"turno", id:"actual", data:{open:true, openedAt:n - H, fondo:150, movs}}, ...t); return rows; };
const dato = (page, k) => page.evaluate(k => window.__rows.get(k)?.data, k);
const dos = async (page, s) => { await page.click(s); await page.waitForTimeout(50); await page.click(s); await page.waitForTimeout(400); };
const abre = page => page.evaluate(() => { document.querySelector("#f-tdone").open = true; });
const recupera = async page => { await abre(page); await dos(page, '[data-trecupera="Silvia"]'); };
const cobra = async page => { await page.click('[data-tcobrar="Silvia"][data-m="efectivo"]'); await page.click('[data-tcharge="Silvia"]'); await page.waitForTimeout(400); };
const est = async page => { const t = await dato(page, "tienda_pedidos|Silvia"); return [t.status, t.pagado]; };
module.exports = {
  "vuelve a donde estaba (nuevo o preparado), sin cobrar y con dos toques": async (lib, a) => {
    for (const status of ["nuevo", "preparado"]){
      const {page, errors, close} = await lib.open({rows:datos(lib, [], tie("Silvia", {status})), hash:"tienda"});
      await dos(page, '[data-tcancel="Silvia"]'); a.deepEqual(await est(page), ["cancelado", false]); await abre(page);
      await page.click('[data-trecupera="Silvia"]'); await page.waitForTimeout(200); a.equal((await est(page))[0], "cancelado", "con un toque solo pregunta");
      await page.click('[data-trecupera="Silvia"]'); await page.waitForTimeout(400); a.deepEqual(await est(page), [status, false]); a.equal(await page.$('[data-trecupera]'), null);
      a.equal(await page.isVisible('[data-tcobrar="Silvia"][data-m="efectivo"]'), true); a.equal(await page.isVisible("#noEnviado"), false); a.deepEqual((await dato(page, "turno|actual")).movs, []); a.deepEqual(errors, []); await close();
    }
  },
  "uno cancelado antes de esta versión vuelve como nuevo": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, [], tie("Silvia", {status:"cancelado"})), hash:"tienda"}); await recupera(page); a.deepEqual(await est(page), ["nuevo", false]); a.deepEqual(errors, []); await close();
  },
  "si constaba cobrado en efectivo sigue cobrado; la caja no se toca y se avisa de que su apunte se quitó": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, [mov], tie("Silvia", {pagado:true, pago:"efectivo", paidAt:n - H/2})), hash:"tienda"});
    await dos(page, '[data-tcancel="Silvia"]'); a.deepEqual((await dato(page, "turno|actual")).movs, []); await recupera(page);
    a.deepEqual(await est(page), ["nuevo", true]); a.deepEqual((await dato(page, "turno|actual")).movs, []);
    a.match((await page.textContent("#noEnviado")).replace(/\u00a0/g, " "), /Silvia.*consta cobrado \(13,00 € en efectivo\).*se quitó de la caja/); a.deepEqual(errors, []); await close();
  },
  "cobro atrasado: al recuperarlo y cobrarlo, el efectivo que seguía en la caja no se cuenta dos veces": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, [mov], tie("Silvia", {status:"cancelado"})), hash:"tienda"}); await recupera(page); await cobra(page);
    a.deepEqual(await est(page), ["nuevo", true]); a.deepEqual((await dato(page, "turno|actual")).movs.map(m => m.importe), [13]); a.equal(await page.evaluate(() => window.__dinero.saldos().cajon), 16300); a.deepEqual(errors, []); await close();
  },
  "cobro atrasado y la caja se cerró en medio: al cobrarlo en la caja siguiente tampoco se cuenta dos veces": async (lib, a) => {
    const c = {col:"cierres", id:"c1", data:{openedAt:n - 9*H, closedAt:n - 2*H, movs:[{...mov, t:n - 5*H}]}};
    const {page, errors, close} = await lib.open({rows:datos(lib, [], tie("Silvia", {status:"cancelado", createdAt:n - 8*H}), c), hash:"tienda"}); await recupera(page); await cobra(page);
    a.deepEqual(await est(page), ["nuevo", true]); a.deepEqual((await dato(page, "turno|actual")).movs, []); a.match(await page.textContent(".toast"), /ya estaba en una caja anterior/); a.deepEqual(errors, []); await close();
  },
  "si se quitó el cobro de una caja cerrada, cobrarlo de nuevo sí entra (como hasta ahora)": async (lib, a) => {
    const c = {col:"cierres", id:"c1", data:{openedAt:n - 9*H, closedAt:n - 2*H, movs:[{...mov, t:n - 5*H}]}};
    const {page, errors, close} = await lib.open({rows:datos(lib, [], tie("Silvia", {status:"cancelado", pago:null, paidAt:null}), c), hash:"tienda"}); await recupera(page); await cobra(page);
    a.deepEqual((await dato(page, "turno|actual")).movs.map(m => m.importe), [13]); a.deepEqual(errors, []); await close();
  },
  "sin red se recupera, se cobra y se envía una sola vez": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, [], tie("Silvia", {status:"cancelado"})), hash:"tienda"}); await page.context().setOffline(true); await page.waitForTimeout(100);
    await recupera(page); await cobra(page); await page.context().setOffline(false); await page.waitForTimeout(1500);
    a.deepEqual(await est(page), ["nuevo", true]); a.deepEqual((await dato(page, "turno|actual")).movs.map(m => m.importe), [13]); a.equal(await page.isVisible("#noEnviado"), false); a.deepEqual(errors, []); await close();
  },
};
