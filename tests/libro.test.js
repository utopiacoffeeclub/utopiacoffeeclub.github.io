// Dinero y Almacén en papel: el número importante primero, importes en la misma columna y nada se sale
const abierta = [{col:"turno", id:"actual", data:{open:true, openedAt:Date.now() - 36e5, fondo:150, movs:[]}}];
const cierre = n => ({col:"cierres", id:"c" + n, data:{openedAt:Date.now() - n*864e5 - 2e7, closedAt:Date.now() - n*864e5, pedidos:3, ventas:12.5, fondo:150, esperado:162.5, contado:162.5, diferencia:0, productos:{}, horas:{}}});
const deuda = (id, concepto, importe) => ({col:"deudas", id, data:{nombre:"María Fernanda", concepto, importe, t:Date.now() - 864e5, pagado:false}});
module.exports = {
  "Caja, Saldos y Gastos: el número importante arriba y los demás alineados a la derecha": async (lib, a) => {
    for (const width of [360, 412]){
      const rows = lib.seedBase(); rows.push(...abierta, cierre(2), ...lib.orders(rows, 6)); rows.find(r => r.col === "config").data.dinero = {inicio:Date.now() - 864e6, banco:320};
      const {page, errors, close} = await lib.open({rows, width});
      for (const [hash, caja] of [["caja","#cajaHoy .libro"],["saldos","#salKpis"],["gastos","#profitKpis"],["datos","#statKpis"]]){
        await page.evaluate(h => { location.hash = h; }, hash); await page.waitForTimeout(250);
        const m = await page.$eval(caja, c => { const k = [...c.querySelectorAll(".kpi")].map(e => ({key:e.classList.contains("key"), y:e.getBoundingClientRect().top, der:Math.round(e.querySelector("b").getBoundingClientRect().right), fs:parseFloat(getComputedStyle(e.querySelector("b")).fontSize)})); return k.sort((x,y) => x.y - y.y); });
        a.ok(m[0].key && m[0].fs > m[1].fs, `${hash}: el importante va primero`); a.equal(new Set(m.slice(1).map(x => x.der)).size, 1, hash + ": importes en la misma columna");
        a.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), hash + " se sale");
      }
      a.deepEqual(errors, []); await close();
    }
  },
  "con la caja cerrada, «Abrir caja» cabe entera en el móvil": async (lib, a) => {
    for (const width of [360, 412]){
      const rows = lib.seedBase(); rows.push(cierre(2)); rows.find(r => r.col === "config").data.nuevoDinero = false;
      const {page, errors, close} = await lib.open({rows, width, hash:"caja"});
      const r = await page.$eval("#openBtn", b => b.getBoundingClientRect().right); a.ok(r <= width - 16, `«Abrir caja» llega a ${r} de ${width}`); a.deepEqual(errors, []); await close();
    }
  },
  "deudas: los botones de cobrar van siempre juntos debajo, con 44 px": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:[...lib.seedBase(), ...abierta, deuda("d1", "Cookies", 12), deuda("d2", "2× Batch", 7.4)], hash:"caja"});
    await page.$eval("#f-deudas", d => { d.open = true; });
    const m = await page.$$eval(".dline", l => l.map(d => [...d.querySelectorAll(".btn")].map(b => { const r = b.getBoundingClientRect(); return {y:Math.round(r.top), h:r.height}; })));
    m.forEach(b => { a.equal(new Set(b.map(x => x.y)).size, 1, "en el mismo renglón"); b.forEach(x => a.ok(x.h >= 44)); }); a.deepEqual(errors, []); await close();
  },
};
