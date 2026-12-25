/* Utopía Comandas · conexión con Supabase
   Ofrece a la app la misma forma de trabajar que tenía dentro de Claude
   (colecciones y documentos en tiempo real), pero sobre vuestra propia base de datos. */
(() => {
  const CFG = window.UTOPIA_CONFIG || {};
  const $ = s => document.querySelector(s);
  const clone = v => JSON.parse(JSON.stringify(v));
  // Comparación que no depende del orden de las claves (la base de datos las devuelve ordenadas a su manera). Se para en la primera diferencia: con 400 cierres se nota
  function same(a, b){
    if (a === b) return true;
    if (!a || !b || typeof a !== "object" || typeof b !== "object" || Array.isArray(a) !== Array.isArray(b)) return false;
    const ka = Object.keys(a).filter(k => a[k] !== undefined), kb = Object.keys(b).filter(k => b[k] !== undefined);
    return ka.length === kb.length && ka.every(k => Object.prototype.hasOwnProperty.call(b, k) && same(a[k], b[k]));
  }
  // Igual que jsonb_deep_merge del servidor: los objetos se mezclan, lo demás se sustituye
  function deepMerge(a, b){
    if (!a || typeof a !== "object" || Array.isArray(a) || !b || typeof b !== "object" || Array.isArray(b)) return b;
    const r = {...a};
    for (const k in b) r[k] = (r[k] && typeof r[k] === "object" && !Array.isArray(r[k]) && b[k] && typeof b[k] === "object" && !Array.isArray(b[k])) ? deepMerge(r[k], b[k]) : b[k];
    return r;
  }

  // ---------- errores con los mismos códigos que espera la app ----------
  function mapErr(e){
    const msg = String((e && (e.message || e.details)) || e || "");
    if (e && (e.code === "42501" || /row-level security|permission denied|JWT/i.test(msg))) return {code:"invalid_argument", message:msg};
    if (e && e.code === "P0002") return {code:"invalid_argument", message:"no existe"};
    return {code:"unavailable", message:msg};
  }

  // Un guardado rechazado: si es porque la sesión ha caducado (sin red no se renueva), vale como «sin conexión» y se reintenta, no se tira
  const conSesion = async () => { try { const {data, error} = await limite(sb.rpc("es_equipo")); return !error && !!data; } catch(e){ return false; } };
  async function falla(e){
    const m = mapErr(e); return m.code === "invalid_argument" && !(await conSesion()) ? {code:"unavailable", message:"sesión"} : m;
  }
  // 8 s como mucho: lo que se queda atascado se corta, para que no llegue tarde y pise lo que se guardó después
  function limite(q){
    const c = new AbortController(); let t;
    const tope = new Promise(r => { t = setTimeout(() => { c.abort(); r({data:null, error:{message:"tarda demasiado"}}); }, 8000); });
    return Promise.race([q && q.abortSignal ? q.abortSignal(c.signal) : q, tope]).finally(() => clearTimeout(t));
  }

  // ---------- descargas (Excel) ----------
  const downloads = {
    async save({filename, data}){
      const blob = data instanceof Blob ? data : new Blob([data]);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a"); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      return {status:"saved"};
    }
  };

  // ---------- base de datos ----------
  let sb = null;
  const cache = new Map(), loaded = new Set(), listeners = new Map(), persistT = {};
  const enCurso = new Map();   // última escritura en camino de cada documento: la respuesta de una anterior no pisa lo nuevo
  // Lo que cambia mientras se descarga una lista (aquí o en el otro aparato) es más nuevo que la descarga: no se pisa con ella
  let sec = 0; const tocado = new Map(), toca = kp => tocado.set(kp, ++sec);
  const lsKey = c => "utopia_cache_" + c;
  function getCol(c){
    if (!cache.has(c)){
      const m = new Map();
      try { const raw = JSON.parse(localStorage.getItem(lsKey(c)) || "null"); if (raw) Object.entries(raw).forEach(([k,v]) => m.set(k, v)); } catch(e){}
      cache.set(c, m);
    }
    return cache.get(c);
  }
  function persist(c){
    clearTimeout(persistT[c]);
    persistT[c] = setTimeout(() => { try { localStorage.setItem(lsKey(c), JSON.stringify(Object.fromEntries(getCol(c)))); } catch(e){} }, 400);
  }
  function emit(c){ (listeners.get(c) || new Set()).forEach(fn => { try { fn(); } catch(e){ console.error(e); } }); }
  function addL(c, fn){ if (!listeners.has(c)) listeners.set(c, new Set()); listeners.get(c).add(fn); }
  function removeL(c, fn){ const s = listeners.get(c); if (s) s.delete(fn); }
  const loading = {};
  function load(c){
    if (loading[c]) return loading[c];
    loading[c] = (async () => {
      const ini = sec;
      const {data, error} = await sb.from("docs").select("id,data").eq("col", c);
      if (error) throw mapErr(error);
      if (!data.length && getCol(c).size && !(await conSesion())) throw {code:"unavailable", message:"sesión"};   // sin sesión la base contesta vacío: no se borra lo que hay en pantalla
      const m = new Map(); data.forEach(r => m.set(r.id, r.data));
      const old = getCol(c), was = loaded.has(c);
      [...new Set([...tocado].filter(([, n]) => n > ini).map(([k]) => k).concat([...enCurso.keys()]))].forEach(kp => {
        if (!kp.startsWith(c + "/")) return; const id = kp.slice(c.length + 1);
        if (old.has(id)) m.set(id, old.get(id)); else m.delete(id);
      });
      const changed = old.size !== m.size || [...m].some(([k, v]) => !same(old.get(k), v));
      cache.set(c, m); loaded.add(c);
      if (changed){ persist(c); emit(c); } else if (!was) emit(c);   // sin cambios: no se repinta nada
    })().finally(() => { delete loading[c]; });
    return loading[c];
  }
  function reloadAll(){ [...listeners.keys()].forEach(c => load(c).catch(() => {})); }

  const snapDoc = (id, data, fromCache) => ({id, exists: data !== undefined, data: () => data, metadata:{fromCache, hasPendingWrites:false}});
  function query(c, ord, lim){
    const build = fromCache => {
      let rows = [...getCol(c).entries()].map(([id, d]) => ({id, d}));
      if (ord) rows.sort((a, b) => {
        const x = a.d?.[ord.f], y = b.d?.[ord.f];
        if (x === y) return 0; if (x === undefined || x === null) return 1; if (y === undefined || y === null) return -1;
        return (x < y ? -1 : 1) * (ord.dir === "desc" ? -1 : 1);
      }); else rows.sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
      if (lim) rows = rows.slice(0, lim);
      const docs = rows.map(r => snapDoc(r.id, r.d, fromCache));
      return {docs, size:docs.length, empty:!docs.length, docChanges:() => [], metadata:{fromCache, hasPendingWrites:false}};
    };
    const q = {
      where(){ return q; },
      orderBy(f, dir = "asc"){ return query(c, {f, dir}, lim); },
      limit(n){ return query(c, ord, n); },
      async get(){ await load(c); return build(false); },
      onSnapshot(next){
        const fn = () => next(build(!loaded.has(c)));
        addL(c, fn);
        if (getCol(c).size) setTimeout(fn, 0);
        load(c).catch(() => {});
        return () => removeL(c, fn);
      },
      doc(id){ return docRef(c, id || newId()); },
      async add(data){ const r = docRef(c, newId()); await r.set(data); return r; },
      path: c
    };
    return q;
  }
  function newId(){
    const a = "abcdefghijklmnopqrstuvwxyz0123456789"; let s = "";
    const r = crypto.getRandomValues(new Uint8Array(20)); r.forEach(b => s += a[b % a.length]); return s;
  }
  function docRef(c, id){
    return {
      id, path: c + "/" + id,
      async get(){
        const {data, error} = await limite(sb.from("docs").select("data").eq("col", c).eq("id", id).maybeSingle());
        if (error) throw mapErr(error);
        if (!data && !(await conSesion())) throw {code:"unavailable", message:"sesión"};
        return snapDoc(id, data ? data.data : undefined, false);
      },
      async set(d){
        const clean = clone(d), had = getCol(c).has(id), prev = getCol(c).get(id), kp = c + "/" + id, yo = {};
        enCurso.set(kp, yo); getCol(c).set(id, clean); emit(c);
        let r; try { r = await limite(sb.from("docs").upsert({col:c, id, data:clean, updated_at:new Date().toISOString()})); } catch(e){ r = {error:e}; }
        const m = getCol(c), ultima = enCurso.get(kp) === yo; if (ultima){ enCurso.delete(kp); toca(kp); }   // la lista se ha podido cambiar por otra mientras tanto
        if (r.error){ if (ultima){ had ? m.set(id, prev) : m.delete(id); emit(c); } throw await falla(r.error); }
        persist(c);
      },
      async update(d){
        const patch = clone(d), had = getCol(c).has(id), prev = getCol(c).get(id), kp = c + "/" + id, yo = {};
        enCurso.set(kp, yo);
        if (had){ getCol(c).set(id, deepMerge(prev, patch)); emit(c); }
        let r; try { r = await limite(sb.rpc("merge_doc", {p_col:c, p_id:id, p_patch:patch})); } catch(e){ r = {error:e}; }
        const m = getCol(c), ultima = enCurso.get(kp) === yo; if (ultima){ enCurso.delete(kp); toca(kp); }
        if (r.error){ if (had && ultima){ m.set(id, prev); emit(c); } throw await falla(r.error); }
        if (!ultima) return;
        const cur = m.get(id); m.set(id, r.data); persist(c);
        if (!had || !same(cur, r.data)) emit(c);
      },
      async delete(){
        const had = getCol(c).has(id), prev = getCol(c).get(id), kp = c + "/" + id, yo = {};
        enCurso.set(kp, yo); if (had){ getCol(c).delete(id); emit(c); }
        let r; try { r = await limite(sb.from("docs").delete().eq("col", c).eq("id", id).select("id")); } catch(e){ r = {error:e}; }
        // Sin permiso la base no da error: contesta que no ha borrado nada
        if (!r.error && had && Array.isArray(r.data) && !r.data.length && !(await conSesion())) r = {error:{message:"sesión"}};
        const m = getCol(c), ultima = enCurso.get(kp) === yo; if (ultima){ enCurso.delete(kp); toca(kp); }
        if (r.error){ if (had && ultima){ m.set(id, prev); emit(c); } throw await falla(r.error); }
        persist(c);
      },
      onSnapshot(next){
        const fn = () => next(snapDoc(id, getCol(c).get(id), !loaded.has(c)));
        addL(c, fn);
        setTimeout(fn, 0);
        load(c).catch(() => {});
        return () => removeL(c, fn);
      }
    };
  }
  const db = {
    collection: path => query(path, null, null),
    doc: path => { const p = path.split("/"); return docRef(p.slice(0, -1).join("/"), p[p.length - 1]); }
  };

  let realtime = null;
  function startRealtime(){
    if (realtime) return;
    realtime = sb.channel("utopia-docs")
      .on("postgres_changes", {event:"*", schema:"public", table:"docs"}, p => {
        const row = (p.new && p.new.col) ? p.new : p.old; if (!row || !row.col) return;
        const m = getCol(row.col); toca(row.col + "/" + row.id);
        if (p.eventType === "DELETE"){ if (!m.has(row.id)) return; m.delete(row.id); }
        else { if (m.has(row.id) && same(m.get(row.id), p.new.data)) return; m.set(row.id, p.new.data); }   // el eco de lo que acabamos de guardar no repinta
        persist(row.col); emit(row.col);
      })
      .subscribe(status => { if (status === "SUBSCRIBED") reloadAll(); });
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") reloadAll(); });
    addEventListener("online", reloadAll);
    // Por si se pierde algún aviso en tiempo real: refresca cada 2 minutos con la app a la vista
    setInterval(() => { if (document.visibilityState === "visible" && navigator.onLine) reloadAll(); }, 120000);
  }

  // ---------- acceso ----------
  let resolveDb; const dbReady = new Promise(r => resolveDb = r);
  function showLogin(msg){
    const box = $("#login"); box.hidden = false;
    $("#loginErr").textContent = msg || ""; $("#loginErr").hidden = !msg;
  }
  const CADUCADA = "La sesión se ha cerrado. Entra otra vez: lo que esté sin enviar no se pierde.";
  async function afterLogin(session){
    // Comprueba que el correo está en el equipo
    const {data, error} = await Promise.race([sb.rpc("es_equipo"), espera({error:{message:"tarda"}})]);
    if (error && mapErr(error).code === "unavailable"){ entra(); return; }
    if (error){ showLogin(CADUCADA); return; }   // la base no acepta el pase: no es que el correo no valga, y no se cierra la sesión en los demás aparatos
    if (!data){ await sb.auth.signOut(); showLogin(`El correo ${session.user.email} no está en el equipo de Utopía. Pide que lo añadan.`); return; }
    entra();
  }
  const espera = v => new Promise(r => setTimeout(() => r(v), 4000));   // con mala cobertura no se espera más de 4 s para abrir
  function entra(){ const otra = !!realtime; $("#login").hidden = true; startRealtime(); resolveDb(db); if (otra) reloadAll(); }
  async function init(){
    if (!CFG.supabaseUrl || !CFG.supabaseKey || !window.supabase){ showLogin("La app todavía no está conectada a la base de datos."); return; }
    // Si el pase no se ha podido renovar, no se pide nada como desconocido: la base contestaría «no hay nada» y se borraría lo guardado
    const conSesion = async (url, o) => {
      if (/\/rest\/v1\//.test(String(url)) && new Headers(o && o.headers).get("Authorization") === "Bearer " + CFG.supabaseKey) throw new TypeError("Failed to fetch");
      return fetch(url, o);
    };
    sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey, {auth:{persistSession:true, autoRefreshToken:true}, global:{fetch:conSesion}});
    window.utopiaSupabase = sb;
    // setTimeout: dentro de este aviso no se puede volver a llamar a Supabase
    if (sb.auth.onAuthStateChange) sb.auth.onAuthStateChange(ev => { if (ev === "SIGNED_OUT") showLogin(CADUCADA); else if (ev === "TOKEN_REFRESHED") setTimeout(() => { if (realtime) reloadAll(); }, 0); });
    let guardada = false; try { guardada = !!localStorage.getItem(sb.auth.storageKey); } catch(e){}
    const pide = sb.auth.getSession(), r = guardada ? await Promise.race([pide, espera(null)]) : await pide;
    const session = r && r.data && r.data.session;
    if (session && navigator.onLine){ afterLogin(session); return; }
    // Sin cobertura al abrir (o el pase caducó de un finde a otro y no se puede renovar aún): entra con lo guardado en el móvil
    const sinRed = x => !x || (x.error && x.error.name === "AuthRetryableFetchError");
    if (session || (guardada && sinRed(r))){
      entra();
      if (!r) pide.then(x => { if (!(x.data && x.data.session) && !sinRed(x)) showLogin(CADUCADA); }).catch(() => {});
      return;
    }
    showLogin(guardada ? CADUCADA : "");
  }
  document.addEventListener("submit", async e => {
    if (e.target.id !== "loginForm") return;
    e.preventDefault();
    const email = $("#lEmail").value.trim(), pass = $("#lPass").value;
    const mode = e.submitter && e.submitter.dataset.mode;
    const btns = document.querySelectorAll("#loginForm button"); btns.forEach(b => b.disabled = true);
    try {
      if (mode === "signup"){
        const {data, error} = await sb.auth.signUp({email, password:pass});
        if (error) throw error;
        if (!data.session){ showLogin("Te hemos mandado un correo para confirmar la cuenta. Ábrelo y vuelve aquí para entrar."); return; }
        await afterLogin(data.session);
      } else {
        const {data, error} = await sb.auth.signInWithPassword({email, password:pass});
        if (error) throw error;
        await afterLogin(data.session);
      }
    } catch(err){
      const m = String(err.message || err);
      showLogin(/Invalid login/i.test(m) ? "Correo o contraseña incorrectos." : /already registered/i.test(m) ? "Ese correo ya tiene cuenta: pulsa Entrar." : /Password should/i.test(m) ? "La contraseña debe tener al menos 6 caracteres." : /fetch|load failed|network/i.test(m) ? "Sin conexión. Prueba cuando tengas cobertura." : /not confirmed/i.test(m) ? "Falta confirmar la cuenta: abre el correo que te mandamos." : /rate limit|too many/i.test(m) ? "Demasiados intentos. Espera un minuto y prueba otra vez." : m);
    } finally { btns.forEach(b => b.disabled = false); }
  });
  document.addEventListener("click", async e => {
    if (!e.target.closest("#logoutBtn")) return;
    if (!sb) return;
    const r = await sb.auth.signOut();
    if (r && r.error){ if (window.utopiaApp) window.utopiaApp.toast("Sin conexión: la sesión sigue abierta. Prueba cuando tengas cobertura", 5000); return; }   // sin cerrar no se borra lo guardado
    Object.keys(localStorage).filter(k => k.startsWith("utopia_cache_")).forEach(k => localStorage.removeItem(k));
    location.reload();
  });

  window.claude = {
    use: async name => {
      if (name === "db") return dbReady;
      if (name === "user") return {can: async () => true, canEdit: async () => true, isOwner: async () => true};
      if (name === "downloads") return downloads;
      return null;
    }
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
