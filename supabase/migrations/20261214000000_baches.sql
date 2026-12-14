-- ============================================================================
-- AATOPBC · Mapa de Baches (fase 1) · aatopbc.com/baches
--
-- Los operadores de las empresas registran baches con un toque desde el mapa.
-- Los visitantes ven el mapa sin datos de nadie.
--
-- - `bache_operadores`: quién puede reportar. Entran con WhatsApp + PIN; la
--   sesión la firma el servidor del sitio (no son usuarios de Supabase). Solo
--   el servidor (llave secreta, rol service_role) los lee para el login.
-- - `baches`: un punto por bache. Lo público sale de la vista
--   `baches_publicos` (sin operadores).
-- - `bache_reportes`: cada toque de "Bache aquí", con quién y desde dónde.
-- - La AATOPBC (administradores del panel, `soy_admin()`) aprueba, da de baja
--   y elimina con su sesión del panel, mediante las funciones `baches_admin_*`.
-- - Agrupar y contar confirmaciones lo hace `baches_registrar_reporte()` en
--   una sola transacción, para que dos toques casi al mismo tiempo no creen
--   dos baches.
--
-- Se puede correr más de una vez.
-- ============================================================================

-- ─── Operadores ─────────────────────────────────────────────────────────────
create table if not exists public.bache_operadores (
  id                uuid primary key default gen_random_uuid(),
  nombre            text not null check (length(trim(nombre)) between 2 and 80),
  empresa           text not null check (length(trim(empresa)) between 2 and 120),
  whatsapp          text not null unique check (whatsapp ~ '^[0-9]{10}$'),
  -- Fase 2 agregará más roles (por ejemplo autoridades): se amplía el check.
  rol               text not null default 'operador' check (rol in ('operador')),
  estado            text not null default 'pendiente'
                      check (estado in ('pendiente', 'activo', 'baja', 'rechazado')),
  pin_hash          text check (pin_hash is null or pin_hash like 'scrypt$%'),
  -- Sube al aprobar, regenerar el PIN o dar de baja: las sesiones anteriores
  -- dejan de valer.
  sesion_version    integer not null default 1,
  intentos_fallidos integer not null default 0,
  bloqueado_hasta   timestamptz,
  creado_en         timestamptz not null default now(),
  aprobado_en       timestamptz,
  actualizado_en    timestamptz not null default now()
);
create index if not exists bache_operadores_estado on public.bache_operadores (estado);

alter table public.bache_operadores enable row level security;

-- ─── Baches ─────────────────────────────────────────────────────────────────
create table if not exists public.baches (
  id                uuid primary key default gen_random_uuid(),
  lat               double precision not null check (lat between 22 and 34),
  lng               double precision not null check (lng between -118 and -108),
  -- Operadores distintos que lo han reportado.
  confirmaciones    integer not null default 1 check (confirmaciones >= 1),
  -- Fase 2: 'reparado'.
  estado            text not null default 'activo' check (estado in ('activo', 'eliminado', 'reparado')),
  primer_reporte_en timestamptz not null default now(),
  ultimo_reporte_en timestamptz not null default now(),
  eliminado_en      timestamptz
);
create index if not exists baches_activos_pos on public.baches (lat, lng) where estado = 'activo';

alter table public.baches enable row level security;

-- ─── Reportes ───────────────────────────────────────────────────────────────
create table if not exists public.bache_reportes (
  id           uuid primary key default gen_random_uuid(),
  bache_id     uuid not null references public.baches(id) on delete cascade,
  operador_id  uuid not null references public.bache_operadores(id) on delete cascade,
  lat          double precision not null,
  lng          double precision not null,
  precision_m  real not null check (precision_m >= 0),
  -- Lo genera el celular: si la cola sin conexión reenvía, no se duplica.
  id_cliente   uuid unique,
  -- Cuándo tocó el botón (puede ser antes si estaba sin señal).
  capturado_en timestamptz not null default now(),
  creado_en    timestamptz not null default now()
);
create index if not exists bache_reportes_operador on public.bache_reportes (operador_id, creado_en);
create index if not exists bache_reportes_bache on public.bache_reportes (bache_id, operador_id);

alter table public.bache_reportes enable row level security;

-- ─── Vista pública ──────────────────────────────────────────────────────────
-- security_invoker: respeta las reglas de `baches` (solo activos y solo estas
-- columnas para visitantes). Nunca incluye operadores.
create or replace view public.baches_publicos
with (security_invoker = true) as
  select id, lat, lng, confirmaciones, primer_reporte_en, ultimo_reporte_en
  from public.baches
  where estado = 'activo';

-- ─── Reglas por fila ────────────────────────────────────────────────────────
drop policy if exists "baches: todos ven los activos" on public.baches;
create policy "baches: todos ven los activos"
  on public.baches for select
  to anon, authenticated
  using (estado = 'activo');

