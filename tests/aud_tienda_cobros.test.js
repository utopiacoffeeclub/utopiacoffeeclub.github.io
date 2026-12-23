// Auditoría de la tienda (equipo): cobros, avisos, compra y grupos con la red lenta o que falla
const n = Date.now();
const ped = (id, num, cliente, email, price, d = {}) => ({col:"tienda_pedidos", id, data:{num, cliente, email, items:[{nombre:"Café " + num, cat:"cafe", pid:num, vid:num, f:"250g", m:"Fina", qty:1, price}], total:price, status:"nuevo", pagado:false, createdAt:n - 36e5 + num*1000, ...d}});
const datos = (lib, peds) => lib.seedBase().concat(peds, [{col:"turno", id:"actual", data:{open:true, openedAt:n - 60e3, fondo:150, movs:[]}}]);
const silvia = () => [ped("s1", 16, "Silvia", "s@x.es", 20.9), ped("s2", 22, "Silvia", "s@x.es", 30.9)];
const dato = (page, k) => page.evaluate(k => { const r = window.__rows.get(k); return r && r.data; }, k);
const doble = async (page, s) => { await page.click(s); await page.click(s); await page.waitForTimeout(500); };
const txt = s => s.replace(/\u00a0/g, " ").replace(/\s+/g, " ");
// merge_doc con retraso (ms) y con fallos: falla = {"turno|actual":1} → esa escritura falla una vez
const red = o => [o => { window.__red = o; window.__rpc = {merge_doc: async a => { const k = a.p_col + "|" + a.p_id, r = window.__rows.get(k);
  await new Promise(s => setTimeout(s, o.ms || 0));
  if (o.falla && o.falla[k] > 0){ o.falla[k]--; return {data:null, error:{message:"Failed to fetch"}}; }
  const obj = x => x && typeof x === "object" && !Array.isArray(x), junta = (x, y) => { if (!obj(x) || !obj(y)) return y; const n = {...x}; for (const c in y) n[c] = junta(x[c], y[c]); return n; };   // como jsonb_deep_merge
  r.data = junta(r.data, JSON.parse(JSON.stringify(a.p_patch))); return {data:JSON.parse(JSON.stringify(r.data)), error:null}; }}; }, o];
