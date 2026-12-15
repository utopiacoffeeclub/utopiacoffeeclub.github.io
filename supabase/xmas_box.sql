-- Utopía Xmas Box: cajas de Navidad propias en la tienda de clientes (15/12/2026).
-- Las cajas viven en docs tienda/cajas, aparte del catálogo que se copia de Puchero (tienda/catalogo),
-- así la sincronización no las toca. Para quitarlas: escóndelas desde la app o borra el doc tienda/cajas.
insert into public.docs (col, id, data, updated_at) values ('tienda', 'cajas', '{"productos": [{"id": -101, "cat": "xmas", "grupo": "UTOPÍA XMAS BOX", "nombre": "Amigo invisible", "sub": "Quedas como un rey por 20,90 €.", "desc": "Café Brasil Fazenda Boa Vista en grano (250 g) y tableta Croissant 48%. Incluye una pegatina de Bimbo navideño y una pegatina holográfica exclusivas.", "img": "img/xmas/amigo.webp", "v": [{"id": -1, "f": "", "m": "", "p": 2090}]}, {"id": -102, "cat": "xmas", "grupo": "UTOPÍA XMAS BOX", "nombre": "Carbón del bueno", "sub": "Si te has portado mal, que sea con buen cacao.", "desc": "Café Brasil Fazenda Boa Vista en grano (250 g), chocolate rallado Venezuela 55% (250 g) y tableta Filipinas 75% con nibs. Incluye una pegatina de Bimbo navideño y una pegatina holográfica exclusivas.", "img": "img/xmas/carbon.webp", "v": [{"id": -2, "f": "", "m": "", "p": 3090}]}, {"id": -103, "cat": "xmas", "grupo": "UTOPÍA XMAS BOX", "nombre": "Modo sofá", "sub": "Chocolate a la taza para domingos sin despertador.", "desc": "Chocolates rallados Tanzania 85% y Madagascar 70% (250 g cada uno) y tableta Piñón 50%. Incluye una pegatina de Bimbo navideño y una pegatina holográfica exclusivas.", "img": "img/xmas/sofa.webp", "v": [{"id": -3, "f": "", "m": "", "p": 3490}]}, {"id": -104, "cat": "xmas", "grupo": "UTOPÍA XMAS BOX", "nombre": "Te has portado bien", "sub": "Bimbo lo ha comprobado. Dos veces.", "desc": "Café Guatemala Huehuetenango en grano (250 g), crema de avellanas y chocolate (200 g), tabletas Sal 70% y Mantequilla 55%. Incluye una pegatina de Bimbo navideño y una pegatina holográfica exclusivas.", "img": "img/xmas/buenos.webp", "v": [{"id": -4, "f": "", "m": "", "p": 4490}]}, {"id": -105, "cat": "xmas", "grupo": "UTOPÍA XMAS BOX", "nombre": "PR navideño", "sub": "Para los que hacen burpees en Nochebuena.", "desc": "Café Kenia Nyota en grano (250 g), crema de pistacho 100% (200 g), tabletas Pistacho & Fresa 50% y Colombia 55%. Incluye una pegatina de Bimbo navideño y una pegatina holográfica exclusivas.", "img": "img/xmas/pr.webp", "v": [{"id": -5, "f": "", "m": "", "p": 4490}]}, {"id": -106, "cat": "xmas", "grupo": "UTOPÍA XMAS BOX", "nombre": "El Gordo", "sub": "Este año el premio no se reparte.", "desc": "Cafés Nicaragua Bethania y Guatemala Huehuetenango en grano (250 g cada uno), crema de pistacho 100% (200 g), tabletas Piñón 50%, Croissant 48% y Sal 70%. Incluye una pegatina de Bimbo navideño y una pegatina holográfica exclusivas.", "img": "img/xmas/gordo.webp", "v": [{"id": -6, "f": "", "m": "", "p": 7490}]}]}'::jsonb, now())
on conflict (col, id) do update set data = excluded.data, updated_at = now();

create or replace function public.tienda_publica()
 returns jsonb language sql stable security definer set search_path to 'public'
as $function$
  with a as (select coalesce((select data from public.docs where col = 'tienda' and id = 'ajustes'), '{}'::jsonb) as j),
       c as (select coalesce((select data from public.docs where col = 'tienda' and id = 'catalogo'), '{}'::jsonb) as j),
       x as (select coalesce((select data from public.docs where col = 'tienda' and id = 'cajas'), '{}'::jsonb) as j)
  select jsonb_build_object(
    'abierta', coalesce((a.j->>'abierta')::boolean, true),
    'recogida', coalesce(nullif(btrim(a.j->>'recogida'), ''), 'Recogida y pago en Utopía Coffee Club, los fines de semana que abrimos.'),
    't', c.j->'t',
    'productos', coalesce((select jsonb_agg(e order by ord) from jsonb_array_elements(
                              coalesce(x.j->'productos', '[]'::jsonb) || coalesce(c.j->'productos', '[]'::jsonb)) with ordinality as y(e, ord)
                            where not coalesce(a.j->'ocultos', '[]'::jsonb) @> jsonb_build_array(e->'id')), '[]'::jsonb))
  from a, c, x;
$function$;

create or replace function public.pedido_tienda_correo(p_nombre text, p_email text, p_items jsonb, p_nota text default ''::text, p_acepta boolean default false)
 returns jsonb language plpgsql security definer set search_path to 'public'
as $function$
declare
  v_aj jsonb; v_cat jsonb; v_cajas jsonb; v_nombre text; v_email text; v_nota text; it jsonb; p jsonb; v jsonb;
  v_items jsonb := '[]'::jsonb; v_qty int; v_total numeric := 0; v_n int := 0;
  v_now bigint := (extract(epoch from now()) * 1000)::bigint; v_rec int; v_id text; v_token text; v_num int;
begin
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
    'status', 'nuevo', 'pagado', false, 'createdAt', v_now, 'token', v_token, 'aceptaPrivacidad', v_now), now());
  return jsonb_build_object('id', v_id, 'token', v_token, 'num', v_num, 'total', round(v_total, 2));
end $function$;

-- 15/12/2026: en las cajas con café se elige la molienda (en grano, molido fino o molido grueso), mismo precio.
update public.docs set updated_at = now(), data = jsonb_set(data, '{productos}', (
  select jsonb_agg(case when (e->>'id')::int in (-101,-102,-104,-105,-106) and jsonb_array_length(e->'v') = 1 then jsonb_set(e, '{v}', jsonb_build_array(
    jsonb_build_object('id', (e->'v'->0->>'id')::int,      'f', '', 'm', 'En grano',      'p', (e->'v'->0->>'p')::int),
    jsonb_build_object('id', (e->'v'->0->>'id')::int - 10, 'f', '', 'm', 'Molido fino',   'p', (e->'v'->0->>'p')::int),
    jsonb_build_object('id', (e->'v'->0->>'id')::int - 20, 'f', '', 'm', 'Molido grueso', 'p', (e->'v'->0->>'p')::int)))
  else e end order by o) from jsonb_array_elements(data->'productos') with ordinality t(e, o)))
where col = 'tienda' and id = 'cajas';
