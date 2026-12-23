# Propuesta para Mario: pedidos de clientes en Supabase

Nada de esto está aplicado. Sale de leer `supabase/pedidos_hora.sql`; no se ha probado en ninguna base.

1. **Horas después de cerrar.** `franjas_cafe()` ofrece siempre las 3 horas siguientes, aunque cerréis antes. Opción: guardar `config/app.horaCierre` (por ejemplo «14:00») y dejar solo las franjas anteriores:
   `where d->>'horaCierre' is null or to_char(to_timestamp(s.t / 1000) at time zone 'Europe/Madrid', 'HH24:MI') < d->>'horaCierre'`
2. **La primera hora caduca enseguida.** Solo se aceptan horas a 10 minutos o más, justo las que se ofrecen. Quien elige la primera y tarda un minuto puede recibir «Esa hora ya no está libre». Opción: ofrecer a partir de 10 minutos y aceptar a partir de 7 al guardar.
3. **Pedidos sin pagar que ocupan hora.** Un pedido `porcobrar` que nadie recoge cuenta para el máximo de su franja. Opciones: dejarlo así, o que deje de contar a los 30 minutos si no se ha pagado (podría juntar más pedidos de los previstos si luego viene).
4. **La espera no cuenta los pedidos con hora.** `espera_cafe()` los deja fuera, así que con varios para las 11:00 la espera de las 10:55 sale corta. Opción: sumar los `nuevo` con hora en los próximos 10 minutos.
5. **Pedido repetido por un corte de red** (ya apuntado en pendientes). Opción: que el móvil mande una clave única (`p_clave`) y que la función devuelva el pedido que ya existe con esa clave en vez de crear otro.
