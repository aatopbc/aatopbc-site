-- ============================================================================
-- AATOPBC · Mapa de Baches · Baches reparados (desarrollado, APAGADO)
--
-- Los operadores votan "Ya no está" en un bache; con 2 operadores distintos
-- pasa a 'reparado' y sale del mapa. Un reporte nuevo en ese bache anula los
-- votos. La AATOPBC puede marcarlo reparado directo desde /panel/baches.
--
-- Todo depende de un interruptor (`baches_ajustes.reparados_activo`), que
-- empieza en false. Se enciende en /panel/baches → Baches → "Activar".
-- Mientras está apagado, las funciones de votar y marcar reparado se niegan.
--
-- Se puede correr más de una vez.
-- ============================================================================

-- ─── Interruptor ────────────────────────────────────────────────────────────
create table if not exists public.baches_ajustes (
  id               boolean primary key default true check (id),  -- una sola fila
  reparados_activo boolean not null default false,
  actualizado_en   timestamptz not null default now()
);
insert into public.baches_ajustes (id) values (true) on conflict (id) do nothing;

alter table public.baches_ajustes enable row level security;

drop policy if exists "baches: todos leen los ajustes" on public.baches_ajustes;
create policy "baches: todos leen los ajustes"
  on public.baches_ajustes for select
  to anon, authenticated
  using (true);

revoke all on public.baches_ajustes from anon, authenticated;
grant select on public.baches_ajustes to anon, authenticated, service_role;

create or replace function public.baches_reparados_activo()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select reparados_activo from public.baches_ajustes where id), false)
$$;

-- ─── Baches: cuándo se reparó y cuántos votos lleva ────────────────────────
alter table public.baches add column if not exists reparado_en timestamptz;
alter table public.baches add column if not exists votos_reparado integer not null default 0;

-- La vista pública suma el conteo de votos (sin quién votó).
create or replace view public.baches_publicos
with (security_invoker = true) as
  select id, lat, lng, confirmaciones, primer_reporte_en, ultimo_reporte_en, votos_reparado
  from public.baches
  where estado = 'activo';

grant select (id, lat, lng, confirmaciones, estado, primer_reporte_en, ultimo_reporte_en, votos_reparado)
  on public.baches to anon;
grant select on public.baches_publicos to anon, authenticated, service_role;

-- ─── Votos "Ya no está" ─────────────────────────────────────────────────────
create table if not exists public.bache_votos_reparado (
  id          uuid primary key default gen_random_uuid(),
  bache_id    uuid not null references public.baches(id) on delete cascade,
  operador_id uuid not null references public.bache_operadores(id) on delete cascade,
  creado_en   timestamptz not null default now(),
  -- Un reporte nuevo en el bache anula los votos (sigue ahí).
  anulado_en  timestamptz
);
-- Un voto vigente por operador y bache.
create unique index if not exists bache_votos_vigentes
  on public.bache_votos_reparado (bache_id, operador_id) where anulado_en is null;

alter table public.bache_votos_reparado enable row level security;

drop policy if exists "baches: la AATOPBC ve los votos" on public.bache_votos_reparado;
create policy "baches: la AATOPBC ve los votos"
  on public.bache_votos_reparado for select
  to authenticated
  using (public.soy_admin());

revoke all on public.bache_votos_reparado from anon, authenticated;
grant select on public.bache_votos_reparado to authenticated;
grant select, insert, update on public.bache_votos_reparado to service_role;

