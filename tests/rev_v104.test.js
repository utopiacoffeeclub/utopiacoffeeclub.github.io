// Revisión de la v104: casos en que el dinero se perdía, se repetía o se iba de sitio (dos aparatos, red lenta, sesión caducada)
const n = Date.now(), H = 36e5;
const datos = (lib, extra = [], turno = {open:true, openedAt:n - H, fondo:150, movs:[]}) => { const rows = lib.seedBase(); Object.assign(rows.find(r => r.col === "config").data, {dinero:{inicio:n - 10*H, banco:100}, cajaFuerte:{saldo:0, desde:n - 10*H}});
  rows.push({col:"turno", id:"actual", data:turno}, ...extra); return rows; };
const dato = (page, k) => page.evaluate(k => window.__rows.get(k)?.data, k);
const todos = (page, c) => page.evaluate(c => [...window.__rows.values()].filter(r => r.col === c).map(r => ({id:r.id, ...r.data})), c);
const red = async (page, on, ms = 1200) => { await page.context().setOffline(!on); await page.waitForTimeout(on ? ms : 100); };
const abre = (page, s) => page.evaluate(s => { let e = document.querySelector(s); while (e){ if (e.tagName === "DETAILS") e.open = true; e = e.parentElement; } }, s);
const apunta = async (page, c, v) => { await page.fill("#movAmt", v); await page.fill("#movTxt", c); if (await page.isVisible("#movGasto")) await page.uncheck("#movGasto"); await page.click("#movBtn"); };
const cierra = async (page, v) => { await page.evaluate(() => { location.hash = "cierre"; }); await page.waitForTimeout(400);
  await page.evaluate(v => { document.querySelector('[data-cm="express"]').click(); const i = document.querySelector("#closeTotal"); i.value = v; i.dispatchEvent(new Event("input", {bubbles:true})); const b = document.querySelector("#closeBtn"); b.click(); b.click(); }, v); };
