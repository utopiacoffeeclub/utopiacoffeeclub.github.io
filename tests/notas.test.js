// Cafetera: la nota de cada bebida se ve destacada (chip granate, letra normal y grande);
// se apaga en Ajustes → Equipo y entonces se ve como antes. El Mostrador no cambia.
function datos(lib, conf, notas = ["Avena, sin hielo", "Extra shot"]){
  const rows = lib.seedBase(), m = rows.find(r => r.col === "menu" && r.id === "hot-latte");
  if (conf) rows.forEach(r => { if (r.col === "config") r.data = {...r.data, ...conf}; });
  rows.push({col:"orders", id:"n1", data:{num:1, customer:"Belén", items:notas.map(note => ({id:m.id, name:m.data.name, qty:1, price:m.data.price, station:"barra", note})),
    total:m.data.price*notas.length, status:"nuevo", pay:"efectivo", createdAt:Date.now() - 60e3, day:lib.dayKey()}});
  return rows;
}
const notasBarra = page => page.$$eval("#barGrid .bitem .t > span:nth-child(2)", es => es.map(e => {
  const cs = getComputedStyle(e);
  return {cls:e.className, txt:e.textContent, html:e.innerHTML, italic:cs.fontStyle === "italic", fs:parseFloat(cs.fontSize),
    claves:[...e.querySelectorAll("b")].map(b => b.textContent)};
}));
module.exports = {
  "por defecto la nota sale destacada en la Cafetera, con las palabras clave marcadas": async (lib, assert) => {
    const {page, errors, close} = await lib.open({role:"barra", width:820, rows:datos(lib), hash:"barra"});
    const n = await notasBarra(page);
    assert.equal(n.length, 2);
    assert.equal(n[0].cls, "bnote"); assert.equal(n[0].txt, "Avena, sin hielo");
    assert.equal(n[0].italic, false); assert.ok(n[0].fs >= 15, `letra de ${n[0].fs} px`);
    assert.deepEqual(n[0].claves, ["Avena", "sin hielo"]);
    assert.deepEqual(n[1].claves, ["Extra shot"]);
    assert.deepEqual(errors, []); await close();
  },
  "las palabras clave se reconocen sin tildes ni mayúsculas y lo demás no se marca": async (lib, assert) => {
    const {page, errors, close} = await lib.open({role:"barra", width:820, rows:datos(lib, null, ["DESCAFEINADO y sin azúcar, para Ana", "Gratis por fidelidad"]), hash:"barra"});
    const n = await notasBarra(page);
    assert.deepEqual(n[0].claves, ["DESCAFEINADO", "sin azúcar"]);
    assert.equal(n[0].txt, "DESCAFEINADO y sin azúcar, para Ana");
    assert.deepEqual(n[1].claves, []); assert.equal(n[1].cls, "bnote");
    assert.deepEqual(errors, []); await close();
  },
  "una nota con <b> o comillas se escapa bien": async (lib, assert) => {
    const nota = `<b>ojo</b> "sin hielo" & 'avena'`;
    const {page, errors, close} = await lib.open({role:"barra", width:820, rows:datos(lib, null, [nota]), hash:"barra"});
    const n = await notasBarra(page);
    assert.equal(n[0].txt, nota);
    assert.deepEqual(n[0].claves, ["sin hielo", "avena"]);
    assert.ok(!n[0].html.includes("<b>ojo"), n[0].html);
    assert.deepEqual(errors, []); await close();
  },
  "con el interruptor apagado la nota se ve como antes": async (lib, assert) => {
    const {page, errors, close} = await lib.open({role:"barra", width:820, rows:datos(lib, {notasDestacadas:false}), hash:"barra"});
    const n = await notasBarra(page);
    assert.equal(n[0].cls, "note"); assert.equal(n[0].html, "Avena, sin hielo"); assert.equal(n[0].italic, true);
    assert.deepEqual(errors, []); await close();
  },
  "el interruptor de Ajustes → Cafetera está encendido y al tocarlo se apaga": async (lib, assert) => {
    const {page, errors, close} = await lib.open({role:"barra", width:820, rows:datos(lib), hash:"equipo"});
    const t = await page.$eval("#notasToggle", b => [b.getAttribute("aria-pressed"), b.querySelector("b").textContent.trim()]);
    assert.deepEqual(t, ["true", "Notas destacadas"]);
    await page.$$eval("details.ajg", l => l.forEach(d => { d.open = true; }));
    await page.click("#notasToggle"); await page.waitForTimeout(300);
    assert.equal(await page.$eval("#notasToggle", b => b.getAttribute("aria-pressed")), "false");
    await page.evaluate(() => location.hash = "barra"); await page.waitForTimeout(200);
    assert.equal((await notasBarra(page))[0].cls, "note");
    assert.deepEqual(errors, []); await close();
  },
  "el Mostrador sigue igual: nota en cursiva pequeña": async (lib, assert) => {
    const {page, errors, close} = await lib.open({rows:datos(lib)});
    await page.click('#modeBar [data-mode="entregar"]'); await page.waitForTimeout(200);
    const notas = await page.$$eval("#pendList .iname .note", es => es.map(e => [e.outerHTML, getComputedStyle(e).fontStyle]));
    assert.deepEqual(notas, [['<span class="note">· Avena, sin hielo</span>', "italic"], ['<span class="note">· Extra shot</span>', "italic"]]);
    assert.equal(await page.$$eval(".bnote", es => es.length), 0);
    assert.deepEqual(errors, []); await close();
  },
};
