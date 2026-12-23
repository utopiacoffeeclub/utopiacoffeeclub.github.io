// Ajustes → Bizum y clientes: el número de Bizum se puede pegar con el prefijo de España
module.exports = {
  "Bizum · acepta el número con +34 o 0034 y guarda las 9 cifras": async (lib, assert) => {
    const {page, errors, close} = await lib.open({hash:"ajustes"});
    await page.click("#aj-clientes > summary");
    for (const [escrito, guardado] of [["+34 600 123 456", "600123456"], ["0034 611 22 33 44", "611223344"], ["622 33 44 55", "622334455"]]){
      await page.fill("#bizumIn", escrito); await page.dispatchEvent("#bizumIn", "change"); await page.waitForTimeout(250);
      assert.equal(await page.evaluate(() => window.__rows.get("config|app").data.bizum), guardado, `«${escrito}»`);
    }
    // Un número de verdad incompleto sigue sin guardarse
    await page.fill("#bizumIn", "600 12"); await page.dispatchEvent("#bizumIn", "change"); await page.waitForTimeout(250);
    assert.equal(await page.evaluate(() => window.__rows.get("config|app").data.bizum), "622334455");
    assert.deepEqual(errors, []); await close();
  },
};