drop policy if exists "baches: la AATOPBC ve todos" on public.baches;
create policy "baches: la AATOPBC ve todos"
  on public.baches for select
  to authenticated
  using (public.soy_admin());

drop policy if exists "baches: la AATOPBC ve los operadores" on public.bache_operadores;
create policy "baches: la AATOPBC ve los operadores"
  on public.bache_operadores for select
  to authenticated
  using (public.soy_admin());

drop policy if exists "baches: la AATOPBC ve los reportes" on public.bache_reportes;
create policy "baches: la AATOPBC ve los reportes"
  on public.bache_reportes for select
  to authenticated
  using (public.soy_admin());

-- ─── Permisos ───────────────────────────────────────────────────────────────
-- Supabase da todos los permisos a anon y authenticated en cada tabla nueva:
-- se quitan y se dejan solo lecturas. Nadie escribe directo: todo pasa por
-- las funciones de abajo.
revoke all on public.bache_operadores, public.baches, public.bache_reportes, public.baches_publicos
  from anon, authenticated;

-- `estado` hace falta para el filtro de la vista; no es un dato sensible.
grant select (id, lat, lng, confirmaciones, estado, primer_reporte_en, ultimo_reporte_en)
  on public.baches to anon;
grant select on public.baches to authenticated;
grant select on public.baches_publicos to anon, authenticated;
-- El PIN (su hash) y los intentos nunca salen hacia el navegador.
grant select (id, nombre, empresa, whatsapp, rol, estado, creado_en, aprobado_en)
  on public.bache_operadores to authenticated;
grant select on public.bache_reportes to authenticated;

-- El servidor del sitio (llave secreta).
grant select, insert, update on public.bache_operadores, public.baches, public.bache_reportes
  to service_role;
grant select on public.baches_publicos to service_role;

-- ─── Distancia en metros (fórmula del haversine) ────────────────────────────
create or replace function public.bache_distancia_m(
  lat1 double precision, lng1 double precision,
  lat2 double precision, lng2 double precision
)
returns double precision
language sql
immutable
set search_path = ''
as $$
  select 2 * 6371000 * asin(sqrt(
    power(sin(radians(lat2 - lat1) / 2), 2)
    + cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2)
  ))
$$;

