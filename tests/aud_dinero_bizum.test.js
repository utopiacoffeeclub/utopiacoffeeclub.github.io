const {H, D, datos, cierre, turno, sal, todos, dos, ir, filas} = require("./aud_dinero_base");
const n = Date.now();
const ped = (id, t, d = {}) => ({col:"orders", id, data:{num:1, customer:"Lola", items:[{id:"x", name:"Café", qty:1, price:4, station:"barra"}], total:4, pay:"pendiente", status:"entregado", createdAt:t, deliveredAt:t, day:require("./lib").dayKey(t), ...d}});
module.exports = {
  "un pedido de otro día cobrado por Bizum sigue en el banco al volver a abrir la app": async (lib, a) => {
    const rows = datos(lib, [cierre("c1", n - 7*D - 5*H, n - 7*D, {ventas:4, ventasDebe:4, pedidos:1}), ped("o1", n - 7*D - H)]);
    const A = await lib.open({rows, hash:"pedidos"});
    a.equal((await sal(A.page)).banco, 100000);
    await A.page.evaluate(() => { document.querySelector("#f-unpaid").open = true; });
    await A.page.click('[data-who]'); await A.page.waitForTimeout(150);
    await A.page.evaluate(() => [...document.querySelectorAll(".upay button")].find(b => /bizum/i.test(b.textContent)).click()); await A.page.waitForTimeout(150);
    await A.page.evaluate(() => [...document.querySelectorAll(".upay button")].filter(b => /cobr/i.test(b.textContent)).pop().click()); await A.page.waitForTimeout(500);
    a.equal((await todos(A.page, "orders"))[0].pay, "bizum");
    a.equal((await sal(A.page)).banco, 100400);
    const f = await filas(A.page); await A.close();
    const B = await lib.open({rows:f, hash:"saldos"}); await B.page.waitForTimeout(6000);
    const s = await sal(B.page), o = await todos(B.page, "orders"); await B.close();
    a.equal(s.banco, 100400, `los 4 € de Bizum desaparecen (pedidos que quedan: ${o.length})`);
  },
  "tienda: Bizum mal apuntado en una caja cerrada y corregido a efectivo no cuenta dos veces": async (lib, a) => {
    const rows = datos(lib, [cierre("c1", n - 30*H, n - 25*H, {bizumFuera:20, bizumFueraIds:["tienda_pedidos/t1"]}), turno(n - H),
      {col:"tienda_pedidos", id:"t1", data:{num:1, cliente:"Eva", items:[], total:20, status:"preparado", pagado:true, pago:"bizum", paidAt:n - 26*H, createdAt:n - 50*H}}]);
    const {page, close} = await lib.open({rows, hash:"tienda"}); const antes = await sal(page);
    await dos(page, '[data-tunpay="t1"]'); const aviso = await page.evaluate(() => [...document.querySelectorAll(".toast")].map(x => x.textContent).join("|"));
    await page.click('[data-tcobrar="t1"][data-m="efectivo"]'); await page.waitForTimeout(150); await page.click("[data-tcharge]"); await page.waitForTimeout(500);
    const s = await sal(page); await close();
    a.ok(s.total === antes.total || /ajústalo|banco/i.test(aviso), `total ${antes.total} → ${s.total}; aviso: ${aviso}`);
  },
  "tienda: cancelar un pedido cobrado en efectivo en el turno devuelve el dinero o avisa": async (lib, a) => {
    const rows = datos(lib, [cierre("c1", n - 30*H, n - 25*H), turno(n - H, {movs:[{t:n - 1000, tipo:"entrada", importe:20, concepto:"Tienda", tienda:true, tiendaId:"t1"}]}),
      {col:"tienda_pedidos", id:"t1", data:{num:1, cliente:"Eva", items:[], total:20, status:"nuevo", pagado:true, pago:"efectivo", paidAt:n - 1000, createdAt:n - 5*H}}]);
    const {page, close} = await lib.open({rows, hash:"tienda"}); a.equal((await sal(page)).cajon, 17000);
    await dos(page, '[data-tcancel="t1"]'); const t = await page.evaluate(() => [...document.querySelectorAll(".toast")].map(x => x.textContent).join("|"));
    const s = await sal(page); await close();
    a.ok(s.cajon === 15000 || /dinero|caja|efectivo/i.test(t), `cajón ${s.cajon}, aviso «${t}»`);
  },
  "cuadrar el banco a mitad de turno y pasar después un Bizum a efectivo: el cierre no se come otro Bizum": async (lib, a) => {
    const b = (id, t) => ped(id, t, {pay:"bizum"});
    const rows = datos(lib, [turno(n - 2*H), b("o1", n - H)]);
    const {page, close} = await lib.open({rows, hash:"saldos"});
    await page.selectOption("#salAcc", "cuadre"); await page.click('[data-sitio="banco"]'); await page.fill("#salAmt", "500"); await dos(page, "#salBtn");
    // o1 era efectivo en realidad: se corrige; y entra otro Bizum
    await page.evaluate(async t => { const db = await window.claude.use("db"); await db.collection("orders").doc("o1").update({pay:"efectivo", metodo:"efectivo"});
      await db.collection("orders").doc("o2").set({num:2, customer:"Z", items:[], total:6, pay:"bizum", status:"entregado", createdAt:Date.now(), day:t}); }, lib.dayKey());
    await page.waitForTimeout(400); const vivo = (await sal(page)).banco;
    await ir(page, "cierre"); await page.fill("#d-0", "3"); await page.fill("#d-6", "4"); await dos(page, "#closeBtn"); await page.waitForTimeout(300);
    const s = await sal(page); await close();
    a.equal(vivo, 50600); a.equal(s.banco, vivo, "al cerrar, el banco cambia solo");
  },
};
