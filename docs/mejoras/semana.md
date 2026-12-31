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

## 2026-12-16 · Dinero: corregir un cierre ya guardado
- En Dinero → Caja → «Cierres anteriores», cada cierre tiene «Corregir». Puedes cambiar el total contado, el Bizum del turno y poner una nota. «Guardar corrección» (dos toques) ajusta la diferencia y lo que fue a casa, así Casa y Banco cambian solos. Lo de antes queda guardado en el cierre y la lista pone «corregido el …». Si no es el último cierre, avisa de que el cajón del día siguiente empezó con lo de entonces. Toca la caja (Casa y Banco) a propósito: es la tarea 5 del plan del dinero. Hoy no se corrige por monedas y billetes: si cambias el total, las piezas de ese cierre se quitan y el aviso de monedas en casa espera al próximo conteo (apuntado en pendientes). Si el total nuevo no llega para lo que se quedó en el cajón, no deja guardar.
- Pruebas: `node tests/run.js` → 190 bien, 0 mal (7 nuevas en `tests/dineroEditar.test.js`).
- Sin probar en el móvil: escribir el importe con el teclado del S26 y si el editor queda bien a la vista con muchos cierres.

## 2026-12-17 · Corregir cierre: contar otra vez por monedas y billetes
- En Dinero → Caja → «Cierres anteriores» → «Corregir», si el cierre se contó por piezas sale «Contar otra vez por monedas y billetes». El contador viene cargado con lo que contaste ese día; cambias las piezas y el total se pone solo. Al guardar quedan las piezas nuevas (las de antes, en el historial) y el aviso de monedas en casa sigue funcionando. Lo que se quedó en el cajón no cambia: la diferencia va o sale de casa. Si cuentas menos piezas de una clase de las que se quedaron en el cajón, no guarda y lo dice. Toca la caja (Casa) igual que la corrección del 16/12. Mover piezas entre cajón y casa queda apuntado en pendientes. Si escribes el total a mano y no cuadra con las piezas, se hace como antes (se quitan las piezas).
- Pruebas: `node tests/run.js` → 193 bien, 0 mal (3 nuevas en `tests/dineroEditar.test.js`).
- Sin probar en el móvil: teclear las piezas en el S26 con el teclado numérico abierto (si tapa el total).

## 2026-12-21 · Corregir cierre: pasar piezas entre cajón y casa
- En Dinero → Caja → «Cierres anteriores» → «Corregir» → «Contar otra vez por monedas y billetes», debajo del contador salen dos columnas como en el Cierre: «Se queda en el cajón» y «Va a casa». Toca una pieza para pasarla al otro lado. Al guardar cambian lo que se quedó en el cajón y lo que fue a casa (Casa sube o baja), y lo de antes queda en el historial. El total contado no cambia. Si recuentas menos piezas de las que se quedaron en el cajón, ahora basta con pasarlas a casa (antes no dejaba guardar). Toca la caja (Casa y lo que queda en el cajón) a propósito: es lo que pedía la línea de pendientes. No cambia cobros ni importes de ventas. Si escribes el total a mano y no cuadra con las piezas, no deja mover piezas y lo dice.
- Pruebas: `node tests/run.js` → 208 bien, 0 mal (4 nuevas en `tests/dineroEditar.test.js`).
- Sin probar en el móvil: tocar las piezas en el S26 con el teclado numérico abierto y si las dos columnas caben bien a 360 px.

## 2026-12-22 · Mostrador: «Esperando a la cafetera» marca los pedidos sin cobrar
- En Mostrador → Entregar, los pedidos de «Esperando a la cafetera» que van SIN COBRAR llevan al lado del nombre la etiqueta roja «SIN COBRAR · 7,00 €», igual que en «Para entregar». Así puedes cobrar mientras Laura prepara la bebida, sin esperar a entregarla. Solo es una etiqueta: no cambia el cobro, ni importes, ni pasos.
- Por qué esta: la primera línea libre (Corregir cierre cuando el total no llega para el cajón) pide que decidas tú qué hacer con el dinero del cajón; le puse 🔒 y no la toqué. Revisé las pantallas a 412, 360, en oscuro y en el iPad y vi que esta lista era la única de pedidos abiertos sin la etiqueta.
- Pruebas: `node tests/run.js` → 232 bien, 0 mal (1 nueva en `tests/esperandoSinCobrar.test.js`).
- Sin probar en el móvil: en el S26 real con nombres largos. A 360 px, con la etiqueta, «Anular» baja a la línea de abajo (no se corta nada).

## 2026-12-23 · Mostrador: a 360 px, «Anular» ya no baja solo a otra línea
- En Mostrador → Entregar → «Esperando a la cafetera», en pantallas estrechas (360 px) la etiqueta «SIN COBRAR · X €» baja bajo el nombre, y «hace N min» y «Anular» siguen arriba, en la línea del número. Antes «Anular» se iba solo a una línea de abajo y la tarjeta crecía. A 412 px se ve igual que antes. Solo cambia el estilo de esa lista: no toca cobros, importes ni pasos.
- Por qué esta: todas las líneas libres de pendientes llevan 🔒. Revisé las pantallas a 412, 360 y en oscuro; esto era lo único que se veía mal (lo apunté el 22/12 al poner la etiqueta).
- Pruebas: `node tests/run.js` → 584 bien, 0 mal (1 nueva en `tests/esperando360.test.js`).
- Sin probar en el móvil: en el S26 real con nombres largos y el tamaño de letra del sistema subido.

