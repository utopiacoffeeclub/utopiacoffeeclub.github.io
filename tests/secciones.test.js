// Mostrador: secciones Matcha, Chai, Café y Bebidas calientes; las frías van dentro de la suya, en azul
const it = (id, name, group, receta, d = {}) => ({col:"menu", id, data:{name, group, price:2.5, order:50, station:"barra", disponible:true, especial:false, receta, ...d}});
const carta = [
  it("latte", "Latte", "Cafés", {cafe:9, leche:220, "vaso-caliente":1}, {conHielo:false}), it("espresso", "Espresso", "Cafés", {cafe:18, "vaso-frio":0, "vaso-caliente":1}), it("batch", "Batch", "Cafés", {cafe:15, "vaso-caliente":1}),
  it("americano", "Americano", "Cafés", {cafe:18, "vaso-caliente":1}), it("doble", "Cafe doble", "Cafés", {cafe:18, leche:300}), it("ilatte", "Iced latte", "Bebidas frías", {cafe:9, leche:200, "vaso-frio":1}, {conHielo:true, order:1}),
  it("choco", "Choco", "Bebidas calientes", {leche:180, chocolate:25, "vaso-caliente":1}), it("ichoco", "Iced choco", "Bebidas frías", {coco:180, chocolate:25, "vaso-frio":1, "vaso-caliente":0}, {order:1}), it("te", "Té verde", "Cafés", {"vaso-caliente":1}),
  it("chai", "Chai latte", "Bebidas calientes", {cafe:0, leche:180, "vaso-frio":0, "vaso-caliente":1}), it("dirty", "Dirty chai", "Bebidas calientes", {cafe:9, leche:180, "vaso-caliente":1}), it("ichai", "Iced chai latte", "Bebidas frías", {leche:200, "vaso-frio":1, "vaso-caliente":0}, {order:1}),
  it("matcha", "Matcha latte", "Matcha", {matcha:2, coco:250, "vaso-caliente":1}, {conHielo:false}), it("imatcha", "Iced matcha coco", "Bebidas frías", {matcha:2, coco:250, "vaso-frio":1}, {conHielo:true, order:1}),
  it("mocca", "Moccacino", "Bebidas calientes", {cafe:9, chocolate:10, "vaso-caliente":1}, {especial:true}), it("cookie", "Cookie", "Repostería", {}),
];
const secciones = page => page.evaluate(() => Object.fromEntries([...document.querySelectorAll("#menuGrid .group-h")].map(h => [h.textContent, [...h.nextElementSibling.querySelectorAll("[data-add]")].map(b => b.dataset.add)])));
module.exports = {
  "cada bebida en su sección, sin «Bebidas frías», y las frías al final de la suya y en azul": async (lib, a) => {
    const rows = lib.seedBase().filter(r => r.col !== "menu").concat(carta), {page, errors, close} = await lib.open({rows, width:1180, height:820});
    const s = await secciones(page), orden = l => l.slice().sort();
    a.deepEqual(orden(Object.keys(s)), orden(["Edición limitada", "Matcha", "Chai", "Café", "Bebidas calientes", "Repostería"]));
    a.deepEqual(orden(s["Café"]), orden(["latte", "espresso", "batch", "americano", "doble", "ilatte"])); a.deepEqual(orden(s.Chai), orden(["chai", "dirty", "ichai"]));
    a.deepEqual(orden(s.Matcha), orden(["matcha", "imatcha"])); a.deepEqual(orden(s["Bebidas calientes"]), orden(["choco", "te", "ichoco"])); a.deepEqual(s["Edición limitada"], ["mocca"]);
    for (const [k, f] of [["Café", "ilatte"], ["Chai", "ichai"], ["Matcha", "imatcha"], ["Bebidas calientes", "ichoco"]]) a.equal(s[k].at(-1), f);
    const clase = id => page.evaluate(id => document.querySelector(`[data-add="${id}"]`).classList.contains("fr"), id);
    for (const id of ["ilatte", "ichai", "ichoco"]) a.equal(await clase(id), true, id); for (const id of ["latte", "chai", "choco"]) a.equal(await clase(id), false, id);
    await page.screenshot({path:"capturas/secciones-ipad.png"}); await page.setViewportSize({width:412, height:900}); await page.screenshot({path:"capturas/secciones-movil.png"});
    a.deepEqual(errors, []); await close();
  },
};
