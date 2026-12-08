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
