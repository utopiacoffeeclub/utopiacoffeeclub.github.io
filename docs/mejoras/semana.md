# Diario de mejoras de la semana

La rutina añade una entrada por día; el viernes se revisa todo junto y, si Mario dice «sube», se publica y este archivo se vacía (queda en el historial de git).

Formato:

## AAAA-MM-DD · título corto
- Qué cambia para Mario o Laura (en una o dos frases).
- Pruebas: `node tests/run.js` → N bien, 0 mal.
- Sin probar en el móvil: lo que no se ha podido comprobar.

## 2026-11-30 · Cafetera: el cold brew con leche ya no sale como «solo servir»
- En «Ahora toca», el recuadro de cold brew separa los que son solo servir de los que llevan leche (p. ej. «1 servir · 1 con leche»). El consejo «Cold brew y batch primero: son solo servir» ya no sale si todos los cold brew llevan leche. Sale con la versión 78.
- Pruebas: `node tests/run.js` → 35 bien, 0 mal (2 nuevas en `tests/produccion.test.js`).
- Sin probar en el móvil: el iPad de Laura con pedidos reales; se ha mirado solo con Supabase falso a 412 px.

## 2026-12-01 · Pruebas: fuera el fallo suelto
- No cambia nada en el móvil ni en el iPad: solo las pruebas. El fallo suelto del 30/11 venía del Supabase falso: los datos de ejemplo se cargaban con un temporizador y a veces llegaban solo 2 ms antes de que la app leyera (si llegaban tarde, la app veía la base vacía y la prueba fallaba). Ahora se cargan al instante, sin temporizador. Como la app no cambia, no se sube la versión (sigue la 78).
- Pruebas: `node tests/run.js` → 36 bien, 0 mal (1 nueva en `tests/semilla.test.js`). 3 pasadas seguidas y 4 a la vez con la máquina cargada, todas en verde.
- Sin probar en el móvil: no hace falta, no toca la app. Apuntado en pendientes otro posible fallo de las pruebas entre las 00:00 y la 01:00.

## 2026-12-02 · Pruebas: los pedidos de ejemplo llevan el día de Madrid
- No cambia nada en el móvil ni en el iPad: solo las pruebas. Los pedidos de ejemplo se fechaban con el día en UTC y la app con el de Madrid; entre las 00:00 y la 01:00 (02:00 en verano) habrían salido como «de ayer». Ahora `tests/lib.js` usa el día de Madrid (`lib.dayKey()`) y el navegador de las pruebas va siempre con la hora de Madrid, sea cual sea la zona del ordenador. Como la app no cambia, no se sube la versión (sigue la 78).
- Pruebas: `node tests/run.js` → 39 bien, 0 mal (3 nuevas en `tests/fecha.test.js`). También en verde con el ordenador en otras zonas horarias (Los Ángeles, Kiritimati).
- Sin probar en el móvil: no hace falta, no toca la app. No se ha esperado a las 00:30 de verdad: se prueba con una hora fija.

## 2026-12-03 · Cafetera: el pedido que pasa de 5 min se marca solo
- En la Cafetera, cuando un pedido cumple 5 min esperando, su raya de arriba cambia a azul verdoso al momento (antes solo cambiaba cuando entraba otro pedido o se tocaba algo). Y el «hace N min» de ese pedido sale en negrita y del mismo color, para que Laura vea de un vistazo cuál va tarde. Sale con la versión 79.
- Pruebas: `node tests/run.js` → 41 bien, 0 mal (2 nuevas en `tests/tarde.test.js`; `tests/lib.js` admite `clock:true` para adelantar el reloj).
- Sin probar en el móvil: el iPad de Laura con pedidos reales; se ha mirado solo con Supabase falso a 412 px, en claro y oscuro. El cambio de color puede tardar hasta 30 s en verse (va con el contador de minutos).
