// Datos abundantes y nombres largos para la auditoría de uso (no es una prueba)
const LARGO = "María del Carmen Fernández-Villaverde G.";
function datos(lib, {abierta = true} = {}){
  const rows = lib.seedBase(), H = 3600e3, D = 24*H, now = Date.now();
  const cfg = rows.find(r => r.col === "config"); Object.assign(cfg.data, {cajaFuerte:{saldo:1240.5, desde:now - 40*D}, dinero:{inicio:now - 40*D, banco:3250.75}});
  const os = lib.orders(rows, 24, {names:[LARGO, "Pablo", "Bartolomé Sáez de Urturi", "Martha", "Cristian (CrossFit 18:00)", "Ana", "Sergio", "Nuria"], pend:i => i % 3 === 0});
  const menu = rows.filter(r => r.col === "menu");
  os.forEach((o, i) => { if (i % 4 === 0) menu.slice(0, 5).forEach((m, j) => o.data.items.push({id:m.id, name:m.data.name, qty:1 + j % 2, price:m.data.price, station:m.data.station || "barra", note: j % 2 ? "Con leche de avena, muy caliente y sin azúcar por favor" : ""}));
    o.data.total = Math.round(o.data.items.reduce((a, x) => a + x.qty*x.price, 0)*100)/100; });
  rows.push(...os);
  for (let d = 1; d <= 20; d++) lib.orders(rows, 3, {now:now - d*D - H}).forEach((o, i) => { o.id = "v" + d + "_" + i; o.data.status = "entregado"; o.data.pay = i ? "efectivo" : "bizum"; o.data.day = lib.dayKey(now - d*D - H); rows.push(o); });
  // de otro día, sin cerrar
  const viejo = lib.orders(rows, 2, {now:now - 2*D}); viejo.forEach((o, i) => { o.id = "z" + i; o.data.day = lib.dayKey(now - 2*D); o.data.customer = LARGO; o.data.pay = "pendiente"; rows.push(o); });
  // del móvil, por cobrar
  rows.push({col:"orders", id:"w1", data:{...os[0].data, num:91, status:"porcobrar", web:true, pay:"pendiente", metodo:"bizum", createdAt:now - 4*60e3}});
  if (abierta) rows.push({col:"turno", id:"actual", data:{open:true, openedAt:now - 3*H, fondo:150, movs:[{t:now - 2*H, tipo:"salida", importe:45.5, concepto:"Leche de avena, hielo y servilletas del Mercadona"}, {t:now - H, tipo:"entrada", importe:20, concepto:"Cambio"}]}});
  for (let i = 0; i < 5; i++) rows.push({col:"cierres", id:"c" + i, data:{openedAt:now - (7*i + 2)*D - 4*H, closedAt:now - (7*i + 2)*D, fondo:150, contado:312.4, esperado:314.9, diferencia:-2.5, ventas:162.4, ventasBizum:98.3, pedidos:34, aCasa:162.4, nota:"Faltan 2,50 € de una vuelta mal dada a un cliente", desglose:{"50":2, "20":6, "10":5, "5":4, "2":8, "1":6.0}, queda:{"20":3, "10":5, "5":4, "2":5, "1":10}}});
  for (let i = 0; i < 8; i++) rows.push({col:"gastos", id:"g" + i, data:{fecha:lib.dayKey(now - i*D), concepto:i % 2 ? "Leche" : "Vasos compostables de 12 oz con tapa y servilletas personalizadas", categoria:i % 2 ? "Leche y bebidas vegetales" : "Vasos y envases", importe:1034.9 - i*7, origen:"manual", desde:["casa","banco","cajon"][i % 3], t:now - i*D}});
  rows.push({col:"fijos", id:"f1", data:{nombre:"Autónomos y gestoría de los dos", concepto:"Autónomos y gestoría de los dos", importe:1294, categoria:"Autónomos y gestoría"}});
  [["ingreso","casa","banco"],["pago","banco",null],["beneficio","casa",null],["entrada",null,"casa"]].forEach(([tipo, de, a], i) => rows.push({col:"fuerte", id:"m" + i, data:{t:now - (i + 1)*D, tipo, de, a, importe:1250.5 + i, concepto:"Ingreso en el cajero de la calle Santiago"}}));
  [[LARGO, 12.5], [LARGO, 3], ["Pepe", 2.2]].forEach(([nombre, importe], i) => rows.push({col:"deudas", id:"d" + i, data:{nombre, importe, texto:"Hot latte con avena", concepto:"Hot latte con avena", t:now - i*D, pagado:false}}));
  rows.filter(r => r.col === "insumos").forEach((r, i) => { r.data.stockContado = i % 2 ? 100 : 20000; r.data.fechaConteo = now - 3*D; r.data.packTam = 1000; r.data.packPrecio = 12.5; });
  // tienda
  const T = (id, num, cliente, email, items, d = {}) => rows.push({col:"tienda_pedidos", id, data:{num, cliente, email, items, total:Math.round(items.reduce((a, x) => a + x.qty*x.price, 0)*100)/100, status:"nuevo", pagado:false, createdAt:now - 30*H + num*1000, ...d}});
  const cafe = {nombre:"Guatemala Huehuetenango Finca La Esperanza", cat:"cafe", pid:9, vid:9, f:"250 g", m:"Molido espresso", qty:2, price:17.5}, xm = {nombre:"Te has portado bien", cat:"xmas", pid:-104, vid:-4, f:"", m:"En grano", qty:1, price:44.9}, xg = {nombre:"El Rey Mago", cat:"xmas", pid:-106, vid:-6, f:"", m:"Molido fino", qty:2, price:74.9};
  const mail = "mariadelcarmen.fernandezvillaverde@hotmail.com";
  T("t1", 16, LARGO, mail, [cafe, xm]); T("t2", 22, LARGO, mail, [xg], {nota:"Es para regalar: si puede ser, sin el precio y con lazo. ¡Gracias!"});
  T("t3", 23, "Javi", "j@x.es", [xm], {montado:["0:0","0:1"]}); T("t4", 24, "Bartolomé Sáez de Urturi", "b@x.es", [cafe], {pagado:true, pago:"bizum", paidAt:now - H});
  T("t5", 12, "Nuria", "n@x.es", [cafe], {status:"preparado"}); T("t6", 11, LARGO + " 2", "otra@x.es", [cafe], {status:"entregado", deliveredAt:now - 5*D});
  T("t7", 10, "Sergio", "s@x.es", [cafe], {status:"entregado", pagado:true, pago:"efectivo", paidAt:now - D, deliveredAt:now - D});
  rows.push({col:"tienda", id:"compra", data:{hecho:{"Tableta Sal 70%":1}}});
  rows.push({col:"tienda", id:"catalogo", data:{t:now - 2*H, productos:[{id:9, cat:"cafe", nombre:cafe.nombre, sub:"Panela, cacao y naranja sanguina", img:"icons/icon-192.png", v:[{id:9, f:"250 g", m:"Molido espresso", p:1750}, {id:10, f:"1 kg", m:"En grano", p:5990}]}]}});
  for (let i = 0; i < 4; i++) rows.push({col:"asistencia", id:"a" + i, data:{}});
  return rows.filter(r => r.col !== "asistencia");
}
module.exports = {datos, LARGO};
