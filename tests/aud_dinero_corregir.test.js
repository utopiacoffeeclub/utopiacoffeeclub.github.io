const {H, datos, cierre, turno, sal, todos, dos, abre} = require("./aud_dinero_base");
const T = Date.now() - 30*H;
const C = cierre("c1", T, T + 5*H, {contado:190, esperado:190, aCasa:40, queda:{"50":1, "20":5}, desglose:{"50":1, "20":7}});
const EX = cierre("c1", T, T + 5*H, {contado:350, esperado:350, aCasa:200, queda:{}, desglose:{}, express:true});
module.exports = {
  "pasar a casa la última pieza de un tipo no duplica dinero": async (lib, a) => {
    const {page, errors, close} = await lib.open({rows:datos(lib, [C]), hash:"caja"});
    a.deepEqual(await sal(page), {cajon:15000, casa:24000, banco:100000, total:139000});
    await abre(page, "c1"); await page.click("#corPiezas summary");
    await page.click('#corReparto [data-col="cajon"] [data-pz="5000"]'); await dos(page, "#corGuardar");
    a.deepEqual(errors, []);
    a.deepEqual(await sal(page), {cajon:10000, casa:29000, banco:100000, total:139000}); await close();
  },
  "recontar quitando del todo un tipo de billete: las piezas guardadas suman lo contado": async (lib, a) => {
    const c = cierre("c1", T, T + 5*H, {contado:200, aCasa:50, queda:{"10":15}, desglose:{"10":15, "50":1}});
    const {page, close} = await lib.open({rows:datos(lib, [c]), hash:"caja"});
    await abre(page, "c1"); await page.click("#corPiezas summary");
    await page.fill("#cor-pz-0", ""); await dos(page, "#corGuardar");
    const d = (await todos(page, "cierres"))[0]; await close();
    a.equal(d.contado, 150);
    a.equal(Object.entries(d.desglose).reduce((s,[k,n]) => s + k*n, 0), 150);
  },
  "cierre con «Solo el total»: recontar por piezas y repartir no hace desaparecer dinero": async (lib, a) => {
    const {page, close} = await lib.open({rows:datos(lib, [EX]), hash:"caja"});
    a.equal((await sal(page)).total, 155000);
    await abre(page, "c1"); if (!await page.$("#corPiezas")){ await close(); return; }   // sin piezas que repartir, no hay fallo
    await page.click("#corPiezas summary"); await page.fill("#cor-pz-0", "7");
    for (let i = 0; i < 3; i++) await page.click('#corReparto [data-col="casa"] [data-pz="5000"]');
    await dos(page, "#corGuardar");
    const s = await sal(page); await close();
    a.deepEqual(s, {cajon:15000, casa:40000, banco:100000, total:155000});
  },
  "tras «Solo el total», Saldos no dice que el cajón está vacío de piezas ni que los 150 € se trajeron de casa": async (lib, a) => {
    const {page, close} = await lib.open({rows:datos(lib, [EX]), hash:"saldos"});
    const t = (await page.textContent('[data-sal="cajon"]')).replace(/\s+/g, " "); await close();
    a.doesNotMatch(t, /traídos de casa|faltan/);
  },
  "corregir el reparto del último cierre con la caja ya abierta no duplica dinero (o avisa)": async (lib, a) => {
    const c = cierre("c1", T, T + 5*H, {contado:190, aCasa:40, queda:{"10":5, "20":5}, desglose:{"10":5, "20":7}});
    const {page, close} = await lib.open({rows:datos(lib, [c, turno(Date.now() - H)]), hash:"caja"});
    const antes = await sal(page); await abre(page, "c1");
    const aviso = /empezó con lo que había/.test(await page.innerText("#corEditor"));
    await page.click("#corPiezas summary"); await page.click('#corReparto [data-col="cajon"] [data-pz="2000"]'); await dos(page, "#corGuardar");
    const s = await sal(page); await close();
    a.ok(aviso || s.total === antes.total, `sin aviso y total ${antes.total} → ${s.total}`);
  },
};
