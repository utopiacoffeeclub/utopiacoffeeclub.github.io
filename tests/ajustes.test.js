// Ajustes: una sola pantalla con grupos plegables. No puede faltar ningún control y cada uno guarda donde guardaba
const sinErrores = (assert, errors) => assert.deepEqual(errors, [], "errores de JavaScript en la página");
// Los del QR y los de clientes tienen su propio apartado en «Más»
const abrir = (page, id) => page.$eval(id, e => { const v = e.closest("#v-qr") ? "qr" : e.closest("#v-clientes") ? "clientes" : "ajustes"; if (location.hash !== "#" + v){ location.hash = v; dispatchEvent(new HashChangeEvent("hashchange")); } const d = e.closest("details"); if (d && !d.open) d.querySelector("summary").click(); });
const conf = page => page.evaluate(() => window.__rows.get("config|app").data);
const TODOS = [["#webToggle","pedidosWeb"],["#horaToggle","horaRecoger"],["#fidToggle","fidelidad"],["#siempreToggle","loDeSiempre"],["#cupsToggle","vasosCaja"],["#autoToggle","autoListo"],["#miseToggle","miseHoy"],["#notasToggle","notasDestacadas"],["#otrosToggle","otrosDias"],["#recuperarToggle","recuperarDonde"],["#dineroToggle","nuevoDinero"]];
const APARATO = [["#soloToggle","solo"],["#limpiaToggle","limpia"]];
const NUMEROS = [["#franjaMax","franjaMax",7],["#fidCada","fidelidadCada",8],["#jugG","jarraGrande",3],["#jugP","jarraPequena",2]];
const OTROS = ["#bizumIn","#changeRole","#redoSetup","#installBtn2","#forceUpdate","#logoutBtn","#shareClient","#shareShop","#lgTit","#lgNif","#lgDir","#lgMail","#legalForm button","#legalForm a","#irExtras"];
const IDS = [...TODOS, ...APARATO, ...NUMEROS].map(x => x[0]).concat(OTROS);
const abiertos = page => page.$$eval("#v-ajustes details.ajg[open]", l => l.map(d => d.id));

