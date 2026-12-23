-- PROPUESTA (sin aplicar, espera el sí de Mario). Va después de xmas_box.sql.
-- Tienda: un envío repetido por un corte de red devuelve el pedido que ya entró, en vez de crear otro. Igual que p_clave en pedidos_y_datos.sql.
-- Compatible con la página publicada: p_clave es opcional. Orden: 1) este SQL; 2) la página. Al revés, la tienda dejaría de admitir pedidos.
-- Antes de aplicarlo: comparar con la función que hay en la base (pg_get_functiondef), por si ha cambiado desde xmas_box.sql,
-- y mirar que el aviso por correo salga al insertar el pedido (el repetido no inserta nada, así que no avisa dos veces).

begin;
-- Se quita la de 5 datos: si quedaran las dos, la llamada sin p_clave sería ambigua y fallaría
drop function if exists public.pedido_tienda_correo(text, text, jsonb, text, boolean);
create function public.pedido_tienda_correo(p_nombre text, p_email text, p_items jsonb, p_nota text default ''::text, p_acepta boolean default false, p_clave text default null)
 returns jsonb language plpgsql security definer set search_path to 'public'
as $function$
declare
  v_aj jsonb; v_cat jsonb; v_cajas jsonb; v_nombre text; v_email text; v_nota text; it jsonb; p jsonb; v jsonb; f jsonb;
  v_items jsonb := '[]'::jsonb; v_qty int; v_total numeric := 0; v_n int := 0;
  v_now bigint := (extract(epoch from now()) * 1000)::bigint; v_rec int; v_id text; v_token text; v_num int;
begin
  -- Mismo envío repetido: se devuelve el pedido que ya entró
  p_clave := nullif(left(regexp_replace(coalesce(p_clave, ''), '[^A-Za-z0-9-]', '', 'g'), 60), '');
  if length(p_clave) < 16 then p_clave := null; end if;
  if p_clave is not null then
    perform pg_advisory_xact_lock(hashtext('utopia_clave_tienda'), hashtext(p_clave));
    select jsonb_build_object('id', d.id, 'token', d.data->>'token', 'num', d.data->'num', 'total', d.data->'total') into f
      from public.docs d
     where d.col = 'tienda_pedidos' and d.data->>'clave' = p_clave and (d.data->>'createdAt')::bigint > v_now - 2 * 86400000::bigint limit 1;
    if f is not null then return f; end if;
  end if;

  select coalesce(data, '{}'::jsonb) into v_aj from public.docs where col = 'tienda' and id = 'ajustes';
  v_aj := coalesce(v_aj, '{}'::jsonb);
  if not coalesce((v_aj->>'abierta')::boolean, true) then raise exception 'cerrado' using errcode = 'P0001'; end if;
  select data->'productos' into v_cat from public.docs where col = 'tienda' and id = 'catalogo';
  select data->'productos' into v_cajas from public.docs where col = 'tienda' and id = 'cajas';
  v_cat := coalesce(v_cajas, '[]'::jsonb) || coalesce(v_cat, '[]'::jsonb);
  if jsonb_array_length(v_cat) = 0 then raise exception 'cerrado' using errcode = 'P0001'; end if;

  v_nombre := left(btrim(regexp_replace(coalesce(p_nombre, ''), '[[:cntrl:]<>]', '', 'g')), 40);
  if length(v_nombre) < 2 then raise exception 'nombre' using errcode = 'P0001'; end if;
  v_email := lower(left(btrim(coalesce(p_email, '')), 120));
  if v_email !~ '^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$' then raise exception 'correo' using errcode = 'P0001'; end if;
  if not coalesce(p_acepta, false) then raise exception 'privacidad' using errcode = 'P0001'; end if;
  v_nota := left(btrim(regexp_replace(coalesce(p_nota, ''), '[[:cntrl:]<>]', ' ', 'g')), 200);
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 20 then
    raise exception 'productos' using errcode = 'P0001';
  end if;

  select count(*) into v_rec from public.docs
   where col = 'tienda_pedidos' and data->>'status' = 'nuevo' and (data->>'createdAt')::bigint > v_now - 60 * 60 * 1000;
  if v_rec >= 25 then raise exception 'lleno' using errcode = 'P0001'; end if;

  for it in select * from jsonb_array_elements(p_items) loop
    if jsonb_typeof(it) <> 'object' or jsonb_typeof(it->'v') <> 'number' then raise exception 'productos' using errcode = 'P0001'; end if;
    p := null; v := null;
    select e, x into p, v
      from jsonb_array_elements(v_cat) e, jsonb_array_elements(e->'v') x
     where x->'id' = it->'v' and not coalesce(v_aj->'ocultos', '[]'::jsonb) @> jsonb_build_array(e->'id')
     limit 1;
    if v is null then raise exception 'agotado' using errcode = 'P0001'; end if;
    v_qty := greatest(1, least(20, coalesce(case when jsonb_typeof(it->'q') = 'number' then (it->>'q')::numeric::int end, 1)));
    v_items := v_items || jsonb_build_array(jsonb_build_object(
      'pid', p->'id', 'vid', v->'id', 'nombre', p->>'nombre', 'sub', coalesce(p->>'sub', ''), 'cat', p->>'cat',
      'f', coalesce(v->>'f', ''), 'm', coalesce(v->>'m', ''), 'qty', v_qty, 'price', round((v->>'p')::numeric / 100, 2)));
    v_total := v_total + v_qty * (v->>'p')::numeric / 100;
    v_n := v_n + v_qty;
  end loop;
  if v_n > 60 then raise exception 'productos' using errcode = 'P0001'; end if;

  perform pg_advisory_xact_lock(778202);
  select coalesce(max((data->>'num')::int), 0) + 1 into v_num from public.docs where col = 'tienda_pedidos';
  v_id := 't-' || substr(md5(random()::text || clock_timestamp()::text), 1, 16);
  v_token := substr(md5(random()::text || clock_timestamp()::text || v_id), 1, 24);
  insert into public.docs (col, id, data, updated_at) values ('tienda_pedidos', v_id, jsonb_build_object(
    'num', v_num, 'cliente', v_nombre, 'email', v_email, 'tel', '', 'nota', v_nota, 'items', v_items, 'total', round(v_total, 2),
    'status', 'nuevo', 'pagado', false, 'createdAt', v_now, 'token', v_token, 'aceptaPrivacidad', v_now)
    || case when p_clave is null then '{}'::jsonb else jsonb_build_object('clave', p_clave) end, now());
  return jsonb_build_object('id', v_id, 'token', v_token, 'num', v_num, 'total', round(v_total, 2));
end $function$;
revoke all on function public.pedido_tienda_correo(text, text, jsonb, text, boolean, text) from public;
grant execute on function public.pedido_tienda_correo(text, text, jsonb, text, boolean, text) to anon, authenticated, service_role;
commit;
notify pgrst, 'reload schema';

-- Después, en pedir.html (tienda): mandar p_clave como en la cafetería (claveDe con nombre, correo, productos y nota; otra clave distinta, «utopia_tienda_clave»),
-- guardarla 24 h, borrarla solo cuando llegue el pedido, y cambiar el aviso de corte por «Vuelve a pulsar: si ya nos había llegado, no saldrá dos veces».
