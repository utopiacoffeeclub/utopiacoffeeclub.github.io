-- Aprobado por Mario el 23/12/2026. Va después de pedidos_hora.sql. Compatible con la página publicada (los datos nuevos son opcionales).
-- Pedidos: no duplicar por cortes de red, la espera cuenta los pedidos con hora, margen en la primera hora, horario (9:30 a 13:00) y los no pagados sueltan su hora a los 30 min.
-- Datos: cada noche se borra el contacto de los pedidos de tienda entregados y cobrados hace 90 días, y la ficha de los clientes que llevan 1 año sin venir.

create or replace function public.espera_cafe(p_antes bigint) returns jsonb
 language sql stable security definer set search_path to 'public' as $f$
  with ped as (
    select id, data->>'status' st, (data->>'createdAt')::bigint c, (data->>'recoger')::bigint rec, (data->>'readyAt')::bigint r, data ? 'recoger' and data->>'recoger' is not null h
      from docs
     where col = 'orders' and data->>'status' in ('nuevo', 'listo', 'entregado')
       and (data->>'createdAt')::bigint > (extract(epoch from now()) * 1000)::bigint - 14 * 86400000::bigint
       and exists (select 1 from jsonb_array_elements(case when jsonb_typeof(data->'items') = 'array' then data->'items' else '[]'::jsonb end) i where coalesce(i->>'station', 'barra') <> 'cocina')
  ), ah as (select (extract(epoch from now()) * 1000)::bigint t
  ), hechos as (
    select c, r from ped where not h and r > c + 20000 and r < c + 3600000 order by c desc limit 20
  ), ritmo as (
    select (r - c)::numeric / 60000 / (1 + (select count(*) from ped q where not q.h and q.c < hechos.c and (q.r > hechos.c))) m from hechos
  ), cola as (
    select count(*)::int n from ped, ah where st = 'nuevo' and (
      (not h and c > ah.t - 3 * 3600000 and (p_antes is null or c < p_antes))
      or (h and rec between ah.t - 3600000 and ah.t + 600000))   -- los de hora que tocan en los próximos 10 minutos
  )
  select jsonb_build_object('delante', cola.n, 'min',
    least(60, ceil((cola.n + 1) * least(8, greatest(1.5, case when (select count(*) from ritmo) >= 5 then (select percentile_cont(0.5) within group (order by m) from ritmo)::numeric else 3 end))))::int)
    from cola;
$f$;
revoke all on function public.espera_cafe(bigint) from public, anon, authenticated;

-- p_min: minutos de antelación. La página ofrece a partir de 10 y al guardar se acepta desde 7
drop function if exists public.franjas_cafe();
create or replace function public.franjas_cafe(p_min int default 10) returns jsonb
 language sql stable security definer set search_path to 'public' as $f$
  with cfg as (select coalesce((select data from docs where col = 'config' and id = 'app'), '{}'::jsonb) d),
  h as (select d, case when d->>'horaAbre' ~ '^[0-2][0-9]:[0-5][0-9]$' then d->>'horaAbre' else '09:30' end abre,
                  case when d->>'horaCierre' ~ '^[0-2][0-9]:[0-5][0-9]$' then d->>'horaCierre' else '13:00' end cierra from cfg),
  t0 as (select (ceil((extract(epoch from now()) + p_min * 60) / 600) * 600000)::bigint a),
  s as (select a + g * 600000::bigint t, to_timestamp((a + g * 600000::bigint) / 1000) at time zone 'Europe/Madrid' l from t0, generate_series(0, 17) g)
  select case when coalesce((d->>'horaRecoger')::boolean, true) then
    coalesce((select jsonb_agg(jsonb_build_object('t', s.t, 'hora', to_char(s.l, 'HH24:MI'), 'llena',
      (select count(*) from docs where col = 'orders' and data->>'recoger' = s.t::text and data->>'status' <> 'anulado'
          and not (data->>'status' = 'porcobrar' and (data->>'createdAt')::bigint < (extract(epoch from now()) * 1000)::bigint - 1800000))
        >= greatest(1, coalesce((d->>'franjaMax')::int, 4))) order by s.t)
      from s where s.l::date = (now() at time zone 'Europe/Madrid')::date and to_char(s.l, 'HH24:MI') >= abre and to_char(s.l, 'HH24:MI') < cierra), '[]'::jsonb)
    else '[]'::jsonb end
  from h;
$f$;
revoke all on function public.franjas_cafe(int) from public, anon, authenticated;