-- ─── Registro (formulario público, vía servidor) ────────────────────────────
-- Devuelve 'pendiente'. Un número rechazado puede volver a solicitar.
create or replace function public.baches_registrar_operador(
  p_nombre text, p_empresa text, p_whatsapp text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_estado text;
begin
  select estado into v_estado from public.bache_operadores where whatsapp = p_whatsapp for update;

  if v_estado = 'pendiente' then
    raise exception 'baches:ya_solicitado' using errcode = 'P0001';
  elsif v_estado = 'activo' then
    raise exception 'baches:ya_activo' using errcode = 'P0001';
  elsif v_estado = 'baja' then
    raise exception 'baches:dado_de_baja' using errcode = 'P0001';
  elsif v_estado = 'rechazado' then
    update public.bache_operadores
      set nombre = trim(p_nombre), empresa = trim(p_empresa), estado = 'pendiente',
          creado_en = now(), actualizado_en = now()
      where whatsapp = p_whatsapp;
  else
    insert into public.bache_operadores (nombre, empresa, whatsapp)
    values (trim(p_nombre), trim(p_empresa), p_whatsapp);
  end if;
  return 'pendiente';
end;
$$;

-- ─── Intentos de entrada (5 fallidos bloquean 15 minutos) ───────────────────
-- Devuelve hasta cuándo queda bloqueado (null si todavía no).
create or replace function public.baches_intento_fallido(p_id uuid)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hasta timestamptz;
begin
  update public.bache_operadores
    set intentos_fallidos = case when intentos_fallidos + 1 >= 5 then 0 else intentos_fallidos + 1 end,
        bloqueado_hasta   = case when intentos_fallidos + 1 >= 5 then now() + interval '15 minutes'
                                 else bloqueado_hasta end
    where id = p_id
    returning bloqueado_hasta into v_hasta;
  return case when v_hasta > now() then v_hasta else null end;
end;
$$;

create or replace function public.baches_intento_exitoso(p_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.bache_operadores
    set intentos_fallidos = 0, bloqueado_hasta = null
    where id = p_id
$$;

-- ─── Reportar un bache ──────────────────────────────────────────────────────
-- Resultado (jsonb): { resultado, bache_id }
--   'nuevo'      → se creó un bache
--   'confirmado' → se sumó a un bache a ≤ 50 m reportado en los últimos 90 días
--   'repetido'   → el mismo operador ya lo reportó en las últimas 24 h: no cuenta
--   'duplicado'  → ese reporte (id_cliente) ya había llegado: no hace nada
-- `confirmaciones` cuenta operadores distintos: el mismo operador nunca suma
-- dos veces, pero después de 24 h su reporte sí actualiza "último reporte".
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
  -- Un reporte a la vez: el volumen es bajo y así no se crean dos baches
  -- para el mismo hoyo.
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

  -- Hora del toque: no en el futuro ni de hace más de 7 días.
  v_capturado := least(greatest(coalesce(p_capturado_en, now()), now() - interval '7 days'), now());

  -- El bache activo más cercano a ≤ 50 m, reportado en los últimos 90 días.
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

-- ─── Administración (sesión del panel, solo la AATOPBC) ─────────────────────
-- El PIN lo genera el servidor del sitio; aquí solo llega su hash.
create or replace function public.baches_admin_aprobar(p_id uuid, p_pin_hash text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.soy_admin() then
    raise exception 'Solo la AATOPBC puede aprobar operadores' using errcode = '42501';
  end if;
  update public.bache_operadores
    set estado = 'activo', pin_hash = p_pin_hash, aprobado_en = now(),
        sesion_version = sesion_version + 1, intentos_fallidos = 0, bloqueado_hasta = null,
        actualizado_en = now()
    where id = p_id and estado = 'pendiente';
  if not found then
    raise exception 'baches:no_pendiente' using errcode = 'P0001';
  end if;
end;
$$;

create or replace function public.baches_admin_rechazar(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.soy_admin() then
    raise exception 'Solo la AATOPBC puede rechazar solicitudes' using errcode = '42501';
  end if;
  update public.bache_operadores
    set estado = 'rechazado', actualizado_en = now()
    where id = p_id and estado = 'pendiente';
  if not found then
    raise exception 'baches:no_pendiente' using errcode = 'P0001';
  end if;
end;
$$;

create or replace function public.baches_admin_nuevo_pin(p_id uuid, p_pin_hash text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.soy_admin() then
    raise exception 'Solo la AATOPBC puede cambiar el PIN' using errcode = '42501';
  end if;
  update public.bache_operadores
    set pin_hash = p_pin_hash, sesion_version = sesion_version + 1,
        intentos_fallidos = 0, bloqueado_hasta = null, actualizado_en = now()
    where id = p_id and estado = 'activo';
  if not found then
    raise exception 'baches:no_activo' using errcode = 'P0001';
  end if;
end;
$$;

create or replace function public.baches_admin_dar_de_baja(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.soy_admin() then
    raise exception 'Solo la AATOPBC puede dar de baja' using errcode = '42501';
  end if;
  update public.bache_operadores
    set estado = 'baja', pin_hash = null, sesion_version = sesion_version + 1, actualizado_en = now()
    where id = p_id and estado = 'activo';
  if not found then
    raise exception 'baches:no_activo' using errcode = 'P0001';
  end if;
end;
$$;

-- Borrado suave: deja de verse en el mapa; los reportes se conservan.
create or replace function public.baches_admin_eliminar(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.soy_admin() then
    raise exception 'Solo la AATOPBC puede eliminar baches' using errcode = '42501';
  end if;
  update public.baches
    set estado = 'eliminado', eliminado_en = now()
    where id = p_id and estado = 'activo';
end;
$$;

-- ─── Permisos de las funciones ──────────────────────────────────────────────
revoke all on function public.bache_distancia_m(double precision, double precision, double precision, double precision)
  from public, anon, authenticated;
revoke all on function public.baches_registrar_operador(text, text, text) from public, anon, authenticated;
revoke all on function public.baches_intento_fallido(uuid) from public, anon, authenticated;
revoke all on function public.baches_intento_exitoso(uuid) from public, anon, authenticated;
revoke all on function public.baches_registrar_reporte(uuid, double precision, double precision, real, uuid, timestamptz)
  from public, anon, authenticated;
revoke all on function public.baches_admin_aprobar(uuid, text) from public, anon;
revoke all on function public.baches_admin_rechazar(uuid) from public, anon;
revoke all on function public.baches_admin_nuevo_pin(uuid, text) from public, anon;
revoke all on function public.baches_admin_dar_de_baja(uuid) from public, anon;
revoke all on function public.baches_admin_eliminar(uuid) from public, anon;

grant execute on function public.baches_registrar_operador(text, text, text) to service_role;
grant execute on function public.baches_intento_fallido(uuid) to service_role;
grant execute on function public.baches_intento_exitoso(uuid) to service_role;
grant execute on function public.baches_registrar_reporte(uuid, double precision, double precision, real, uuid, timestamptz)
  to service_role;
grant execute on function public.baches_admin_aprobar(uuid, text) to authenticated;
grant execute on function public.baches_admin_rechazar(uuid) to authenticated;
grant execute on function public.baches_admin_nuevo_pin(uuid, text) to authenticated;
grant execute on function public.baches_admin_dar_de_baja(uuid) to authenticated;
grant execute on function public.baches_admin_eliminar(uuid) to authenticated;
