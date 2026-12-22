-- Página de clientes (v104): espera real, pedir para una hora y tarjeta de sellos.
-- Compatible con la página anterior: las respuestas solo añaden campos y p_recoger es opcional.

-- Nombre → id de cliente, igual que slug() de la app
create or replace function public.slug_cliente(t text) returns text
 language sql immutable set search_path to 'public' as $f$
  select left(btrim(regexp_replace(regexp_replace(normalize(lower(coalesce(t, '')), NFD), '[\u0300-\u036f]', '', 'g'), '[^a-z0-9]+', '-', 'g'), '-'), 60);
$f$;
revoke all on function public.slug_cliente(text) from public, anon, authenticated;

-- Pedidos por delante en la cafetera y minutos aproximados, según lo que se ha tardado en los últimos pedidos reales.
-- p_antes: solo cuentan los pedidos hechos antes de ese momento (null = todos).
create or replace function public.espera_cafe(p_antes bigint) returns jsonb
 language sql stable security definer set search_path to 'public' as $f$
  with ped as (
    select id, data->>'status' st, (data->>'createdAt')::bigint c, (data->>'readyAt')::bigint r, data ? 'recoger' and data->>'recoger' is not null h
      from docs
     where col = 'orders' and data->>'status' in ('nuevo', 'listo', 'entregado')
       and (data->>'createdAt')::bigint > (extract(epoch from now()) * 1000)::bigint - 14 * 86400000::bigint
       and exists (select 1 from jsonb_array_elements(case when jsonb_typeof(data->'items') = 'array' then data->'items' else '[]'::jsonb end) i where coalesce(i->>'station', 'barra') <> 'cocina')
  ), hechos as (
    select c, r from ped where not h and r > c + 20000 and r < c + 3600000 order by c desc limit 20
  ), ritmo as (
    select (r - c)::numeric / 60000 / (1 + (select count(*) from ped q where not q.h and q.c < hechos.c and (q.r > hechos.c))) m from hechos
  ), cola as (
    select count(*)::int n from ped where st = 'nuevo' and not h and c > (extract(epoch from now()) * 1000)::bigint - 3 * 3600000 and (p_antes is null or c < p_antes)
  )
  select jsonb_build_object('delante', cola.n, 'min',
    least(60, ceil((cola.n + 1) * least(8, greatest(1.5, case when (select count(*) from ritmo) >= 5 then (select percentile_cont(0.5) within group (order by m) from ritmo)::numeric else 3 end))))::int)
    from cola;
$f$;
revoke all on function public.espera_cafe(bigint) from public, anon, authenticated;

-- Horas de recogida: cada 10 minutos, desde dentro de 10 y hasta 3 horas; llena = ya tiene el máximo de pedidos
create or replace function public.franjas_cafe() returns jsonb
 language sql stable security definer set search_path to 'public' as $f$
  with cfg as (select coalesce((select data from docs where col = 'config' and id = 'app'), '{}'::jsonb) d),
  t0 as (select (ceil((extract(epoch from now()) + 600) / 600) * 600000)::bigint a),
  s as (select a + g * 600000::bigint t from t0, generate_series(0, 17) g)
  select case when coalesce((d->>'horaRecoger')::boolean, true) then
    (select jsonb_agg(jsonb_build_object('t', s.t, 'hora', to_char(to_timestamp(s.t / 1000) at time zone 'Europe/Madrid', 'HH24:MI'), 'llena',
      (select count(*) from docs where col = 'orders' and data->>'recoger' = s.t::text and data->>'status' <> 'anulado') >= greatest(1, coalesce((d->>'franjaMax')::int, 4))) order by s.t) from s)
    else '[]'::jsonb end
  from cfg;
$f$;
revoke all on function public.franjas_cafe() from public, anon, authenticated;

create or replace function public.carta_publica()
 returns jsonb language sql stable security definer set search_path to 'public'
