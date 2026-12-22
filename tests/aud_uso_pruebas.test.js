// Auditoría de uso: pruebas que HOY FALLAN y demuestran cada hallazgo (S26 a 412 px e iPad)
const {datos} = require("./aud_uso_datos"), {letra} = require("./aud_uso_medir");
const ancho = p => p.evaluate(() => document.documentElement.scrollWidth);
const rect = (p, s) => p.$eval(s, e => { const r = e.getBoundingClientRect(); return {l:r.left, t:r.top, r:r.right, b:r.bottom, w:r.width, h:r.height}; });
const pedido = (lib, rows, id, customer, n, d = {}) => { const m = rows.filter(r => r.col === "menu").slice(0, n); rows.push({col:"orders", id, data:{num:1, customer, items:m.map(x => ({id:x.id, name:x.data.name, qty:1, price:x.data.price, station:x.data.station || "barra"})), total:9, pay:"pendiente", status:"nuevo", createdAt:Date.now() - 6e4, day:lib.dayKey(), ...d}}); };
module.exports = {
  "H1 Sin cobrar: al abrir a quien debe 5 cosas, la pantalla no se ensancha": async (lib, assert) => {
    const rows = lib.seedBase(); pedido(lib, rows, "a", "Ana", 5);
    const {page, close} = await lib.open({rows}); await page.click("#f-unpaid summary"); await page.click("[data-who] .pname"); await page.waitForTimeout(300);
    const w = await ancho(page), b = await rect(page, "[data-upcharge]"); await page.screenshot({path:"capturas/uso/H1-412.png"}); await close();
    assert.ok(w <= 412 && b.r <= 412, `ancho ${w}, «Cobrar» acaba en ${Math.round(b.r)}`);
  },
  "H2 Tienda: si la cafetera termina un pedido, el globo de Entregar cambia": async (lib, assert) => {
    const rows = lib.seedBase(); pedido(lib, rows, "a", "Ana", 1);
    const {page, close} = await lib.open({rows, hash:"tienda"}); const g = () => page.$eval("#modeBadge", b => b.hidden ? "nada" : b.textContent + (b.classList.contains("hot") ? " listo" : ""));
    const ini = await g(); await page.click('#modeBar [data-mode="cobrar"]'); await page.waitForTimeout(300); const enCobrar = await g(); await page.click("#modeBar [data-shop]"); await page.waitForTimeout(300);
    await page.evaluate(() => supabase.createClient().rpc("merge_doc", {p_col:"orders", p_id:"a", p_patch:{status:"listo", readyAt:Date.now()}})); await page.waitForTimeout(1500);
    const fin = await g(); await close(); assert.deepEqual([ini, enCobrar, fin], ["1", "1", "1 listo"]);
  },
  "H3 letra grande (130 %): sin desplazamiento horizontal": async (lib, assert) => {
    const r = {}; for (const k of [1.1, 1.15, 1.2, 1.3]){ const {page, close} = await lib.open({rows:lib.seedBase()}); await page.evaluate(letra, k); await page.waitForTimeout(100); r[k] = await ancho(page); await close(); }
    assert.deepEqual(r, {1.1:412, 1.15:412, 1.2:412, 1.3:412});
  },
  "H4 los globos no tapan «Mostrador» ni «Almacén» a 412 px": async (lib, assert) => {
    const {page, close} = await lib.open({rows:datos(lib)});
    const s = await page.$$eval("#shopBadge, #lowBadge", l => l.map(b => { const t = document.createRange(); t.selectNodeContents(b.previousSibling); const a = t.getBoundingClientRect(), c = b.getBoundingClientRect(); return `${b.id} ancho ${Math.round(c.width)}: tapa ${Math.round(Math.max(0, a.right - c.left))}x${Math.round(Math.max(0, c.bottom - a.top))}`; }));
    await close(); assert.ok(s.every(x => /tapa (0x|\d+x0)/.test(x)), s.join(" · "));
  },
  "H5 el aviso (toast) no tapa la barra de cobro": async (lib, assert) => {
    const {page, close} = await lib.open({rows:datos(lib)}); await page.click("[data-add]"); await page.waitForTimeout(200);
    // de verdad: entra un pedido del móvil mientras hay una comanda a medias
    const w = (id, customer) => page.evaluate(([id, customer, day]) => supabase.createClient().from("docs").upsert({col:"orders", id, data:{num:95, customer, items:[{id:"batch", name:"Batch", qty:1, price:2.5, station:"cocina"}], total:2.5, status:"porcobrar", pay:"pendiente", metodo:"bizum", createdAt:Date.now(), day}}), [id, customer, lib.dayKey()]);
    await w("w9", "María del Carmen"); await page.waitForSelector(".toast:not([hidden])");
    const y = await page.evaluate(() => { const r = s => { const b = document.querySelector(s).getBoundingClientRect(); return [b.left, b.right, b.top, b.bottom].map(Math.round); }; return {texto:document.querySelector(".toast").textContent, toast:r(".toast"), barra:r("#cartBar"), sum:r("#cartBar .sum"), ver:r("#cartBar button")}; });
    await page.screenshot({path:"capturas/uso/H5-412.png"}); await close(); assert.ok(y.toast[3] <= y.barra[2], JSON.stringify(y));
  },
  "H6 oscuro: la marca de las casillas de la tienda se ve (3:1)": async (lib, assert) => {
    const {page, close} = await lib.open({rows:datos(lib), hash:"tienda", dark:true});
    const c = await page.evaluate(() => { const s = getComputedStyle(document.querySelector('.chk[data-tmonta][aria-pressed="true"]'), "::before"); return [s.color, s.backgroundColor].map(x => x.match(/\d+/g).slice(0,3).map(Number)); }); await close();
    const L = c.map(v => v.map(x => (x /= 255) <= .03928 ? x/12.92 : ((x+.055)/1.055)**2.4)).map(([r,g,b]) => .2126*r + .7152*g + .0722*b), cr = (Math.max(...L)+.05)/(Math.min(...L)+.05);
    assert.ok(cr >= 3, `contraste ${cr.toFixed(2)}:1`);
  },
  "H7 botones de cobrar y entregar de 44 px": async (lib, assert) => {
    const {page, close} = await lib.open({rows:datos(lib)}); const m = {};
    m.web = await rect(page, "[data-webpay].small"); m.stepper = null; await page.click("[data-add]"); await page.waitForTimeout(200); m.stepper = await rect(page, ".stepper button");
    await page.click('#modeBar [data-mode="entregar"]'); await page.waitForTimeout(200); m.entregar = await rect(page, "[data-give]"); m.vasos = await rect(page, "[data-cups].btn"); await close();
    const t = Object.entries(m).map(([k, r]) => `${k} ${Math.round(r.w)}x${Math.round(r.h)}`); assert.ok(Object.values(m).every(r => r.h >= 43.5), t.join(" · "));
  },
};
