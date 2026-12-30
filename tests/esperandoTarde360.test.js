// Mostrador → «Esperando a la cafetera» en móviles estrechos: «· N tarde» va en la línea del título, no suelto debajo
function datos(lib, n){
  const rows = lib.seedBase().filter(r => r.col !== "orders"), m = rows.find(r => r.col === "menu" && r.id === "hot-latte");
  for (let i = 0; i < n; i++) rows.push({col:"orders", id:"e"+i, data:{num:i+1, customer:"Cliente"+i, items:[{id:m.id, name:m.data.name, qty:1, price:m.data.price, station:"barra"}],
    total:m.data.price, status:"nuevo", pay:"efectivo", createdAt:Date.now() - (9 + i)*60e3, day:lib.dayKey()}});
  return rows;
}
const linea = page => page.evaluate(() => { const t = s => document.querySelector(s).getBoundingClientRect(); const h = t(".sec-h:has(#pendLate) h2"), c = t("#pendCount"), l = t("#pendLate");
  return {h2:Math.round(h.top + h.height/2), cuenta:Math.round(c.top + c.height/2), tarde:Math.round(l.top + l.height/2), txt:document.querySelector("#pendLate").textContent}; });
const prueba = width => async (lib, assert) => {
  const {page, errors, close} = await lib.open({rows:datos(lib, 12), width});
  await page.click('#modeBar [data-mode="entregar"]'); await page.waitForTimeout(300);
  const r = await linea(page);
  assert.equal(r.txt, "· 12 tarde");
  assert.ok(Math.abs(r.tarde - r.h2) <= 4 && Math.abs(r.cuenta - r.h2) <= 4, `a ${width} px el número y «tarde» van en la línea del título (${JSON.stringify(r)})`);
  if (width === 360) await page.screenshot({path:"capturas/esperando-tarde-360.png", clip:{x:0, y:await page.$eval(".sec-h:has(#pendLate)", e => e.getBoundingClientRect().top + scrollY - 10), width:360, height:160}});
  assert.deepEqual(errors, []); await close();
};
module.exports = {
  "a 360 px, «· 12 tarde» cabe en la línea del título": prueba(360),
  "a 384 px (S26), «· 12 tarde» cabe en la línea del título": prueba(384),
};