as $function$
  select jsonb_build_object(
    'abierto',
      coalesce((select (data->>'open')::boolean from public.docs where col = 'turno' and id = 'actual'), false)
      and coalesce((select (data->>'pedidosWeb')::boolean from public.docs where col = 'config' and id = 'app'), true),
    'bizum', nullif(regexp_replace(coalesce((select data->>'bizum' from public.docs where col = 'config' and id = 'app'), ''), '[^0-9]', '', 'g'), ''),
    'espera', public.espera_cafe(null),
    'franjas', public.franjas_cafe(),
    'fidelidad', coalesce((select (data->>'fidelidad')::boolean from public.docs where col = 'config' and id = 'app'), true),
    'productos', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', id,
        'name', data->>'name',
        'price', (data->>'price')::numeric,
        'group', case when coalesce((data->>'especial')::boolean, false) then 'Fuera de carta' else coalesce(data->>'group', '') end,
        'order', coalesce((data->>'order')::numeric, 0),
        'frio', coalesce((data->'receta'->>'vaso-frio')::numeric, 0) > 0 or (data->>'name') ~* '(iced|cold|frío|frio)'
      ))
      from public.docs
      where col = 'menu' and coalesce((data->>'disponible')::boolean, true)
    ), '[]'::jsonb)
  );
$function$;

-- Se cambia la firma (p_recoger opcional): hay que quitar la anterior para que la llamada con 3 datos no sea ambigua
drop function if exists public.pedido_cliente_pago(text, jsonb, text);
create or replace function public.pedido_cliente_pago(p_nombre text, p_items jsonb, p_metodo text, p_recoger bigint default null)
 returns jsonb language plpgsql security definer set search_path to 'public'
as $function$
declare
  v_abierto boolean; v_web boolean; v_bizum text; v_metodo text; v_items jsonb := '[]'::jsonb; it jsonb; m jsonb; f jsonb;
  v_qty int; v_total numeric := 0; v_n int := 0; v_id text; v_token text; v_num int;
  v_now bigint; v_day text; v_pend int; v_nombre text; v_note text;
begin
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
    select x into f from jsonb_array_elements(public.franjas_cafe()) x where (x->>'t')::bigint = p_recoger;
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
    || case when p_recoger is null then '{}'::jsonb else jsonb_build_object('recoger', p_recoger) end);

  return jsonb_build_object('id', v_id, 'token', v_token, 'num', v_num, 'total', round(v_total, 2), 'metodo', v_metodo, 'bizum', case when v_metodo = 'bizum' then v_bizum end, 'recoger', p_recoger);
end $function$;
revoke all on function public.pedido_cliente_pago(text, jsonb, text, bigint) from public;
grant execute on function public.pedido_cliente_pago(text, jsonb, text, bigint) to anon, authenticated, service_role;

create or replace function public.estado_pedido(p_id text, p_token text)
 returns jsonb language sql stable security definer set search_path to 'public'
as $function$
  select jsonb_build_object('status', d.data->>'status', 'num', d.data->'num', 'customer', d.data->>'customer',
                            'total', d.data->'total', 'items', d.data->'items', 'createdAt', d.data->'createdAt',
                            'metodo', coalesce(d.data->>'metodo', 'efectivo'), 'recoger', d.data->'recoger',
                            'pendiente', d.data->>'pay' = 'pendiente',
                            'espera', case when d.data->>'status' in ('porcobrar', 'nuevo') and d.data->>'recoger' is null
                              then public.espera_cafe(case when d.data->>'status' = 'nuevo' then (d.data->>'createdAt')::bigint end) end,
                            -- Sellos: solo los ve quien tiene el pedido en su móvil, y cuando ya está cobrado
                            'sellos', case when coalesce((cf.d->>'fidelidad')::boolean, true) and d.data->>'status' in ('nuevo', 'listo', 'entregado') and d.data->>'pay' <> 'pendiente' then
                              (select jsonb_build_object('van', (c.data->>'veces')::int % n.cada, 'cada', n.cada)
                                 from public.docs c, (select greatest(2, coalesce((cf.d->>'fidelidadCada')::int, 10)) cada) n
                                where c.col = 'clientes' and c.id = public.slug_cliente(d.data->>'customer') and (c.data->>'veces') is not null) end,
                            'bizum', nullif(regexp_replace(coalesce(cf.d->>'bizum', ''), '[^0-9]', '', 'g'), ''))
    from public.docs d, (select coalesce((select data from public.docs where col = 'config' and id = 'app'), '{}'::jsonb) d) cf
   where d.col = 'orders' and d.id = p_id and p_token is not null and d.data->>'token' = p_token;
$function$;

notify pgrst, 'reload schema';
