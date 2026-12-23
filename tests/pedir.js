// Ayuda para probar pedir.html (la página de los clientes) con respuestas falsas de Supabase.
// Nunca se conecta a la base real: las rpc las contesta window.__rpc dentro del navegador.
function fake(o){
  // o.fecha: hace creer a la página que es ese momento (ISO con zona)
  if (o.fecha){ const D = Date, d0 = D.parse(o.fecha) - D.now(); window.Date = class extends D { constructor(...a){ if (a.length) super(...a); else super(D.now() + d0); } static now(){ return D.now() + d0; } }; }
  const productos = [
    {id:"cafe-solo", name:"Café solo", price:1.3, group:"Cafés", order:1},
    {id:"latte", name:"Latte helado", price:2.85, group:"Cafés", order:2, frio:true},
    {id:"matcha", name:"Matcha latte", price:3.5, group:"Matcha", order:1},
  ];
  const tienda = [
    {id:1, cat:"cafe", grupo:"EVERYDAY ESPRESSO", nombre:"Brasil Cerrado", sub:"Chocolate y nuez", desc:"Para espresso", img:"icons/icon-192.png",
      v:[{id:11, f:"250 g", m:"En grano", p:1150}, {id:12, f:"250 g", m:"Molido", p:1150}, {id:13, f:"1 kg", m:"En grano", p:3990}]},
  ];
  if (o.xmas) tienda.push({id:-101, cat:"xmas", grupo:"UTOPÍA XMAS BOX", nombre:"Carbón del bueno", sub:"Si te has portado mal, que sea con buen cacao.",
    desc:"Café Brasil Boa Vista, chocolate rallado Venezuela 55% y tableta Filipinas 75%. Incluye pegatina de Bimbo navideño y pegatina holográfica.",
    img:"img/xmas/carbon.webp", v:[{id:-1, f:"", m:"", p:3090}]});
  if (o.xmasMolienda) tienda.push({id:-104, cat:"xmas", grupo:"UTOPÍA XMAS BOX", nombre:"Te has portado bien", sub:"", desc:"", img:"img/xmas/buenos.webp",
    v:[{id:-4, f:"", m:"En grano", p:4490}, {id:-14, f:"", m:"Molido fino", p:4490}, {id:-24, f:"", m:"Molido grueso", p:4490}]});
  if (o.ultimo) localStorage.setItem("utopia_ultimo", JSON.stringify(o.ultimo));
  const st = window.__fake = {falla:{...(o.falla || {})}, llamadas:[], pedidos:[]};
  const fallo = fn => { if (st.falla[fn] > 0){ st.falla[fn]--; return true; } return false; };
  window.__rpc = {
    carta_publica(){ st.llamadas.push("carta_publica"); if (fallo("carta_publica")) return Promise.reject(new TypeError("Failed to fetch"));
      return {data:{abierto: o.abierto !== false, productos, bizum: o.bizum || null, ...(o.carta || {})}, error:null}; },
    pedido_cliente_pago(a){ st.pedidos.push(a); if (fallo("pedido_cliente_pago")) return {data:null, error:{message:o.error || "x"}};
      return {data:{id:"p1", token:"tk", num:7, total:3.95, metodo:a.p_metodo}, error:null}; },
    estado_pedido(){ return {data:{status: st.cancelado ? "anulado" : "porcobrar", num:7, customer:"Lucía", total:3.95, items:[], ...(o.estado || {}), ...(st.cancelado ? {status:"anulado"} : {})}, error:null}; },
    cancelar_pedido(){ st.llamadas.push("cancelar_pedido"); if (fallo("cancelar_pedido")) return Promise.reject(new TypeError("Failed to fetch"));
      if (fallo("cancelar_pedido_error")) return {data:null, error:{message:"x"}};
      st.cancelado = true; return {data:null, error:null}; },
    tienda_publica(){ st.llamadas.push("tienda_publica"); if (fallo("tienda_publica")) return Promise.reject(new TypeError("Failed to fetch"));
      return {data:{abierta:true, recogida:"Recógelo en Utopía.", productos:tienda}, error:null}; },
    estado_tienda(){ return {data:null, error:null}; },
    pedido_tienda_correo(a){ st.pedidos.push(a); return {data:{id:"t1", token:"tk", num:3, total:30.9}, error:null}; },
  };
}
const abrir = (lib, o = {}) => lib.open({file:"pedir.html", width:o.width || 412, hash:o.hash || "", dark:o.dark, init:[fake, o]});
module.exports = {abrir, fake};
