// Tienda (equipo): lista de la compra a Puchero, sumando todos los pedidos nuevos por producto
function datos(lib, compra){
  const rows = lib.seedBase(), n = Date.now();
  const p = (id, cliente, items, status = "nuevo") => rows.push({col:"tienda_pedidos", id, data:{num:1, cliente, items, total:1, status, pagado:false, createdAt:n}});
  p("a", "Javi", [{nombre:"El Gordo", cat:"xmas", pid:-106, vid:-6, f:"", m:"En grano", qty:1, price:74.9}]);
  p("b", "Silvia", [{nombre:"Amigo invisible", cat:"xmas", pid:-101, vid:-11, f:"", m:"Molido fino", qty:1, price:20.9}]);
  p("c", "Rodri", [{nombre:"Kenia Nyota", cat:"cafe", pid:86284, vid:86291, f:"1kg", m:"Fina", qty:1, price:51.4},
                   {nombre:"Amigo invisible", cat:"xmas", pid:-101, vid:-11, f:"", m:"Molido fino", qty:2, price:20.9}]);
  p("d", "Ya hecho", [{nombre:"Modo sofá", cat:"xmas", pid:-103, vid:-3, f:"", m:"", qty:1, price:34.9}], "preparado");
  if (compra) rows.push({col:"tienda", id:"compra", data:compra});
  return rows;
}
const lineas = page => page.$$eval("#tCompra .chk", bs => bs.map(b => b.querySelector(".q").textContent.trim() + " " + b.querySelector(".n").textContent.trim()));
module.exports = {
  "suma por producto solo los pedidos nuevos y sin pegatinas": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib), hash:"tienda"});
    await page.waitForSelector("#tCompra .chk", {timeout:3000});
    assert.deepEqual(await lineas(page), [
      "3× Café Brasil Fazenda Boa Vista 250 g · Molido fino",
      "1× Café Guatemala Huehuetenango 250 g · En grano",
      "1× Café Kenia Nyota 1kg · Fina",
      "1× Café Nicaragua Bethania 250 g · En grano",
      "1× Crema de pistacho 100% 200 g",
      "4× Tableta Croissant 48%",
      "1× Tableta Piñón 50%",
      "1× Tableta Sal 70%",
    ]);
    const para = await page.$eval('#tCompra .chk[data-key="Tableta Croissant 48%"] small', s => s.textContent);
    assert.ok(para.includes("Javi") && para.includes("Silvia") && para.includes("Rodri"), para);
    assert.deepEqual(errors, []); await close();
  },
  "se tacha al tocar, se guarda y si luego piden más vuelve a salir lo que falta": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, {hecho:{"Tableta Croissant 48%":2}}), hash:"tienda"});
    await page.waitForSelector("#tCompra .chk", {timeout:3000});
    const sel = '#tCompra .chk[data-key="Tableta Croissant 48%"]';
    assert.equal(await page.$eval(sel, b => b.getAttribute("aria-pressed")), "false");
    assert.ok((await page.textContent(sel)).includes("faltan 2"));
    await page.click(sel); await page.waitForTimeout(300);
    assert.equal(await page.$eval(sel, b => b.getAttribute("aria-pressed")), "true");
    assert.deepEqual(await page.evaluate(() => window.__rows.get("tienda|compra").data.hecho), {"Tableta Croissant 48%":4});
    assert.ok((await page.textContent("#tCompra")).includes("1 de 8"));
    await page.click(sel); await page.waitForTimeout(300);
    assert.deepEqual(await page.evaluate(() => window.__rows.get("tienda|compra").data.hecho), {"Tableta Croissant 48%":0});   // 0 = quitado (se manda solo lo que cambia)
    assert.deepEqual(errors, []); await close();
  },
};
