// Ejecuta todas las pruebas: node tests/run.js [filtro]
// Van varias a la vez, cada proceso con su navegador (casi todo el rato es esperar a la página). «A_LA_VEZ=1 node tests/run.js» las pasa de una en una.
// Las que miden tiempos van solas al final. Si algo falla yendo a la vez, se repite solo: si vuelve a fallar está mal; si no, se avisa con ⚠ (no se esconde).
const fs = require("fs"), path = require("path"), os = require("os"), assert = require("assert/strict"), {fork} = require("child_process");
const SOLAS = ["perf.test.js", "velocidad.test.js"];   // miden milisegundos o cuentan repintados: con compañía no valen
const pruebas = f => require(path.join(__dirname, f));

if (process.send) hijo(); else padre();

function hijo(){
  const lib = require("./lib");
  process.on("message", async t => {
    if (!t){ await lib.done(); process.exit(0); }
    const t0 = Date.now(); let error = null;
    try { await pruebas(t.f)[t.name](lib, assert); } catch(e){ error = String(e && e.message || e).split("\n").slice(0,6).join("\n    "); }
    if (error) await lib.done();   // la que falla no llega a cerrar sus páginas: navegador nuevo para la siguiente
    process.send({...t, ms:Date.now() - t0, error});
  });
  process.on("disconnect", () => process.exit(1));   // si se corta la pasada, no se quedan navegadores abiertos
  process.send({listo:true});
}

async function padre(){
  const filtro = process.argv[2] || "", t0 = Date.now(), n = Math.max(1, Number(process.env.A_LA_VEZ) || os.cpus().length*2);
  const todas = fs.readdirSync(__dirname).filter(f => f.endsWith(".test.js") && f.includes(filtro)).sort().flatMap(f => Object.keys(pruebas(f)).map(name => ({f, name})));
  const hechas = [], repetir = [], inestables = [];
  const guarda = r => { hechas.push(r); console.log(r.error ? `✘ ${r.f} › ${r.name}\n    ${r.error}` : `✔ ${r.f} › ${r.name} (${r.ms} ms)`); };
  // Reparte la cola entre varios procesos. Si uno se cae, la prueba que llevaba cuenta como mal y sigue otro
  const reparte = (cola, cuantos, llega) => Promise.all(Array.from({length:Math.min(cuantos, cola.length)}, () => new Promise(fin => {
    const abre = () => {
      const p = fork(__filename, [], {stdio:["ignore", "inherit", "inherit", "ipc"]}); let t = null;
      p.on("message", m => { if (!m.listo) llega(m); t = cola.shift() || null; p.send(t); });
      p.on("exit", c => { if (t) llega({...t, ms:0, error:`el proceso de pruebas se cerró (código ${c})`}); if (cola.length) abre(); else fin(); });
    };
    abre();
  })));
  await reparte(todas.filter(t => !SOLAS.includes(t.f)), n, r => { if (r.error && n > 1) repetir.push(r); else guarda(r); });
  await reparte(todas.filter(t => SOLAS.includes(t.f)), 1, guarda);
  await reparte(repetir.slice(), 1, r => { if (!r.error) inestables.push(repetir.find(x => x.f === r.f && x.name === r.name)); guarda(r); });
  const mal = hechas.filter(r => r.error), falta = todas.length - hechas.length;
  if (inestables.length) console.log(`\n⚠ ${inestables.length} fallaron con otras a la vez y han ido bien solas:\n` + inestables.map(r => `  ${r.f} › ${r.name}\n    ${r.error}`).join("\n"));
  if (mal.length) console.log("\nMal:\n" + mal.map(r => `  ✘ ${r.f} › ${r.name}`).join("\n"));
  console.log(`\n${hechas.length - mal.length} bien, ${mal.length} mal${falta ? ` · ¡OJO! faltan ${falta} por pasar` : ""} · ${Math.round((Date.now() - t0)/1000)} s`);
  process.exit(mal.length || falta ? 1 : 0);
}
