// rpc.js de verdad, con un servidor inventado dentro de la prueba: nada sale a internet
const fs = require("fs"), path = require("path");
const cors = {"access-control-allow-origin":"*", "access-control-allow-headers":"*"};
const servidor = contesta => { const vistas = [], f = async r => { const q = r.request(); if (q.method() === "OPTIONS") return r.fulfill({status:204, headers:cors}); const fn = q.url().split("/rpc/")[1], b = q.postData(); vistas.push({url:q.url(), metodo:q.method(), cuerpo:b, h:q.headers()});
  const x = contesta(fn, JSON.parse(b || "{}"), vistas.filter(v => v.url.endsWith("/" + fn)).length); if (!x) return r.abort(); return r.fulfill({status:x.status || 200, headers:cors, contentType:"application/json", body:x.crudo ?? JSON.stringify(x.data ?? null)}); }; return {f, vistas}; };
const carta = {abierto:true, productos:[{id:"solo", name:"Café solo", price:1.3, group:"Cafés", order:1}], franjas:[], espera:{delante:0, min:3}};
module.exports = {
  "hace la misma petición que supabase-js": async (lib, a) => {
    const s = servidor(() => ({data:{abierto:false}})), {page, close} = await lib.open({file:"pedir.html", real:s.f});
    const lee = v => ({url:v.url, metodo:v.metodo, cuerpo:v.cuerpo, apikey:v.h.apikey, auth:v.h.authorization, tipo:v.h["content-type"]}), arg = {p_nombre:"Begoña «ñ»", p_items:[{id:"x", qty:2}]};
    await page.addScriptTag({content:fs.readFileSync(path.join(__dirname, "../vendor/supabase.js"), "utf8")});
    s.vistas.length = 0; await page.evaluate(async arg => { const C = UTOPIA_CONFIG; await utopiaRpc.rpc("prueba", arg); await window.supabase.createClient(C.supabaseUrl, C.supabaseKey, {auth:{persistSession:false, autoRefreshToken:false}}).rpc("prueba", arg); }, arg);
    a.equal(s.vistas.length, 2); a.deepEqual(lee(s.vistas[0]), lee(s.vistas[1])); await close();
  },
  "de principio a fin: el pedido entra pero se corta la respuesta; repetir y recargar no lo duplican": async (lib, a) => {
    const dentro = new Map(); let estado = "porcobrar";
    const s = servidor((fn, p, n) => { if (fn === "carta_publica") return {data:carta};
      if (fn === "pedido_cliente_pago"){ if (!dentro.has(p.p_clave)) dentro.set(p.p_clave, {id:"w" + dentro.size, token:"t", num:dentro.size + 1, total:1.3, metodo:"efectivo"}); return n === 1 ? null : {data:dentro.get(p.p_clave)}; }
      if (fn === "estado_pedido") return n === 1 ? null : {data:{status:estado, num:1, customer:"Eva", total:1.3, items:[{name:"Café solo", qty:1}], metodo:"efectivo"}}; });
    const {page, errors, close} = await lib.open({file:"pedir.html", real:s.f, width:360});
    a.equal(await page.isVisible("#horaBox"), false); await page.click('[data-inc="solo"]'); await page.fill("#name", "Eva"); await page.click("#order"); await page.waitForTimeout(400); a.match(await page.textContent("#err"), /no saldrá dos veces/);
    await page.reload(); await page.waitForTimeout(900); await page.fill("#name", "Eva"); await page.click("#order"); await page.waitForTimeout(400); a.equal(dentro.size, 1, "pedido duplicado"); a.match(await page.textContent("#sNum"), /001/);
    estado = "nuevo"; await page.reload(); await page.waitForTimeout(900); a.match(await page.textContent("#loading"), /tu pedido/); await page.click("#retry"); await page.waitForTimeout(400); a.match(await page.textContent("#sBox"), /preparando/);
    estado = "listo"; await page.waitForTimeout(5300); a.match(await page.textContent("#sBox"), /está listo/); await page.click("#again"); await page.waitForTimeout(400); a.equal(await page.isVisible("#vMenu"), true); a.equal(await page.isVisible("#bar"), false); a.deepEqual(errors, []); await close();
  },
  "los errores de la base y las respuestas rotas se explican": async (lib, a) => {
    let x = {status:400, data:{code:"P0001", message:"lleno"}}; const s = servidor(fn => fn === "carta_publica" ? {data:carta} : x);
    const {page, errors, close} = await lib.open({file:"pedir.html", real:s.f}); await page.click('[data-inc="solo"]'); await page.fill("#name", "Eva"); await page.click("#order"); await page.waitForTimeout(300); a.match(await page.textContent("#err"), /muchos pedidos/);
    x = {status:502, crudo:"<html>"}; await page.click("#order"); await page.waitForTimeout(300); a.match(await page.textContent("#err"), /no saldrá dos veces/);   // un 502 puede llegar con el pedido ya dentro
    x = {status:401, data:{message:"Invalid API key"}}; await page.click("#order"); await page.waitForTimeout(300); a.match(await page.textContent("#err"), /No se pudo enviar/); a.deepEqual(errors, []); await close();
  },
  "privacidad enseña los datos del responsable": async (lib, a) => {
    const s = servidor(() => ({data:{titular:"Prueba SL", email:"hola@x.es"}})), {page, errors, close} = await lib.open({file:"privacidad.html", real:s.f}); a.match(await page.textContent("#resp"), /Prueba SL/); a.match(await page.textContent("main"), /Se conservan con las cuentas/); a.deepEqual(errors, []); await close();
  },
};
Object.defineProperty(module.exports, "ayuda", {value:{servidor, carta}});   // para pedirDuda.test.js (no es una prueba)