## 2026-12-24 · Almacén y Dinero: en el móvil caben todos los apartados
- En pantallas estrechas (384 px como el S26, y 360 px), la barra de apartados de Almacén ya enseña «Lista de la compra» entera; antes salía «Lista de la co» y no se notaba que había que deslizar. Los botones se juntan un poco solo en móviles estrechos; a 412 px y en el iPad se ve igual que antes. Solo cambia el estilo de esa barra: no toca cobros, importes ni pasos.
- Por qué esta: todas las líneas libres de pendientes llevan 🔒. Revisé las pantallas a 412, 360 y en oscuro; esto era lo único que se veía cortado.
- Pruebas: `node tests/run.js` → 592 bien, 0 mal (2 nuevas en `tests/subnav360.test.js`).
- Sin probar en el móvil: en el S26 real con el tamaño de letra del sistema subido (con letra grande podría volver a no caber y habría que deslizar).

## 2026-12-28 · Mostrador: el aviso de «más de 5 min» se lee de un vistazo
- Cuando varios pedidos pasan de 5 min en la cafetera, el aviso del mostrador ahora dice «Lucía y Pablo llevan más de 5 min…» y, si son más de tres, «Lucía, Pablo, Belén y 5 más llevan más de 5 min…». Antes ponía todos los nombres seguidos con comas y, con 8 pedidos, el aviso ocupaba cuatro líneas y tapaba una tarjeta. Los pedidos que van tarde siguen marcados en «Esperando a la cafetera», así que ahí ves quiénes son. Solo cambia el texto del aviso: no toca cobros, importes ni pasos.
- Por qué esta: todas las líneas libres de pendientes llevan 🔒. Revisé las pantallas a 412, 360 y en oscuro; lo que más se notaba en hora punta era este aviso largo.
- Pruebas: `node tests/run.js` → 681 bien, 0 mal (3 nuevas en `tests/avisoTarde.test.js`).
- Sin probar en el móvil: cómo suena y se ve en el S26 real con el tamaño de letra del sistema subido.

## 2026-12-29 · Mostrador: «Esperando a la cafetera» dice cuántos van tarde
- En Mostrador → Entregar, al lado del título «Esperando a la cafetera 8» sale «· 3 tarde» en el color de tarde y en negrita: cuántos pedidos pasan de 5 min. Se pone al día solo al cumplir los 5 min, sin esperar a otro pedido, y si nadie va tarde no sale. Así ves de un vistazo si hay que echar una mano a Laura sin repasar las tarjetas (el aviso de «más de 5 min» solo sale una vez). Solo cambia el título de esa lista: no toca cobros, importes ni pasos.
- Por qué esta: todas las líneas libres de pendientes llevan 🔒. Revisé las pantallas a 412, 360, en oscuro y en el iPad; no vi nada cortado ni mal leído, y esto era lo que más ayudaba en hora punta.
- Pruebas: `node tests/run.js` → 683 bien, 0 mal (2 nuevas en `tests/esperandoTarde.test.js`).
- Sin probar en el móvil: cómo se ve en el S26 real con el tamaño de letra del sistema subido.

## 2026-12-30 · Mostrador: a 360 px, «· N tarde» va en la línea del título
- En Mostrador → Entregar, en pantallas estrechas (360 px) «· 8 tarde» ya no baja solo a una línea de abajo empezando por el punto: va al lado de «Esperando a la cafetera 8», también con dos cifras («12 · 12 tarde»). Para que quepa, en móviles estrechos las letras de ese título se juntan un poco. A 412 px y en el iPad se ve igual que antes. Solo cambia el estilo de ese título: no toca cobros, importes ni pasos.
- Por qué esta: todas las líneas libres de pendientes llevan 🔒. Revisé las pantallas a 412, 360 y en oscuro; esto era lo único que se veía mal (salió con el cambio del 29/12).
- Pruebas: `node tests/run.js` → 688 bien, 0 mal (2 nuevas en `tests/esperandoTarde360.test.js`).
- Sin probar en el móvil: en el S26 real con el tamaño de letra del sistema subido (con letra grande podría volver a bajar).

## 2026-12-31 · Mostrador: los pedidos «para más tarde» ya no se destacan antes de su hora
- En Mostrador → Entregar → «Para entregar», un pedido con hora («Para las 12:00») ya no se pone destacado (borde grueso y tiempo en negrita) al pasar un minuto. Antes salía bien al abrir la pantalla, pero con el primer tic del reloj se marcaba como si la bebida se estuviera enfriando, aunque faltara una hora. Ahora se destaca solo cuando llega su turno (8 min antes de la hora) y lleva 3 min listo, como los demás. Solo cambia esa marca: no toca cobros, importes ni pasos.
- Por qué esta: todas las líneas libres de pendientes llevan 🔒. Al revisar las pantallas vi que el reloj de «Para entregar» no miraba la hora de recogida, y un fallo va antes que una mejora. Dejo apuntadas para otro día dos cosas que vi: «· N tarde» en «Para entregar» y las casillas cortadas de Dinero → Datos a 360 px.
- Pruebas: `node tests/run.js` → 690 bien, 0 mal (2 nuevas en `tests/listoLuego.test.js`; la primera falla sin el arreglo).
- Sin probar en el móvil: un pedido real con hora de la página de clientes en el S26.
