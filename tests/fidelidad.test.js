// Fidelidad: producto gratis cuando a un cliente habitual le toca
function datos(lib){
  const rows = lib.seedBase();
  // Lucía lleva 9 visitas: la 10.ª le sale gratis
  rows.push({col:"clientes", id:"lucia", data:{nombre:"Lucía", ultimo:[{id:"batch", name:"Batch", qty:1}], veces:9, t:Date.now()}});
  return rows;
}
const euros = s => s.replace(/ /g, " ").trim();
module.exports = {
  "si se cambia el nombre tras regalar, el total vuelve al precio entero": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib)});
    await page.click('[data-add="batch"]');
    await page.fill("#cust", "Lucía"); await page.waitForTimeout(150);
    await page.click("[data-loyal]"); await page.waitForTimeout(150);
    assert.match(euros(await page.$eval("#cartTotal", e => e.textContent)), /(^| )0,00 €$/);
    // Se habían equivocado de persona: ahora es Pablo, que no tiene nada gratis
    await page.fill("#cust", "Pablo"); await page.waitForTimeout(150);
    assert.equal(euros(await page.$eval("#cartTotal", e => e.textContent)), "2,50 €");
    assert.match(euros(await page.$eval("#cartSum", e => e.textContent)), /2,50 €/);
    assert.deepEqual(errors, []); await close();
  },
};
