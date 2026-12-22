// Lo nuevo junto: repartido + descuento + bono + extras, cierre y banco, y red que se corta a mitad
const n = Date.now(), H = 36e5;
const datos = (lib, extra = []) => { const rows = lib.seedBase(); Object.assign(rows.find(r => r.col === "config").data, {extras:[{id:"avena", n:"Avena", p:0.4}], dinero:{inicio:n - 10*H, banco:100}, cajaFuerte:{saldo:0, desde:n - 10*H}});
  rows.push({col:"turno", id:"actual", data:{open:true, openedAt:n - H, fondo:150, movs:[]}}, ...extra); return rows; };
const todos = (page, c) => page.evaluate(c => [...window.__rows.values()].filter(r => r.col === c).map(r => ({id:r.id, ...r.data})), c);
const sal = page => page.evaluate(() => { const s = __dinero.saldos(); return [s.cajon, s.banco]; });
const pon = async (page, l) => { for (const x of l) await page.click(x); };
module.exports = {
  "extras + bono + descuento + repartido: el total guardado es el que se ve y la caja cuadra tras cerrar": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, [{col:"bonos", id:"b1", data:{k:"ana", nombre:"Ana", total:10, precio:20, tope:2.5, t:n - H, usos:{x:9}}}])});
    await pon(page, ['[data-add="hot-latte"]', '[data-ex="avena"]', '[data-add="hot-latte"]', '[data-add="hot-latte"]']); await page.fill("#cust", "Ana"); await page.waitForTimeout(100);
    // 2,60 + 4,40 = 7,00; el bono paga 2,20; 10 % de 4,80 = 0,48 → 4,32
    await page.click("#bonoBox button"); await page.click("#dtoBtn"); await page.click('[data-dto="10"]'); await page.click('#paySeg [data-pay="mixto"]'); await page.fill("#bizParte", "2"); await page.waitForTimeout(100);
    a.match((await page.textContent("#cartTotal")).replace(/\u00a0/g, " "), /4,32 €$/); await page.fill("#recv", "5"); await page.click("#sendBtn"); await page.waitForTimeout(500);
    const [o] = await todos(page, "orders"); a.deepEqual([o.total, o.descuento, o.parteBizum, o.received, o.change, o.bonoN], [4.32, 0.48, 2, 5, 2.68, 1]);
    a.equal(Math.round(o.items.reduce((s, i) => s + i.qty*i.price*100, 0)), 480); a.deepEqual(await sal(page), [15232, 10200]);
    await page.evaluate(() => { location.hash = "cierre"; }); await page.waitForTimeout(400);
    await page.evaluate(() => { document.querySelector('[data-cm="express"]').click(); const i = document.querySelector("#closeTotal"); i.value = "152,32"; i.dispatchEvent(new Event("input", {bubbles:true})); const b = document.querySelector("#closeBtn"); b.click(); b.click(); }); await page.waitForTimeout(900);
    const [c] = await todos(page, "cierres"); a.deepEqual([c.ventas, c.ventasBizum, c.diferencia, c.desc.c], [4.32, 2, 0, 48]); a.equal((await sal(page))[1], 10200); a.deepEqual(errors, []); await close();
  },
  "repartido corregido a Bizum o a efectivo mueve solo lo que toca, y anular quita las dos partes": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, [{col:"orders", id:"m1", data:{num:1, customer:"Leo", items:[{id:"hot-latte", name:"Hot latte", qty:2, price:2.2, station:"barra"}], total:4.4, pay:"mixto", metodo:"mixto", parteBizum:1.4, received:3, change:0, status:"entregado", createdAt:n - 6e4, deliveredAt:n - 5e4, day:lib.dayKey()}}])});
    a.deepEqual(await sal(page), [15300, 10140]); await page.evaluate(() => { let e = document.querySelector("#doneList"); while (e){ if (e.tagName === "DETAILS") e.open = true; e = e.parentElement; } });
    await page.click('[data-fin="m1"] .pname'); await page.click('[data-setpay="m1"][data-m="bizum"]'); await page.click('[data-setpay="m1"][data-m="bizum"]'); await page.waitForTimeout(300); a.deepEqual(await sal(page), [15000, 10440]);
    await page.click('[data-setpay="m1"][data-m="efectivo"]'); await page.click('[data-setpay="m1"][data-m="efectivo"]'); await page.waitForTimeout(300); a.deepEqual(await sal(page), [15440, 10000]);
    await page.click('[data-fin="m1"] [data-cancel]'); await page.click('[data-fin="m1"] [data-cancel]'); await page.waitForTimeout(300); a.deepEqual(await sal(page), [15000, 10000]); a.deepEqual(errors, []); await close();
  },
  "red que contesta tarde: el apunte llega aunque la app ya lo dio por fallido, y no se repite": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"caja"});
    await page.evaluate(() => { const s = window.utopiaSupabase, r = s.rpc; let una = true; s.rpc = async (f, x) => { const out = await r(f, x); if (f === "merge_doc" && una){ una = false; await new Promise(z => setTimeout(z, 9500)); } return out; };
      let e = document.querySelector("#movBtn"); while (e){ if (e.tagName === "DETAILS") e.open = true; e = e.parentElement; } });
    await page.fill("#movAmt", "3"); await page.fill("#movTxt", "Hielo"); if (await page.isVisible("#movGasto")) await page.uncheck("#movGasto"); await page.click("#movBtn"); await page.waitForTimeout(15000);
    a.deepEqual((await page.evaluate(() => __rows.get("turno|actual").data.movs)).map(m => m.importe), [3]); a.equal(await page.isVisible("#outboxBanner"), false); a.deepEqual(errors, []); await close();
  },
};
