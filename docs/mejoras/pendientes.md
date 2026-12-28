# Pendientes de la app

La rutina diaria (lunes a jueves) coge la **primera** línea sin marcar que pueda hacer sola. Lo que Mario cuente (fallos, ideas, capturas) entra **arriba**. Las marcadas con 🔒 necesitan a Mario y la rutina se las salta.

- [x] En un aparato nuevo, el enlace antiguo `#ajustes` abre Escandallos en vez de QR y pagos.
- [x] Dinero → Caja: resumen del día de un vistazo al entrar (vendido hoy, pendiente de cobro, saldo de la caja fuerte).
- [x] En el iPad (modo Cafetera) esconder lo que Laura no usa: solo Cafetera y Tienda.
- [x] Revisar la app a 360 px y en modo oscuro buscando textos que se corten o se lean mal.
- [x] Cafetera → «Ahora toca»: el Cloud cold brew lleva leche y sale como «cold brew · servir»; que diga que lleva leche y que no entre en el consejo de «solo servir».
- [x] Pruebas: el 30/11 una pasada de `node tests/run.js` dio 1 fallo suelto que no se repitió en 4 pasadas más (no se vio cuál). Si vuelve, mirar cuál es y hacerla estable.
- [x] Pruebas: `tests/lib.js` fecha los pedidos de ejemplo con el día en UTC (`toISOString`) y la app con la hora de Madrid. Entre las 00:00 y la 01:00 (02:00 en verano) los pedidos de prueba saldrían como «de ayer» y fallarían las pruebas de «hoy». Usar la fecha local, como `dayKey()`.
- [x] Cafetera: un pedido que pasa de 5 min no se marca como tarde hasta que llega otro pedido (el contador cambia el texto pero no la marca), y el «hace N min» se ve en gris aunque vaya tarde. Que se marque solo al momento y el tiempo se vea destacado.
- [x] Mostrador → «Esperando a la cafetera»: el pedido que pasa de 5 min sale igual que los demás (tiempo en gris). Que se vea destacado, como en la Cafetera, para saber de un vistazo a quién echar una mano.
- [x] Mostrador → «Para entregar»: no se ve cuánto lleva listo cada pedido. Que diga «listo hace N min» y se destaque a los 3 min (la bebida se enfría o el cliente no se ha enterado).
- [x] Mostrador → «Para entregar»: al tocar «Entregado» en un pedido SIN COBRAR no pasa nada especial y es fácil dar la bebida sin cobrarla. Que el aviso diga «Entregado · queda sin cobrar X €» para acordarse de cobrar (sin cambiar el cobro ni añadir pasos).
- [ ] 🔒 Datos legales (titular, NIF, dirección) en Ajustes → Protección de datos: los tiene que poner Mario.
- [ ] 🔒 Borrar a los 90 días el contacto de los pedidos de la tienda: es un cambio en Supabase.
- [ ] 🔒 Contabilidad (meta, reunido y lo que falta) dentro de Dinero: decidir con Mario qué quiere ver.
- [x] Dinero: contar la caja fuerte por monedas y billetes en Saldos, con diferencia (tarea 4b del plan de gestión del dinero).
- [x] Dinero: `casaPiezas()` (piezas de casa: último conteo ± cambios casa↔cajón y cierres posteriores) y aviso en Cierre paso 3 «En casa solo hay N de X €» si faltan monedas para el cambio (resto de la tarea 4b; separado el 14/12 para no hacer dos cosas en un día).
- [x] Dinero: corregir cierres anteriores con historial de ediciones (tarea 5 del plan; hecho el 16/12 con total, Bizum y nota).
- [x] Dinero → Corregir cierre: contar otra vez por piezas (contador cargado del `desglose`). Hecho el 17/12: lo que se quedó en el cajón (`queda`) no cambia; la diferencia va o sale de casa.
- [x] Dinero → Corregir cierre: mover piezas entre «se queda en el cajón» y «va a casa» (`queda`). Separado el 17/12 para no hacer dos cosas en un día. Hecho el 21/12: si el recuento tiene menos piezas de las que se quedaron, se pasan a casa tocándolas y ya guarda.
- [ ] 🔒 Dinero → Corregir cierre: si el total nuevo no llega para lo que se quedó en el cajón, ahora no deja guardar. Decidir con Mario qué hacer (bajar también lo del cajón). (22/12: le puse 🔒 porque pide una decisión de Mario sobre el dinero del cajón; la rutina no la toma sola.)
- [x] Dinero: «Pagado desde» (cajón, casa o banco) en Gastos y aviso si el fondo de Ajustes no coincide con el reparto de 150 € (tarea 6 del plan).
- [x] Dinero → Saldos: botón «Quitar» en el historial para borrar un apunte equivocado.
- [x] Dinero → Saldos: las piezas de la tarjeta Cajón no cuentan el dinero traído de casa sin desglose.
- [x] Dinero: tras cuadrar el banco, si se borra un Bizum suelto antes del siguiente cierre, el banco puede quedar algo por debajo hasta el próximo cuadre.
- [x] Dinero: `casaPiezas()` no descuenta las piezas de otras salidas de casa (traer dinero al cajón para completar el fondo, ingresos al banco, pagos) porque no se apuntan por piezas. Si el aviso «En casa solo hay…» falla por eso, apuntar piezas en esas salidas.
- [x] Mostrador → «Esperando a la cafetera»: los pedidos SIN COBRAR no llevan la etiqueta (sí en «Para entregar»). Que salga «SIN COBRAR · X €» también ahí, para cobrar mientras se espera la bebida.
- [ ] 🔒 Tienda abierta en Mostrador: cuando Laura termina un pedido el globo ya cambia, pero no suena. Preguntar a Mario si quiere que suene también ahí.
- [x] `pedir.html`, tienda: repetir el envío tras un corte ya no duplica el pedido (v107, `supabase/tienda_clave.sql`).
- [x] Mostrador → «Esperando a la cafetera» a 360 px: con la etiqueta «SIN COBRAR · X €», «Anular» se va solo a una línea de abajo y la tarjeta crece. Que la etiqueta baje bajo el nombre y «hace N min» y «Anular» sigan arriba, en la línea del número. (Visto el 22/12; elegida el 23/12 tras revisar las pantallas.)
- [x] Almacén a 360–384 px: en la barra de apartados «Lista de la compra» sale cortada («Lista de la co») y no se ve que se pueda deslizar. Que quepan los cuatro apartados (también los de Dinero) sin cortar. (Elegida el 24/12 tras revisar las pantallas.)
- [ ] 🔒 (25/12) «He olvidado la contraseña» en la entrada: hace falta el sí de Mario y un ajuste en Supabase.
- [x] (25/12) Pagar con el saldo del bono lo pendiente de otro día, de la tienda o apuntado (v115). Si el saldo se vendió, se resta de las ventas de hoy (`bonoGasto`) para no contarlo dos veces.
- [ ] 🔒 (25/12) Al corregir el Bizum de un cierre guardado, ¿baja también lo que tenía que haber en el cajón?
- [ ] 🔒 (25/12) Pasar un bono a otro nombre si se escribió mal.
- [ ] 🔒 (25/12) Fondo de cambio en Ajustes (hoy solo en la configuración inicial): cambiarlo recalcula cierres antiguos.
- [x] (28/12) Mostrador: el aviso «… llevan más de 5 min en la cafetera» junta todos los nombres con comas (con 8 pedidos tapa media pantalla). Que diga «Lucía y Pablo…» y, si son más de 3, «Lucía, Pablo, Belén y 5 más…». (Elegida el 28/12 tras revisar las pantallas.)
