// Un sábado entero con dos aparatos (Mario en el móvil, Laura en el iPad) y cortes de red.
// «debe» lleva las cuentas aparte, a mano, y al final cajón, banco, casa e informes tienen que coincidir al céntimo.
const {base} = require("./dos"), H = 36e5;
module.exports = {
  "un sábado entero con dos aparatos y cortes de red cuadra al céntimo": async (lib, a) => {
    const n = Date.now(), filas = lib.seedBase(), cfg = filas.find(r => r.col === "config").data;
    Object.assign(cfg, {extras:[{id:"avena", n:"Avena", p:0.4}], bonoP:20, bonoN:10, bonoT:2.5, dinero:{inicio:n - 10*H, banco:100}, cajaFuerte:{saldo:200, desde:n - 10*H}});
    const tie = (id, total) => ({col:"tienda_pedidos", id, data:{num:Number(id.slice(1)), cliente:"Tienda " + id, items:[{nombre:"Kenia", cat:"cafe", pid:1, vid:2, f:"250g", m:"Fina", qty:1, price:total}], total, status:"nuevo", pagado:false, createdAt:n - H}});
    filas.push(tie("t1", 13), tie("t2", 27.35), tie("t3", 9.9), tie("t4", 13), {col:"clientes", id:"ana", data:{nombre:"Ana", ultimo:[], veces:1, t:n}}, {col:"deudas", id:"d1", data:{nombre:"Pepe", importe:7.25, concepto:"Cafés", t:n - 5*H, pagado:false}}, {col:"deudas", id:"d2", data:{nombre:"Rosa", importe:4.4, concepto:"Cafés", t:n - 5*H, pagado:false}},
      {col:"orders", id:"viejo", data:{num:9, customer:"Viejo", items:[{id:"hot-latte", name:"Hot latte", qty:1, price:2.2, station:"barra"}], total:2.2, pay:"pendiente", status:"entregado", createdAt:n - 30*H, day:lib.dayKey(n - 30*H)}});
    const B = base(filas), M = await B.abrir(lib, {hash:"caja"}), L = await B.abrir(lib, {role:"barra", width:820}), m = M.page, l = L.page;
    const precio = Object.fromEntries(filas.filter(r => r.col === "menu").map(r => [r.id, Math.round(r.data.price*100)]));
    const debe = {cajon:15000, banco:10000, casa:20000, ventas:0, n:0, bizum:0, desc:0, prop:0};
    const ve = async h => { await m.evaluate(h => { location.hash = h; }, h); await m.waitForTimeout(120); };
    const abre = (p, s) => p.evaluate(s => { let e = document.querySelector(s); while (e){ if (e.tagName === "DETAILS") e.open = true; e = e.parentElement; } }, s);
    const dos = async (p, s) => { await p.click(s); await p.click(s); await p.waitForTimeout(150); };
    const red = async (p, on) => { await p.context().setOffline(!on); await p.waitForTimeout(on ? 1500 : 50); };
    const venta = async (nom, ids, o = {}) => {
      await ve("pedidos"); if (await m.getAttribute("#v-pedidos", "data-mode") !== "cobrar") await m.click('#modeBar [data-mode="cobrar"]');
      let t = 0; for (const id of ids){ await m.click(`[data-add="${id}"]`); t += precio[id]; }
      if (o.avena){ await m.click('#cartLines [data-ex="avena"]'); t += 40*ids.filter(x => x === ids[0]).length; }
      await m.fill("#cust", nom);
      if (o.bono){ await m.click("#bonoBox button"); t -= o.bono; }
      let d = 0; if (o.pct){ await m.click("#dtoBtn"); await m.click(`[data-dto="${o.pct}"]`); d = Math.round(t*o.pct/100); } if (o.eur){ await m.click("#dtoBtn"); await m.fill("#dtoEur", String(o.eur/100).replace(".", ",")); d = o.eur; } t -= d;
      if (o.inv){ await m.click("#invBtn"); t = 0; }
      let b = 0, tip = 0; if (o.bizum && t){ await m.click('#paySeg [data-pay="bizum"]'); b = t; } if (o.parte){ await m.click('#paySeg [data-pay="mixto"]'); await m.fill("#bizParte", String(o.parte/100).replace(".", ",")); b = o.parte; }
      if (o.da){ await m.fill("#recv", String(o.da/100).replace(".", ",")); if (o.tip){ await m.check("#tipChk"); tip = o.da - (t - b); } }
      a.ok((await m.textContent("#cartTotal")).replace(/\u00a0/g, " ").endsWith((t/100).toFixed(2).replace(".", ",") + " €"), `${nom}: total en pantalla ${await m.textContent("#cartTotal")}, debía ser ${t}`);
      await m.click(o.luego ? "#sendLater" : "#sendBtn"); await m.waitForTimeout(600); a.equal(await m.isVisible("#sendErr"), false, `${nom}: ${await m.textContent("#sendErr")}`);
      const r = {nom, t, b, d, tip, luego:!!o.luego}; suma(r, 1); return r; };
    const suma = (r, s) => { debe.ventas += s*r.t; debe.n += s; debe.desc += s*r.d; if (r.luego) return; debe.bizum += s*r.b; debe.banco += s*r.b; debe.cajon += s*(r.t - r.b + r.tip); debe.prop += s*r.tip; };
    const id = r => B.todos("orders").find(o => o.customer === r.nom && Math.round(o.total*100) === r.t && !o.bonoVenta && o.status !== "anulado")?.id;
    const saldos = p => p.evaluate(() => { const s = __dinero.saldos(); return [s.cajon, s.banco, s.casa]; });
    const mira = async que => { a.deepEqual(await saldos(m), [debe.cajon, debe.banco, debe.casa], que); };
    const qr = (id, nom, metodo, extra = {}) => B.pon("orders", id, {num:50 + Number(id.slice(1)), customer:nom, items:[{id:"hot-latte", name:"Hot latte", qty:2, price:2.2, station:"barra", note:""}], total:4.4, status:"porcobrar", metodo, createdAt:Date.now(), day:lib.dayKey(), ...extra});
    const laura = async () => { for (let i = 0; i < 12; i++){ const b = await l.$("[data-done]"); if (!b) break; await b.click(); await l.waitForTimeout(120); } };
    const entrega = async () => { await ve("pedidos"); await m.click('#modeBar [data-mode="entregar"]'); for (let i = 0; i < 20; i++){ const b = await m.$("[data-deliver]"); if (!b) break; await b.click(); await m.waitForTimeout(150); } };
    const anula = async r => { await ve("pedidos"); await m.click('#modeBar [data-mode="entregar"]'); await abre(m, "#doneList"); const i = id(r); a.ok(i, "no está " + r.nom); if (!(await m.$(`[data-fin="${i}"] [data-cancel]`))) await m.click(`[data-fin="${i}"] .pname`); await dos(m, `[data-fin="${i}"] [data-cancel]`); suma(r, -1); };
    const bebidas = ["hot-latte", "iced-latte", "cloud-cold-brew", "hot-matcha-coco", "batch", "cookie-bucle", "iced-matcha-coco"];

    // Abrir y primeros pedidos
    await m.click("#openBtn"); await m.waitForTimeout(300); a.equal(B.dato("turno|actual").open, true);
    await venta("Uno", ["hot-latte"], {da:500}); await venta("Dos", ["iced-latte", "cookie-bucle"], {bizum:1}); const mix = await venta("Tres", ["hot-latte", "hot-latte"], {avena:1, parte:200, da:500});
    const pct = await venta("Cuatro", ["cloud-cold-brew", "batch"], {pct:10}); await venta("Cinco", ["hot-matcha-coco"], {eur:70, bizum:1}); await venta("Seis", ["batch"], {da:300, tip:1}); await venta("Casa siete", ["hot-latte"], {inv:1});
    await mira("primeros pedidos"); await laura(); await entrega(); await anula(mix); await mira("anular un repartido");
    // Bono: se vende en efectivo y se usa con extra (paga la diferencia)
    await ve("caja"); await abre(m, "#fiBusca"); await m.fill("#fiBusca", "Ana"); await m.click('[data-ficha="ana"]'); await m.evaluate(() => { document.querySelector("#f-bonoNuevo").open = true; }); await dos(m, '[data-bovende="efectivo"]'); await m.waitForTimeout(300); suma({t:2000, b:0, d:0, tip:0}, 1);
    const bo = await venta("Ana", ["hot-latte", "hot-latte"], {avena:1, bono:440});   // 5,20: el bono cubre 2 × 2,20
    await mira("bono"); await qr("q1", "Quique", "bizum"); await qr("q2", "Quino", "efectivo"); await qr("q3", "Queta", "efectivo", {recoger:Date.now() + 40*6e4}); await m.waitForTimeout(300);
    await ve("pedidos"); await m.click('#modeBar [data-mode="cobrar"]'); await dos(m, '[data-webbizum="q1"]'); suma({t:440, b:440, d:0, tip:0}, 1);
    await m.click('[data-webpay="q2"]'); await m.waitForTimeout(200); await m.click("#sendBtn"); await m.waitForTimeout(600); suma({t:440, b:0, d:0, tip:0}, 1);
    await dos(m, '[data-websin="q3"]'); suma({t:440, b:0, d:0, tip:0, luego:1}, 1); await mira("pedidos por QR"); await laura(); await entrega();

    // Se cae la red del móvil: se sigue cobrando de todo
    await red(m, false); const luego = await venta("Ocho", ["iced-latte"], {luego:1}); await venta("Nueve", ["batch", "cookie-bucle"], {bizum:1}); await venta("Ana", ["iced-latte"], {bono:250}); await venta("Diez", ["cloud-cold-brew"], {parte:180});
    await ve("caja"); await abre(m, "#tipQuick"); const p = Number(await m.getAttribute("#tipQuick [data-tip]", "data-tip")); await m.click("#tipQuick [data-tip]"); await m.click("#tipQuick [data-tip]"); await m.waitForTimeout(150); debe.cajon += 2*p; debe.prop += 2*p;
    await abre(m, "#debtList"); await dos(m, '[data-debtpay="d1"][data-m="efectivo"]'); debe.cajon += 725; await dos(m, '[data-debtpay="d2"][data-m="bizum"]'); debe.banco += 440;
    await ve("tienda"); await m.waitForTimeout(400); await m.click('[data-tcobrar="t1"][data-m="efectivo"]'); await m.click('[data-tcharge="t1"]'); await m.waitForTimeout(200); debe.cajon += 1300; await dos(m, '[data-tcobrar="t2"][data-m="bizum"]'); debe.banco += 2735;
    await ve("gastos"); await abre(m, "#gastoForm"); for (const [d, v] of [["cajon", 630], ["casa", 1215], ["banco", 899]]){ await m.fill("#gConcepto", "Compra " + d); await m.fill("#gImporte", (v/100).toFixed(2).replace(".", ",")); await m.click(`#gDesde [data-desde="${d}"]`); await m.$eval("#gastoForm", f => f.requestSubmit()); await m.waitForTimeout(200); debe[d] -= v; }
    await mira("sin red, en el móvil"); a.equal(B.todos("gastos").length, 0, "aún no ha salido nada");
    await l.evaluate(() => { location.hash = "barra"; }); await laura(); await red(m, true); await m.waitForTimeout(3000); a.equal(await m.isVisible("#outboxBanner"), false); a.equal(await m.isVisible("#noEnviado"), false); await mira("al volver la red"); await laura(); await entrega();

    // Se cae el iPad mientras el móvil sigue
    await venta("Once", ["hot-latte", "iced-latte"], {da:1000}); await venta("Doce", ["cloud-cold-brew"], {bizum:1}); await l.waitForTimeout(200); await red(l, false); await laura(); const tr = await venta("Trece", ["hot-latte"], {}); await red(l, true); await laura(); await entrega();
    await anula(tr); await anula(bo); await anula(pct); await mira("más anulaciones");
    // Pagan lo pendiente: el de hoy por Bizum, el de otro día en efectivo; tienda cobrada y cancelada
    await ve("pedidos"); await m.click('#modeBar [data-mode="cobrar"]'); await abre(m, "#unpaidList");
    const paga = async (who, biz) => { await m.click(`[data-who="${who}"] .pname`); if (biz) await m.click('[data-upm="bizum"]'); await m.click("[data-upcharge]"); await m.waitForTimeout(400); };
    await paga("ocho", 1); debe.bizum += luego.t; debe.banco += luego.t; await paga("viejo"); debe.cajon += 220; await paga("queta"); debe.cajon += 440;
    await ve("tienda"); await m.click('[data-tcobrar="t3"][data-m="efectivo"]'); await m.click('[data-tcharge="t3"]'); await m.waitForTimeout(300); await dos(m, '[data-tcancel="t3"]'); await mira("pendientes y tienda cancelada");
    // El resto hasta 40, a ritmo de cola y con los dos sin red a ratos
    for (let i = debe.n; debe.n < 40; i++){ if (i === 26) await red(m, false); if (i === 30) await red(m, true); if (i === 31) await red(l, false); if (i === 34) await red(l, true);
      await venta("Cola " + i, [bebidas[i % 7], bebidas[(i*3 + 1) % 7]], i % 4 === 0 ? {bizum:1} : i % 4 === 1 ? {pct:20, da:2000} : i % 4 === 2 ? {parte:100} : {da:1000, tip:i % 8 === 3}); if (i % 5 === 0) await laura(); }
    await laura(); await entrega(); await m.waitForTimeout(800); await mira("con los 40 pedidos"); await l.waitForTimeout(300); a.deepEqual(await saldos(l), await saldos(m), "los dos aparatos ven lo mismo");
    if (process.env.CAP) await m.screenshot({path:process.env.CAP + "/sabado_antes.png"});

    // Cerrar: el cajón se queda con 150 y el resto va a casa
    await ve("cierre"); await m.evaluate(v => { document.querySelector('[data-cm="express"]').click(); const i = document.querySelector("#closeTotal"); i.value = v; i.dispatchEvent(new Event("input", {bubbles:true})); }, (debe.cajon/100).toFixed(2).replace(".", ","));
    await m.waitForTimeout(150); await dos(m, "#closeBtn"); await m.waitForTimeout(1200);
    const cs = B.todos("cierres"); a.equal(cs.length, 1); const c = cs[0], C = x => Math.round(x*100);
    a.deepEqual({ventas:C(c.ventas), n:c.pedidos, bizum:C(c.ventasBizum), prop:C(c.propinas), desc:c.desc.c, dif:C(c.diferencia), debe:C(c.ventasDebe)}, {ventas:debe.ventas, n:debe.n, bizum:debe.bizum, prop:debe.prop, desc:debe.desc, dif:0, debe:0});
    a.equal(Object.values(c.productos).reduce((s, x) => s + x.c, 0), debe.ventas, "los productos suman lo vendido"); a.equal(Object.values(c.horas).reduce((s, x) => s + x.c, 0), debe.ventas, "las horas suman lo vendido");
    debe.casa += debe.cajon - 15000; debe.cajon = 15000; await mira("tras cerrar"); await l.waitForTimeout(300); a.deepEqual(await saldos(l), await saldos(m));
    await ve("datos"); await m.waitForTimeout(300); a.ok((await m.textContent("#statKpis")).replace(/[\u00a0.]/g, x => x === "." ? "" : " ").includes((debe.ventas/100).toFixed(2).replace(".", ",")), "Datos dice lo vendido");
    // Bonos: 10 − 1 usado (el otro se anuló)
    const b = B.todos("bonos")[0]; a.equal(b.total - Object.values(b.usos).reduce((s, x) => s + x, 0), 9);
    a.deepEqual([...M.errors, ...L.errors], []); if (process.env.CAP) console.log(JSON.stringify(debe)); await M.close(); await L.close();
  },
};
