// Cafetera: lo que se prepara aparte (avena, descafeinado…) va aparte en los totales y en las jarras
const txt = s => s.replace(/\s+/g, " ").trim();
const datos = (lib, items) => { const rows = lib.seedBase(), n = Date.now(); items.forEach(([id, qty, note, name], i) => { const m = rows.find(r => r.col === "menu" && r.id === id).data;
  rows.push({col:"orders", id:"p"+i, data:{num:i+1, customer:"C"+i, items:[{id, name:m.name, qty, price:2, station:"barra", note}], total:2*qty, pay:"efectivo", status:"nuevo", createdAt:n - 60e3, day:lib.dayKey()}}); }); return rows; };
const tiles = page => page.$$eval("#prodTiles .ptile", l => l.map(x => [...x.children].map(c => c.textContent).join("|")));
module.exports = {
  "los lattes con avena van aparte en la línea de totales": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, [["hot-latte", 2, ""], ["hot-latte", 1, "Leche de avena, Sin azúcar"], ["hot-latte", 1, "Avena"], ["iced-latte", 1, "Descafeinado, leche de avena"], ["hot-latte", 1, "sin avena, alergia"]]), role:"barra", width:820, init:[() => localStorage.setItem("limpia", "1"), null]});
    a.equal(txt(await page.textContent("#barTot")), "3 Hot latte · 2 Hot latte con avena · 1 Iced latte con avena, descafeinado"); a.deepEqual(errors, []); await close();
  },
  "«Ahora toca» cuenta las jarras de avena separadas de las de leche": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, [["hot-latte", 1, ""], ["hot-latte", 1, "Leche de avena"], ["iced-latte", 1, "Descafeinado"]]), role:"barra", width:820});
    const t = await tiles(page); a.ok(t.some(x => /^1\|jarra de leche\|.*1 caliente$/.test(x)), t.join(" / ")); a.ok(t.some(x => /^1\|jarra de avena\|.*1 caliente$/.test(x)), t.join(" / ")); a.ok(t.some(x => /^3\|espressos\|.*1 descafeinado$/.test(x)), t.join(" / "));
    a.deepEqual(errors, []); await close();
  },
  "dos con leche y dos con avena: una jarra grande de cada, y el consejo lo dice": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, [["hot-latte", 2, ""], ["hot-latte", 2, "Avena"]]), role:"barra", width:820});
    const c = await page.textContent("#prodTips"); a.match(c, /Leche: grande \(2\)\./); a.match(c, /Avena: grande \(2\)\./); a.deepEqual(errors, []); await close();
  },
};
