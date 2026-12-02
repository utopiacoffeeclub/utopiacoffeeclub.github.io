// Los pedidos de ejemplo tienen que llevar el día de Madrid, como la app (dayKey).
// Entre las 00:00 y la 01:00 (02:00 en verano) el día en UTC todavía es «ayer».
module.exports = {
  "a las 00:30 de Madrid los pedidos de ejemplo son de hoy, no de ayer": async (lib, assert) => {
    const t = Date.parse("2026-12-05T23:30:00Z"); // domingo 6/12 a las 00:30 en Madrid
    const [o] = lib.orders(lib.seedBase(), 1, {now:t});
    assert.equal(o.data.day, "2026-12-06");
    assert.equal(lib.dayKey(t), "2026-12-06");
  },
  "en verano (UTC+2) a la 01:30 también es hoy": async (lib, assert) => {
    assert.equal(lib.dayKey(Date.parse("2026-07-04T23:30:00Z")), "2026-07-05");
  },
  "el navegador de las pruebas va con la hora de Madrid y coincide con lib.dayKey": async (lib, assert) => {
    const {page, errors, close} = await lib.open();
    const r = await page.evaluate(() => ({tz:Intl.DateTimeFormat().resolvedOptions().timeZone, hoy:(d => d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"))(new Date())}));
    await close();
    assert.equal(r.tz, "Europe/Madrid");
    assert.equal(r.hoy, lib.dayKey());
    assert.deepEqual(errors, []);
  },
};
