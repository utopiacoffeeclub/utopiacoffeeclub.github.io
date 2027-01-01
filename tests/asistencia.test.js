// Gente del box: cada día por separado, las clases a la misma hora juntas y los días sueltos que se abrió (festivos) también
const fs = require("fs"), path = require("path"), D = 864e5;
const k = d => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,"0")}-${String(x.getDate()).padStart(2,"0")}`; };
const ult = (dow, atras = 0) => { const d = new Date(); d.setHours(12,0,0,0); d.setDate(d.getDate() - 1); while (d.getDay() !== dow) d.setDate(d.getDate() - 1); d.setDate(d.getDate() - atras*7); return d; };
const cierre = (id, d, mins) => ({col:"cierres", id, data:{openedAt:new Date(d).setHours(9,30), closedAt:new Date(d).setHours(13,30), fondo:150, contado:150, aCasa:0, ventas:mins.length*2.5, pedidos:mins.length, ventasBizum:0, ventasDebe:0, movs:[], horas:{}, productos:{}, mins}});
const asis = (d, l) => ({col:"asistencia", id:k(d), data:{sesiones:l.map(([hora, clase, n]) => ({hora, clase, n})), total:l.reduce((a, x) => a + x[2], 0), t:1}});
const txt = async (page, s) => (await page.textContent(s)).replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
const wb = dias => Buffer.from(JSON.stringify({v:1, d:dias})).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
module.exports = {
  "cada día sale en su línea, y la tabla de clases da la media, no la suma de varias semanas": async (lib, a) => {
    const s1 = ult(6), s2 = ult(6, 1), rows = lib.seedBase().concat(asis(s1, [["10:00","Team wod",30],["10:00","Open Box",3]]), asis(s2, [["10:00","Team wod",20]]), cierre("c1", s1, [[660,250,"ana"],[665,250,"leo"],[670,250,"eva"]]), cierre("c2", s2, [[660,250,"ana"]]));
    const {page, errors, close} = await lib.open({rows, hash:"clientes"}); await page.evaluate(() => { document.querySelector("#f-box").open = true; }); await page.waitForTimeout(200);
    const l = (await page.$$eval("#boxDias [data-boxdia]", e => e.map(x => x.textContent.replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim()))); a.equal(l.length, 2); a.match(l[0], /33 personas.*3 pedidos/); a.match(l[1], /20 personas.*1 pedido/); a.ok(l[0].includes(String(s1.getDate())) && l[1].includes(String(s2.getDate())));
    const t = await page.$$eval("#boxTable tbody tr", r => r.map(x => [...x.cells].map(c => c.textContent.trim()))); a.equal(t.length, 1, "a las 10:00 hay un solo grupo"); a.match(t[0][0], /10:00/); a.equal(t[0][1], "27", "media de 33 y 20"); a.equal(t[0][2], "2", "pedidos de media");
    await page.click("#boxDias [data-boxdia]:nth-child(2)"); a.equal(await page.inputValue("#boxDay"), k(s2)); a.equal(await page.inputValue("#bx-n-0"), "20"); await page.$eval("#f-box", e => e.scrollIntoView()); await page.screenshot({path:"capturas/asistencia.png", fullPage:true});
    a.deepEqual(errors, []); await close();
  },
  "el formulario se abre en el último día que abristeis, no en hoy si está cerrado, y carga lo ya apuntado": async (lib, a) => {
    const s1 = ult(0), {page, errors, close} = await lib.open({rows:lib.seedBase().concat(asis(s1, [["10:00","DEKA",14]])), hash:"clientes"}); await page.waitForTimeout(200);
    const h = new Date(), fin = [0, 6].includes(h.getDay()); a.equal(await page.inputValue("#boxDay"), fin ? k(h) : k(ult(0) > ult(6) ? ult(0) : ult(6)));
    if (!fin && ult(0) > ult(6)) a.equal(await page.inputValue("#bx-n-0"), "14"); a.deepEqual(errors, []); await close();
  },
  "de WodBuster: un festivo con ventas se ofrece, un día de diario cerrado no, y cada uno se guarda en su fecha": async (lib, a) => {
    const s = ult(6), jue = ult(4), mar = ult(2); const rows = lib.seedBase().concat(cierre("c1", jue, [[690,250,"ana"]]));
    const {page, errors, close} = await lib.open({rows, hash:"clientes", init:[x => { sessionStorage.setItem("wbImport", x); }, wb([[k(mar), [["18:00","WOD",12]]], [k(jue), [["10:30","WOD",50]]], [k(s), [["10:00","Team wod",30],["11:00","Open Box",5]]]])]}); await page.waitForTimeout(200);
    a.equal((await page.$$("[data-wbday]")).length, 2); a.doesNotMatch(await txt(page, "#wbBox"), /18:00/); await page.click("#wbOk"); await page.waitForTimeout(300);
    const g = await page.evaluate(() => Object.fromEntries([...window.__rows.values()].filter(r => r.col === "asistencia").map(r => [r.id, r.data.total]))); a.deepEqual(g, {[k(jue)]:50, [k(s)]:35}); a.deepEqual(errors, []); await close();
  },
  "el marcador lee los 15 días, no solo sábados y domingos": (lib, a) => { const s = fs.readFileSync(path.join(__dirname, "../wb.js"), "utf8"); a.ok(!/getDay\(\) === 6/.test(s)); },
};
