-- ============================================================================
-- AATOPBC · Panel de socios · Observatorio Turístico (piloto 2027)
--
-- Cada lunes las empresas reportan, por tipo de servicio, cuántos servicios
-- realizaron y cuántas personas atendieron la semana anterior. Una vez al mes
-- confirman el total, el estado de la cifra y su fuente (cierre mensual).
-- No se guardan tarifas, ingresos ni datos de clientes.
--
-- - `obs_empresas`: empresas habilitadas y los tipos de servicio que ofrece
--   cada una. Solo la AATOPBC habilita; cada empresa elige sus tipos.
-- - `obs_semanas`: corte semanal (una fila por empresa, semana y tipo).
-- - `obs_meses`: cierre mensual (una fila por empresa, mes y tipo). Es la
--   base oficial del Observatorio.
-- - Cifras individuales: cada empresa ve solo las suyas; la AATOPBC ve todas.
-- - Nada se escribe directo en las tablas: todo pasa por funciones obs_*()
--   que revisan quién escribe. La AATOPBC puede capturar por una empresa
--   (por ejemplo, al convertir su bitácora).
-- - Servicios y personas en null = "sin dato" (hubo operación, falta la
--   cifra). El 0 es "no hubo actividad".
-- Se puede correr más de una vez.
-- ============================================================================

-- ─── Empresas habilitadas y sus tipos de servicio ──────────────────────────
create table if not exists public.obs_empresas (
  empresa_id     uuid primary key references public.empresas(id) on delete cascade,
  habilitada     boolean not null default true,
  tipos          text[] not null default '{}'
                   check (tipos <@ array['transporte', 'tours', 'agencia', 'grupos']::text[]),
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

alter table public.obs_empresas enable row level security;

drop trigger if exists obs_empresas_actualizado on public.obs_empresas;
create trigger obs_empresas_actualizado
  before update on public.obs_empresas
  for each row execute function public.tocar_actualizado();

-- ¿La empresa del usuario está en el Observatorio?
create or replace function public.en_observatorio()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.obs_empresas o
    where o.empresa_id = public.mi_empresa() and o.habilitada
  )
$$;

-- Tipos de servicio de una empresa si quien llama puede capturar por ella
-- (la propia empresa habilitada, o la AATOPBC). null = sin permiso.
create or replace function public.obs_tipos_si_puedo(p_empresa uuid)
returns text[]
language sql
stable
security definer
set search_path = ''
as $$
  select o.tipos from public.obs_empresas o
  where o.empresa_id = p_empresa
    and o.habilitada
    and (p_empresa = public.mi_empresa() or public.soy_admin())
$$;

-- ─── Corte semanal ─────────────────────────────────────────────────────────
create table if not exists public.obs_semanas (
  empresa_id     uuid not null references public.empresas(id) on delete cascade,
  -- Lunes de la semana reportada (lunes a domingo).
  semana         date not null check (extract(isodow from semana) = 1),
  tipo           text not null check (tipo in ('transporte', 'tours', 'agencia', 'grupos')),
  servicios      integer check (servicios between 0 and 100000),
  personas       integer check (personas between 0 and 1000000),
  capturado_por  uuid default auth.uid(),
  actualizado_en timestamptz not null default now(),
  primary key (empresa_id, semana, tipo),
  constraint obs_semana_sin_dato check ((servicios is null) = (personas is null)),
  constraint obs_semana_personas check (personas >= servicios and (servicios = 0) = (personas = 0))
);

alter table public.obs_semanas enable row level security;

-- ─── Cierre mensual ────────────────────────────────────────────────────────
create table if not exists public.obs_meses (
  empresa_id     uuid not null references public.empresas(id) on delete cascade,
  -- Primer día del mes.
  mes            date not null check (extract(day from mes) = 1),
  tipo           text not null check (tipo in ('transporte', 'tours', 'agencia', 'grupos')),
  servicios      integer check (servicios between 0 and 500000),
  personas       integer check (personas between 0 and 5000000),
  estado         text not null check (estado in ('registro', 'estimado', 'sin_dato')),
  fuente         text not null default ''
                   check (fuente in ('', 'manifiesto', 'agenda', 'reservas', 'bitacora', 'otro')),
  capturado_por  uuid default auth.uid(),
  actualizado_en timestamptz not null default now(),
  primary key (empresa_id, mes, tipo),
  constraint obs_mes_sin_dato check (
    (servicios is null) = (personas is null) and (estado = 'sin_dato') = (servicios is null)
  ),
  constraint obs_mes_personas check (personas >= servicios and (servicios = 0) = (personas = 0))
);

alter table public.obs_meses enable row level security;

-- ─── Lectura ───────────────────────────────────────────────────────────────
drop policy if exists "obs: empresa o AATOPBC leen" on public.obs_empresas;
create policy "obs: empresa o AATOPBC leen"
  on public.obs_empresas for select
  to authenticated
  using (empresa_id = public.mi_empresa() or public.soy_admin());

drop policy if exists "obs: cada empresa ve sus semanas" on public.obs_semanas;
create policy "obs: cada empresa ve sus semanas"
  on public.obs_semanas for select
  to authenticated
  using ((empresa_id = public.mi_empresa() and public.en_observatorio()) or public.soy_admin());

drop policy if exists "obs: cada empresa ve sus meses" on public.obs_meses;
create policy "obs: cada empresa ve sus meses"
  on public.obs_meses for select
  to authenticated
  using ((empresa_id = public.mi_empresa() and public.en_observatorio()) or public.soy_admin());

-- ─── Escritura (solo por funciones) ────────────────────────────────────────

