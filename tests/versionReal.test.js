// El service worker de verdad, contra un servidor local (nunca la web publicada) con Supabase falso: actualizar sin mezclar versiones, sin conexión y sin cortar lo que se está haciendo
const http = require("http"), fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, "..");
const TIPOS = {".js":"application/javascript", ".html":"text/html", ".png":"image/png", ".webp":"image/webp", ".woff2":"font/woff2", ".webmanifest":"application/manifest+json"};
const lee = f => fs.readFileSync(path.join(ROOT, f), "utf8"), actual = Number(/utopia-v(\d+)/.exec(lee("sw.js"))[1]);
// o.v: versión publicada · o.paginaVieja: index.html aún de otra versión · o.caido: sin internet · o.roto: ese archivo da error
async function monta(lib, o){
  const srv = http.createServer((q, r) => {
    const f = new URL(q.url, "http://x").pathname.slice(1) || "index.html"; if (o.caido) return q.socket.destroy();
    (o.pedidos = o.pedidos || []).push(f);
    if (o.roto === f){ r.writeHead(503, {"content-type":"text/html"}); return r.end("<h1>Averiado</h1>"); }
    const p = path.join(ROOT, f); if (!fs.existsSync(p)){ r.writeHead(404); return r.end(); }
    let b = fs.readFileSync(p); const v = f === "index.html" && o.paginaVieja || o.v;
    if (f === "vendor/supabase.js") b = "window.__seedRows=" + JSON.stringify(lib.seedBase()) + ";\n" + lee("tests/mock-supa.js");
    if (f === "config.js") b = 'window.UTOPIA_CONFIG={supabaseUrl:"https://x.invalid",supabaseKey:"k"};';
    if (f === "index.html") b = String(b).replace(`>Versión ${actual}<`, `>Versión ${v}<`);
    if (f === "store.js") b = String(b) + `\nwindow.__store=${v};`;
    if (f === "sw.js") b = String(b).replace(/utopia-v\d+/, "utopia-v" + v);
    r.writeHead(200, {"content-type":TIPOS[path.extname(f)] || "application/octet-stream", "cache-control":"max-age=600"}); r.end(b);
  });
  await new Promise(s => srv.listen(0, "127.0.0.1", s));
  const {chromium} = require("playwright"), b = await chromium.launch(), ctx = await b.newContext({viewport:{width:412, height:880}, timezoneId:"Europe/Madrid", locale:"es-ES"});
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  await ctx.addInitScript(() => { localStorage.setItem("rol", "caja"); sessionStorage.setItem("cargas", Number(sessionStorage.getItem("cargas") || 0) + 1); });
  const page = await ctx.newPage(), url = `http://127.0.0.1:${srv.address().port}/`;
  await page.goto(url); await page.waitForFunction(() => navigator.serviceWorker.controller); await page.waitForSelector("[data-add]");
  const que = () => page.evaluate(() => [Number(/\d+/.exec(document.querySelector("#appVer").textContent)[0]), window.__store]);
  const busca = () => page.evaluate(() => navigator.serviceWorker.getRegistration().then(r => r.update()).then(() => 1, () => 0));
  return {page, url, que, busca, cargas:() => page.evaluate(() => Number(sessionStorage.getItem("cargas"))), cierra:async () => { await b.close(); srv.closeAllConnections(); srv.close(); }};
}
const conApp = (o, fn) => async (lib, a) => { const m = await monta(lib, o); try { await fn(m, a, o); } finally { await m.cierra(); } };
module.exports = {
  "sw.js e index.html llevan el mismo número de versión": async (lib, a) => { a.ok(lee("index.html").includes(`>Versión ${actual}<`), "sube a la vez VERSION y «Versión NN»"); },
  "sale versión nueva: se cambia y se recarga sola, con todos los archivos de la misma": conApp({v:201}, async ({page, que, busca, cargas}, a, o) => {
    a.deepEqual(await que(), [201, 201]); a.equal(await cargas(), 1, "instalarse por primera vez no recarga");
    o.v = 202; await busca(); await page.waitForTimeout(6000); a.deepEqual(await que(), [202, 202]); a.equal(await cargas(), 2);
  }),
  "con una versión nueva esperando, recargar a mano no mezcla archivos de dos versiones": conApp({v:201}, async ({page, que, busca}, a, o) => {
    await page.click('[data-add="hot-latte"]'); o.v = 202; await busca(); await page.waitForTimeout(3500); a.deepEqual(await que(), [201, 201], "con el ticket empezado, espera");
    const [v, s] = await page.evaluate(() => fetch("store.js").then(r => r.text()).then(t => [window.__store, Number(/__store=(\d+)/.exec(t)[1])])); a.equal(v, s, "lo que se carga después sigue siendo de la versión abierta");
    await page.reload(); await page.waitForSelector("[data-add]"); const [i, j] = await que(); a.equal(i, j);
  }),
  "sin conexión abre entera, y con «Actualizar la app» no se queda en blanco": conApp({v:201}, async ({page, que}, a, o) => {
    o.caido = true; await page.reload(); await page.waitForSelector("[data-add]"); a.deepEqual(await que(), [201, 201]);
    await page.evaluate(() => { location.hash = "ajustes"; }); await page.waitForTimeout(300); await page.evaluate(() => document.querySelector("#forceUpdate").click()); await page.waitForTimeout(800); a.match(await page.textContent(".toast"), /Sin conexión/);
    await page.reload(); await page.waitForTimeout(800); a.deepEqual(await que(), [201, 201]);
  }),
  "si el servidor da error o la publicación está a medias, sigue la versión que había": conApp({v:201}, async ({page, que, busca}, a, o) => {
    o.roto = "index.html"; await page.reload(); await page.waitForSelector("[data-add]"); a.deepEqual(await que(), [201, 201]);
    Object.assign(o, {v:202, roto:"store.js"}); await busca(); await page.waitForTimeout(3500); a.deepEqual(await que(), [201, 201]);
    Object.assign(o, {roto:null, paginaVieja:201}); await busca(); await page.waitForTimeout(3500); await page.reload(); await page.waitForSelector("[data-add]"); a.deepEqual(await que(), [201, 201], "la página nueva aún no ha llegado");
    o.paginaVieja = null; await busca(); await page.waitForTimeout(6000); a.deepEqual(await que(), [202, 202], "al terminar de publicarse, entra");
  }),
};
