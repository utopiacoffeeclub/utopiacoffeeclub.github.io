// store.js: lo que se guarda o se borra mientras se descarga una lista, o sin permiso
const {H, datos, turno, todos} = require("./aud_dinero_base");
module.exports = {
  "una descarga lenta que empezó antes no quita de la pantalla la venta recién hecha": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, [turno(Date.now() - H)])});
    await page.evaluate(() => { const s = window.utopiaSupabase, f = s.from; s.from = t => { const b = f(t), th = b.then; let uno = false, pon = false; const m = b.maybeSingle, u = b.upsert, d = b.delete;
        b.maybeSingle = () => { uno = true; return m(); }; b.upsert = r => { pon = true; return u(r); }; b.delete = () => { pon = true; return d(); };
        b.then = (k, x) => new Promise((si, no) => th(si, no)).then(async r => { if (!uno && !pon) await new Promise(z => setTimeout(z, 1500)); return r; }).then(k, x); return b; };   // lee ya, pero la respuesta tarda
      dispatchEvent(new Event("online")); });
    await page.click('[data-add="hot-latte"]'); await page.fill("#cust", "Ana"); await page.click("#sendBtn"); await page.waitForTimeout(2500);
    a.equal((await todos(page, "orders")).length, 1); a.equal(await page.evaluate(() => __dinero.saldos().cajon), 15220); a.deepEqual(errors, []); await close();
  },
  "borrar con la sesión caducada: no se da por borrado": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, [{col:"fijos", id:"f1", data:{concepto:"Alquiler", categoria:"Alquiler", importe:100}}]), hash:"gastos"});
    await page.evaluate(() => { const s = window.utopiaSupabase, f = s.from, r = s.rpc; s.rpc = (k, x) => k === "es_equipo" ? Promise.resolve({data:false, error:null}) : r(k, x);
      s.from = t => { const b = f(t); b.delete = () => { b.then = (k, x) => Promise.resolve({data:[], error:null}).then(k, x); return b; }; return b; }; document.querySelector("#f-gfijos").open = true; });
    await page.click('[data-delfijo="f1"]'); await page.click('[data-delfijo="f1"]'); await page.waitForTimeout(400);
    a.match(await page.textContent(".toast"), /No se pudo borrar/); a.equal(await page.isVisible('[data-delfijo="f1"]'), true, "sigue en la lista"); a.deepEqual(errors, []); await close();
  },
};
