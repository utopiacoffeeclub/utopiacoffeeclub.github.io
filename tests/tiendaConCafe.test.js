// Tienda + cafetería: un pedido de tienda sin entregar se cobra junto con lo que esa persona debe en la cafetería, aunque se llame distinto
function datos(lib, abierta = true){
  const rows = lib.seedBase(), now = Date.now(), ayer = now - 72*3600e3;
  [["c1", 1, 4.7], ["c2", 9, 2.2]].forEach(([id, num, total]) => rows.push({col:"orders", id, data:{num, customer:"Pechis", items:[{id:"hot-latte", name:"Latte", qty:1, price:total, station:"barra"}], total, status:"entregado", pay:"pendiente", createdAt:ayer + num, day:lib.dayKey(ayer)}}));
  const it = p => [{nombre:"Te has portado bien", cat:"xmas", pid:-104, vid:-4, f:"", m:"En grano", qty:1, price:p}];
  rows.push({col:"tienda_pedidos", id:"r", data:{num:19, cliente:"Rubén García", email:"r@x.es", nota:"Soy Pechis", items:it(44.9), total:44.9, status:"preparado", pagado:false, createdAt:ayer}});
  rows.push({col:"tienda_pedidos", id:"p", data:{num:20, cliente:"Ana", email:"a@x.es", items:it(44.9), total:44.9, status:"nuevo", pagado:true, pago:"bizum", createdAt:ayer}});
  if (abierta) rows.push({col:"turno", id:"actual", data:{open:true, openedAt:now - 60e3, fondo:150, movs:[]}});
  return rows;
}
const dato = (page, k) => page.evaluate(k => window.__rows.get(k).data, k);
const abre = async page => { await page.click("#f-unpaid summary"); await page.click('[data-who="pechis"] .pname'); await page.waitForTimeout(150); };
module.exports = {
  "desde la tienda: se elige la cuenta de la cafetería y se cobra todo en efectivo, sin darlo por entregado": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"tienda"});
    await page.click('[data-tunir="r"]');
    a.match((await page.textContent('[data-tunirsel="r"]')).replace(/\u00a0/g, " "), /Pechis · 2 sin cobrar · 6,90 €/);
    await page.screenshot({path:"capturas/unir-tienda.png"});
    await page.selectOption('[data-tunirsel="r"]', "cafe:pechis"); await page.waitForTimeout(900);
    a.equal(await page.isVisible('[data-who="pechis"] .upay'), true);
    a.match(await page.textContent("[data-upcharge]"), /51,80.*3 pedidos/);
    a.match(await page.textContent('[data-who="pechis"] > .amt'), /51,80/); a.match(await page.textContent('[data-who="pechis"] > .pname'), /3 pedidos/); a.match(await page.textContent("#unpaidTot"), /51,80/);
    await page.click('[data-upsel="r"]'); await page.waitForTimeout(150); a.match(await page.textContent('[data-who="pechis"] > .amt'), /6,90/); a.match(await page.textContent("#unpaidTot"), /6,90/); await page.click('[data-upsel="r"]'); await page.waitForTimeout(150); await page.screenshot({path:"capturas/unir-cafe.png"});
    a.equal((await dato(page, "tienda_pedidos|r")).grupo, undefined);
    await page.click("[data-upcharge]"); await page.waitForTimeout(600);
    const r = await dato(page, "tienda_pedidos|r"); a.deepEqual([r.pagado, r.pago, r.status], [true, "efectivo", "preparado"]);
    a.equal((await dato(page, "orders|c1")).pay, "efectivo"); a.equal((await dato(page, "orders|c2")).pay, "efectivo");
    const movs = (await dato(page, "turno|actual")).movs; a.equal(Math.round(movs.reduce((s,m) => s + m.importe*100, 0)), 5180); a.equal(movs.filter(m => m.tiendaId === "r").length, 1);
    a.deepEqual(errors, []); await close();
  },
  "desde Sin cobrar: se añade el pedido de tienda con otro nombre, se puede separar y se cobra por Bizum": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, false)});
    await abre(page); a.doesNotMatch(await page.textContent("[data-upjoin]"), /Ana/, "lo ya pagado no se ofrece");
    await page.selectOption("[data-upjoin]", "t:r"); await page.waitForTimeout(150); a.match(await page.textContent("[data-upcharge]"), /51,80/);
    await page.click("[data-upunjoin]"); await page.waitForTimeout(150); a.match(await page.textContent("[data-upcharge]"), /6,90/); a.equal(await page.$('[data-upsel="r"]'), null);
    await page.selectOption("[data-upjoin]", "t:r"); await page.click('[data-upm="bizum"]'); await page.click("[data-upcharge]"); await page.waitForTimeout(600);
    const r = await dato(page, "tienda_pedidos|r"); a.deepEqual([r.pagado, r.pago, r.status], [true, "bizum", "preparado"]); a.equal((await dato(page, "orders|c1")).pay, "bizum");
    a.deepEqual(errors, []); await close();
  },
  "un pedido de tienda ya pagado no se ofrece para unir con la cafetería": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"tienda"});
    await page.click('[data-tunir="p"]'); a.doesNotMatch(await page.textContent('[data-tunirsel="p"]'), /Pechis/);
    a.deepEqual(errors, []); await close();
  },
  "si la cuenta cambia mientras se teclea lo que da, no se cobra otra cantidad sin avisar": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib)});
    await abre(page); await page.selectOption("[data-upjoin]", "t:r"); await page.waitForTimeout(150); await page.fill("#upRecv", "60"); a.match(await page.textContent("#upChange"), /8,20/);
    // en el iPad cancelan el de la tienda
    await page.evaluate(() => window.supabase.createClient().rpc("merge_doc", {p_col:"tienda_pedidos", p_id:"r", p_patch:{status:"cancelado"}})); await page.waitForTimeout(500);
    await page.click("[data-upcharge]"); await page.waitForTimeout(400);
    a.equal((await dato(page, "orders|c1")).pay, "pendiente", "ponía 51,80 y habría cobrado 6,90"); a.match(await page.textContent(".toast"), /cambiado/);
    a.match(await page.textContent("[data-upcharge]"), /6,90/); a.match(await page.textContent("#upChange"), /53,10/);
    await page.click("[data-upcharge]"); await page.waitForTimeout(500); a.equal((await dato(page, "orders|c1")).pay, "efectivo"); a.equal((await dato(page, "tienda_pedidos|r")).pagado, false);
    a.deepEqual(errors, []); await close();
  },
};
