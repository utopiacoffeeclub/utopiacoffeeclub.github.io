// Tienda con muchas Xmas Box: encontrar a quien viene, saber a quién falta avisar y no dar una caja a medias
const {base} = require("./dos");
const n = Date.now();
const caja = (nombre = "Amigo invisible", pid = -101, qty = 1) => ({nombre, cat:"xmas", pid, vid:-1, f:"", m:"En grano", qty, price:20.9});
const ped = (id, num, cliente, d = {}) => ({col:"tienda_pedidos", id, data:{num, cliente, email:id + "@x.es", items:[caja()], total:20.9, status:"nuevo", pagado:false, createdAt:n - (100 - num)*60e3, ...d}});
const abre = (lib, peds, o = {}) => lib.open({rows:lib.seedBase().concat(peds), role:"barra", width:820, hash:"tienda", ...o});
const nombres = page => page.$$eval("#tNew .tp > .h:first-child b, #tReady .tp > .h:first-child b, #tDebt .tp > .h:first-child b", l => l.map(b => b.textContent));
const dato = (page, id) => page.evaluate(id => window.__rows.get("tienda_pedidos|" + id).data, id);
const pausa = (page, ms = 550) => page.waitForTimeout(ms);
module.exports = {
  "buscar por nombre sin tildes, número, nota o caja deja solo a esa persona, y arriba del todo": async (lib, a) => {
    const {page, errors, close} = await abre(lib, [ped("a", 11, "Ángela Ruiz"), ped("b", 12, "Mariángeles"), ped("c", 13, "Rodri", {status:"preparado", nota:"Lo recoge Begoña"}), ped("d", 14, "Eva", {status:"entregado"}), ped("e", 15, "Hugo", {status:"entregado", pagado:true, deliveredAt:n, items:[caja("El Gordo", -106)]})]);
    for (const [q, sale] of [["angela", ["Ángela Ruiz"]], ["ruiz ang", ["Ángela Ruiz"]], ["13", ["Rodri"]], ["bego", ["Rodri"]], ["eva", ["Eva"]], ["amigo", ["Ángela Ruiz", "Mariángeles", "Rodri", "Eva"]]]){
      await page.fill("#tBusca", q); await page.waitForTimeout(60); a.deepEqual(await nombres(page), sale, q); }
    await page.fill("#tBusca", "angela"); a.equal(await page.isVisible("#tCompra"), false); a.equal(await page.isVisible("#tKpis"), false);
    a.ok((await (await page.$("#tNew .tp")).boundingBox()).y < 420, "se ve sin bajar");
    await page.fill("#tBusca", "hugo"); await page.waitForTimeout(60); a.match(await page.textContent("#tNew"), /Entregados y cancelados/);
    a.deepEqual(await page.$$eval("#tDone .tp > .h:first-child b", l => l.map(b => b.textContent)), ["Hugo"]);
    await page.click("#tBuscaX"); await pausa(page, 100); a.equal((await nombres(page)).length, 4); a.equal(await page.isVisible("#tCompra"), true); a.equal(await page.inputValue("#tBusca"), "");
    a.deepEqual(errors, []); await close();
  },
  "los filtros dicen cuántos faltan por montar, avisar y pagar, y tocar otra vez los quita": async (lib, a) => {
    const {page, errors, close} = await abre(lib, [ped("a", 1, "Ana"), ped("b", 2, "Beto", {pagado:true, pago:"bizum", paidAt:n}), ped("c", 3, "Cris", {status:"preparado"}), ped("d", 4, "Dani", {status:"preparado", avisado:n, pagado:true, pago:"bizum", paidAt:n}), ped("e", 5, "Eva", {status:"entregado"})]);
    a.deepEqual(await page.$$eval("#tFiltros .chip", l => l.map(b => b.textContent)), ["Por preparar 2", "Por avisar 1", "Sin pagar 3"]);
    await page.click('[data-tfiltro="avisar"]'); a.deepEqual(await nombres(page), ["Cris"]);
    await page.click('[data-tfiltro="pagar"]'); a.deepEqual(await nombres(page), ["Ana", "Cris", "Eva"]);
    await page.click('[data-tfiltro="pagar"]'); a.equal((await nombres(page)).length, 5); a.deepEqual(errors, []); await close();
  },
  "al avisar queda apuntado a quién y cuándo; sin contacto se marca a mano; si vuelve atrás se olvida": async (lib, a) => {
    const {page, errors, close} = await abre(lib, [ped("a", 1, "Ana", {status:"preparado"}), ped("b", 2, "Beto", {status:"preparado", email:""})]);
    await page.evaluate(() => document.addEventListener("click", e => { if (e.target.closest("a")) e.preventDefault(); }));   // no abre el correo de verdad
    a.match(await page.getAttribute('[data-tavisa="a"]', "href"), /^mailto:a%40x\.es/);
    await page.click('[data-tavisa="a"]'); await pausa(page); a.ok((await dato(page, "a")).avisado >= n); a.match(await page.textContent("#tReady"), /Avisado hoy/);
    await page.click('button[data-tavisa="b"]'); await pausa(page); a.ok((await dato(page, "b")).avisado >= n); a.equal(await page.$('[data-tfiltro="avisar"]'), null);
    await page.click('[data-tnoavisa="b"]'); await pausa(page); a.equal((await dato(page, "b")).avisado, null);
    await page.click('[data-tback="a"]'); await pausa(page); a.equal((await dato(page, "a")).avisado, null); a.deepEqual(errors, []); await close();
  },
  "una caja a medias pregunta antes de darla por preparada; si no se usa la lista, no": async (lib, a) => {
    const {page, errors, close} = await abre(lib, [ped("a", 1, "Ana"), ped("b", 2, "Beto")]);
    await page.click('[data-tmonta="a"][data-k="0:0"]'); await page.waitForTimeout(100);
    await page.click('[data-tready="a"]'); await pausa(page); a.equal((await dato(page, "a")).status, "nuevo"); a.match(await page.textContent('[data-tready="a"]'), /Faltan 2/);
    await page.click('[data-tready="a"]'); await pausa(page); a.equal((await dato(page, "a")).status, "preparado");
    await page.click('[data-tready="b"]'); await pausa(page); a.equal((await dato(page, "b")).status, "preparado"); a.deepEqual(errors, []); await close();
  },
  "tampoco se entrega a la primera una caja a medias": async (lib, a) => {
    const {page, errors, close} = await abre(lib, [ped("a", 1, "Ana", {pagado:true, pago:"bizum", paidAt:n, monta:{"0:0":true}})]);
    await page.click('[data-tentregar="a"]'); await pausa(page); a.equal((await dato(page, "a")).status, "nuevo"); a.match(await page.textContent('[data-tentregar="a"]'), /Faltan 2/);
    await page.click('[data-tentregar="a"]'); await pausa(page); a.equal((await dato(page, "a")).status, "entregado"); a.deepEqual(errors, []); await close();
  },
  "un doble toque en «Ya está preparado» no prepara también el siguiente": async (lib, a) => {
    const {page, errors, close} = await abre(lib, [ped("a", 1, "Ana"), ped("b", 2, "Beto"), ped("c", 3, "Cris")]);
    await page.locator('[data-tready="a"]').scrollIntoViewIfNeeded(); await page.waitForTimeout(400); const b = await (await page.$('[data-tready="a"]')).boundingBox();
    await page.mouse.click(b.x + 40, b.y + 20); await page.waitForTimeout(120); await page.mouse.click(b.x + 40, b.y + 20); await pausa(page);
    a.deepEqual([(await dato(page, "a")).status, (await dato(page, "b")).status, (await dato(page, "c")).status], ["preparado", "nuevo", "nuevo"]); a.deepEqual(errors, []); await close();
  },
  "la caja montada recuerda lo que va aparte": async (lib, a) => {
    const kenia = {nombre:"Kenia Nyota", cat:"cafe", pid:1, vid:2, f:"250 g", m:"Fina", qty:1, price:13.6};
    const {page, close} = await abre(lib, [ped("a", 1, "Ana", {items:[caja(), kenia], montado:["0:0", "0:1", "0:2"]})]);
    a.match(await page.textContent("#tNew .fin"), /Caja montada.*aparte.*1× Kenia Nyota · 250 g/); await close();
  },
  "se copia para Puchero solo lo que falta por pedir": async (lib, a) => {
    const {page, errors, close} = await abre(lib, [ped("a", 1, "Ana", {items:[caja("Amigo invisible", -101, 3)]}), {col:"tienda", id:"compra", data:{hecho:{"Tableta Croissant 48%":1}}}]);
    await page.evaluate(() => { Object.defineProperty(navigator, "clipboard", {value:{writeText:async t => { window.__copia = t; }}}); });
    await page.click("#tCompraCopy"); await page.waitForTimeout(100);
    a.equal(await page.evaluate(() => window.__copia), "3× Café Brasil Fazenda Boa Vista 250 g · En grano\n2× Tableta Croissant 48%"); a.deepEqual(errors, []); await close();
  },
  "dos aparatos montan la misma caja, uno sin red: valen las casillas de los dos (y las de antes)": async (lib, a) => {
    const b = base([...lib.seedBase(), ped("a", 1, "Ana", {montado:["0:2"]})]);
    const A = await b.abrir(lib, {role:"barra", width:820, hash:"tienda"}), B = await b.abrir(lib, {role:"caja", hash:"tienda"});
    const toca = (x, k) => x.page.click(`[data-tmonta="a"][data-k="${k}"]`), puestas = x => x.page.$$eval('[data-tmonta="a"][aria-pressed="true"]', l => l.map(e => e.dataset.k));
    await A.page.context().setOffline(true); await toca(A, "0:0"); await toca(A, "0:2"); a.deepEqual(await puestas(A), ["0:0"]);
    await toca(B, "0:1"); await pausa(B.page); await A.page.context().setOffline(false); await A.page.waitForTimeout(1200);
    a.deepEqual(await puestas(A), ["0:0", "0:1"]); a.deepEqual(await puestas(B), ["0:0", "0:1"]);
    a.deepEqual([...A.errors, ...B.errors], []); await A.close(); await B.close();
  },
};
const cat = {col:"tienda", id:"catalogo", data:{t:n, productos:[{id:1, nombre:"Kenia", cat:"cafe", sub:"", v:[{id:2, f:"250g", m:"Fina", p:1300}]}]}};
const apunta = async (page, quien) => { await page.click("#tManoBtn"); await page.fill("#tmNombre", quien); await page.click("#tmAdd"); };
const nums = b => Object.fromEntries(b.todos("tienda_pedidos").map(o => [o.cliente, o.num]));
Object.assign(module.exports, {
  "dos pedidos a mano a la vez no se quedan con el mismo número": async (lib, a) => {
    const b = base([...lib.seedBase(), cat, ped("x", 7, "Ana")]);
    const A = await b.abrir(lib, {role:"barra", width:820, hash:"tienda"}), B = await b.abrir(lib, {role:"caja", hash:"tienda"});
    await apunta(A.page, "Rosa"); await apunta(B.page, "Leo"); await Promise.all([A.page.click("#tmSave"), B.page.click("#tmSave")]); await A.page.waitForTimeout(4000);
    const r = nums(b); a.equal(r.Ana, 7); a.deepEqual([r.Rosa, r.Leo].sort(), [8, 9]); a.deepEqual([...A.errors, ...B.errors], []); await A.close(); await B.close();
  },
  "apuntado sin red: al volver coge un número libre y el del cliente de la web no cambia": async (lib, a) => {
    const b = base([...lib.seedBase(), cat, ped("x", 7, "Ana")]);
    const A = await b.abrir(lib, {role:"barra", width:820, hash:"tienda"});
    await A.page.context().setOffline(true); await apunta(A.page, "Rosa"); await A.page.click("#tmSave"); await A.page.waitForTimeout(200);
    await b.pon("tienda_pedidos", "w", ped("w", 8, "Web").data); await A.page.context().setOffline(false); await A.page.waitForTimeout(3500);
    a.deepEqual(nums(b), {Ana:7, Web:8, Rosa:9}); a.deepEqual(A.errors, []); await A.close();
  },
});
