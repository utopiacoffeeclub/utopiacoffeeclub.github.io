// Tienda (equipo): cada Xmas Box del pedido dice qué lleva, para montarla en casa
function datos(lib, items){
  const rows = lib.seedBase();
  rows.push({col:"tienda_pedidos", id:"tp1", data:{num:9, cliente:"Javi", items, total:74.9, status:"nuevo", pagado:false, createdAt:Date.now()}});
  return rows;
}
const lineas = page => page.$$eval("#tNew .lleva li", ls => ls.map(l => l.textContent.replace(/\s+/g, " ").trim()));
module.exports = {
  "El Gordo molido fino lista todo lo que lleva con la molienda en los cafés": async (lib, assert) => {
    const items = [{nombre:"El Gordo", cat:"xmas", pid:-106, vid:-16, f:"", m:"Molido fino", qty:1, price:74.9}];
    const {page, errors, close} = await lib.open({rows:datos(lib, items), hash:"tienda"});
    await page.waitForSelector("#tNew .lleva li", {timeout:3000});
    const l = await lineas(page);
    assert.deepEqual(l, [
      "Café Nicaragua Bethania 250 g · Molido fino",
      "Café Guatemala Huehuetenango 250 g · Molido fino",
      "Crema de pistacho 100% 200 g",
      "Tableta Piñón 50%",
      "Tableta Croissant 48%",
      "Tableta Sal 70%",
      "Pegatina Bimbo navideño + pegatina holográfica",
    ]);
    assert.deepEqual(errors, []); await close();
  },
  "con 2 cajas multiplica las cantidades y un café normal no saca lista": async (lib, assert) => {
    const items = [{nombre:"Amigo invisible", cat:"xmas", pid:-101, vid:-1, f:"", m:"En grano", qty:2, price:20.9},
                   {nombre:"Kenia Nyota", cat:"cafe", pid:86284, vid:86291, f:"1kg", m:"Fina", qty:1, price:51.4}];
    const {page, errors, close} = await lib.open({rows:datos(lib, items), hash:"tienda"});
    await page.waitForSelector("#tNew .lleva li", {timeout:3000});
    assert.deepEqual(await lineas(page), [
      "2× Café Brasil Fazenda Boa Vista 250 g · En grano",
      "2× Tableta Croissant 48%",
      "2× Pegatina Bimbo navideño + pegatina holográfica",
    ]);
    assert.equal(await page.$$eval("#tNew .lleva", u => u.length), 1);
    assert.deepEqual(errors, []); await close();
  },
  "se tacha cada cosa al tocarla, se guarda y al terminar dice caja montada": async (lib, assert) => {
    const items = [{nombre:"Amigo invisible", cat:"xmas", pid:-101, vid:-1, f:"", m:"En grano", qty:1, price:20.9}];
    const {page, errors, close} = await lib.open({rows:datos(lib, items), hash:"tienda"});
    await page.waitForSelector('[data-tmonta="tp1"]', {timeout:3000});
    await page.click('[data-tmonta="tp1"][data-k="0:0"]'); await page.waitForTimeout(300);
    assert.deepEqual(await page.evaluate(() => window.__rows.get("tienda_pedidos|tp1").data.monta), {"0:0":true});
    assert.equal(await page.$eval('[data-tmonta="tp1"][data-k="0:0"]', b => b.getAttribute("aria-pressed")), "true");
    assert.ok(!(await page.textContent("#tNew")).includes("Caja montada"));
    await page.click('[data-tmonta="tp1"][data-k="0:1"]'); await page.waitForTimeout(200);
    await page.click('[data-tmonta="tp1"][data-k="0:2"]'); await page.waitForTimeout(300);
    assert.ok((await page.textContent("#tNew")).includes("Caja montada"));
    await page.click('[data-tmonta="tp1"][data-k="0:0"]'); await page.waitForTimeout(300);
    assert.deepEqual(await page.evaluate(() => window.__rows.get("tienda_pedidos|tp1").data.monta), {"0:0":false, "0:1":true, "0:2":true});
    assert.deepEqual(errors, []); await close();
  },
};
