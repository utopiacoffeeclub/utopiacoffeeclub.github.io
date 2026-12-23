// iPad de la cafetera: las bebidas y las notas se leen de lejos y nada se sale de su tarjeta
module.exports = {
  "en el iPad, bebida y nota en grande, botones de 60 px o más y sin desbordar": async (lib, a) => {
    for (const width of [820, 1180]){
      const rows = lib.seedBase(); rows.push({col:"orders", id:"a", data:{num:1, customer:"Maximiliano Bartolomé", items:[{id:"iced-latte-tiramisu", name:"Iced latte tiramisú", qty:12, price:2, station:"barra", note:"Leche de avena, Descafeinado, supercalifragilisticoespialidoso"}], total:24, pay:"efectivo", status:"nuevo", createdAt:Date.now() - 60e3, recoger:Date.now() + 40*60e3, day:lib.dayKey()}});
      const {page, errors, close} = await lib.open({rows, role:"barra", width});
      const px = s => page.$eval("#barGrid " + s, e => parseFloat(getComputedStyle(e).fontSize)); a.ok(await px(".bitem") >= 22, "bebida"); a.ok(await px(".bnote") >= 20, "nota");
      for (const s of [".bitem", ".btn.go"]) a.ok((await (await page.$("#barGrid " + s)).boundingBox()).height >= 60, s);
      a.deepEqual(await page.$eval("#barGrid .btk", e => [e, ...e.querySelectorAll("*")].filter(x => x.scrollWidth > x.clientWidth + 1 && getComputedStyle(x).display !== "inline").map(x => x.className + " " + x.scrollWidth + ">" + x.clientWidth)), [], "algo se sale a " + width);
      a.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true); a.deepEqual(errors, []); await close();
    }
  },
};
