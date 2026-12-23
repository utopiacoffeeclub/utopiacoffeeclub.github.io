/* Conexión mínima para las páginas de los clientes (pedir.html y privacidad.html): solo llaman a funciones de la base.
   Hace la misma petición que supabase-js, sin descargar sus 110 KB. Nunca falla con excepción: siempre {data, error}.
   error.incierto = no se sabe si la base llegó a hacerlo (red cortada, 5xx o respuesta rota): nunca se le dice al cliente que no se hizo. */
(() => {
  const CFG = window.UTOPIA_CONFIG || {};
  if (!CFG.supabaseUrl) return;
  const ESPERA = 20000;   // con la red colgada no se queda en «Enviando…» para siempre
  window.utopiaRpc = {async rpc(fn, args){
    const c = new AbortController(), t = setTimeout(() => c.abort(), ESPERA);
    try {
      const r = await fetch(`${CFG.supabaseUrl}/rest/v1/rpc/${fn}`, {method:"POST", signal:c.signal, body:JSON.stringify(args || {}),
        headers:{"Content-Type":"application/json", apikey:CFG.supabaseKey, Authorization:"Bearer " + CFG.supabaseKey}});
      const txt = await r.text(); let j = null, mal = false; try { j = txt ? JSON.parse(txt) : null; } catch(e){ mal = true; }
      if (!r.ok || mal) return {data:null, error:{...(j && j.message ? j : {message:`HTTP ${r.status}`, code:""}), incierto:mal || r.status >= 500}};
      return {data:j, error:null};
    } catch(e){ return {data:null, error:{message:`${e.name}: ${e.name === "AbortError" ? "aborted" : "failed to fetch"}`, code:"", incierto:true}}; }
    finally { clearTimeout(t); }
  }};
})();
