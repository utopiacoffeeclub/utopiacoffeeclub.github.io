// Los dos aparatos apuntan en la caja en el mismo instante: no se pierde ninguno
const {base} = require("./dos"), H = 36e5;
const propina = p => p.evaluate(() => document.querySelector("#tipQuick [data-tip]").click());
module.exports = {
  "dos propinas a la vez, una en cada aparato: quedan las dos, y lo quitado no vuelve": async (lib, a) => {
    const n = Date.now(), filas = lib.seedBase(); filas.push({col:"turno", id:"actual", data:{open:true, openedAt:n - H, fondo:150, movs:[]}});
    const B = base(filas, 120), M = await B.abrir(lib, {hash:"caja"}), L = await B.abrir(lib, {role:"ambos", width:820, hash:"caja"});
    await Promise.all([propina(M.page), propina(L.page)]); await M.page.waitForTimeout(5000);
    a.equal((B.dato("turno|actual").propinas || []).length, 2);
    await M.page.evaluate(() => { let e = document.querySelector("#movBtn"); while (e){ if (e.tagName === "DETAILS") e.open = true; e = e.parentElement; } }); await M.page.fill("#movAmt", "3"); if (await M.page.isVisible("#movGasto")) await M.page.uncheck("#movGasto"); await M.page.click("#movBtn"); await M.page.waitForTimeout(500);
    await M.page.click("#movList [data-delmov]"); await M.page.click("#movList [data-delmov]"); await M.page.waitForTimeout(4000);
    a.equal(B.dato("turno|actual").movs.length, 0); a.equal(B.dato("turno|actual").propinas.length, 2); a.deepEqual([...M.errors, ...L.errors], []); await M.close(); await L.close();
  },
};
