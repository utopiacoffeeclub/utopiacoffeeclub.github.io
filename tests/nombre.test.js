// Escribir el nombre del cliente tiene que ir fluido también en el iPad (Safari):
// la lista de sugerencias de nombres (datalist) no se rehace con cada letra.
function filas(){
  const lib = require("./lib");
  const rows = lib.seedBase(); rows.push(...lib.orders(rows, 40));
  rows.push({col:"turno", id:"actual", data:{open:true, openedAt:Date.now() - 3600e3, fondo:150, movs:[]}});
  for (let i = 0; i < 300; i++) rows.push({col:"clientes", id:"cli" + i, data:{nombre:"Cliente " + i, ultimo:[], veces:3, t:Date.now() - i*1000}});
  return rows;
}
module.exports = {
  "escribir el nombre del cliente no rehace la lista de sugerencias": async (lib, assert) => {
    const {page, errors, close} = await lib.open({role:"ambos", width:820, rows:filas()});
    assert.ok(await page.$eval("#custList", e => e.options.length) > 0, "la lista de sugerencias está vacía");
    const cambios = await page.evaluate(async () => {
      const el = document.querySelector("#cust"); el.focus(); let n = 0;
      const mo = new MutationObserver(ms => ms.forEach(m => n += m.addedNodes.length + m.removedNodes.length));
      mo.observe(document.querySelector("#custList"), {subtree:true, childList:true});
      for (const ch of "Laura"){ el.value += ch; el.dispatchEvent(new Event("input", {bubbles:true})); }
      await new Promise(r => setTimeout(r, 50)); mo.disconnect(); return n;
    });
    assert.equal(cambios, 0);
    assert.deepEqual(errors, []); await close();
  },
  "un cliente nuevo aparece en las sugerencias": async (lib, assert) => {
    const {page, errors, close} = await lib.open({role:"ambos", width:820, rows:filas()});
    // llega por tiempo real, como cuando el otro aparato guarda un cliente
    await page.evaluate(() => window.supabase.createClient().from("docs").upsert({col:"clientes", id:"zoe-nueva", data:{nombre:"Zoe Nueva", ultimo:[], veces:1, t:Date.now() + 5000}}));
    await page.waitForTimeout(300);
    const nombres = await page.$eval("#custList", e => [...e.options].map(o => o.value));
    assert.ok(nombres.includes("Zoe Nueva"), "Zoe Nueva no está en las sugerencias");
    assert.deepEqual(errors, []); await close();
  },
};
