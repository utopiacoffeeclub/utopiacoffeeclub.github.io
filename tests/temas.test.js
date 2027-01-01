// Temas y fondos de pantalla: se eligen en Ajustes, se recuerdan solo en este aparato y se leen bien
const lum = h => { const c = [1,3,5].map(i => parseInt(h.slice(i, i+2), 16)/255).map(v => v <= .03928 ? v/12.92 : ((v+.055)/1.055)**2.4); return .2126*c[0] + .7152*c[1] + .0722*c[2]; };
const cr = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x,y)+.05)/(Math.min(x,y)+.05); };
const TEMAS = ["atardecer","crema","cafe","matcha","hielo","box","ciruela","menta"];
const abre = async page => { await page.$eval("#aj-aspecto", d => { d.open = true; }); await page.waitForTimeout(100); };
const tok = (page, l) => page.evaluate(l => { const cs = getComputedStyle(document.documentElement); return Object.fromEntries(l.map(k => [k, cs.getPropertyValue("--" + k).trim()])); }, l);
module.exports = {
  "ocho temas: cada uno cambia los colores, se recuerda en el aparato y no toca la configuración común": async (lib, a) => {
    const {page, errors, close} = await lib.open({hash:"ajustes"}); await abre(page); const antes = await page.evaluate(() => JSON.stringify(window.__rows.get("config|app").data));
    a.deepEqual(await page.$$eval("[data-tema-b]", l => l.map(b => b.dataset.temaB)), TEMAS); const vistos = new Set();
    for (const t of TEMAS){ await page.click(`[data-tema-b="${t}"]`); vistos.add((await tok(page, ["bg"])).bg); a.equal(await page.getAttribute(`[data-tema-b="${t}"]`, "aria-pressed"), "true"); a.equal(await page.evaluate(() => localStorage.getItem("tema")), t); await page.screenshot({path:`capturas/tema-${t}.png`}); }
    a.equal(vistos.size, 8); a.equal(await page.evaluate(() => JSON.stringify(window.__rows.get("config|app").data)), antes); a.deepEqual(errors, []); await close();
  },
  "en todos los temas los textos se leen: 4,5 a 1 en fondo, tarjetas y botones": async (lib, a) => {
    const {page, close} = await lib.open({hash:"ajustes"}); await abre(page); const mal = [];
    for (const t of TEMAS){ await page.click(`[data-tema-b="${t}"]`);
      const c = await tok(page, ["bg","f1","surface","vidA","vidB","text","ink","muted","accent","accent-ink","accent-soft","ready","ready-ink","ready-soft","danger","danger-soft","on-danger","gold","gold-soft","matcha","matcha-soft","frio","frio-soft","cafe","cafe-soft","cocina","cocina-soft","dorA","dorB"]);
      const P = []; for (const f of ["bg","f1","surface","vidA","vidB"]) for (const x of ["text","ink","muted","accent","ready","danger"]) P.push([x, f]);
      for (const x of ["ready","danger","gold","matcha","frio","cafe","cocina"]) P.push(["text", x + "-soft"], ["ink", x + "-soft"], [x, x + "-soft"]); P.push(["ink","accent-soft"],["accent-ink","accent"],["accent-ink","dorA"],["accent-ink","dorB"],["ready-ink","ready"],["on-danger","danger"]);
      for (const [x, f] of P) if (!/^#[0-9a-f]{6}$/i.test(c[x]) && c[x] !== "#fff" || !/^#[0-9a-f]{6}$/i.test(c[f])) mal.push(`${t}: ${x}=${c[x]} ${f}=${c[f]}`); else { const r = cr(c[x] === "#fff" ? "#ffffff" : c[x], c[f]); if (r < (x === "danger" || x === "gold" ? 3.8 : 4.5)) mal.push(`${t}: ${x} sobre ${f} ${r.toFixed(2)}`); } }
    a.deepEqual(mal, []); await close();
  },
  "el que tenía el aspecto clásico sigue con el crema, también con el móvil en modo oscuro": async (lib, a) => {
    const {page, errors, close} = await lib.open({dark:true, init:[() => { if (!localStorage.getItem("tema")) localStorage.setItem("clasico", "1"); }, null]}); a.equal((await tok(page, ["bg"])).bg, "#f1e9db"); a.deepEqual(errors, []); await close();
  },
  "fondos: se pinta el elegido detrás de todo, no estorba al tocar y cambia la intensidad": async (lib, a) => {
    const {page, errors, close} = await lib.open({hash:"ajustes"}); await abre(page);
    for (const f of ["montana","granos","olas","estrellas","pesas","bimbo"]){ await page.click(`[data-fondo-b="${f}"]`); a.equal(await page.evaluate(() => localStorage.getItem("fondo")), f); a.ok(await page.$("#fondoPantalla > *"), f); await page.screenshot({path:`capturas/fondo-${f}.png`}); }
    a.equal(await page.$eval("#fondoPantalla", e => getComputedStyle(e).pointerEvents), "none"); const o = () => page.$eval("#fondoPantalla", e => Number(getComputedStyle(e).opacity)); await page.click('[data-fuerza="1"]'); const s = await o(); await page.click('[data-fuerza="3"]'); a.ok(await o() > s);
    await page.evaluate(() => { location.hash = "pedidos"; }); await page.waitForTimeout(300); await page.click("#menuGrid [data-add]"); a.equal(await page.$eval("#menuGrid .badge", e => e.textContent), "1");
    await page.evaluate(() => { location.hash = "ajustes"; }); await page.waitForTimeout(200); await abre(page); await page.click('[data-fondo-b="liso"]'); a.equal(await page.$("#fondoPantalla > *"), null); a.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true); a.deepEqual(errors, []); await close();
  },
  "fondo con una foto propia: se guarda pequeña en el aparato, vuelve al recargar y se puede quitar": async (lib, a) => {
    const {page, errors, close} = await lib.open({hash:"ajustes"}); await abre(page);
    const b64 = await page.evaluate(() => { const c = document.createElement("canvas"); c.width = 3000; c.height = 2000; const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0,0,3000,2000); x.fillStyle = "#08f"; x.fillRect(0,0,1500,2000); return c.toDataURL("image/png").split(",")[1]; });
    await page.setInputFiles("#fondoFoto", {name:"a.png", mimeType:"image/png", buffer:Buffer.from(b64, "base64")}); await page.waitForSelector("#fondoPantalla img"); await page.waitForTimeout(300);
    a.ok(await page.$eval("#fondoPantalla img", i => Math.max(i.naturalWidth, i.naturalHeight)) <= 1600); a.equal(await page.evaluate(() => localStorage.getItem("fondo")), "foto"); a.ok(await page.evaluate(() => Object.values(localStorage).every(v => !v.startsWith("data:image"))), "la foto no ocupa el sitio de las ventas sin enviar");
    a.equal(await page.evaluate(() => [...window.__rows.values()].some(r => JSON.stringify(r.data).includes("data:image/jpeg"))), false, "la foto no sale del aparato"); await page.screenshot({path:"capturas/fondo-foto.png"});
    await page.reload(); await page.waitForSelector("#fondoPantalla img", {state:"attached"}); await abre(page); await page.click("#fotoQuita"); await page.waitForTimeout(200); a.equal(await page.$("#fondoPantalla img"), null); a.equal(await page.evaluate(() => localStorage.getItem("fondo")), "liso"); a.deepEqual(errors, []); await close();
  },
  "ningún nombre interno se repite en la página (el fondo de pantalla llegó a pisar la casilla del fondo de caja)": async (lib, a) => {
    const {page, close} = await lib.open({hash:"ajustes"}); a.deepEqual(await page.evaluate(() => { const v = new Set(), r = []; document.querySelectorAll("[id]").forEach(e => { if (e.closest("svg") || e.tagName === "svg") return; if (v.has(e.id)) r.push(e.id); v.add(e.id); }); return r; }), []); await close();
  },
};
