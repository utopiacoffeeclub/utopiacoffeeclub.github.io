// Dos aparatos y uno sin conexión: al volver, lo atrasado no pisa lo que ya hizo el otro
const H = 36e5, n = Date.now();
const ped = (lib, id, data = {}) => ({col:"orders", id, data:{num:1, customer:id, items:[{id:"hot-latte", name:"Hot latte", qty:1, price:2.2, station:"barra"}], total:2.2, pay:"efectivo", status:"nuevo", createdAt:n - 60e3, day:lib.dayKey(), ...data}});
const tie = (id, data = {}) => ({col:"tienda_pedidos", id, data:{num:7, cliente:id, items:[{nombre:"Kenia", cat:"cafe", pid:1, vid:2, f:"250g", m:"Fina", qty:1, price:13}, {nombre:"Tableta", cat:"chocolate", pid:3, vid:4, f:"", m:"", qty:1, price:5}], total:18, status:"nuevo", pagado:false, createdAt:n - H, ...data}});
const dato = (page, k) => page.evaluate(k => window.__rows.get(k)?.data, k);
const red = async (page, on) => { if (!on) await page.evaluate(() => { if (window.__corte) return; window.__corte = true; const s = window.__rows.set.bind(window.__rows); window.__rows.set = (k, v) => { if (!navigator.onLine && !window.__otro) throw new Error("sin red"); return s(k, v); }; }); await page.context().setOffline(!on); await page.waitForTimeout(on ? 1200 : 100); };
const otro = (page, k, d) => page.evaluate(([k, d]) => { window.__otro = true; const r = window.__rows.get(k); if (r) Object.assign(r.data, d); else window.__rows.set(k, {col:k.split("|")[0], id:k.split("|")[1], data:d}); window.__otro = false; }, [k, d]);   // el otro aparato, sin que este se entere
module.exports = {
  "sin red: «Listo» no resucita un pedido que el mostrador anuló o ya entregó": async (lib, a) => {
    const rows = lib.seedBase(); rows.push(ped(lib, "Ana"), ped(lib, "Leo"), ped(lib, "Eva"));
    const {page, errors, close} = await lib.open({rows, role:"barra", width:820}); await red(page, false);
    for (const id of ["Ana", "Leo", "Eva"]){ await page.click(`[data-done="${id}"]`); await page.waitForTimeout(450); }   // al irse una, las demás se mueven y no aceptan toques un momento
    await otro(page, "orders|Ana", {status:"anulado"}); await otro(page, "orders|Leo", {status:"entregado"}); await red(page, true);
    a.equal((await dato(page, "orders|Ana")).status, "anulado"); a.equal((await dato(page, "orders|Leo")).status, "entregado"); a.equal((await dato(page, "orders|Eva")).status, "listo"); a.deepEqual(errors, []); await close();
  },
  "sin red: «Listo» y «Deshacer» dejan el pedido en la cafetera al volver": async (lib, a) => {
    const rows = lib.seedBase(); rows.push(ped(lib, "Ana"));
    const {page, errors, close} = await lib.open({rows, role:"barra", width:820}); await red(page, false);
    await page.click('[data-done="Ana"]'); await page.waitForTimeout(150); await page.click("#deshaz button"); await page.waitForTimeout(150); a.equal(await page.isVisible('[data-done="Ana"]'), true);
    await red(page, true); a.equal((await dato(page, "orders|Ana")).status, "nuevo"); a.deepEqual(errors, []); await close();
  },
  "sin red: un pedido de tienda preparado aquí no vuelve atrás si el otro ya lo entregó": async (lib, a) => {
    const rows = lib.seedBase(); rows.push(tie("Silvia"));
    const {page, errors, close} = await lib.open({rows, role:"barra", width:820, hash:"tienda"}); await red(page, false);
    await page.click('[data-tready="Silvia"]'); await page.waitForTimeout(200); await otro(page, "tienda_pedidos|Silvia", {status:"entregado", pagado:true, pago:"bizum"}); await red(page, true);
    a.equal((await dato(page, "tienda_pedidos|Silvia")).status, "entregado"); a.deepEqual(errors, []); await close();
  },
  "la compra a Puchero junta lo tachado en los dos aparatos": async (lib, a) => {
    for (const ya of [true, false]){
      const rows = lib.seedBase(); rows.push(tie("Silvia")); if (ya) rows.push({col:"tienda", id:"compra", data:{hecho:{}}});
      const {page, errors, close} = await lib.open({rows, role:"barra", width:820, hash:"tienda"}); await red(page, false);
      await page.click('[data-tcompra][data-key^="Tableta"]'); await page.waitForTimeout(200); a.match(await page.textContent("#tCompra"), /1 de 2/);
      if (ya) await otro(page, "tienda|compra", {hecho:{"Café Kenia 250g · Fina":1}}); await red(page, true);
      a.deepEqual((await dato(page, "tienda|compra")).hecho, {...(ya ? {"Café Kenia 250g · Fina":1} : {}), Tableta:1});
      a.match(await page.textContent("#tCompra"), ya ? /2 de 2/ : /1 de 2/);
      await page.click('[data-tcompra][data-key^="Tableta"]'); await page.waitForTimeout(300); a.match(await page.textContent("#tCompra"), ya ? /1 de 2/ : /0 de 2/); a.deepEqual(errors, []); await close();
    }
  },
  "sin red: apuntar a mano un pedido de tienda se guarda y se envía una vez": async (lib, a) => {
    const rows = lib.seedBase(); rows.push({col:"tienda", id:"catalogo", data:{t:n, productos:[{id:1, nombre:"Kenia", cat:"cafe", sub:"", v:[{id:2, f:"250g", m:"Fina", p:1300}]}]}});
    const {page, errors, close} = await lib.open({rows, role:"barra", width:820, hash:"tienda"}); await red(page, false);
    await page.click("#tManoBtn"); await page.fill("#tmNombre", "Rosa"); await page.click("#tmAdd"); await page.click("#tmSave"); await page.waitForTimeout(400);
    a.match(await page.textContent("#tNew"), /Rosa/); a.equal(await page.isVisible("#tMano"), false);
    await red(page, true); const l = await page.evaluate(() => [...window.__rows.values()].filter(r => r.col === "tienda_pedidos").map(r => r.data)); a.equal(l.length, 1); a.deepEqual([l[0].cliente, l[0].total, l[0].pagado, l[0].num], ["Rosa", 13, false, 1]); a.deepEqual(errors, []); await close();
  },
  "si entra una comanda mientras confirmas un cobro en Tienda, el botón sigue preguntando": async (lib, a) => {
    const rows = lib.seedBase(); rows.push(tie("Silvia"), {col:"turno", id:"actual", data:{open:true, openedAt:n - H, fondo:150, movs:[]}});
    const {page, errors, close} = await lib.open({rows, role:"barra", width:820, hash:"tienda"}); const b = '[data-tcobrar="Silvia"][data-m="bizum"]';
    await page.click(b); a.match(await page.textContent(b), /¿Cobrado/);
    await page.evaluate(r => window.supabase.createClient().from("docs").upsert(r).then(() => {}), ped(lib, "Leo")); await page.waitForTimeout(300);
    a.match(await page.textContent(b), /¿Cobrado/); a.deepEqual(errors, []); await close();
  },
};