drop function if exists public.pedido_cliente_pago(text, jsonb, text, bigint);
create or replace function public.pedido_cliente_pago(p_nombre text, p_items jsonb, p_metodo text, p_recoger bigint default null, p_clave text default null)
 returns jsonb language plpgsql security definer set search_path to 'public'
as $function$
declare
  v_abierto boolean; v_web boolean; v_bizum text; v_metodo text; v_items jsonb := '[]'::jsonb; it jsonb; m jsonb; f jsonb;
  v_qty int; v_total numeric := 0; v_n int := 0; v_id text; v_token text; v_num int;
  v_now bigint; v_day text; v_pend int; v_nombre text; v_note text;
begin
  -- Mismo envío repetido por un corte de red: se devuelve el pedido que ya entró, no se crea otro
  p_clave := nullif(left(regexp_replace(coalesce(p_clave, ''), '[^A-Za-z0-9-]', '', 'g'), 60), '');
  if length(p_clave) < 16 then p_clave := null; end if;
  if p_clave is not null then
    perform pg_advisory_xact_lock(hashtext('utopia_clave'), hashtext(p_clave));
    select jsonb_build_object('id', d.id, 'token', d.data->>'token', 'num', d.data->'num', 'total', d.data->'total', 'metodo', d.data->>'metodo', 'recoger', d.data->'recoger',
             'bizum', case when d.data->>'metodo' = 'bizum' then (select nullif(regexp_replace(coalesce(c.data->>'bizum', ''), '[^0-9]', '', 'g'), '') from public.docs c where c.col = 'config' and c.id = 'app') end)
      into f from public.docs d
     where d.col = 'orders' and d.data->>'clave' = p_clave and (d.data->>'createdAt')::bigint > (extract(epoch from now()) * 1000)::bigint - 86400000 limit 1;
    if f is not null then return f; end if;
  end if;

  select coalesce((data->>'open')::boolean, false) into v_abierto from public.docs where col = 'turno' and id = 'actual';
  select coalesce((data->>'pedidosWeb')::boolean, true), nullif(regexp_replace(coalesce(data->>'bizum', ''), '[^0-9]', '', 'g'), '')
    into v_web, v_bizum from public.docs where col = 'config' and id = 'app';
  if not coalesce(v_abierto, false) or not coalesce(v_web, true) then
    raise exception 'cerrado' using errcode = 'P0001';
  end if;
  v_metodo := case when p_metodo = 'bizum' and v_bizum is not null then 'bizum' else 'efectivo' end;

  v_nombre := left(btrim(regexp_replace(coalesce(p_nombre, ''), '[[:cntrl:]<>]', '', 'g')), 30);
  if length(v_nombre) < 1 then raise exception 'nombre' using errcode = 'P0001'; end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 12 then
    raise exception 'productos' using errcode = 'P0001';
  end if;

  v_now := (extract(epoch from now()) * 1000)::bigint;
  select count(*) into v_pend from public.docs
   where col = 'orders' and data->>'status' = 'porcobrar' and (data->>'createdAt')::bigint > v_now - 30 * 60 * 1000;
  if v_pend >= 15 then raise exception 'lleno' using errcode = 'P0001'; end if;

  if p_recoger is not null then
    perform pg_advisory_xact_lock(hashtext('utopia_franjas'));   -- dos clientes a la vez no pasan del máximo
    select x into f from jsonb_array_elements(public.franjas_cafe(7)) x where (x->>'t')::bigint = p_recoger;
    if f is null or (f->>'llena')::boolean then raise exception 'franja' using errcode = 'P0001'; end if;
  end if;

  for it in select * from jsonb_array_elements(p_items) loop
    if jsonb_typeof(it) <> 'object' or jsonb_typeof(it->'id') <> 'string' then raise exception 'productos' using errcode = 'P0001'; end if;
    select data into m from public.docs where col = 'menu' and id = it->>'id' and coalesce((data->>'disponible')::boolean, true);
    if m is null then raise exception 'agotado' using errcode = 'P0001'; end if;
    v_qty := greatest(1, least(10, coalesce(case when jsonb_typeof(it->'qty') = 'number' then (it->>'qty')::numeric::int end, 1)));
    v_note := left(btrim(regexp_replace(coalesce(it->>'note', ''), '[[:cntrl:]<>]', '', 'g')), 60);
    v_items := v_items || jsonb_build_array(jsonb_build_object(
      'id', it->>'id', 'name', m->>'name',
      'group', case when coalesce((m->>'especial')::boolean, false) then 'Fuera de carta' else coalesce(m->>'group', '') end,
      'qty', v_qty, 'price', (m->>'price')::numeric, 'station', coalesce(m->>'station', 'barra'), 'note', v_note));
    v_total := v_total + v_qty * (m->>'price')::numeric;
    v_n := v_n + v_qty;
  end loop;
  if v_n > 20 then raise exception 'productos' using errcode = 'P0001'; end if;

  v_day := to_char(now() at time zone 'Europe/Madrid', 'YYYY-MM-DD');
  select coalesce(max((data->>'num')::int), 0) + 1 into v_num from public.docs where col = 'orders' and data->>'day' = v_day;
  v_id := 'web-' || substr(md5(random()::text || clock_timestamp()::text), 1, 16);
  v_token := substr(md5(random()::text || clock_timestamp()::text || v_id), 1, 24);

  insert into public.docs (col, id, data) values ('orders', v_id, jsonb_build_object(
    'num', v_num, 'customer', v_nombre, 'items', v_items, 'total', round(v_total, 2), 'pay', v_metodo, 'metodo', v_metodo,
    'createdAt', v_now, 'day', v_day, 'status', 'porcobrar', 'origen', 'web', 'token', v_token,
    'entregados', '[]'::jsonb, 'readyAt', null, 'deliveredAt', null)
    || case when p_recoger is null then '{}'::jsonb else jsonb_build_object('recoger', p_recoger) end
    || case when p_clave is null then '{}'::jsonb else jsonb_build_object('clave', p_clave) end);

  return jsonb_build_object('id', v_id, 'token', v_token, 'num', v_num, 'total', round(v_total, 2), 'metodo', v_metodo, 'bizum', case when v_metodo = 'bizum' then v_bizum end, 'recoger', p_recoger);
