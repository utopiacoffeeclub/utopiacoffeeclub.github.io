/* Utopía Comandas · funcionamiento sin conexión
   Guarda la app en el dispositivo para que abra aunque no haya cobertura.
   Los datos van aparte: la app los guarda en el móvil y los envía al volver la conexión.
   Los archivos de SHELL se sirven SIEMPRE de lo guardado, todos de la misma versión: un cambio en ellos no llega a los aparatos si no se sube VERSION (y «Versión NN» en index.html). */
const VERSION = "utopia-v108";
const SHELL = [
  "./index.html", "./store.js", "./config.js", "./informe.js", "./manifest.webmanifest",
  "./icons/icon-192.png", "./icons/icon-512.png", "./icons/apple-touch-icon.png",
  "./vendor/supabase.js", "./fonts/bebas.woff2", "./fonts/barlow-400.woff2", "./fonts/barlow-500.woff2", "./fonts/barlow-600.woff2"
];
const abs = u => new URL(u, self.location).href, GUARDADOS = new Set([abs("./"), ...SHELL.map(abs)]);

// Se baja todo antes de guardar nada, sin la caché del navegador. Si falta un archivo o llega la página de otra versión (aún publicándose), no se instala y se vuelve a intentar luego
async function instala(){
  const rs = await Promise.all(SHELL.map(u => fetch(new Request(u, {cache:"reload"}))));
  if (rs.some(r => !r.ok)) throw new Error("falta un archivo");
  if (!(await rs[0].clone().text()).includes(`>Versión ${VERSION.split("-v")[1]}<`)) throw new Error("la página es de otra versión");
  const viejas = await caches.keys(), c = await caches.open(VERSION);
  await Promise.all([c.put("./", rs[0].clone()), ...SHELL.map((u, i) => c.put(u, rs[i]))]);
  // Hasta la v105 la app no sabía pedir el cambio: se entra directamente. Desde la v106 se espera a que la app diga «activa»
  if (viejas.some(k => Number((/^utopia-v(\d+)$/.exec(k) || [])[1]) <= 105)) await self.skipWaiting();
}
self.addEventListener("install", e => e.waitUntil(instala()));
self.addEventListener("message", e => { if (e.data === "activa") self.skipWaiting(); });

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

const guarda = (req, res) => { if (res && (res.ok || res.type === "opaque")){ const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)).catch(() => {}); } return res; };
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  // La base de datos siempre va a internet
  if (url.hostname.endsWith("supabase.co") || url.hostname.endsWith("supabase.in")) return;
  // La app: lo guardado de esta versión. Si no está (el navegador lo ha borrado), internet, sin guardarlo para no mezclar
  const limpia = url.origin + url.pathname;
  if (GUARDADOS.has(limpia)){ e.respondWith(caches.open(VERSION).then(c => c.match(limpia)).then(r => r || fetch(req))); return; }
  // Otras páginas (la de los clientes) y archivos: primero internet; si no hay, lo guardado
  if (req.mode === "navigate" || (url.origin === location.origin && /\.(html|js|webmanifest)$|\/$/.test(url.pathname))) {
    e.respondWith(
      fetch(req, {cache: "no-cache"}).then(res => guarda(req, res))
        .catch(() => caches.match(req).then(r => r || (req.mode === "navigate" ? caches.match(abs("./index.html")) : Response.error())))
    );
    return;
  }
  // Iconos, fuentes y librerías: lo guardado al momento y se actualiza por detrás
  e.respondWith(
    caches.match(req).then(cached => {
      const net = fetch(req).then(res => guarda(req, res)).catch(() => cached || Response.error());
      return cached || net;
    })
  );
});