-- La AATOPBC habilita o quita a una empresa. Quitarla conserva sus tipos y
-- sus cifras; al volver a habilitarla sigue donde se quedó.
create or replace function public.obs_habilitar(p_empresa uuid, p_habilitada boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.soy_admin() then
    raise exception 'Solo la AATOPBC habilita empresas en el Observatorio' using errcode = '42501';
  end if;
  insert into public.obs_empresas (empresa_id, habilitada)
  values (p_empresa, p_habilitada)
  on conflict (empresa_id) do update set habilitada = excluded.habilitada;
end;
$$;

-- La empresa (o la AATOPBC) marca qué tipos de servicio ofrece.
create or replace function public.obs_guardar_tipos(p_empresa uuid, p_tipos text[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.obs_tipos_si_puedo(p_empresa) is null then
    raise exception 'Sin acceso al Observatorio' using errcode = '42501';
  end if;
  if coalesce(cardinality(p_tipos), 0) = 0 then
    raise exception 'Marca al menos un tipo de servicio' using errcode = 'P0001';
  end if;
  update public.obs_empresas
  set tipos = (select array_agg(distinct t order by t) from unnest(p_tipos) t)
  where empresa_id = p_empresa;
end;
$$;

-- Revisa que cada línea sea de un tipo de la empresa y que no se repita.
create or replace function public.obs_revisar_lineas(p_lineas jsonb, p_tipos text[])
returns void
language plpgsql
immutable
set search_path = ''
as $$
begin
  if jsonb_typeof(p_lineas) is distinct from 'array' or jsonb_array_length(p_lineas) = 0 then
    raise exception 'Faltan las cifras' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from jsonb_array_elements(p_lineas) l
    where not coalesce(l ->> 'tipo' = any (p_tipos), false)
  ) then
    raise exception 'Tipo de servicio no marcado por la empresa' using errcode = 'P0001';
  end if;
  if (select count(distinct l ->> 'tipo') from jsonb_array_elements(p_lineas) l)
     <> jsonb_array_length(p_lineas) then
    raise exception 'Tipo de servicio repetido' using errcode = 'P0001';
  end if;
end;
$$;

-- Corte semanal: reemplaza lo capturado para esa semana. Solo semanas ya
-- terminadas (el lunes se captura la semana anterior).
create or replace function public.obs_guardar_semana(p_empresa uuid, p_semana date, p_lineas jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tipos text[] := public.obs_tipos_si_puedo(p_empresa);
begin
  if v_tipos is null then
    raise exception 'Sin acceso al Observatorio' using errcode = '42501';
  end if;
  if p_semana is null or extract(isodow from p_semana) <> 1
     or p_semana < date '2025-12-29' or p_semana + 7 > public.hoy_tijuana() then
    raise exception 'Semana no válida: solo semanas ya terminadas' using errcode = 'P0001';
  end if;
  perform public.obs_revisar_lineas(p_lineas, v_tipos);

  delete from public.obs_semanas where empresa_id = p_empresa and semana = p_semana;
  insert into public.obs_semanas (empresa_id, semana, tipo, servicios, personas)
  select p_empresa, p_semana, l ->> 'tipo', (l ->> 'servicios')::integer, (l ->> 'personas')::integer
  from jsonb_array_elements(p_lineas) l;
end;
$$;

-- Cierre mensual: reemplaza el cierre de ese mes. Solo meses terminados,
-- desde enero de 2026 (para recuperar el cierre 2026).
create or replace function public.obs_guardar_cierre(p_empresa uuid, p_mes date, p_lineas jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tipos text[] := public.obs_tipos_si_puedo(p_empresa);
begin
  if v_tipos is null then
    raise exception 'Sin acceso al Observatorio' using errcode = '42501';
  end if;
  if p_mes is null or extract(day from p_mes) <> 1 or p_mes < date '2026-01-01'
     or p_mes >= date_trunc('month', public.hoy_tijuana())::date then
    raise exception 'Mes no válido: solo meses ya terminados' using errcode = 'P0001';
  end if;
  perform public.obs_revisar_lineas(p_lineas, v_tipos);

  delete from public.obs_meses where empresa_id = p_empresa and mes = p_mes;
  insert into public.obs_meses (empresa_id, mes, tipo, servicios, personas, estado, fuente)
  select p_empresa, p_mes, l ->> 'tipo', (l ->> 'servicios')::integer, (l ->> 'personas')::integer,
         l ->> 'estado', coalesce(l ->> 'fuente', '')
  from jsonb_array_elements(p_lineas) l;
end;
$$;

-- ─── Permisos ──────────────────────────────────────────────────────────────
-- Supabase da todos los permisos a anon y authenticated en cada tabla y
-- función nueva: se quitan y se dejan solo los que el Observatorio usa.
revoke all on public.obs_empresas, public.obs_semanas, public.obs_meses from anon, authenticated;
grant select on public.obs_empresas, public.obs_semanas, public.obs_meses to authenticated;

revoke all on function public.en_observatorio() from public, anon;
revoke all on function public.obs_tipos_si_puedo(uuid) from public, anon, authenticated;
revoke all on function public.obs_revisar_lineas(jsonb, text[]) from public, anon, authenticated;
revoke all on function public.obs_habilitar(uuid, boolean) from public, anon;
revoke all on function public.obs_guardar_tipos(uuid, text[]) from public, anon;
revoke all on function public.obs_guardar_semana(uuid, date, jsonb) from public, anon;
revoke all on function public.obs_guardar_cierre(uuid, date, jsonb) from public, anon;

grant execute on function public.en_observatorio() to authenticated;
grant execute on function public.obs_habilitar(uuid, boolean) to authenticated;
grant execute on function public.obs_guardar_tipos(uuid, text[]) to authenticated;
grant execute on function public.obs_guardar_semana(uuid, date, jsonb) to authenticated;
grant execute on function public.obs_guardar_cierre(uuid, date, jsonb) to authenticated;