-- ─── Votar "Ya no está" (servidor del sitio, operador con sesión) ──────────
-- Resultado (jsonb): { resultado, votos }
--   'voto'      → se contó; el bache sigue en el mapa
--   'reparado'  → llegó a 2 operadores distintos: sale del mapa
--   'ya_votado' → ese operador ya había votado este bache
create or replace function public.baches_votar_reparado(p_operador_id uuid, p_bache_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_votos integer;
  v_necesarios constant integer := 2;
begin
  if not public.baches_reparados_activo() then
    raise exception 'baches:reparados_inactivo' using errcode = 'P0001';
  end if;
  perform pg_advisory_xact_lock(hashtext('public.baches_registrar_reporte'));

  if (select estado from public.bache_operadores where id = p_operador_id) is distinct from 'activo' then
    raise exception 'baches:operador_inactivo' using errcode = 'P0001';
  end if;
  if (select estado from public.baches where id = p_bache_id) is distinct from 'activo' then
    raise exception 'baches:bache_no_activo' using errcode = 'P0001';
  end if;

  if exists (select 1 from public.bache_votos_reparado
             where bache_id = p_bache_id and operador_id = p_operador_id and anulado_en is null) then
    return jsonb_build_object('resultado', 'ya_votado',
      'votos', (select votos_reparado from public.baches where id = p_bache_id));
  end if;

  insert into public.bache_votos_reparado (bache_id, operador_id) values (p_bache_id, p_operador_id);
  select count(distinct operador_id) into v_votos
  from public.bache_votos_reparado where bache_id = p_bache_id and anulado_en is null;

  if v_votos >= v_necesarios then
    update public.baches
      set estado = 'reparado', reparado_en = now(), votos_reparado = v_votos
      where id = p_bache_id;
    return jsonb_build_object('resultado', 'reparado', 'votos', v_votos);
  end if;

  update public.baches set votos_reparado = v_votos where id = p_bache_id;
  return jsonb_build_object('resultado', 'voto', 'votos', v_votos);
end;
$$;

-- ─── Reportar un bache: ahora también anula los votos "Ya no está" ─────────
-- Igual que en 20261214000000_baches.sql, más el bloque marcado (★).
create or replace function public.baches_registrar_reporte(
  p_operador_id uuid,
  p_lat double precision,
  p_lng double precision,
  p_precision_m real,
  p_id_cliente uuid default null,
  p_capturado_en timestamptz default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_estado    text;
  v_bache     uuid;
  v_capturado timestamptz;
  v_dlat      constant double precision := 0.0006;  -- ≈ 66 m
  v_dlng      double precision;
begin
  perform pg_advisory_xact_lock(hashtext('public.baches_registrar_reporte'));

  if p_id_cliente is not null then
    select bache_id into v_bache from public.bache_reportes where id_cliente = p_id_cliente;
    if found then
      return jsonb_build_object('resultado', 'duplicado', 'bache_id', v_bache);
    end if;
  end if;

  select estado into v_estado from public.bache_operadores where id = p_operador_id;
  if v_estado is distinct from 'activo' then
    raise exception 'baches:operador_inactivo' using errcode = 'P0001';
  end if;

  if p_lat is null or p_lng is null or p_lat not between 22 and 34 or p_lng not between -118 and -108 then
    raise exception 'baches:fuera_de_zona' using errcode = 'P0001';
  end if;
  if p_precision_m is null or p_precision_m > 50 then
    raise exception 'baches:gps_debil' using errcode = 'P0001';
  end if;

  if (select count(*) from public.bache_reportes
      where operador_id = p_operador_id and creado_en > now() - interval '24 hours') >= 60 then
    raise exception 'baches:limite_diario' using errcode = 'P0001';
  end if;

  v_capturado := least(greatest(coalesce(p_capturado_en, now()), now() - interval '7 days'), now());

  v_dlng := v_dlat / greatest(cos(radians(p_lat)), 0.1);
  select b.id into v_bache
  from public.baches b
  where b.estado = 'activo'
    and b.ultimo_reporte_en > now() - interval '90 days'
    and b.lat between p_lat - v_dlat and p_lat + v_dlat
    and b.lng between p_lng - v_dlng and p_lng + v_dlng
    and public.bache_distancia_m(b.lat, b.lng, p_lat, p_lng) <= 50
  order by public.bache_distancia_m(b.lat, b.lng, p_lat, p_lng)
  limit 1;

  if v_bache is null then
    insert into public.baches (lat, lng) values (p_lat, p_lng) returning id into v_bache;
    insert into public.bache_reportes (bache_id, operador_id, lat, lng, precision_m, id_cliente, capturado_en)
    values (v_bache, p_operador_id, p_lat, p_lng, p_precision_m, p_id_cliente, v_capturado);
    return jsonb_build_object('resultado', 'nuevo', 'bache_id', v_bache);
  end if;

  -- ★ Alguien lo vio otra vez: los votos "Ya no está" dejan de contar.
  update public.bache_votos_reparado set anulado_en = now()
    where bache_id = v_bache and anulado_en is null;
  update public.baches set votos_reparado = 0 where id = v_bache and votos_reparado <> 0;

  if exists (select 1 from public.bache_reportes
             where bache_id = v_bache and operador_id = p_operador_id
               and creado_en > now() - interval '24 hours') then
    return jsonb_build_object('resultado', 'repetido', 'bache_id', v_bache);
  end if;

  insert into public.bache_reportes (bache_id, operador_id, lat, lng, precision_m, id_cliente, capturado_en)
  values (v_bache, p_operador_id, p_lat, p_lng, p_precision_m, p_id_cliente, v_capturado);

  update public.baches
    set confirmaciones = (select count(distinct operador_id) from public.bache_reportes where bache_id = v_bache),
        ultimo_reporte_en = now()
    where id = v_bache;

  return jsonb_build_object('resultado', 'confirmado', 'bache_id', v_bache);
end;
$$;

-- ─── Administración ─────────────────────────────────────────────────────────
create or replace function public.baches_admin_reparado(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.soy_admin() then
    raise exception 'Solo la AATOPBC puede marcar baches reparados' using errcode = '42501';
  end if;
  if not public.baches_reparados_activo() then
    raise exception 'baches:reparados_inactivo' using errcode = 'P0001';
  end if;
  update public.baches
    set estado = 'reparado', reparado_en = now()
    where id = p_id and estado = 'activo';
end;
$$;

-- Encender o apagar la opción de reparados.
create or replace function public.baches_admin_activar_reparados(p_activo boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.soy_admin() then
    raise exception 'Solo la AATOPBC puede cambiar esta opción' using errcode = '42501';
  end if;
  update public.baches_ajustes set reparados_activo = p_activo, actualizado_en = now() where id;
end;
$$;

-- ─── Permisos de las funciones ──────────────────────────────────────────────
revoke all on function public.baches_reparados_activo() from public;
revoke all on function public.baches_votar_reparado(uuid, uuid) from public, anon, authenticated;
revoke all on function public.baches_registrar_reporte(uuid, double precision, double precision, real, uuid, timestamptz)
  from public, anon, authenticated;
revoke all on function public.baches_admin_reparado(uuid) from public, anon;
revoke all on function public.baches_admin_activar_reparados(boolean) from public, anon;

grant execute on function public.baches_reparados_activo() to anon, authenticated, service_role;
grant execute on function public.baches_votar_reparado(uuid, uuid) to service_role;
grant execute on function public.baches_registrar_reporte(uuid, double precision, double precision, real, uuid, timestamptz)
  to service_role;
grant execute on function public.baches_admin_reparado(uuid) to authenticated;
grant execute on function public.baches_admin_activar_reparados(boolean) to authenticated;
