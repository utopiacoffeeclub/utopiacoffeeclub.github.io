# Diario de mejoras de la semana

La rutina añade una entrada por día; el viernes se revisa todo junto y, si Mario dice «sube», se publica y este archivo se vacía (queda en el historial de git).

Formato:

## AAAA-MM-DD · título corto
- Qué cambia para Mario o Laura (en una o dos frases).
- Pruebas: `node tests/run.js` → N bien, 0 mal.
- Sin probar en el móvil: lo que no se ha podido comprobar.

## 2026-12-07 · Mostrador: los pedidos que tardan se ven en «Esperando a la cafetera»
- En Mostrador → Entregar, el pedido que lleva 5 min o más esperando a la cafetera sale con el borde y el tiempo en verde azulado y en negrita, igual que en la Cafetera. Se marca solo al cumplir los 5 min. Así Mario ve de un vistazo a quién echar una mano (antes solo saltaba un aviso suelto). No quedaba ninguna línea libre sin 🔒 en pendientes, así que la elegí tras revisar las pantallas.
- Pruebas: `node tests/run.js` → 51 bien, 0 mal (2 nuevas en `tests/esperando.test.js`).
- Sin probar en el móvil: cómo se ve en el S26 real con mucha luz en el mostrador.

## 2026-12-08 · Mostrador: «Para entregar» dice cuánto lleva listo cada pedido
- En Mostrador → Entregar, cada pedido de «Para entregar» pone a la derecha «listo hace N min» (desde que la cafetera lo dio por listo, no desde que se cobró). A los 3 min sin recoger el tiempo sale en verde azulado y en negrita, solo, sin esperar a otro pedido: la bebida se enfría o el cliente no se ha enterado y hay que llamarle. No quedaba ninguna línea libre sin 🔒; la elegí tras revisar las pantallas. Elegí 3 min (y no 5 como en la Cafetera) porque aquí la bebida ya está hecha y esperando.
- Pruebas: `node tests/run.js` → 84 bien, 0 mal (2 nuevas en `tests/listoHace.test.js`).
- Sin probar en el móvil: cómo se ve en el S26 real con nombres largos y si 3 min es buen umbral en un sábado con cola.

## 2026-12-09 · Mostrador: al entregar un pedido sin cobrar, el aviso lo recuerda
- En Mostrador → Entregar, si tocas «Entregado» en un pedido con la etiqueta SIN COBRAR, el aviso de abajo dice «Entregado · queda sin cobrar 5,00 €» (y «Todo entregado · queda sin cobrar …» si era el último). Así no se te escapa cobrarlo al dar la bebida. No cambia el cobro: el pedido sigue en «Sin cobrar» como antes y no hay pasos de más. No quedaba ninguna línea libre sin 🔒; la elegí tras revisar las pantallas. Preferí un aviso y no un «toca otra vez» para no frenar a quien paga luego a propósito.
- Pruebas: `node tests/run.js` → 86 bien, 0 mal (2 nuevas en `tests/entregarSinCobrar.test.js`).
- Sin probar en el móvil: si el aviso (dura 2 s) se lee bien en el S26 con prisa; quizá haga falta que dure más.

## 2026-12-14 · Dinero → Saldos: contar la caja fuerte por monedas y billetes
- En Dinero → Saldos hay un botón «Contar la caja fuerte». Abre un contador como el del cierre (50 € … 1 c), con el total en vivo, lo que debería haber en Casa y si sobra, falta o cuadra. «Guardar conteo» (dos toques) deja Casa en lo contado y guarda las piezas. Es su propio contador: no toca el del cierre. Con la caja abierta avisa de contar solo la caja fuerte. Toca la caja fuerte (Casa), pero solo añade el conteo: no cambia cobros, importes ni el cierre. El aviso en Cierre si en casa faltan monedas para el cambio queda apuntado en pendientes para otro día.
- Pruebas: `node tests/run.js` → 174 bien, 0 mal (8 nuevas en `tests/dineroCasa.test.js`).
- Sin probar en el móvil: teclear 12 casillas en el S26 (si el teclado numérico tapa el total) y cómo queda en el iPad.

## 2026-12-15 · Cierre: avisa si en casa no hay monedas para el cambio
- En Dinero → Cierre (paso 3), debajo de «Trae de casa…», sale en rojo «En casa solo hay 4 monedas de 1 € (hacen falta 20)» o «En casa no quedan monedas de 2 €…» cuando la caja fuerte no tiene las monedas que pide el cambio. Así sabes antes del próximo día que tienes que conseguir cambio. Solo avisa: no bloquea el cierre ni cambia el botón «Hecho». Sale también en «Último cierre» y en Saldos. Las piezas de casa salen del último conteo de la caja fuerte, más lo que va a casa en cada cierre y ± los cambios de monedas. Si no has contado la caja fuerte por piezas, o un cierre posterior se hizo con «Solo el total», no avisa (no se sabe). Toca la caja fuerte solo para leer: no cambia cobros, importes ni lo que se guarda.
- Pruebas: `node tests/run.js` → 176 bien, 0 mal (2 nuevas en `tests/dineroCasa.test.js`).
- Sin probar en el móvil: cómo se lee el aviso largo en el S26 cuando faltan varias monedas a la vez.
