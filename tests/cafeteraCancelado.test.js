// Tienda sin red: se cobra o entrega aquí un pedido que el otro aparato ya canceló. Sigue cancelado, el dinero no se pierde y el aviso se queda
const H = 36e5, n = Date.now();
const tie = (id, data = {}) => ({col:"tienda_pedidos", id, data:{num:7, cliente:id, email:"x@x.es", items:[{nombre:"Kenia", cat:"cafe", pid:1, vid:2, f:"250g", m:"Fina", qty:1, price:13}], total:13, status:"nuevo", pagado:false, createdAt:n - H, ...data}});
const datos = (lib, ...t) => { const rows = lib.seedBase(); rows.push({col:"turno", id:"actual", data:{open:true, openedAt:n - H, fondo:150, movs:[]}}, ...t); return rows; };
const dato = (page, k) => page.evaluate(k => window.__rows.get(k)?.data, k);
const red = async (page, on) => { await page.context().setOffline(!on); await page.waitForTimeout(on ? 1500 : 100); };
const cancela = (page, id) => page.evaluate(id => Object.assign(window.__rows.get("tienda_pedidos|" + id).data, {status:"cancelado", cancelledAt:1}), id);   // el otro aparato
const aviso = async page => (await page.textContent("#noEnviado")).replace(/\u00a0/g, " ");
const veces = (s, re) => (s.match(new RegExp(re, "g")) || []).length;
const efectivo = async (page, id) => { await page.click(`[data-tcobrar="${id}"][data-m="efectivo"]`); await page.click(`[data-tcharge="${id}"]`); await page.waitForTimeout(300); };
const dos = async (page, s) => { await page.click(s); await page.click(s); await page.waitForTimeout(300); };
const sigue = async (page, a, id) => { const t = await dato(page, "tienda_pedidos|" + id); a.deepEqual([t.status, t.pagado], ["cancelado", false]); };
module.exports = {
  "efectivo y entregado: sigue cancelado, la caja conserva el apunte y hay un solo aviso, también al recargar": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, tie("Silvia")), hash:"tienda"}); await red(page, false);
    await efectivo(page, "Silvia"); await page.click('[data-tentregar="Silvia"]'); await page.waitForTimeout(300); await cancela(page, "Silvia"); await red(page, true);
    await sigue(page, a, "Silvia"); a.deepEqual((await dato(page, "turno|actual")).movs.map(m => [m.importe, m.tiendaId]), [[13, "Silvia"]]);
    const t = await aviso(page); a.match(t, /Silvia.*se cobró 13,00 € en efectivo y se entregó, pero estaba cancelado.*caja/); a.equal(veces(t, "Silvia"), 1); a.doesNotMatch(t, /No se pudo guardar/);
    a.equal(await page.evaluate(() => JSON.parse(localStorage.outbox).length), 0);
    await page.evaluate(() => dispatchEvent(new Event("online"))); await page.waitForTimeout(500); a.equal(await aviso(page), t);
    await page.reload(); await page.waitForTimeout(1000); a.equal(await aviso(page), t); a.equal(await page.isVisible("#noEnviado"), true);
    await page.click("#noEnviado button"); a.equal(await page.isVisible("#noEnviado"), false); a.deepEqual(errors, []); await close();
  },
  "Bizum: el aviso dice cuánto y que fue por Bizum, y no toca la caja": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, tie("Silvia")), hash:"tienda"}); await red(page, false);
    await dos(page, '[data-tcobrar="Silvia"][data-m="bizum"]'); await cancela(page, "Silvia"); await red(page, true);
    await sigue(page, a, "Silvia"); a.equal((await dato(page, "turno|actual")).movs.length, 0);
    const t = await aviso(page); a.match(t, /Silvia.*se cobró 13,00 € por Bizum, pero estaba cancelado.*Devuelve el dinero o recupera el pedido/); a.doesNotMatch(t, /caja/); a.deepEqual(errors, []); await close();
  },
  "grupo con uno cancelado: el otro se cobra y se entrega, y solo se avisa del cancelado": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, tie("Silvia", {grupo:"Silvia"}), tie("Leo", {grupo:"Silvia", num:8, total:20, email:"l@x.es", createdAt:n - H + 1})), hash:"tienda"}); await red(page, false);
    await efectivo(page, "Silvia,Leo"); await page.click('[data-tentregar="Silvia,Leo"]'); await page.waitForTimeout(300); await cancela(page, "Leo"); await red(page, true);
    const s = await dato(page, "tienda_pedidos|Silvia"); a.deepEqual([s.status, s.pagado, s.pago], ["entregado", true, "efectivo"]); await sigue(page, a, "Leo");
    a.deepEqual((await dato(page, "turno|actual")).movs.map(m => m.importe).sort(), [13, 20]);
    const t = await aviso(page); a.match(t, /Leo.*20,00 €/); a.doesNotMatch(t, /Silvia|13,00/); a.deepEqual(errors, []); await close();
  },
  "entregado sin cobrar: sigue cancelado y el aviso dice que no se cobró": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, tie("Silvia")), hash:"tienda"}); await red(page, false);
    await dos(page, '[data-tsincobrar="Silvia"]'); await cancela(page, "Silvia"); await red(page, true);
    await sigue(page, a, "Silvia"); a.match(await aviso(page), /Silvia.*se entregó sin cobrar 13,00 €, pero estaba cancelado/); a.deepEqual(errors, []); await close();
  },
  "si el envío se corta y se reintenta, un solo aviso y un solo apunte": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, tie("Silvia")), hash:"tienda"}); await red(page, false); await efectivo(page, "Silvia"); await cancela(page, "Silvia");
    // la caja llega, pero la primera lectura del pedido falla
    await page.evaluate(() => { const g = window.__rows.values.bind(window.__rows); let f = 0; window.__rows.values = () => { if (window.__rows.get("turno|actual").data.movs.length && f++ < 1) throw new Error("corte"); return g(); }; });
    await red(page, true); await page.waitForTimeout(6500);
    await sigue(page, a, "Silvia"); a.equal((await dato(page, "turno|actual")).movs.length, 1); a.equal(veces(await aviso(page), "Silvia"), 1); a.equal(await page.evaluate(() => JSON.parse(localStorage.outbox).length), 0); a.deepEqual(errors, []); await close();
  },
  "cobrado, descobrado y sin entregar: no hay nada que avisar": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, tie("Silvia")), hash:"tienda"}); await red(page, false);
    await dos(page, '[data-tcobrar="Silvia"][data-m="bizum"]'); await dos(page, '[data-tunpay="Silvia"]'); await cancela(page, "Silvia"); await red(page, true);
    await sigue(page, a, "Silvia"); a.equal(await page.isVisible("#noEnviado"), false); a.deepEqual(errors, []); await close();
  },
  "si además la caja ya está cerrada, sale también el efectivo sin apuntar y no se dice que está en la caja": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, tie("Silvia")), hash:"tienda"}); await red(page, false); await efectivo(page, "Silvia"); await cancela(page, "Silvia");
    await page.evaluate(() => { window.__rows.get("turno|actual").data = {open:false, closedAt:Date.now()}; }); await red(page, true);
    await sigue(page, a, "Silvia"); const t = await aviso(page); a.match(t, /Entrada de caja: Tienda Puchero nº 007: Silvia, 13,00 €/); a.match(t, /se cobró 13,00 € en efectivo, pero estaba cancelado/); a.doesNotMatch(t, /sigue apuntado/); a.deepEqual(errors, []); await close();
  },
  "al revés: se cancela aquí sin red lo que el otro ya cobró o entregó; no se cancela y sale el aviso": async (lib, a) => {
    for (const [otro, re] of [[{pagado:true, pago:"efectivo"}, /ya estaba cobrado \(13,00 € en efectivo\)\. No se ha cancelado.*cancélalo otra vez/], [{pagado:true, pago:"bizum", status:"entregado"}, /ya estaba cobrado \(13,00 € por Bizum\) y entregado\. No se ha cancelado/], [{status:"entregado", sinCobrar:true}, /ya estaba entregado sin cobrar \(13,00 €\)\. No se ha cancelado/]]){
      const {page, errors, close} = await lib.open({rows:datos(lib, tie("Silvia")), hash:"tienda"}); await red(page, false); await dos(page, '[data-tcancel="Silvia"]');
      await page.evaluate(d => Object.assign(window.__rows.get("tienda_pedidos|Silvia").data, d), otro); await red(page, true);
      const t = await dato(page, "tienda_pedidos|Silvia"); a.deepEqual([t.status, t.pagado], [otro.status || "nuevo", !!otro.pagado]);
      const v = await aviso(page); a.match(v, re); a.equal(veces(v, "Silvia"), 1); a.doesNotMatch(v, /No se pudo guardar/);
      await page.evaluate(() => dispatchEvent(new Event("online"))); await page.waitForTimeout(300); a.equal(await aviso(page), v); a.equal(await page.evaluate(() => JSON.parse(localStorage.outbox).length), 0); a.deepEqual(errors, []); await close();
    }
  },
  "cancelar sin red lo que ya se veía cobrado, o lo cobrado aquí mismo, sí se aplica y sin aviso": async (lib, a) => {
    for (const antes of [true, false]){
      const {page, errors, close} = await lib.open({rows:datos(lib, tie("Silvia", antes ? {pagado:true, pago:"bizum"} : {})), hash:"tienda"}); await red(page, false);
      if (!antes) await dos(page, '[data-tcobrar="Silvia"][data-m="bizum"]');
      await dos(page, '[data-tcancel="Silvia"]'); await red(page, true);
      a.equal((await dato(page, "tienda_pedidos|Silvia")).status, "cancelado"); a.equal(await page.isVisible("#noEnviado"), false); a.deepEqual(errors, []); await close();
    }
  },
};
