// Página de clientes: los botones pequeños se pueden tocar bien con el dedo (mínimo 44 px de alto)
const {abrir} = require("./pedir");
module.exports = {
  "a 360 px los botones pequeños miden al menos 44 px de alto": async (lib, assert) => {
    const {page, errors, close} = await abrir(lib, {width:360});
    await page.click('[data-inc="latte"]');
    const alto = async s => page.$$eval(s, l => l.map(e => Math.round(e.getBoundingClientRect().height)));
    for (const s of ['[data-note="latte"]', "#wipe", ".tabs button"]){
      const hs = await alto(s); assert.ok(hs.length && hs.every(h => h >= 44), `${s} mide ${hs}`);
    }
    await page.click("#tabShop"); await page.waitForTimeout(200);
    for (const s of ["#shopCats button"]){ const hs = await alto(s); assert.ok(hs.length && hs.every(h => h >= 44), `${s} mide ${hs}`); }
    await page.click('[data-prod="1"]');
    for (const s of ["#pClose", ".psheet [data-f]", ".psheet [data-m]"]){ const hs = await alto(s); assert.ok(hs.length && hs.every(h => h >= 44), `${s} mide ${hs}`); }
    assert.deepEqual(errors, []); await close();
  },
};