// Cambio hecho en otro aparato: se escribe en la base y la app lo recibe
const otro = async (page, filas) => { await page.evaluate(f => { f.forEach(r => window.__rows.set(r.col + "|" + r.id, r)); dispatchEvent(new Event("online")); }, filas); await page.waitForTimeout(300); };
const cobraEfectivo = async (page, sel) => { await page.click(sel + ' [data-tcobrar][data-m="efectivo"]'); await page.waitForSelector("#tRecv"); };
const movs = async page => (await dato(page, "turno|actual")).movs.map(m => [m.tiendaId, m.importe]);
module.exports = {
  "A · red lenta: tocar otra vez «Cobrar» en un grupo no mete dos veces el dinero en la caja": async (lib, assert) => {
    const {page, close} = await lib.open({rows:datos(lib, silvia()), hash:"tienda", init:red({ms:600})});
    await cobraEfectivo(page, ".tgrupo"); await page.click("[data-tcharge]"); await page.waitForTimeout(250);
    const b = await page.$("[data-tcharge]:not([disabled])"); if (b) { await b.click(); }
    await page.waitForTimeout(3500);
    assert.deepEqual(await movs(page), [["s1", 20.9], ["s2", 30.9]]); await close();
  },
  "B · si falla apuntar en la caja, al reintentar el dinero entra (un pedido)": async (lib, assert) => {
    const {page, close} = await lib.open({rows:datos(lib, [ped("j", 15, "Javi", "j@x.es", 74.9)]), hash:"tienda", init:red({falla:{"turno|actual":1}})});
    await cobraEfectivo(page, "#tNew"); await page.click("[data-tcharge]"); await page.waitForTimeout(400);
    if (await page.$('#tNew [data-tcobrar][data-m="efectivo"]')) await cobraEfectivo(page, "#tNew");
    if (await page.$("[data-tcharge]")) await page.click("[data-tcharge]"); await page.waitForTimeout(400);
    assert.deepEqual([(await dato(page, "tienda_pedidos|j")).pagado, await movs(page)], [true, [["j", 74.9]]]); await close();
  },
  "C · si falla el segundo pedido del grupo, al reintentar entran los dos en la caja": async (lib, assert) => {
    const {page, close} = await lib.open({rows:datos(lib, silvia()), hash:"tienda", init:red({falla:{"tienda_pedidos|s2":1}})});
    await cobraEfectivo(page, ".tgrupo"); await page.click("[data-tcharge]"); await page.waitForTimeout(400);
    // lo que falló queda en la cola del móvil y se envía solo: ya no hay que volver a cobrar
    assert.equal(await page.$("[data-tcharge]"), null); await page.waitForTimeout(3500);
    assert.deepEqual(await movs(page), [["s1", 20.9], ["s2", 30.9]]);
    assert.equal(await page.evaluate(() => window.__rows.get("tienda_pedidos|s2").data.pagado), true); await close();
  },
  "L · lo mismo cobrando la tienda desde Mostrador → Sin cobrar": async (lib, assert) => {
    const {page, close} = await lib.open({rows:datos(lib, silvia().map(p => (p.data.status = "entregado", p.data.deliveredAt = n, p))), hash:"pedidos", init:red({falla:{"tienda_pedidos|s2":1}})});
    await page.$eval("#f-unpaid", d => { d.open = true; }); await page.click('[data-who="silvia"] .pname'); await page.click("[data-upcharge]"); await page.waitForTimeout(400);
    // lo que no se pudo guardar queda en la cola del móvil; si aún se pudiera volver a cobrar, no se repite en la caja
    if (await page.$('[data-who="silvia"]')){ if (!await page.$("[data-upcharge]")) await page.click('[data-who="silvia"] .pname'); await page.click("[data-upcharge]"); await page.waitForTimeout(400); }
    assert.deepEqual(await movs(page), [["s1", 20.9], ["s2", 30.9]]); await close();
  },
  "D · lo ya pedido a Puchero para un pedido preparado no cuenta para el siguiente cliente": async (lib, assert) => {
    const caja = {nombre:"Amigo invisible", cat:"xmas", pid:-101, vid:-1, f:"", m:"En grano", qty:1, price:20.9};
    const {page, close} = await lib.open({rows:datos(lib, [ped("a", 1, "Ana", "a@x.es", 20.9, {items:[caja]}), ped("b", 2, "Beto", "b@x.es", 20.9, {items:[caja]})]), hash:"tienda"});
    const sel = '#tCompra .chk[data-key="Tableta Croissant 48%"]';
    await page.click(sel); await page.waitForTimeout(200);                                  // pedidas 2 a Puchero
    await page.click('[data-tready="a"]'); await page.waitForTimeout(300);                  // una ya está en la caja de Ana
    await otro(page, [ped("c", 3, "Carla", "c@x.es", 20.9, {items:[caja]})]);               // entra un pedido nuevo
    const t = txt(await page.textContent(sel));
    assert.equal(await page.getAttribute(sel, "aria-pressed"), "false", "hacen falta 3 en total y solo se han pedido 2"); await close();
  },
  "D2 · lo pedido a Puchero para un pedido ya entregado no tapa el mismo producto de otro fin de semana": async (lib, assert) => {
    const caja = {nombre:"Amigo invisible", cat:"xmas", pid:-101, vid:-1, f:"", m:"En grano", qty:1, price:20.9};
    const {page, close} = await lib.open({rows:datos(lib, [ped("a", 1, "Ana", "a@x.es", 20.9, {items:[caja], pagado:true, pago:"bizum", paidAt:n})]), hash:"tienda"});
    for (const k of ["Café Brasil Fazenda Boa Vista 250 g · En grano", "Tableta Croissant 48%"]){ await page.click(`#tCompra .chk[data-key="${k}"]`); await page.waitForTimeout(150); }
    await page.click('[data-tready="a"]'); await page.waitForTimeout(300); await page.click('[data-tentregar="a"]'); await page.waitForTimeout(300);
    await otro(page, [ped("c", 3, "Carla", "c@x.es", 20.9, {items:[caja]})]);
    const t = txt(await page.textContent("#tCompra .h")); assert.match(t, /0 de 2/); await close();
  },
  "A2 · red normal (150 ms): dos toques seguidos en el mismo sitio": async (lib, assert) => {
    const {page, close} = await lib.open({rows:datos(lib, silvia()), hash:"tienda", init:red({ms:150})});
    await cobraEfectivo(page, ".tgrupo"); const h = await page.$("[data-tcharge]"); await h.scrollIntoViewIfNeeded(); const b = await h.boundingBox();
    const x = b.x + b.width/2, y = b.y + b.height/2; await page.mouse.click(x, y); await page.waitForTimeout(110); await page.mouse.click(x, y); await page.waitForTimeout(1500);
    assert.deepEqual(await movs(page), [["s1", 20.9], ["s2", 30.9]]); await close();
  },
  "H0 · control: montar la caja con la red rápida guarda las 5 cosas": async (lib, assert) => {
    const caja = {nombre:"Te has portado bien", cat:"xmas", pid:-104, vid:-4, f:"", m:"En grano", qty:1, price:44.9};
    const {page, close} = await lib.open({rows:datos(lib, [ped("a", 1, "Ana", "a@x.es", 44.9, {items:[caja]})]), hash:"tienda", init:red({ms:0})});
    for (let j = 0; j < 5; j++){ await page.click(`[data-tmonta="a"][data-k="0:${j}"]`); await page.waitForTimeout(300); }
    assert.deepEqual((await dato(page, "tienda_pedidos|a")).monta, {"0:0":true, "0:1":true, "0:2":true, "0:3":true, "0:4":true}); await close();
  },
  "Z · control: nombres con comillas y HTML, y céntimos de tres pedidos unidos": async (lib, assert) => {
    const mal = `O'Brien "<img src=x onerror=window.__xss=1>`;
    const {page, errors, close} = await lib.open({rows:datos(lib, [ped("a", 1, mal, "a@x.es", 0.1, {nota:mal}), ped("b", 2, "Beto", "b@x.es", 0.2), ped("c", 3, "Carla", "c@x.es", 13.65)]), hash:"tienda"});
    await page.click('[data-tunir="a"]'); await page.selectOption('[data-tunirsel="a"]', "b"); await page.waitForTimeout(400);
    await page.click('[data-tunir="a,b"]'); await page.selectOption('[data-tunirsel="a,b"]', "c"); await page.waitForTimeout(400);
    assert.equal((await page.$$("#tNew .tgrupo")).length, 1); assert.match(txt(await page.textContent("[data-tcobrar]")), /Cobrar todo/);
    await cobraEfectivo(page, ".tgrupo"); assert.match(txt(await page.textContent("[data-tcharge]")), /13,95 €/);
    await page.click("[data-tcharge]"); await page.waitForTimeout(500);
    assert.deepEqual(await movs(page), [["a", 0.1], ["b", 0.2], ["c", 13.65]]);
    await doble(page, '[data-tunpay="b"]'); assert.deepEqual(await movs(page), [["a", 0.1], ["c", 13.65]]);
    await doble(page, '[data-tcancel="b"]'); assert.equal((await dato(page, "tienda_pedidos|b")).status, "cancelado");
    await page.click(".tgrupo [data-tseparar]"); await page.waitForTimeout(400); assert.equal((await page.$$("#tNew > .tp")).length, 2);
    assert.equal(await page.evaluate(() => window.__xss), undefined); assert.deepEqual(errors, []); await close();
  },
  "E · un pedido a mano sin contacto no junta a dos clientes distintos que se llaman igual": async (lib, assert) => {
    const {page, close} = await lib.open({rows:datos(lib, [ped("l1", 1, "Laura", "laura.gil@x.es", 10), ped("l2", 2, "Laura", "laura.paz@x.es", 50), ped("l3", 3, "Laura", "", 5)]), hash:"tienda"});
    const gs = await page.$$eval("#tNew .tgrupo", c => c.map(x => x.textContent)); if (gs[0])
    assert.ok(!gs.some(t => /nº 001/.test(t) && /nº 002/.test(t)), "dos correos distintos en la misma cuenta"); await close();
  },
  "F · si quien invita no dejó contacto, el aviso de su cuenta no le llega al invitado": async (lib, assert) => {
    const {page, close} = await lib.open({rows:datos(lib, [ped("a", 1, "Ana", "", 10, {tel:"", manual:true}), ped("b", 2, "Beto", "beto@x.es", 7)]), hash:"tienda"});
    await page.click('[data-tunir="a"]'); await page.selectOption("[data-tunirsel]", "b"); await page.waitForTimeout(500);
    await page.click(".tgrupo [data-tready]"); await page.waitForTimeout(400);
    const a = await page.$("#tReady .tgrupo a.primary"), h = a ? txt(decodeURIComponent(await a.getAttribute("href"))) : "";
    assert.ok(!(/beto@x\.es/.test(h) && /Hola Ana/.test(h))); await close();
  },
  "G · con la calculadora abierta, si entra otro pedido suyo las vueltas siguen contando": async (lib, assert) => {
    const {page, close} = await lib.open({rows:datos(lib, silvia().slice(0, 1)), hash:"tienda"});
    await cobraEfectivo(page, "#tNew"); await page.fill("#tRecv", "21"); await page.waitForTimeout(100);
    await otro(page, [silvia()[1]]);
    if (await page.$("#tRecv")) await page.fill("#tRecv", "50"); await page.waitForTimeout(200);
    if (!await page.$("#tRecv")){ await close(); return; }   // también vale cerrar la calculadora y volver a empezar
    const v = txt(await page.textContent("#tChange")), b = txt(await page.textContent("[data-tcharge]"));
    assert.match(v, /29,10 €/); await close();
  },
  "H · montar una caja deprisa con la red lenta no pierde lo tachado": async (lib, assert) => {
    const caja = {nombre:"Te has portado bien", cat:"xmas", pid:-104, vid:-4, f:"", m:"En grano", qty:1, price:44.9};
    const {page, close} = await lib.open({rows:datos(lib, [ped("a", 1, "Ana", "a@x.es", 44.9, {items:[caja]})]), hash:"tienda", init:red({ms:500})});
    for (let j = 0; j < 5; j++){ await page.click(`[data-tmonta="a"][data-k="0:${j}"]`); await page.waitForTimeout(300); }
    await page.waitForTimeout(1500);
    const m = (await dato(page, "tienda_pedidos|a")).monta; assert.equal(Object.values(m).filter(Boolean).length, 5); await close();
  },
  "I · cancelar un pedido ya cobrado en efectivo saca el dinero de la caja o avisa": async (lib, assert) => {
    const {page, close} = await lib.open({rows:datos(lib, [ped("j", 15, "Javi", "j@x.es", 74.9)]), hash:"tienda"});
    await cobraEfectivo(page, "#tNew"); await page.click("[data-tcharge]"); await page.waitForTimeout(400);
    await doble(page, '[data-tcancel="j"]');
    const t = await page.textContent(".toast"), m = await movs(page);
    assert.ok(m.length === 0 || /caja|dinero|cobr/i.test(t)); await close();
  },
  "J · un pedido posterior del invitado no se le suma a quien le invitó": async (lib, assert) => {
    const {page, close} = await lib.open({rows:datos(lib, [ped("a", 1, "Ana", "a@x.es", 10), ped("b", 2, "Beto", "b@x.es", 7)]), hash:"tienda"});
    await page.click('[data-tunir="a"]'); await page.selectOption("[data-tunirsel]", "b"); await page.waitForTimeout(500);
    await otro(page, [ped("b2", 3, "Beto", "b@x.es", 74.9)]);
    const t = txt(await page.textContent("#tNew .tgrupo"));
    assert.ok(!/nº 003/.test(t)); await close();
  },
  "M · si en el otro aparato cancelan un pedido con la calculadora abierta, no se cobra el cancelado": async (lib, assert) => {
    const {page, close} = await lib.open({rows:datos(lib, silvia()), hash:"tienda"});
    await cobraEfectivo(page, ".tgrupo"); await page.fill("#tRecv", "60");
    const c = silvia()[0]; c.data.status = "cancelado"; await otro(page, [c]);
    if (await page.$("[data-tcharge]")){ await page.click("[data-tcharge]"); await page.waitForTimeout(500); }
    console.log("    cancelado:", JSON.stringify({status:(await dato(page, "tienda_pedidos|s1")).status, pagado:(await dato(page, "tienda_pedidos|s1")).pagado}), "caja:", JSON.stringify(await movs(page)));
    assert.ok(!(await movs(page)).some(m => m[0] === "s1"), "entra en la caja el dinero de un pedido cancelado"); await close();
  },
  "K · lo que debe un invitado sale a nombre de quien paga también en la tienda": async (lib, assert) => {
    const {page, close} = await lib.open({rows:datos(lib, [ped("a", 1, "Ana", "a@x.es", 10, {pagado:true, pago:"bizum", paidAt:n}), ped("b", 2, "Beto", "b@x.es", 7)]), hash:"tienda"});
    await page.click('[data-tunir="a"]'); await page.selectOption("[data-tunirsel]", "b"); await page.waitForTimeout(500);
    await doble(page, ".tgrupo [data-tsincobrar]");
    const t = txt(await page.textContent("#tDebt .tp"));
    assert.match(t, /Ana/); await close();
  },
};
