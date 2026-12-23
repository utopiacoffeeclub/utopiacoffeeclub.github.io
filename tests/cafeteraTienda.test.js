// Tienda en el iPad: la nota del cliente se ve y todos los botones se aciertan con el dedo
module.exports = {
  "la nota del pedido sale destacada y ningún botón baja de 44 px": async (lib, a) => {
    const rows = lib.seedBase(); rows.push({col:"tienda_pedidos", id:"t", data:{num:7, cliente:"Silvia", email:"s@x.es", nota:"Es un regalo", items:[{nombre:"Kenia", cat:"cafe", pid:1, vid:2, f:"250g", m:"Fina", qty:1, price:13}], total:13, status:"nuevo", pagado:false, createdAt:Date.now() - 36e5}}, {col:"tienda_pedidos", id:"u", data:{num:8, cliente:"Leo", email:"l@x.es", items:[], total:5, status:"preparado", pagado:true, pago:"bizum", createdAt:Date.now() - 36e5}});
    const {page, errors, close} = await lib.open({rows, role:"barra", width:820, hash:"tienda"});
    const n = await page.$eval("#tNew .nota", e => { const c = getComputedStyle(e); return [parseFloat(c.fontSize) >= 17, c.fontStyle, Number(c.fontWeight) >= 600]; }); a.deepEqual(n, [true, "normal", true]);
    a.deepEqual(await page.$$eval("#tNew button, #tReady button", l => l.filter(b => b.offsetParent && b.offsetHeight < 44).map(b => b.textContent)), []); a.deepEqual(errors, []); await close();
  },
};