module.exports = {
  "están todos los controles, se llega a ellos con un toque y miden al menos 44 px": async (lib, assert) => {
    for (const role of ["caja","barra"]) for (const width of [360, 820]){
      const {page, errors, close} = await lib.open({hash:"ajustes", role, width});
      for (const id of IDS.filter(x => role !== "barra" || !["#fidToggle","#siempreToggle","#fidCada"].includes(x))){   // en el iPad de la cafetera no salen los clientes
        await abrir(page, id);
        assert.ok(await page.isVisible(id), `${id} no se ve (${role})`);
        const b = await (await page.$(id)).boundingBox();
        assert.ok(b.height >= 43.5 && b.width >= 43.5, `${id} mide ${b.width}×${b.height}`);
      }
      for (const id of ["#roleTxt","#appVer","#shareUrl"]) assert.ok((await page.textContent(id)).trim(), id);
      assert.match(await page.textContent("#v-ajustes"), /Veri\*factu/);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "se sale por la derecha");
      sinErrores(assert, errors); await close();
    }
  },
  // utopia_cache_: la copia de la base, que se guarda 0,4 s después; no es un ajuste del aparato
  "los interruptores de todos guardan en la configuración y no en el aparato": async (lib, assert) => {
    const {page, errors, close} = await lib.open({hash:"ajustes"});
    for (const [id, k] of TODOS){
      await abrir(page, id);
      const antes = await page.getAttribute(id, "aria-pressed"), local = await page.evaluate(() => JSON.stringify(Object.entries({...localStorage}).filter(([k]) => !k.startsWith("utopia_cache_"))));
      await page.click(id); await page.waitForTimeout(120);
      const ahora = await page.getAttribute(id, "aria-pressed");
      assert.notEqual(ahora, antes, id); assert.equal(String((await conf(page))[k]), ahora, id);
      assert.equal(await page.evaluate(() => JSON.stringify(Object.entries({...localStorage}).filter(([k]) => !k.startsWith("utopia_cache_")))), local, id + " no toca lo del aparato");
      await page.click(id); await page.waitForTimeout(120); assert.equal(await page.getAttribute(id, "aria-pressed"), antes, id);
    }
    sinErrores(assert, errors); await close();
  },
  "los de este aparato guardan solo aquí, también con el teclado": async (lib, assert) => {
    const {page, errors, close} = await lib.open({hash:"ajustes"});
    const antes = JSON.stringify(await conf(page));
    for (const [id, k] of APARATO){
      await abrir(page, id); await page.focus(id); await page.keyboard.press("Space"); await page.waitForTimeout(120);
      assert.equal(await page.getAttribute(id, "aria-pressed"), "true"); assert.equal(await page.evaluate(k => localStorage.getItem(k), k), "1");
      assert.equal(await page.$eval(id, e => !!e.closest('[data-ambito="aparato"]')), true);
    }
    assert.equal(JSON.stringify(await conf(page)), antes);
    for (const [id] of TODOS) assert.equal(await page.$eval(id, e => !!e.closest('[data-ambito="aparato"]')), false, id);
    sinErrores(assert, errors); await close();
  },
  "los números, Bizum y los datos legales guardan; un número imposible vuelve al que había": async (lib, assert) => {
    const {page, errors, close} = await lib.open({hash:"ajustes"});
    for (const [id, k, v] of NUMEROS){
      await abrir(page, id); await page.fill(id, String(v)); await page.press(id, "Tab"); await page.waitForTimeout(150);
      assert.equal((await conf(page))[k], v, id);
      await page.fill(id, "99"); await page.press(id, "Tab"); await page.waitForTimeout(150);
      assert.equal((await conf(page))[k], v, id); assert.equal(await page.inputValue(id), String(v), id + " enseña lo guardado");
    }
    await abrir(page, "#lgTit"); await page.fill("#lgTit", "Prueba"); await page.click("#legalForm button"); await page.waitForTimeout(150);
    assert.equal((await conf(page)).legal.titular, "Prueba");
    sinErrores(assert, errors); await close();
  },
  "lo que depende de un interruptor se desactiva al apagarlo": async (lib, assert) => {
    const {page, errors, close} = await lib.open({hash:"ajustes"});
    const off = id => page.$eval(id, e => e.disabled);
    await abrir(page, "#webToggle");
    assert.deepEqual([await off("#horaToggle"), await off("#franjaMax"), await off("#fidCada")], [false, false, false]);
    await page.click("#horaToggle"); await page.waitForTimeout(120); assert.deepEqual([await off("#horaToggle"), await off("#franjaMax")], [false, true]);
    await page.click("#horaToggle"); await page.waitForTimeout(120);
    await page.click("#webToggle"); await page.waitForTimeout(120); assert.deepEqual([await off("#horaToggle"), await off("#franjaMax")], [true, true]);
    await abrir(page, "#fidToggle"); await page.click("#fidToggle"); await page.waitForTimeout(120); assert.equal(await off("#fidCada"), true);
    sinErrores(assert, errors); await close();
  },
  "los enlaces antiguos abren su grupo y el engranaje enseña la lista entera plegada": async (lib, assert) => {
    for (const [hash, grupos] of [["ajustes", []], ["equipo", ["aj-aparato"]]]){
      const {page, errors, close} = await lib.open({hash});
      assert.match(await page.textContent("#sub"), /^Ajustes · /); assert.deepEqual(await abiertos(page), grupos, "#" + hash);
      sinErrores(assert, errors); await close();
    }
    // Un aparato que se quedó en una subpestaña de antes
    const {page, errors, close} = await lib.open({init:[() => { localStorage.setItem("g-ajustes", "equipo"); localStorage.setItem("ajTab", "suministros"); }, null]});
    await page.click('.tabs [data-group="ajustes"]'); await page.waitForTimeout(150);
    assert.deepEqual(await abiertos(page), []); assert.equal(await page.isVisible("#subNav"), true);
    const fin = await page.$$eval("#v-ajustes summary", l => { const v = l.filter(s => s.offsetParent); return v[v.length-1].getBoundingClientRect().bottom; });
    assert.ok(fin <= 780, `la lista entera cabe sin deslizar en el S26 (acaba en ${fin})`);
    await abrir(page, "#jugG"); await page.click('.tabs [data-group="mostrador"]'); await page.waitForTimeout(150);
    await page.click('.tabs [data-group="ajustes"]'); await page.waitForTimeout(150);
    assert.deepEqual(await abiertos(page), [], "al volver, plegado otra vez");
    sinErrores(assert, errors); await close();
  },
  "al abrir el último grupo en una pantalla baja, su contenido queda a la vista": async (lib, assert) => {
    const {page, errors, close} = await lib.open({hash:"ajustes"});
    await page.setViewportSize({width:412, height:700});
    for (const g of ["#aj-cuenta","#aj-datos"]){
      await page.click(g + " > summary"); await page.waitForTimeout(200);
      const [arriba, abajo, cab] = await page.$eval(g, d => { const r = d.getBoundingClientRect(); return [r.top, r.bottom, document.querySelector(".top").getBoundingClientRect().bottom]; });
      assert.ok(arriba >= cab && abajo <= 700, `${g} queda de ${arriba} a ${abajo}`);
    }
    sinErrores(assert, errors); await close();
  },
  "«Extras de las bebidas» lleva a Almacén con los extras a la vista": async (lib, assert) => {
    for (const role of ["caja","barra"]){
      const {page, errors, close} = await lib.open({hash:"ajustes", role, width:820});
      await abrir(page, "#irExtras"); await page.click("#irExtras"); await page.waitForTimeout(400);
      assert.equal(await page.isVisible("#exN"), true);
      sinErrores(assert, errors); await close();
    }
  },
};
