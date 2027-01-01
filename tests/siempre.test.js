// «Lo de siempre» al escribir el nombre: apagado por defecto; se enciende en Ajustes → Bizum y clientes
function datos(lib, conf){
  const rows = lib.seedBase();
  if (conf) rows.forEach(r => { if (r.col === "config") r.data = {...r.data, ...conf}; });
  rows.push({col:"clientes", id:"lucia", data:{nombre:"Lucía", ultimo:[{id:"batch", name:"Batch", qty:1}], veces:4, t:Date.now()}});
  return rows;
}
async function escribe(page){ await page.fill("#cust", "Lucía"); await page.waitForTimeout(150); return page.$eval("#regularBox", b => b.textContent.trim()); }
module.exports = {
  "por defecto no sale «Lo de siempre» al meter un pedido": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib)});
    assert.equal(await escribe(page), "");
    assert.deepEqual(errors, []); await close();
  },
  "con el interruptor de Ajustes encendido vuelve a salir": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"clientes"});
    assert.equal(await page.$eval("#siempreToggle", b => b.getAttribute("aria-pressed")), "false");
    await page.$$eval("details.ajg", l => l.forEach(d => { d.open = true; }));
    await page.click("#siempreToggle"); await page.waitForTimeout(300);
    assert.equal(await page.$eval("#siempreToggle", b => b.getAttribute("aria-pressed")), "true");
    await page.evaluate(() => location.hash = "pedidos"); await page.waitForTimeout(200);
    assert.match(await escribe(page), /Lo de siempre/);
    assert.deepEqual(errors, []); await close();
  },
};
