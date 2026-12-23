// Dos aparatos contra la misma base falsa: la base vive aquí (en Node) y cada página le habla y recibe sus avisos.
// Sin conexión (setOffline) una página no puede leer ni guardar, ni le llegan avisos.
const deep = (a, b) => { if (!a || typeof a !== "object" || Array.isArray(a) || !b || typeof b !== "object" || Array.isArray(b)) return b; const r = {...a}; for (const k in b) r[k] = deep(r[k], b[k]); return r; };
const copia = x => JSON.parse(JSON.stringify(x));
function base(filas, espera = 25){
  const rows = new Map(filas.map(r => [r.col + "|" + r.id, copia(r)])), paginas = [];
  const avisa = p => paginas.forEach(pg => pg.evaluate(p => window.__aviso && navigator.onLine && window.__aviso(p), p).catch(() => {}));
  async function srv(q){
    await new Promise(r => setTimeout(r, espera)); const k = q.col + "|" + q.id;
    if (q.op === "lee"){ const l = [...rows.values()].filter(r => r.col === q.col && (q.id === undefined || r.id === q.id)).map(r => ({id:r.id, data:copia(r.data)})); return {data:q.uno ? l[0] || null : l, error:null}; }
    if (q.op === "pon"){ const n = {col:q.col, id:q.id, data:copia(q.data)}; rows.set(k, n); avisa({eventType:"UPDATE", new:n, old:{}}); return {data:null, error:null}; }
    if (q.op === "quita"){ const o = rows.get(k); rows.delete(k); if (o) avisa({eventType:"DELETE", new:{}, old:o}); return {data:null, error:null}; }
    if (q.op === "junta"){ const r = rows.get(k); if (!r) return {data:null, error:{code:"P0002", message:"no existe"}}; r.data = deep(r.data, q.data); avisa({eventType:"UPDATE", new:copia(r), old:{}}); return {data:copia(r.data), error:null}; }
  }
  const cliente = () => {
    const va = q => navigator.onLine ? window.__srv(q).then(r => navigator.onLine ? r : {data:null, error:{message:"Failed to fetch"}}) : Promise.resolve({data:null, error:{message:"Failed to fetch"}});
    const from = () => { const q = {op:"lee"}, b = {select:() => b, eq:(k, v) => (q[k] = v, b), upsert:r => (Object.assign(q, {op:"pon", col:r.col, id:r.id, data:r.data}), b), delete:() => (q.op = "quita", b), maybeSingle:() => (q.uno = true, b), then:(x, y) => va(q).then(x, y)}; return b; };
    const session = {user:{email:"mario@x.es"}};
    const sb = {auth:{getSession:async () => ({data:{session}}), signOut:async () => ({})}, from, rpc:(f, a) => ({then:(x, y) => (f === "merge_doc" ? va({op:"junta", col:a.p_col, id:a.p_id, data:a.p_patch}) : Promise.resolve({data:f === "es_equipo" ? true : null, error:null})).then(x, y)}),
      channel(){ const c = {on:(_a, _b, cb) => { window.__aviso = cb; return c; }, subscribe:cb => { setTimeout(() => cb("SUBSCRIBED"), 10); return c; }}; return c; }};
    Object.defineProperty(window, "supabase", {get:() => ({createClient:() => sb}), set(){}});
  };
  const abrir = async (lib, o = {}) => { const r = await lib.open({rows:[{col:"config", id:"app", data:{}}], ...o, init:[cliente, null], antes:async page => { await page.exposeFunction("__srv", srv); paginas.push(page); }}); return r; };
  return {rows, abrir, pon:(col, id, data) => srv({op:"pon", col, id, data}), dato:k => rows.get(k) && rows.get(k).data, todos:c => [...rows.values()].filter(r => r.col === c).map(r => ({id:r.id, ...r.data}))};
}
module.exports = {base};
