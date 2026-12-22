// Revisión de la versión 103: cada prueba dice lo que DEBERÍA pasar; si sale ✘, el fallo está demostrado
const {H, D, datos, cierre, turno, sal, todos, dos} = require("./aud_dinero_base");
const n = Date.now();
const deuda = (id, importe) => ({col:"deudas", id, data:{nombre:"Pepe", importe, concepto:"Café", t:n - 3*D, pagado:false}});
const ped = (id, num, t, d = {}) => ({col:"orders", id, data:{num, customer:"Lola", items:[{id:"x", name:"Café", qty:1, price:4, station:"barra"}], total:4, pay:"pendiente", status:"entregado", createdAt:t, deliveredAt:t, day:require("./lib").dayKey(t), ...d}});
const tie = (id, d = {}) => ({col:"tienda_pedidos", id, data:{num:1, cliente:"Ana", email:"a@x.es", items:[{nombre:"Kenia", cat:"cafe", pid:1, vid:2, f:"250g", m:"Fina", qty:1, price:13}], total:13, status:"nuevo", pagado:false, createdAt:n - H, ...d}});
// La escritura de «col|id» falla k veces por la red (el servidor no la recibe)
const falla = (page, clave, k = 1) => page.evaluate(([clave, k]) => { const s = window.utopiaSupabase, rpc = s.rpc; let q = k;
  s.rpc = async (f, a) => f === "merge_doc" && a.p_col + "|" + a.p_id === clave && q-- > 0 ? {data:null, error:{message:"Failed to fetch"}} : rpc(f, a); }, [clave, k]);
