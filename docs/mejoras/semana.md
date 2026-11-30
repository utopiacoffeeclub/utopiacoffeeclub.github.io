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
