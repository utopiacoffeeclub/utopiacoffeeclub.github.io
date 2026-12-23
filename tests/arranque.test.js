// Arranque: abrir la app con mala cobertura y la configuración inicial
const dato = (page, k) => page.evaluate(k => window.__rows.get(k)?.data, k);
// Cambia el acceso falso antes de que cargue la app. modo: "caducada" (hay sesión guardada pero no se puede renovar), "lenta", "nadie", "echado"
const acceso = modo => [modo => {
  localStorage.setItem("utopia_cache_menu", JSON.stringify({batch:{name:"Batch guardado", price:2, group:"Cafés", station:"barra", order:1}}));
  localStorage.setItem("utopia_cache_config", JSON.stringify({app:{setupDone:true}}));
  if (modo !== "nadie") localStorage.setItem("sb-prueba", "{}");
  let s; Object.defineProperty(window, "supabase", {configurable:true, get: () => s, set(v){ s = {createClient: (u, k, o) => { const c = v.createClient(u, k, o); window.__fetch = o.global && o.global.fetch; window.__clave = k; c.auth.storageKey = "sb-prueba";
    const nada = {data:{session:null}, error: modo === "caducada" ? {name:"AuthRetryableFetchError"} : null};
    if (modo === "caducada" || modo === "nadie") c.auth.getSession = async () => nada;
    if (modo === "lenta") c.auth.getSession = () => new Promise(() => {});
    if (modo === "comprobacion") c.rpc = () => new Promise(() => {});
    c.auth.onAuthStateChange = f => { window.__sesion = f; return {data:{subscription:{unsubscribe(){}}}}; };
    if (modo !== "nadie" && modo !== "echado") c.from = () => { const b = {select: () => b, eq: () => b, maybeSingle: () => b, then: (r, j) => Promise.resolve({error:{message:"Failed to fetch"}}).then(r, j)}; return b; };
    return c; }}; }});
}, modo];
const sinDatos = lib => lib.seedBase();
module.exports = {
  "sin cobertura y con la sesión sin renovar se entra con lo guardado, no se pide la contraseña": async (lib, a) => {
    for (const modo of ["caducada", "lenta", "comprobacion"]){
      const {page, errors, close} = await lib.open({rows:sinDatos(lib), init:acceso(modo)}); await page.waitForTimeout(4300);
      a.equal(await page.isVisible("#login"), false, modo); a.match(await page.textContent("#menuGrid"), /Batch guardado/, modo);
      a.deepEqual(errors, []); await close();
    }
  },
  "sin sesión guardada sí sale la entrada, y si os echan de la cuenta también": async (lib, a) => {
    let {page, errors, close} = await lib.open({init:acceso("nadie")}); a.equal(await page.isVisible("#login"), true); a.deepEqual(errors, []); await close();
    ({page, errors, close} = await lib.open({init:acceso("echado")})); a.equal(await page.isVisible("#login"), false);
    await page.evaluate(() => window.__sesion("SIGNED_OUT", null)); a.equal(await page.isVisible("#login"), true); a.deepEqual(errors, []); await close();
  },
  "sin sesión válida no se pide nada a la base: la lista vacía no borra lo guardado": async (lib, a) => {
    const {page, close} = await lib.open({init:acceso("echado")});
    const r = await page.evaluate(async () => { const real = window.fetch; window.fetch = async () => "pasa"; const va = (u, t) => window.__fetch(u, {headers:new Headers({Authorization:"Bearer " + t})}).catch(e => e.message);
      const x = [await va("https://x/rest/v1/docs", window.__clave), await va("https://x/rest/v1/docs", "token-de-mario"), await va("https://x/auth/v1/token", window.__clave)]; window.fetch = real; return x; });
    a.deepEqual(r, ["Failed to fetch", "pasa", "pasa"]); await close();
  },
  "repetir la configuración: precio mal escrito avisa, el stock a 0 se guarda y no abre la caja sin pedirlo": async (lib, a) => {
    const rows = lib.seedBase(); Object.assign(rows.find(r => r.col === "insumos" && r.id === "leche").data, {stockContado:null, fechaConteo:null});
    const {page, errors, close} = await lib.open({rows, hash:"equipo"});
    await page.$$eval("details.ajg", l => l.forEach(d => { d.open = true; })); await page.click("#redoSetup");
    const sig = async () => { await page.click("#sNext"); await page.waitForTimeout(250); };
    await sig(); await page.fill("#sp-batch", "dos"); await sig(); a.match(await page.textContent("#setupErr"), /Batch/); await page.fill("#sp-batch", "2,40"); await sig();
    await sig(); await page.fill("#st-leche", "0"); await sig(); await sig();
    a.equal(await page.isChecked("#cf4"), false); await sig();
    a.equal((await dato(page, "insumos|leche")).stockContado, 0); a.equal((await dato(page, "menu|batch")).price, 2.4); a.ok(!((await dato(page, "turno|actual")) || {}).open);
    a.deepEqual(errors, []); await close();
  },
  "contar en la configuración con la caja abierta no resta dos veces lo ya vendido": async (lib, a) => {
    const n = Date.now(), rows = lib.seedBase(); Object.assign(rows.find(r => r.col === "insumos" && r.id === "cafe").data, {stockContado:null, fechaConteo:null});
    rows.push({col:"turno", id:"actual", data:{open:true, openedAt:n - 36e5, fondo:150, movs:[]}}, {col:"orders", id:"o1", data:{num:1, customer:"Ana", items:[{id:"batch", name:"Batch", qty:4, price:2, station:"barra"}], total:8, status:"entregado", pay:"efectivo", createdAt:n - 6e5, day:lib.dayKey()}});
    const {page, errors, close} = await lib.open({rows, hash:"equipo"});
    await page.$$eval("details.ajg", l => l.forEach(d => { d.open = true; })); await page.click("#redoSetup");
    const sig = async () => { await page.click("#sNext"); await page.waitForTimeout(250); };
    await sig(); await sig(); await sig(); await page.fill("#st-cafe", "1000"); await sig();
    const i = await dato(page, "insumos|cafe"); a.equal(i.stockContado, 1000); a.equal(i.conteoTurno, n - 36e5); a.ok(i.conteoGastado > 0);
    a.deepEqual(errors, []); await close();
  },
  "al elegir Gestión, el último paso dice Dinero y no Mostrador": async (lib, a) => {
    const {page, errors, close} = await lib.open({hash:"equipo"});
    await page.$$eval("details.ajg", l => l.forEach(d => { d.open = true; })); await page.click("#changeRole"); await page.click('[data-role="oficina"]'); await page.click("#sNext"); await page.waitForTimeout(200);
    a.match(await page.textContent("#setupBox"), /se abrirá en Dinero/); a.deepEqual(errors, []); await close();
  },
  "repetir la configuración sin tocar nada deja la carta, las recetas, el stock y la caja como estaban": async (lib, a) => {
    const rows = lib.seedBase(); rows.find(r => r.col === "menu" && r.id === "hot-latte").data.receta = {...rows.find(r => r.col === "menu" && r.id === "hot-latte").data.receta, cafe:21, leche:155};
    const {page, errors, close} = await lib.open({rows, hash:"equipo"});
    const foto = () => page.evaluate(() => JSON.stringify([...window.__rows.values()].filter(r => ["menu","insumos","turno","fijos"].includes(r.col)).map(r => [r.col, r.id, Object.entries(r.data.receta || {}).filter(x => x[1]).sort(), r.data.price, r.data.stockContado, r.data.open]).sort()));
    const antes = await foto(); await page.evaluate(() => document.querySelector("#redoSetup").click());
    for (let i = 0; i < 7; i++){ await page.click("#sNext"); await page.waitForTimeout(250); }
    const ya = JSON.parse(await foto()), era = JSON.parse(antes); a.deepEqual(ya.find(x => x[1] === "hot-latte"), era.find(x => x[1] === "hot-latte"));
    era.forEach(x => { const y = ya.find(z => z[0] === x[0] && z[1] === x[1]); a.ok(y, x[1]); x[2].forEach(([k, v]) => a.equal(Object.fromEntries(y[2])[k], v, x[1] + " " + k)); a.deepEqual(y.slice(3), x.slice(3), x[1]); });
    a.deepEqual(errors, []); await close();
  },
};
