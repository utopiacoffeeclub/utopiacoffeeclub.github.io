// Recorre pantallas, guarda captura y mide. node tests/aud_uso_medir.js <clave> ; clave en CASOS
const lib = require("./lib"), {datos} = require("./aud_uso_datos"), fs = require("fs");
const EQ = {"--":0};
const medir = () => {
  const out = [], W = document.documentElement.clientWidth;
  const id = e => { const t = (e.innerText || e.value || e.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim().slice(0, 45); return `${e.tagName.toLowerCase()}${e.id ? "#" + e.id : ""}${typeof e.className === "string" && e.className ? "." + e.className.trim().split(/\s+/).join(".") : ""}${[...e.attributes].filter(a => a.name.startsWith("data-")).map(a => "[" + a.name + "]").slice(0,1).join("")} «${t}»`; };
  if (document.documentElement.scrollWidth > W) out.push(`SCROLL-H ${document.documentElement.scrollWidth} > ${W}`);
  const rgb = c => (c.match(/[\d.]+/g) || []).map(Number), f = v => (v /= 255) <= 0.03928 ? v/12.92 : Math.pow((v+0.055)/1.055, 2.4), lum = ([r,g,b]) => 0.2126*f(r) + 0.7152*f(g) + 0.0722*f(b);
  const fondo = e => { let ac = null; const capas = []; for (; e; e = e.parentElement){ const cs = getComputedStyle(e); if (cs.backgroundImage !== "none") return null; const c = rgb(cs.backgroundColor); if (c.length === 3){ ac = c; break; } if (c[3] > 0) capas.push(c); } ac = ac || [255,255,255]; capas.reverse().forEach(c => { ac = ac.map((v, i) => v*(1-c[3]) + c[i]*c[3]); }); return ac; };
  const desl = e => { for (e = e.parentElement; e; e = e.parentElement){ const o = getComputedStyle(e).overflowX; if (o === "auto" || o === "scroll" || o === "hidden") return true; } return false; };
  for (const e of document.querySelectorAll("body *")){
    if (!e.getClientRects().length || getComputedStyle(e).visibility === "hidden") continue;
    const r = e.getBoundingClientRect(), cs = getComputedStyle(e); if (!r.width) continue;
    if ((r.right > W + 1 || r.left < -1) && !desl(e)) out.push(`FUERA ${Math.round(r.left)}-${Math.round(r.right)} ${id(e)}`);
    if (/hidden|clip/.test(cs.overflowX) && e.scrollWidth > e.clientWidth + 1 && e.innerText) out.push(`CORTADO ${e.scrollWidth}>${e.clientWidth} ${id(e)}`);
    if (e.tagName === "BUTTON" && e.scrollWidth > e.clientWidth + 2) out.push(`DESBORDA-BOTÓN ${e.scrollWidth}>${e.clientWidth} ${id(e)}`);
    if (e.tagName === "SELECT" || (e.tagName === "INPUT" && /text|number|date/.test(e.type))){ if (e.scrollWidth > e.clientWidth + 1) out.push(`CAMPO-CORTADO ${id(e)}`); const c = document.createElement("canvas").getContext("2d"); c.font = cs.font; const t = e.tagName === "SELECT" ? (e.selectedOptions[0] || {}).text : (e.value || e.placeholder); const w = c.measureText(t || "").width, libre = e.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - (e.tagName === "SELECT" ? 0 : 0); if (w > libre + 1) out.push(`TEXTO-CAMPO ${Math.round(w)}>${Math.round(libre)} ${id(e)} ${t}`); }
    if (/^(BUTTON|SUMMARY)$/.test(e.tagName) || (e.tagName === "A" && e.classList.contains("btn"))){ if (r.height < 43.5 || r.width < 40) out.push(`PEQUE ${Math.round(r.width)}x${Math.round(r.height)} ${id(e)}`); }
    const tx = [...e.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join("").trim();
    if (tx && !e.disabled){ const bg = fondo(e); if (bg){ let op = 1; for (let p = e; p; p = p.parentElement) op *= +getComputedStyle(p).opacity; const fg = rgb(cs.color), a = (fg[3] ?? 1)*op, m = fg.slice(0,3).map((v,i) => v*a + bg[i]*(1-a)), A = lum(m), B = lum(bg), cr = (Math.max(A,B)+.05)/(Math.min(A,B)+.05), fs = parseFloat(cs.fontSize), g = fs >= 24 || (fs >= 18.6 && +cs.fontWeight >= 700); if (cr < (g ? 3 : 4.5)) out.push(`CONTRASTE ${cr.toFixed(2)} ${id(e)}`); } }
  }
  return [...new Set(out)];
};
const letra = k => { const l = [...document.querySelectorAll("body *")].map(e => [e, parseFloat(getComputedStyle(e).fontSize)]); l.forEach(([e, s]) => e.style.setProperty("font-size", s*k + "px", "important")); };
const abrir = () => document.querySelectorAll("details").forEach(d => d.open = true);
module.exports = {medir, letra, abrir};
if (require.main === module) (async () => {
  const [hashes, width, dark, k, role, limpia] = [process.argv[2].split(","), +(process.argv[3] || 412), process.argv[4] === "1", +(process.argv[5] || 1), process.argv[6] || "caja", process.argv[7]];
  for (const h of hashes){
    const [hash, modo] = h.split(":");
    const {page, errors, close} = await lib.open({rows:datos(lib), hash, width, dark, role, init: limpia ? [k => localStorage.setItem(k, "1"), limpia] : null});
    if (modo) await page.click(`#modeBar [data-mode="${modo}"]`);
    if (hash === "tienda") await page.evaluate(() => { const b = document.querySelector("#tManoBtn"); if (b) b.click(); });
    await page.evaluate(abrir); await page.waitForTimeout(300);
    if (k !== 1) await page.evaluate(letra, k);
    await page.waitForTimeout(200);
    const l = await page.evaluate(medir), n = `capturas/uso/${process.env.PRE || ""}${hash}${modo || ""}-${width}${dark ? "-osc" : ""}${k !== 1 ? "-x" + k : ""}${limpia ? "-" + limpia : ""}.png`;
    await page.screenshot({path:n, fullPage:true});
    console.log(`\n== ${n} ${errors.length ? "ERRORES " + errors : ""}`);
    const seen = {}; l.forEach(x => { const c = x.replace(/«.*/, "").replace(/\d+(\.\d+)?/g, "#"); seen[c] = (seen[c] || 0) + 1; if (seen[c] <= 2) console.log(x); });
    await close();
  }
  await lib.done();
})();