const bono = (k, nombre) => ({col:"bonos", id:"b-" + k, data:{k, nombre, total:10, precio:20, tope:2.5, t:n - H, usos:{}}});
module.exports = {
  "dos propinas seguidas con la red lenta: se guardan las dos": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"caja"}); await abre(page, "#tipQuick");
    await page.evaluate(() => { const s = window.utopiaSupabase, r = s.rpc; s.rpc = async (f, x) => { await new Promise(z => setTimeout(z, 300)); return r(f, x); };
      const b = document.querySelectorAll("#tipQuick [data-tip]"); b[0].click(); b[1].click(); });
    await page.waitForTimeout(2000); a.equal((await dato(page, "turno|actual")).propinas.length, 2); a.deepEqual(errors, []); await close();
  },
  "un guardado atascado que llega tarde no borra lo apuntado después": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"caja"}); await abre(page, "#movBtn");
    // La primera escritura se queda atascada en el móvil y llegaría a los 13 s, salvo que la app la corte
    await page.evaluate(() => { const s = window.utopiaSupabase, r = s.rpc; let una = true;
      s.rpc = (f, x) => { if (f !== "merge_doc" || !una) return r(f, x); una = false; let sig, no;
        const p = new Promise(z => { const t = setTimeout(() => z(r(f, x)), 13000); no = () => { clearTimeout(t); z({data:null, error:{message:"AbortError", code:""}}); }; }); p.abortSignal = c => { sig = c; sig.addEventListener("abort", no); return p; }; return p; }; });
    await apunta(page, "Hielo", "3"); await page.waitForTimeout(11800); a.equal((await dato(page, "turno|actual")).movs.length, 1);
    await apunta(page, "Pan", "2"); await page.waitForTimeout(2500);
    a.deepEqual((await dato(page, "turno|actual")).movs.map(m => m.importe).sort(), [2, 3]); a.deepEqual(errors, []); await close();
  },
  "la sesión caduca sin red: al volver no se tira nada de la cola ni se vacía la pantalla": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, [{col:"orders", id:"p1", data:{num:1, customer:"Leo", items:[{id:"hot-latte", name:"Hot latte", qty:1, price:2.2, station:"barra"}], total:2.2, pay:"pendiente", status:"entregado", createdAt:n - 6e5, day:lib.dayKey()}}])}); await red(page, false);
    await page.click('[data-add="hot-latte"]'); await page.fill("#cust", "Ana"); await page.click("#sendBtn"); await page.waitForTimeout(300);
    await abre(page, "#unpaidList"); await page.click('[data-who="leo"] .pname'); await page.click("[data-upcharge]"); await page.waitForTimeout(300);
    // Sin sesión la base no enseña nada, no deja crear y dice que lo que cambias no existe
    await page.evaluate(() => { const s = window.utopiaSupabase, r = s.rpc, f = s.from; window.__fuera = true;
      s.rpc = async (k, x) => !window.__fuera ? r(k, x) : k === "es_equipo" ? {data:false, error:null} : {data:null, error:{code:"P0002", message:"no existe"}};
      s.from = t => { if (!window.__fuera) return f(t); let one, up; const b = {select:() => b, eq:() => b, delete:() => b, maybeSingle:() => (one = true, b), upsert:() => (up = true, b), then:(k, x) => Promise.resolve(up ? {data:null, error:{code:"42501", message:"row-level security"}} : {data:one ? null : [], error:null}).then(k, x)}; return b; }; });
    await red(page, true, 1500); a.equal(await page.evaluate(() => __dinero.saldos().cajon), 15440, "la caja sigue abierta y con lo cobrado");
    a.equal(await page.isVisible("#noEnviado"), false); await page.evaluate(() => { window.__fuera = false; }); await page.waitForTimeout(6500);
    const o = await todos(page, "orders"); a.deepEqual(o.map(x => [x.customer, x.pay]).sort(), [["Ana", "efectivo"], ["Leo", "efectivo"]]); a.equal(await page.isVisible("#outboxBanner"), false); a.deepEqual(errors, []); await close();
  },
  "una venta sin red que llega con la caja ya cerrada en el otro aparato avisa": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib)}); await red(page, false);
    await page.click('[data-add="hot-latte"]'); await page.fill("#cust", "Ana"); await page.click("#sendBtn"); await page.waitForTimeout(300);
    await page.evaluate(() => { window.__rows.get("turno|actual").data = {open:false, closedAt:Date.now()}; }); await red(page, true);
    a.equal((await todos(page, "orders")).length, 1); a.match((await page.textContent("#noEnviado")).replace(/\u00a0/g, " "), /Ana.*2,20 €.*caja ya cerrada/s); a.deepEqual(errors, []); await close();
  },
  "borrar un gasto del cajón sin poder tocar la caja: no se borra a medias": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, [{col:"gastos", id:"g1", data:{fecha:lib.dayKey(), concepto:"Leche", categoria:"Otros", importe:6, origen:"caja", desde:"cajon", t:n - 6e4}}], {open:true, openedAt:n - H, fondo:150, movs:[{t:n - 6e4, tipo:"salida", importe:6, concepto:"Leche", gastoId:"g1"}]}), hash:"gastos"});
    await page.evaluate(() => { const s = window.utopiaSupabase, f = s.from; s.from = t => { const b = f(t), m = b.maybeSingle; b.maybeSingle = () => { m(); b.then = (k, x) => Promise.resolve({data:null, error:{message:"fetch"}}).then(k, x); return b; }; return b; }; });
    await abre(page, "#gastosList"); await page.click('[data-delgasto="g1"]'); await page.click('[data-delgasto="g1"]'); await page.waitForTimeout(500);
    a.equal((await dato(page, "turno|actual")).movs.length, 1); a.equal((await todos(page, "gastos")).length, 1, "el gasto sigue mientras siga la salida de caja"); a.deepEqual(errors, []); await close();
  },
  "si cambias el nombre, no se gasta el bono del otro cliente sin tocarlo": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, [bono("ana", "Ana"), bono("leo", "Leo")])});
    await page.click('[data-add="hot-latte"]'); await page.fill("#cust", "Ana"); await page.click("#bonoBox button"); await page.fill("#cust", "Leo"); await page.waitForTimeout(100);
    a.match((await page.textContent("#cartTotal")).replace(/\u00a0/g, " "), /^2,20 €$/); await page.click("#sendBtn"); await page.waitForTimeout(500);
    const [o] = await todos(page, "orders"); a.deepEqual([o.total, o.bonoId], [2.2, undefined]); a.deepEqual(errors, []); await close();
  },
  "vender un bono con la red lenta y volver a tocar: se cobra una vez": async (lib, a) => {
    const rows = datos(lib, [{col:"clientes", id:"ana", data:{nombre:"Ana", ultimo:[], veces:1, t:n}}]); Object.assign(rows.find(r => r.col === "config").data, {bonoP:20, bonoN:10, bonoT:2.5});   // ya habéis vendido otro: los campos salen puestos
    const {page, errors, close} = await lib.open({rows, hash:"caja"}); await page.evaluate(() => { location.hash = "clientes"; }); await page.waitForTimeout(150); await page.fill("#fiBusca", "Ana"); await page.click('[data-ficha="ana"]');
    await page.evaluate(() => { const s = window.utopiaSupabase, f = s.from; s.from = t => { const b = f(t), u = b.upsert; b.upsert = r => { u(r); const th = b.then; b.then = (k, x) => new Promise(z => setTimeout(z, 1500)).then(() => new Promise((si, no) => th(si, no))).then(k, x); return b; }; return b; };
      document.querySelector("#f-bonoNuevo").open = true; });
    const toca = () => page.evaluate(() => { document.activeElement.blur(); const b = () => document.querySelector('[data-bovende="efectivo"]'); b().click(); b().click(); });
    await toca(); await page.waitForTimeout(700); await toca(); await page.waitForTimeout(7000);
    a.equal((await todos(page, "orders")).length, 1); a.equal((await todos(page, "bonos")).length, 1); a.deepEqual(errors, []); await close();
  },
  "el cierre se guarda pero la respuesta se pierde: al repetir no hay dos cierres": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib)});
    await page.evaluate(() => { const s = window.utopiaSupabase, f = s.from; let una = true; s.from = t => { const b = f(t), u = b.upsert; b.upsert = r => { u(r); if (r.col === "cierres" && una){ una = false; const th = b.then; b.then = (k, x) => new Promise((si, no) => th(si, no)).then(() => ({error:{message:"fetch"}})).then(k, x); } return b; }; return b; }; });
    await cierra(page, "160"); await page.waitForTimeout(500); a.equal((await dato(page, "turno|actual")).open, true);
    await cierra(page, "160"); await page.waitForTimeout(700); a.equal((await dato(page, "turno|actual")).open, false); a.equal((await todos(page, "cierres")).length, 1); a.deepEqual(errors, []); await close();
  },
  "cerrar una caja que ya cerró el otro aparato no guarda otro cierre": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib)});
    await page.evaluate(() => { window.__rows.get("turno|actual").data = {open:false, closedAt:Date.now()}; }); await cierra(page, "150"); await page.waitForTimeout(500);
    a.equal((await todos(page, "cierres")).length, 0); a.match(await page.textContent(".toast"), /otro aparato/); a.deepEqual(errors, []); await close();
  },
  "abrir la caja cuando el otro aparato ya la abrió no borra lo apuntado": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, [], {open:false, closedAt:n - H})});
    await page.evaluate(t => { window.__rows.get("turno|actual").data = {open:true, openedAt:t, fondo:150, movs:[{t, tipo:"entrada", importe:13, concepto:"Tienda", tiendaId:"t1"}]}; }, n - 6e4);
    await page.evaluate(() => document.querySelector("#bannerBtn").click()); await page.waitForTimeout(500);
    const t = await dato(page, "turno|actual"); a.equal(t.openedAt, n - 6e4); a.equal(t.movs.length, 1); a.deepEqual(errors, []); await close();
  },
  "el descuento se reparte entre los productos: su suma es lo vendido": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, [{col:"orders", id:"o1", data:{num:1, customer:"Ana", items:[{id:"hot-latte", name:"Hot latte", qty:2, price:2.2, station:"barra"}, {id:"x", name:"Galleta", qty:1, price:1.5, station:"cocina"}], total:5, descuento:0.9, pay:"efectivo", status:"entregado", createdAt:n - 6e4, day:lib.dayKey()}}])});
    await cierra(page, "155"); await page.waitForTimeout(700); const [c] = await todos(page, "cierres");
    a.equal(c.ventas, 5); a.equal(Object.values(c.productos).reduce((s, p) => s + p.c, 0), 500); a.deepEqual(errors, []); await close();
  },
};
