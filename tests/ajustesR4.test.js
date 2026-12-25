// Ronda 4: cola sin conexión, ajustes desde dos aparatos, cerrar sesión, y cosas que no se podían corregir o no se encontraban
const {base} = require("./dos"), n = Date.now(), H = 36e5;
const txt = s => s.replace(/\u00a0/g, " ").replace(/\s+/g, " ");
const datos = (lib, extra = []) => { const rows = lib.seedBase(); Object.assign(rows.find(r => r.col === "config").data, {dinero:{inicio:n - 10*H, banco:100}, cajaFuerte:{saldo:0, desde:n - 10*H}});
  rows.push({col:"turno", id:"actual", data:{open:true, openedAt:n - H, fondo:150, movs:[]}}, ...extra); return rows; };
const saldo = (cargas, usos = {}) => ({col:"bonos", id:"s1", data:{k:"pechis", nombre:"Pechis", saldo:true, total:0, t:n - 9*H, cargas, usos}});
const dato = (page, k) => page.evaluate(k => window.__rows.get(k)?.data, k);
const red = async (page, on) => { await page.context().setOffline(!on); await page.waitForTimeout(on ? 1500 : 100); };
const doble = async (page, s) => { await page.click(s); await page.click(s); await page.waitForTimeout(500); };
const ficha = async page => { await page.evaluate(() => { document.querySelector("#f-clientes").open = true; }); await page.fill("#fiBusca", "Pechis"); await page.click('[data-ficha="pechis"]'); };
const vende = async (page, quien) => { await page.click('[data-add="hot-latte"]'); await page.fill("#cust", quien); await page.click("#sendBtn"); await page.waitForTimeout(300); };
const ajuste = (page, id) => page.$eval(id, e => { e.closest("details").open = true; });
// Memoria del aparato con un tope (en letras), como cuando está llena; tope 0: bloqueada
const memoria = tope => [tope => {
  const pon = Storage.prototype.setItem, ocupa = () => Object.keys(localStorage).reduce((t, k) => t + k.length + localStorage.getItem(k).length, 0);
  if (tope) pon.call(localStorage, "utopia_cache_relleno", JSON.stringify({x:{nota:"x".repeat(tope - 200)}}));
  Storage.prototype.setItem = function(k, v){ if (this === localStorage && ocupa() - (localStorage.getItem(k) || "").length + String(v).length > tope) throw new DOMException("lleno", "QuotaExceededError"); return pon.call(this, k, v); };
}, tope];
module.exports = {
  "sin red, cargar saldo otra vez suma al que tenía y no lo sustituye": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, [saldo({m1:2000})]), hash:"caja"}); await red(page, false); await ficha(page);
    await page.evaluate(() => { document.querySelector("#f-saldoNuevo").open = true; }); await page.fill("#saE", "5"); await doble(page, '[data-savende="efectivo"]');
    a.match(txt(await page.textContent("#fiLista")), /Saldo: 25,00 €/);
    await red(page, true); a.equal(Object.values((await dato(page, "bonos|s1")).cargas).reduce((x, y) => x + y, 0), 2500);
    a.match(txt(await page.textContent("#fiLista")), /Saldo: 25,00 €/); a.deepEqual(errors, []); await close();
  },
  "saldo mal apuntado y ya gastado en parte: se corrige la cifra, y no deja poner menos de lo gastado": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, [saldo({"dado-1":20000}, {o1:300})]), hash:"caja"}); await ficha(page);
    a.equal(await page.$("[data-saquita]"), null); await page.click("[data-sacorrige]"); a.equal(await page.inputValue("#saCor"), "200,00");
    await page.fill("#saCor", "2"); await page.click("[data-saguarda]"); await page.waitForTimeout(300); a.equal((await dato(page, "bonos|s1")).cargas["dado-1"], 20000); a.match(txt(await page.textContent(".toast")), /3,00 €/);
    await page.fill("#saCor", "20"); await page.screenshot({path:"capturas/r4-corregir.png"}); await page.click("[data-saguarda]"); await page.waitForTimeout(400);
    const b = await dato(page, "bonos|s1"); a.deepEqual([b.cargas, b.usos], [{"dado-1":2000}, {o1:300}]); a.match(txt(await page.textContent("#fiLista")), /Saldo: 17,00 €/); a.equal(await page.$("#saCor"), null);
    a.equal((await dato(page, "turno|actual")).movs.length, 0); a.deepEqual(errors, []); await close();
  },
  "un bono cobrado hoy dice en la ficha dónde se anula": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"caja"}); await ficha(page); a.doesNotMatch(await page.textContent("#fiLista"), /Pedidos finalizados/);
    await page.evaluate(() => { document.querySelector("#f-saldoNuevo").open = true; }); await page.fill("#saE", "20"); await doble(page, '[data-savende="efectivo"]');
    a.match(txt(await page.textContent("#fiLista")), /Mostrador → Entregar → Pedidos finalizados/); a.deepEqual(errors, []); await close();
  },
  "memoria del aparato llena: lo vendido sin red se guarda igual, quitando copias que se vuelven a bajar": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), init:memoria(60000)}); await red(page, false); await vende(page, "Ana");
    a.equal(JSON.parse(await page.evaluate(() => localStorage.getItem("outbox")) || "[]").length, 1);
    a.match(await page.textContent("#outboxBanner"), /guardado en el móvil/); a.deepEqual(errors, []); await close();
  },
  "memoria bloqueada: avisa de que no se cierre la app, y al volver la red se envía": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), init:memoria(0)}); await red(page, false); await vende(page, "Ana");
    a.match(await page.textContent("#outboxBanner"), /No cierres la app/); await red(page, true);
    a.equal(await page.evaluate(() => [...window.__rows.values()].filter(r => r.col === "orders").length), 1); a.equal(await page.isVisible("#outboxBanner"), false); a.deepEqual(errors, []); await close();
  },
  "un ajuste cambiado con datos viejos no deshace el dinero que puso el otro aparato": async (lib, a) => {
    const B = base(datos(lib)), L = await B.abrir(lib, {role:"barra", width:820, hash:"ajustes"}); await L.page.evaluate(() => { window.__aviso = null; });
    const c = B.dato("config|app"); await B.pon("config", "app", {...c, cajaFuerte:{saldo:500, desde:n}, dinero:{inicio:n, banco:900}});
    await ajuste(L.page, "#notasToggle"); await L.page.click("#notasToggle"); await L.page.waitForTimeout(500);
    let d = B.dato("config|app"); a.equal(d.notasDestacadas, false); a.equal(d.cajaFuerte.saldo, 500); a.equal(d.dinero.banco, 900);
    await B.pon("config", "app", {...d, bizum:"600999888"}); await ajuste(L.page, "#lgTit"); await L.page.fill("#lgTit", "Utopía"); await L.page.click("#legalForm button"); await L.page.waitForTimeout(500);
    d = B.dato("config|app"); a.equal(d.legal.titular, "Utopía"); a.equal(d.bizum, "600999888"); a.deepEqual(L.errors, []); await L.close();
  },
  "cambiar un ajuste sin red dice que es por la conexión y vuelve a como estaba": async (lib, a) => {
    const B = base(datos(lib)), {page, errors, close} = await B.abrir(lib, {hash:"ajustes"}); await ajuste(page, "#notasToggle"); await page.context().setOffline(true);
    await page.click("#notasToggle"); await page.waitForTimeout(400); a.match(await page.textContent(".toast"), /Sin conexión/); a.equal(await page.getAttribute("#notasToggle", "aria-pressed"), "true"); a.deepEqual(errors, []); await close();
  },
  "cerrar sesión pregunta antes, y sin red no borra lo guardado": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"ajustes"}); await page.waitForTimeout(500); await ajuste(page, "#logoutBtn");
    await page.evaluate(() => { window.__sale = 0; window.utopiaSupabase.auth.signOut = async () => { window.__sale++; return {error:{name:"AuthRetryableFetchError", message:"Failed to fetch"}}; }; });
    await page.click("#logoutBtn"); await page.waitForTimeout(200); a.equal(await page.evaluate(() => window.__sale), 0, "un toque suelto no cierra"); await page.screenshot({path:"capturas/r4-salir.png"});
    await page.click("#logoutBtn"); await page.waitForTimeout(400); a.equal(await page.evaluate(() => window.__sale), 1); a.match(await page.textContent(".toast"), /Sin conexión/);
    a.ok(await page.evaluate(() => localStorage.getItem("utopia_cache_menu"))); a.deepEqual(errors, []); await close();
  },
  "si caduca la sesión, la entrada dice por qué sale": async (lib, a) => {
    const {page, errors, close} = await lib.open({init:[() => { let s; Object.defineProperty(window, "supabase", {configurable:true, get:() => s, set(v){ s = {createClient:(...x) => { const c = v.createClient(...x); c.auth.onAuthStateChange = f => { window.__sesion = f; }; return c; }}; }}); }, null]});
    await page.evaluate(() => window.__sesion("SIGNED_OUT", null)); a.match(await page.textContent("#loginErr"), /Entra otra vez/); a.equal(await page.isVisible("#loginErr"), true); await page.screenshot({path:"capturas/r4-login.png"}); a.deepEqual(errors, []); await close();
  },
  "si la base rechaza el pase al abrir, pide entrar otra vez y no cierra la sesión de los demás": async (lib, a) => {
    const {page, errors, close} = await lib.open({init:[() => { window.__sale = 0; let s; Object.defineProperty(window, "supabase", {configurable:true, get:() => s, set(v){ s = {createClient:(...x) => { const c = v.createClient(...x), r = c.rpc; c.auth.signOut = async () => { window.__sale++; return {}; }; c.rpc = (f, y) => f === "es_equipo" ? Promise.resolve({data:null, error:{code:"PGRST301", message:"JWT expired"}}) : r(f, y); return c; }}; }}); }, null]});
    a.equal(await page.isVisible("#login"), true); a.equal(await page.evaluate(() => window.__sale), 0); a.doesNotMatch(await page.textContent("#loginErr"), /no está en el equipo/); a.deepEqual(errors, []); await close();
  },
  "desde Ajustes se llega a los bonos; en el iPad de la Cafetera, que no tiene Dinero, no sale": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"ajustes"}); await ajuste(page, "#irBonos"); await page.screenshot({path:"capturas/r4-ajustes.png", fullPage:true}); await page.click("#irBonos"); await page.waitForTimeout(500);
    a.equal(await page.isVisible("#fiBusca"), true); a.deepEqual(errors, []); await close();
    const L = await lib.open({rows:datos(lib), hash:"ajustes", role:"barra", width:820}); await ajuste(L.page, "#irBonos"); a.equal(await L.page.isVisible("#irBonos"), false); await L.close();
  },
  "los días que abrís y el aviso de retirar se cambian en Ajustes, sin repetir la configuración": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"ajustes"}); await ajuste(page, "#diasSem");
    await page.fill("#diasSem", "2"); await page.press("#diasSem", "Tab"); await page.waitForTimeout(150); await page.fill("#retira", "250"); await page.press("#retira", "Tab"); await page.waitForTimeout(150);
    let c = await dato(page, "config|app"); a.deepEqual([c.diasSemana, c.retiradaUmbral], [2, 250]);
    await page.fill("#diasSem", "9"); await page.press("#diasSem", "Tab"); await page.waitForTimeout(150); a.equal(await page.inputValue("#diasSem"), "2"); c = await dato(page, "config|app"); a.equal(c.diasSemana, 2); a.deepEqual(errors, []); await close();
  },
  "quitar un apunte mientras la cola se envía con la red lenta no tira la venta que va detrás": async (lib, a) => {
    const B = base(datos(lib)), {page, errors, close} = await B.abrir(lib, {}); await page.context().setOffline(true);
    await vende(page, "Leo"); await vende(page, "Eva"); await page.evaluate(() => { location.hash = "caja"; let e = document.querySelector("#movBtn"); while (e){ if (e.tagName === "DETAILS") e.open = true; e = e.parentElement; } });
    await page.fill("#movAmt", "3"); await page.fill("#movTxt", "Hielo"); if (await page.isVisible("#movGasto")) await page.uncheck("#movGasto"); await page.click("#movBtn"); await page.waitForTimeout(300);
    await page.evaluate(() => { location.hash = "pedidos"; }); await page.waitForTimeout(200); await vende(page, "Ana"); await page.evaluate(() => { location.hash = "caja"; }); await page.waitForTimeout(200);
    a.equal(await page.evaluate(() => JSON.parse(localStorage.getItem("outbox")).filter(o => o.col !== "clientes").length), 4);
    await page.evaluate(() => { const f = window.__srv; window.__srv = async q => { await new Promise(r => setTimeout(r, 1300)); return f(q); }; }); await page.context().setOffline(false);
    await page.click("#movList [data-delmov]"); await page.click("#movList [data-delmov]"); await page.waitForTimeout(24000);
    a.deepEqual(B.todos("orders").map(o => o.customer).sort(), ["Ana", "Eva", "Leo"]); a.deepEqual(errors, []); await close();
  },
};
