// Cada cosa en su sitio: todo lo del QR junto, lo de los clientes junto, y Dinero y Almacén con lo suyo
const ve = async (page, hash) => { await page.evaluate(h => { location.hash = h; }, hash); await page.waitForTimeout(250); await page.evaluate(() => document.querySelectorAll("main details.fold, main details.ajg").forEach(d => { d.open = true; })); await page.waitForTimeout(150); };
const DONDE = {
  qr:["#webToggle","#horaToggle","#shareClient","#shareShop",'a[download="Utopia-QR-pedidos.png"]'], clientes:["#fiBusca","#fidToggle","#siempreToggle","#boxSave"],
  cierre:["#closesList"], caja:["#openBtn","#cajaSugs"], gastos:["#mesTabla","#gastoForm"], datos:["#statKpis","#xlsBtn","#xlsIntBtn","#topBars"],
  carta:["#v-carta [data-printmenu]","#addForm"], escandallos:["#priceTable"], inventario:["#durTable"], compra:["#shopList","#supplySugs"], ajustes:["#bizumIn","#entregaToggle"]};
module.exports = {
  "cada apartado enseña lo suyo y nada sale en dos sitios": async (lib, a) => {
    const {page, errors, close} = await lib.open({width:820}); const todos = Object.values(DONDE).flat();
    for (const [h, sel] of Object.entries(DONDE)){ await ve(page, h); const hay = await page.evaluate(l => l.filter(s => { const e = document.querySelector(s); return !!e && !!e.offsetParent; }), todos); a.deepEqual(hay.sort(), [...sel].sort(), h); }
    a.deepEqual(errors, []); await close();
  },
  "«Más» lleva a QR, Clientes y Ajustes; los nombres son sencillos": async (lib, a) => {
    const {page, errors, close} = await lib.open({}); const subs = async g => { await page.click(`.tabs [data-group="${g}"]`); await page.waitForTimeout(200); return page.$$eval("#subNav button:not([hidden])", l => l.map(b => b.textContent.trim())); };
    a.deepEqual(await subs("ajustes"), ["QR","Clientes","Ajustes"]); await page.click('#subNav [data-page="qr"]'); await page.waitForTimeout(300); await page.screenshot({path:"capturas/menu-qr.png"}); await page.click('#subNav [data-page="clientes"]'); await page.waitForTimeout(300); await page.screenshot({path:"capturas/menu-clientes.png"});
    a.deepEqual(await subs("almacen"), ["Carta","Precios","Inventario","Comprar"]); a.deepEqual(await subs("dinero"), ["Caja","Cierre","Cuánto hay","Gastos","Ventas","Metas"]); a.deepEqual(errors, []); await close();
  },
  "los enlaces antiguos siguen llevando a su sitio": async (lib, a) => {
    for (const [h, s] of [["qr","#webToggle"],["datos","#statKpis"],["equipo","#changeRole"]]){ const {page, close} = await lib.open({hash:h}); a.equal(await page.isVisible(s), true, h); await close(); }
  },
  "en el iPad de la cafetera hay QR y Ajustes, sin los datos de clientes": async (lib, a) => {
    const {page, errors, close} = await lib.open({role:"barra", width:820}); await page.click('.tabs [data-group="ajustes"]'); await page.waitForTimeout(200); a.deepEqual(await page.$$eval("#subNav button:not([hidden])", l => l.map(b => b.textContent.trim())), ["QR","Ajustes"]);
    await ve(page, "clientes"); a.equal(await page.isVisible("#fiBusca"), false); a.deepEqual(errors, []); await close();
  },
};
