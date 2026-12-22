const {H, datos, turno, dos, ir, todos} = require("./aud_dinero_base");
const n = Date.now();
module.exports = {
  "contar un suministro a mitad de turno: al cerrar no se vuelve a restar lo gastado antes de contar": async (lib, a) => {
    const base = datos(lib), ins = base.find(r => r.col === "insumos");
    const m = base.find(r => r.col === "menu"); m.data.receta = {[ins.id]:10};
    ins.data.stockContado = 1000; ins.data.fechaConteo = n - 5*H; ins.data.unidad = "g";
    const o = {col:"orders", id:"o1", data:{num:1, customer:"L", items:[{id:m.id, name:m.data.name, qty:10, price:1, station:"barra"}], total:10, pay:"efectivo", status:"entregado", createdAt:n - H, deliveredAt:n - H, day:lib.dayKey(n - H)}};
    const {page, close} = await lib.open({rows:[...base, turno(n - 2*H), o], hash:"inventario"});
    const queda = async () => { await ir(page, "inventario"); return page.evaluate(id => document.querySelector(`[data-buy="${id}"]`).closest(".icard").querySelector(".mins").textContent, ins.id); };
    a.match(await queda(), /900 g/);
    await page.click(`[data-insedit="${ins.id}"]`); await page.fill(`#i-${ins.id}-c`, "900"); await page.click(`[data-count="${ins.id}"]`); await page.waitForTimeout(400);
    a.match(await queda(), /900 g/);
    await ir(page, "cierre"); await page.fill("#d-0", "3"); await page.fill("#d-2", "1"); await dos(page, "#closeBtn"); await page.waitForTimeout(300);
    a.equal((await todos(page, "cierres")).length, 1);
    const q = await queda(); await close(); a.match(q, /900 g/);
  },
};
