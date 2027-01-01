// Bimbo de Navidad: sale solo del 1 de diciembre al 6 de enero (hora de Madrid) y el resto del año, el de siempre
const {abrir} = require("./pedir");
const fs = require("fs"), path = require("path");
const src = (page, s = "#vMenu .intro img") => page.$eval(s, i => i.getAttribute("src"));
const visible = (page, s = "#vMenu .intro img") => page.waitForSelector(s);
const reloj = f => { const D = Date, d0 = D.parse(f) - D.now(); window.Date = class extends D { constructor(...a){ if (a.length) super(...a); else super(D.now() + d0); } static now(){ return D.now() + d0; } }; };
module.exports = {
  "clientes: la temporada empieza y acaba a medianoche de Madrid, cualquier año": async (lib, a) => {
    for (const [fecha, nav] of [["2026-11-30T23:59:00+01:00", false], ["2026-12-01T00:01:00+01:00", true], ["2027-12-25T12:00:00+01:00", true], ["2028-01-06T23:59:00+01:00", true], ["2028-01-07T00:01:00+01:00", false], ["2027-06-15T12:00:00+02:00", false]]){
      const {page, errors, close} = await abrir(lib, {fecha}); await visible(page);
      a.equal(await src(page), nav ? "stickers/navidad-gafas.webp" : "stickers/bimbo-portada.webp", fecha);
      a.deepEqual(errors, []); await close();
    }
  },
  "clientes: cada estado enseña su Bimbo y solo se descarga ese": async (lib, a) => {
    for (const [fecha, casos] of [["2026-12-20T11:00:00+01:00", {nuevo:"navidad-dormido", listo:"navidad-estira", entregado:"navidad-regalo"}], ["2027-03-20T11:00:00+01:00", {nuevo:"bimbo-espera", listo:"bimbo-cafe", entregado:"bimbo-listo"}]])
      for (const [status, img] of Object.entries(casos)){
        const {page, errors, close} = await abrir(lib, {fecha, estado:{status: status === "entregado" ? "porcobrar" : status}});
        await page.evaluate(() => localStorage.setItem("utopia_pedido", JSON.stringify({id:"p1", token:"tk", t:Date.now() - 60e3}))); await page.reload();
        if (status === "entregado"){   // solo se ve si el cliente tenía la pantalla abierta al recogerlo
          await visible(page, "#sBox .big"); await page.evaluate(() => { const f = window.__rpc.estado_pedido; window.__rpc.estado_pedido = () => { const r = f(); r.data.status = "entregado"; return r; }; document.dispatchEvent(new Event("visibilitychange")); });
        }
        await visible(page, "#sBox img.bimbo");
        a.equal(await src(page, "#sBox img.bimbo"), `stickers/${img}.webp`, fecha + " " + status);
        const bajadas = await page.evaluate(() => performance.getEntriesByType("resource").map(r => r.name).filter(n => n.includes("stickers/")).map(n => n.split("/").pop()));
        a.deepEqual([...new Set(bajadas)], [img + ".webp"], "se descargan de más: " + bajadas);
        a.deepEqual(errors, []); await close();
      }
  },
  "clientes: si la navideña no carga sale la de siempre, y la carta no se mueve al llegar la imagen": async (lib, a) => {
    const {page, close} = await abrir(lib, {fecha:"2026-12-20T11:00:00+01:00"}); await visible(page);
    const alto = () => page.$eval("#vMenu .intro", e => e.getBoundingClientRect().height);
    await page.waitForFunction(() => document.querySelector("#vMenu .intro img").naturalWidth > 1);
    const h = await alto();
    await page.route(/navidad-/, r => r.abort()); await page.reload(); await visible(page);
    await page.waitForFunction(() => document.querySelector("#vMenu .intro img").getAttribute("src") === "stickers/bimbo-portada.webp");
    a.equal(await alto(), h);
    await page.unroute(/navidad-/); await page.route(/stickers\//, () => {}); await page.reload({waitUntil:"domcontentloaded"}); await visible(page);
    a.equal(await alto(), h, "la carta salta cuando llega la imagen"); await close();
  },
  "clientes: con «reducir movimiento» el dibujo está quieto en las dos temporadas": async (lib, a) => {
    for (const [fecha, img] of [["2026-12-20T11:00:00+01:00", "navidad-gafas.png"], ["2027-03-20T11:00:00+01:00", "gafas.png"]]){
      const {page, close} = await abrir(lib, {fecha}); await page.emulateMedia({reducedMotion:"reduce"}); await page.reload(); await visible(page);
      a.equal(await src(page), "stickers/" + img); await close();
    }
  },
  "equipo: Bimbo dormido solo en Navidad y solo sin comandas": async (lib, a) => {
    for (const [fecha, nav] of [["2026-12-20T11:00:00+01:00", true], ["2027-03-20T11:00:00+01:00", false]]){
      const {page, errors, close} = await lib.open({role:"barra", width:820, hash:"barra", init:[reloj, fecha]});
      const f = await page.evaluate(() => { const e = document.querySelector("#barGrid .empty.calma"); return e && getComputedStyle(e, "::before").backgroundImage; });
      a.equal(/navidad-dormido\.webp/.test(f || ""), nav, fecha + ": " + f); a.deepEqual(errors, []); await close();
    }
  },
  "los dibujos existen, pesan poco y no se descargan al instalar la app": (lib, a) => {
    const R = path.join(__dirname, ".."), kb = f => fs.statSync(path.join(R, "stickers", f)).size / 1000;
    for (const f of ["navidad-gafas", "bimbo-portada"]) a.ok(kb(f + ".webp") <= 112, f + " pesa " + kb(f + ".webp"));
    for (const f of ["navidad-dormido", "navidad-estira", "navidad-regalo", "bimbo-cafe", "bimbo-espera", "bimbo-listo", "bimbo-estira"]) a.ok(kb(f + ".webp") <= 220, f + " pesa " + kb(f + ".webp"));
    for (const f of ["fiesta", "dormido", "estira", "cohetes"]){ a.ok(kb("nuevo-" + f + ".webp") <= 330); a.ok(fs.existsSync(path.join(R, "stickers", `nuevo-${f}.png`))); }
    for (const f of ["gafas", "dormido", "estira", "regalo"]) a.ok(fs.existsSync(path.join(R, "stickers", `navidad-${f}.png`)));
    a.ok(!/stickers/.test(fs.readFileSync(path.join(R, "sw.js"), "utf8")));
  },
};
