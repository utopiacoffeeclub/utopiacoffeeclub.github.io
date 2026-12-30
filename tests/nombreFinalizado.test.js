// Pedidos finalizados: cambiar el nombre sin tocar nada más del pedido
const n = Date.now();
const ped = (id, d) => ({col:"orders", id, data:{num:1, customer:"Ireme", items:[{id:"hot-latte", name:"Latte", qty:2, price:2.2, station:"barra", group:"Cafés", note:""}], total:4.4, pay:"efectivo", metodo:"efectivo", received:4.4, change:0, status:"entregado", createdAt:n - 6e4, deliveredAt:n - 3e4, entregados:[], ...d}});
const rows = lib => { const r = lib.seedBase().filter(x => x.col !== "orders" && x.col !== "turno"); r.push({col:"turno", id:"actual", data:{open:true, openedAt:n - 36e5, fondo:150, movs:[]}}, ped("o1", {day:lib.dayKey()}), ped("o2", {num:2, customer:"Miguelito", pay:"pendiente", metodo:"pendiente", total:2.2, received:0, day:lib.dayKey()})); return r; };
const abre = async (page, id) => { await page.click('#modeBar [data-mode="entregar"]'); await page.click("#doneSum"); await page.click(`[data-fin="${id}"] .pname`); };
const dato = (page, id) => page.evaluate(id => window.__rows.get("orders|" + id).data, id);
module.exports = {
  "«Cambiar el nombre» guarda solo el nombre": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:rows(lib)}); await abre(page, "o1"); const antes = await dato(page, "o1");
    await page.click('[data-nomfin="o1"]'); a.equal(await page.inputValue("#finNom"), "Ireme"); a.equal(await page.evaluate(() => document.activeElement.id), "finNom"); await page.fill("#finNom", "  Irene "); await page.screenshot({path:"capturas/nombre-finalizado.png"});
    await page.click("#finNomOk"); await page.waitForTimeout(300);
    a.deepEqual(await dato(page, "o1"), {...antes, customer:"Irene"}); a.match(await page.textContent('[data-fin="o1"] .pname'), /Irene/); a.equal(await page.$("#finNom"), null); a.ok(await page.$('[data-nomfin="o1"]')); a.deepEqual(errors, []); await close();
  },
  "sin cobrar: la deuda pasa al nombre nuevo": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:rows(lib)}); await abre(page, "o2"); await page.click('[data-nomfin="o2"]'); await page.fill("#finNom", "Miguel"); await page.press("#finNom", "Enter"); await page.waitForTimeout(300);
    const o = await dato(page, "o2"); a.deepEqual([o.customer, o.pay], ["Miguel", "pendiente"]); a.equal(await page.evaluate(() => document.body.innerHTML.includes("Miguelito")), false); a.deepEqual(errors, []); await close();
  },
  "vacío no se guarda, cancelar lo deja igual y un pedido nuevo no borra lo escrito": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:rows(lib)}); await abre(page, "o1"); await page.click('[data-nomfin="o1"]'); await page.fill("#finNom", "  "); await page.click("#finNomOk"); await page.waitForTimeout(200); a.equal((await dato(page, "o1")).customer, "Ireme"); a.ok(await page.$("#finNom"));
    await page.fill("#finNom", "Ire"); await page.click("#finNom"); a.ok(await page.$("#finNom"), "tocar la casilla no cierra el pedido");
    await page.evaluate(r => window.supabase.createClient().from("docs").upsert(r).then(() => {}), ped("o3", {num:3, customer:"Leo", day:lib.dayKey()})); await page.waitForTimeout(400); a.ok(await page.$('[data-fin="o3"]')); a.equal(await page.inputValue("#finNom"), "Ire"); a.equal(await page.evaluate(() => document.activeElement.id), "finNom");
    await page.click("#finNomNo"); await page.waitForTimeout(200); a.equal((await dato(page, "o1")).customer, "Ireme"); a.equal(await page.$("#finNom"), null); a.deepEqual(errors, []); await close();
  },
};