end $function$;
revoke all on function public.pedido_cliente_pago(text, jsonb, text, bigint, text) from public;
grant execute on function public.pedido_cliente_pago(text, jsonb, text, bigint, text) to anon, authenticated, service_role;

create or replace function public.borra_datos_viejos() returns jsonb
 language plpgsql security definer set search_path to 'public' as $f$
declare v_now bigint := (extract(epoch from now()) * 1000)::bigint; n1 int; n2 int;
begin
  -- Tienda: entregado y cobrado hace más de 90 días. El importe y los productos se quedan
  update docs set data = (data - 'email' - 'tel') || jsonb_build_object('cliente', 'Cliente ' || coalesce(data->>'num', ''), 'contactoBorrado', v_now), updated_at = now()
   where col = 'tienda_pedidos' and data->>'status' = 'entregado' and data->>'pagado' = 'true' and not data ? 'contactoBorrado'
     and greatest((data->>'deliveredAt')::bigint, (data->>'paidAt')::bigint) < v_now - 90 * 86400000::bigint;
  get diagnostics n1 = row_count;
  -- Clientes: un año sin venir, sin deudas y sin bono con bebidas
  delete from docs c where c.col = 'clientes' and (c.data->>'t')::bigint < v_now - 365 * 86400000::bigint
     and not exists (select 1 from docs d where d.col = 'deudas' and coalesce(d.data->>'pagado', 'false') <> 'true' and slug_cliente(d.data->>'nombre') = c.id)
     and not exists (select 1 from docs d where d.col = 'orders' and d.data->>'pay' = 'pendiente' and d.data->>'status' <> 'anulado' and slug_cliente(d.data->>'customer') = c.id)
     and not exists (select 1 from docs d where d.col = 'tienda_pedidos' and coalesce(d.data->>'pagado', 'false') <> 'true' and d.data->>'status' <> 'cancelado' and slug_cliente(d.data->>'cliente') = c.id)
     and not exists (select 1 from docs b where b.col = 'bonos' and b.data->>'k' = c.id and coalesce(b.data->>'anulado', 'false') <> 'true'
                       and (b.data->>'total')::numeric > (select coalesce(sum(u.value::numeric), 0) from jsonb_each_text(coalesce(b.data->'usos', '{}'::jsonb)) u));
  get diagnostics n2 = row_count;
  return jsonb_build_object('tienda', n1, 'clientes', n2);
end $f$;
revoke all on function public.borra_datos_viejos() from public, anon, authenticated;

select cron.schedule('utopia_borra_datos_viejos', '30 3 * * *', 'select public.borra_datos_viejos()');
notify pgrst, 'reload schema';