const movs = async page => (await todos(page, "turno"))[0].movs || [];
const suma = l => Math.round(l.reduce((a, m) => a + (m.tipo === "salida" ? -1 : 1)*m.importe*100, 0));
const abreDeudas = async page => { await page.evaluate(() => { let e = document.querySelector("#debtList"); while (e){ if (e.tagName === "DETAILS") e.open = true; e = e.parentElement; } }); await page.waitForTimeout(100); };
const abreCobro = async (page, k) => { await page.$eval("#f-unpaid", d => { d.open = true; }); await page.click(`[data-who="${k}"] .pname`); await page.waitForTimeout(150); };
module.exports = {
  "dos deudas en efectivo, falla guardar la segunda: al reintentar no entra dos veces en la caja": async (lib, a) => {
    const {page, close} = await lib.open({rows:datos(lib, [turno(n - H), deuda("d1", 10), deuda("d2", 5)]), hash:"caja"});
    await abreDeudas(page); await falla(page, "deudas|d2");
    await dos(page, '[data-debtall][data-m="efectivo"]');
    a.equal(await page.$('[data-debtpay="d2"]'), null, "se guarda en el móvil: no hay que repetir"); await page.waitForTimeout(3500);
    const ds = await todos(page, "deudas"), s = suma(await movs(page)); await close();
    a.ok(ds.every(d => d.pagado)); a.equal(s, 1500, "Pepe ha pagado 15 € en total");
  },
  "deuda en efectivo que falla y se cobra por Bizum: no cuenta en caja y en banco a la vez": async (lib, a) => {
    const {page, close} = await lib.open({rows:datos(lib, [turno(n - H), deuda("d1", 10)]), hash:"caja"});
    const antes = (await sal(page)).total;
    await abreDeudas(page); await falla(page, "deudas|d1");
    await dos(page, '[data-debtpay="d1"][data-m="efectivo"]');
    a.equal(await page.$('[data-debtpay="d1"]'), null, "ya cobrada: no se puede cobrar otra vez"); await page.waitForTimeout(3500);
    const s = await sal(page); await close(); a.equal(s.total - antes, 1000);
  },
  "anular y «Recuperar» un pedido cobrado de una caja anterior: su dinero vuelve a la caja": async (lib, a) => {
    const h0 = new Date().setHours(0, 0, 0, 0), t = Math.max(h0 + 1000, n - 5*H);
    const {page, close} = await lib.open({rows:datos(lib, [cierre("c1", t - 1000, t + 2000, {ventas:4, pedidos:1}), ped("o1", 1, t), turno(t + 4000)]), hash:"pedidos"});
    await abreCobro(page, "lola"); await page.click("[data-upcharge]"); await page.waitForTimeout(500);
    a.equal(suma(await movs(page)), 400);
    await page.evaluate(() => { let e = document.querySelector("#doneList"); while (e){ if (e.tagName === "DETAILS") e.open = true; e = e.parentElement; } });
    await page.click('[data-fin="o1"] .pname'); await dos(page, '[data-fin="o1"] [data-cancel]'); a.equal(suma(await movs(page)), 0);
    if (!await page.$('[data-restore="o1"]')) await page.click('[data-fin="o1"] .pname');
    await page.click('[data-restore="o1"]'); await page.waitForTimeout(500);
    const o = (await todos(page, "orders"))[0], s = suma(await movs(page)); await close();
    a.deepEqual([o.status, o.pay, s], ["entregado", "efectivo", 400]);
  },
  "anular sin red un pedido con apunte en la caja: el pedido y su apunte van a una (anulado sin apunte, o sin anular con él)": async (lib, a) => {
    const h0 = new Date().setHours(0, 0, 0, 0), t = Math.max(h0 + 1000, n - 5*H);
    const {page, close} = await lib.open({rows:datos(lib, [cierre("c1", t - 1000, t + 2000), ped("o1", 1, t, {pay:"efectivo", paidAt:n - 1000}), turno(t + 4000, {movs:[{t:n - 1000, tipo:"entrada", importe:4, concepto:"Cobro", cobro:true, pedidos:["o1"]}]})]), hash:"pedidos"});
    await page.evaluate(() => { let e = document.querySelector("#doneList"); while (e){ if (e.tagName === "DETAILS") e.open = true; e = e.parentElement; }
      const s = window.utopiaSupabase; s.__r = s.rpc; s.rpc = async (f, x) => f === "merge_doc" ? {data:null, error:{message:"Failed to fetch"}} : s.__r(f, x); });
    await page.click('[data-fin="o1"] .pname'); await dos(page, '[data-fin="o1"] [data-cancel]');
    const aviso = await page.textContent(".toast");
    await page.evaluate(() => { const s = window.utopiaSupabase; s.rpc = s.__r; dispatchEvent(new Event("online")); }); await page.waitForTimeout(900);
    const o = (await todos(page, "orders"))[0], s = suma(await movs(page)); await close();
    a.deepEqual([o.status, s], o.status === "anulado" ? ["anulado", 0] : ["entregado", 400], "aviso: " + aviso);
  },
  "«preparado» por error y vuelta atrás: la compra a Puchero sigue sin pedir": async (lib, a) => {
    const {page, close} = await lib.open({rows:datos(lib, [turno(n - H), tie("t1")]), hash:"tienda"});
    const est = () => page.getAttribute("#tCompra .chk", "aria-pressed");
    a.equal(await est(), "false");
    await page.click('[data-tready="t1"]'); await page.waitForTimeout(400); await page.click('[data-tback="t1"]'); await page.waitForTimeout(400);
    const e = await est(); await close(); a.equal(e, "false", "sale como ya pedido y nadie lo ha pedido");
  },
  "gasto del cajón: si falla la caja, reintentar no deja el gasto dos veces": async (lib, a) => {
    const {page, close} = await lib.open({rows:datos(lib, [turno(n - H)]), hash:"gastos"});
    await page.evaluate(() => { let e = document.querySelector("#gastoForm"); while (e){ if (e.tagName === "DETAILS") e.open = true; e = e.parentElement; } });
    await page.fill("#gConcepto", "Leche"); await page.fill("#gImporte", "6"); await page.click('#gDesde [data-desde="cajon"], #gDesde button:has-text("Caj")');
    await falla(page, "turno|actual"); const ok = () => page.$eval("#gastoForm", f => f.requestSubmit());
    await ok(); await page.waitForTimeout(500); await ok(); await page.waitForTimeout(4000);
    const g = await todos(page, "gastos"), s = suma(await movs(page)); await close();
    a.deepEqual([g.length, s], [1, -600]);
  },
  "«Lo debe» restado del cajón: si falla la caja, reintentar no apunta la deuda dos veces": async (lib, a) => {
    const {page, close} = await lib.open({rows:datos(lib, [turno(n - H)]), hash:"caja"});
    await page.evaluate(() => { let e = document.querySelector("#debtForm"); while (e){ if (e.tagName === "DETAILS") e.open = true; e = e.parentElement; } });
    await page.fill("#dName", "Pepe"); await page.fill("#dAmt", "6"); await falla(page, "turno|actual");
    const ok = () => page.$eval("#debtForm", f => f.requestSubmit());
    await ok(); await page.waitForTimeout(500); await ok(); await page.waitForTimeout(4000);
    const g = await todos(page, "deudas"), s = suma(await movs(page)); await close();
    a.deepEqual([g.length, s], [1, -600]);
  },
  "la red se queda colgada al cobrar a uno: a los 12 s avisa o deja cobrar a otro por Bizum": async (lib, a) => {
    const {page, close} = await lib.open({rows:datos(lib, [turno(n - H), ped("o1", 1, n - 5*H), ped("o2", 2, n - 0.5*H, {customer:"Marta"})]), hash:"pedidos"});
    await abreCobro(page, "lola");
    // zona sin cobertura real: lo que se pide no contesta nunca; a los 12 s la red vuelve para lo que se pida después
    await page.evaluate(() => { const s = window.utopiaSupabase, from = s.from, rpc = s.rpc, nunca = () => new Promise(() => {}); window.__muerta = true;
      s.rpc = (f, a) => window.__muerta ? nunca() : rpc(f, a);
      s.from = t => { const b = from(t); if (window.__muerta) b.then = nunca; return b; }; });
    await page.click("[data-upcharge]"); await page.waitForTimeout(12000); await page.evaluate(() => { window.__muerta = false; });
    const aviso = await page.$eval(".toast", e => e.hidden ? "" : e.textContent).catch(() => "");
    await page.click('[data-who="marta"] .pname'); await page.click('[data-upm="bizum"]'); await page.click("[data-upcharge]"); await page.waitForTimeout(16000);   // la cola se envía cada 15 s
    const o = (await todos(page, "orders")).find(x => x.id === "o2"); await close();
    a.equal(o.pay, "bizum", "Marta no se puede cobrar; aviso: «" + aviso + "»");
  },
  "control: dos cobros iguales seguidos no se borran entre sí": async (lib, a) => {
    const {page, close} = await lib.open({rows:datos(lib, [turno(n - H), deuda("d1", 10), deuda("d2", 10)]), hash:"caja"});
    await abreDeudas(page); await dos(page, '[data-debtpay="d1"][data-m="efectivo"]'); await dos(page, '[data-debtpay="d2"][data-m="efectivo"]');
    const m = await movs(page); await close(); a.equal(m.length, 2); a.equal(suma(m), 2000);
  },
  "control: prune borra lo viejo ya cerrado (también Bizum) y respeta la caja abierta": async (lib, a) => {
    const c = cierre("c1", n - 8*D, n - 8*D + 5*H, {ventas:4, ventasBizum:4, pedidos:2});
    const rows = datos(lib, [c, turno(n - H), ped("o1", 1, n - 8*D + H, {pay:"efectivo"}), ped("o2", 2, n - 8*D + H, {pay:"bizum"}), ped("o3", 3, n - 8*D + H), ped("o4", 4, n - H/2, {pay:"bizum"})]);
    // como en el móvil: con lo guardado de la última vez
    const {page, close} = await lib.open({rows, hash:"pedidos", init:[c => { localStorage.setItem("utopia_cache_cierres", JSON.stringify({c1:c}));
      let v; Object.defineProperty(window, "supabase", {get:() => v, set:x => { const cc = x.createClient; x.createClient = () => { const s = cc(), from = s.from; s.from = () => { const b = from(), th = b.then; b.then = (ok, ko) => new Promise(r => setTimeout(r, 80)).then(() => th(ok, ko)); return b; }; return s; }; v = x; }}); }, c.data]}); await page.waitForTimeout(800);
    const ids = (await todos(page, "orders")).map(o => o.id).sort(); await close(); a.deepEqual(ids, ["o3", "o4"]);
  },
};
