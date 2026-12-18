-- ============================================================================
-- AATOPBC · Estado de cuenta y documentos del socio · Paso 1: base de datos
--
-- - Cargos: el día 1 de cada mes, cuota mensual por empresa (vence el día 10).
--   Inscripción una sola vez, al dar de alta una empresa nueva.
-- - Pagos: el socio sube su comprobante (queda «en revisión»); la tesorería lo
--   valida o rechaza, o registra un pago manual. Cada pago validado se aplica
--   primero al cargo más antiguo; se aceptan parciales y adelantados.
-- - El estatus (al corriente, pendiente, adeudo, mora Art. 20, baja) se calcula
--   en la vista v_estado_cuenta: no se guarda, así nunca se desincroniza.
-- - Facturas, recordatorios, procesos de mora, documentos y aceptaciones.
-- - Rol de consejo en `accesos` (tesoreria, presidencia, secretaria).
--
-- Los montos y fechas se cambian en la tabla cobranza_ajustes.
-- Se puede correr más de una vez.
-- ============================================================================

-- ─── Fecha de hoy en Baja California ───────────────────────────────────────
create or replace function public.hoy_bc()
returns date
language sql
stable
as $$
  select (now() at time zone 'America/Tijuana')::date
$$;

-- ─── Rol de consejo ─────────────────────────────────────────────────────────
alter table public.accesos
  add column if not exists rol_consejo text
  check (rol_consejo in ('tesoreria', 'presidencia', 'secretaria'));

alter table public.accesos drop constraint if exists acceso_con_destino;
alter table public.accesos add constraint acceso_con_destino
  check (es_admin or empresa_id is not null or rol_consejo is not null);

-- Desde /panel/admin no se cambian ni se quitan los correos del consejo.
drop policy if exists "admin cambia accesos" on public.accesos;
drop policy if exists "admin quita accesos" on public.accesos;

create policy "admin cambia accesos"
  on public.accesos for update
  to authenticated
  using (public.soy_admin() and not es_admin and rol_consejo is null)
  with check (public.soy_admin() and not es_admin and rol_consejo is null);

create policy "admin quita accesos"
  on public.accesos for delete
  to authenticated
  using (public.soy_admin() and not es_admin and rol_consejo is null);

create or replace function public.mi_rol_consejo()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select a.rol_consejo
  from public.accesos a
  join auth.users u on lower(trim(u.email)) = a.email
  where u.id = auth.uid()
$$;

-- Tesorería (o administrador): registra pagos, valida, factura.
create or replace function public.soy_tesoreria()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.soy_admin() or coalesce(public.mi_rol_consejo() = 'tesoreria', false)
$$;

-- Cualquier rol del consejo (o administrador): consulta la cobranza.
create or replace function public.soy_consejo()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.soy_admin() or public.mi_rol_consejo() is not null
$$;

revoke all on function public.mi_rol_consejo(), public.soy_tesoreria(), public.soy_consejo() from public, anon;
grant execute on function public.mi_rol_consejo(), public.soy_tesoreria(), public.soy_consejo() to authenticated;
-- El cron (llave de servicio) consulta las vistas, que usan estas funciones.
grant execute on function
  public.mi_rol_consejo(), public.soy_tesoreria(), public.soy_consejo(),
  public.soy_admin(), public.mi_empresa()
to service_role;

insert into public.accesos (email, rol_consejo)
values ('tesoreria@aatopbc.com', 'tesoreria')
on conflict (email) do update set rol_consejo = 'tesoreria';

-- El consejo ve todas las empresas, también las ocultas.
drop policy if exists "consejo lee las empresas" on public.empresas;
create policy "consejo lee las empresas"
  on public.empresas for select
  to authenticated
  using (public.soy_consejo());

-- Empresas a las que se les genera la cuota mensual (false al darse de baja).
alter table public.empresas
  add column if not exists cobranza_activa boolean not null default true;

-- ─── Ajustes de cobranza (una sola fila) ───────────────────────────────────
create table if not exists public.cobranza_ajustes (
  id               boolean primary key default true check (id),
  cuota_mensual    numeric(12, 2) not null default 1400 check (cuota_mensual > 0),
  inscripcion      numeric(12, 2) not null default 5000 check (inscripcion > 0),
  dia_vencimiento  integer not null default 10 check (dia_vencimiento between 1 and 28),
  dias_mora        integer not null default 60 check (dias_mora > 0),
  inicio           date not null default '2027-01-01' check (extract(day from inicio) = 1)
);

insert into public.cobranza_ajustes (id) values (true) on conflict (id) do nothing;

alter table public.cobranza_ajustes enable row level security;
drop policy if exists "socios leen los ajustes" on public.cobranza_ajustes;
create policy "socios leen los ajustes"
  on public.cobranza_ajustes for select
  to authenticated
  using (true);

-- ─── Datos fiscales (CFDI 4.0) ─────────────────────────────────────────────
create table if not exists public.datos_fiscales (
  empresa_id     uuid primary key references public.empresas(id) on delete cascade,
  rfc            text not null check (rfc ~ '^[A-ZÑ&]{3,4}[0-9]{6}[A-Z0-9]{3}$'),
  razon_social   text not null check (length(trim(razon_social)) > 0),
  regimen        text not null check (regimen ~ '^[0-9]{3}$'),
  cp             text not null check (cp ~ '^[0-9]{5}$'),
  uso_cfdi       text not null default 'G03' check (uso_cfdi ~ '^[A-Z0-9]{3,4}$'),
  email_facturas text not null check (email_facturas like '%_@_%'),
  actualizado_en timestamptz not null default now()
);

drop trigger if exists datos_fiscales_actualizado on public.datos_fiscales;
create trigger datos_fiscales_actualizado
  before update on public.datos_fiscales
  for each row execute function public.tocar_actualizado();

-- ─── Cargos ─────────────────────────────────────────────────────────────────
create table if not exists public.cargos (
  id           uuid primary key default gen_random_uuid(),
  empresa_id   uuid not null references public.empresas(id) on delete cascade,
  concepto     text not null check (concepto in ('inscripcion', 'mensualidad')),
  periodo      date not null,
  monto        numeric(12, 2) not null check (monto > 0),
  vence_el     date not null,
  cancelado_el timestamptz,
  nota         text,
  creado_en    timestamptz not null default now(),
  constraint mensualidad_dia_1 check (concepto <> 'mensualidad' or extract(day from periodo) = 1)
);

-- Idempotencia: una mensualidad por mes y una inscripción por empresa.
create unique index if not exists cargos_mensualidad_unica
  on public.cargos (empresa_id, periodo) where concepto = 'mensualidad';
create unique index if not exists cargos_inscripcion_unica
  on public.cargos (empresa_id) where concepto = 'inscripcion';
create index if not exists cargos_empresa_idx on public.cargos (empresa_id, vence_el);

-- ─── Pagos ──────────────────────────────────────────────────────────────────
create table if not exists public.pagos (
  id               uuid primary key default gen_random_uuid(),
  empresa_id       uuid not null references public.empresas(id) on delete cascade,
  monto            numeric(12, 2) not null check (monto > 0),
  fecha_pago       date not null,
  metodo           text not null check (metodo in ('transferencia', 'deposito', 'efectivo', 'cheque', 'otro')),
  referencia       text,
  comprobante_path text,
  estatus          text not null default 'en_revision' check (estatus in ('en_revision', 'validado', 'rechazado')),
  motivo_rechazo   text,
  subido_por       uuid references auth.users(id) on delete set null default auth.uid(),
  validado_por     uuid references auth.users(id) on delete set null,
  validado_el      timestamptz,
  creado_en        timestamptz not null default now(),
  constraint rechazo_con_motivo check (estatus <> 'rechazado' or length(trim(coalesce(motivo_rechazo, ''))) > 0)
);

create index if not exists pagos_empresa_idx on public.pagos (empresa_id, fecha_pago);
create index if not exists pagos_revision_idx on public.pagos (creado_en) where estatus = 'en_revision';

-- ─── Aplicaciones (qué parte de cada pago cubre cada cargo) ────────────────
create table if not exists public.aplicaciones (
  id        bigint generated always as identity primary key,
  pago_id   uuid not null references public.pagos(id) on delete cascade,
  cargo_id  uuid not null references public.cargos(id) on delete cascade,
  monto     numeric(12, 2) not null check (monto > 0),
  creado_en timestamptz not null default now()
);

create index if not exists aplicaciones_pago_idx on public.aplicaciones (pago_id);
create index if not exists aplicaciones_cargo_idx on public.aplicaciones (cargo_id);

-- ─── Facturas ───────────────────────────────────────────────────────────────
create table if not exists public.facturas (
  id           uuid primary key default gen_random_uuid(),
  empresa_id   uuid not null references public.empresas(id) on delete cascade,
  pago_id      uuid references public.pagos(id) on delete set null,
  cargo_id     uuid references public.cargos(id) on delete set null,
  uuid         text unique,
  facturama_id text unique,
  total        numeric(12, 2),
  pdf_path     text,
  xml_path     text,
  estatus      text not null default 'vigente' check (estatus in ('vigente', 'cancelada')),
  creado_en    timestamptz not null default now()
);

create index if not exists facturas_empresa_idx on public.facturas (empresa_id, creado_en desc);

-- ─── Recordatorios enviados (evita correos duplicados) ─────────────────────
-- clave: lo que hace único el envío (p. ej. el id del cargo o la semana).
create table if not exists public.recordatorios (
  id         bigint generated always as identity primary key,
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  tipo       text not null,
  cargo_id   uuid references public.cargos(id) on delete set null,
  clave      text not null,
  enviado_el timestamptz not null default now(),
  unique (empresa_id, tipo, clave)
);

-- ─── Procesos de mora (Estatutos, Art. 20) ─────────────────────────────────
create table if not exists public.procesos_mora (
  id                      uuid primary key default gen_random_uuid(),
  empresa_id              uuid not null references public.empresas(id) on delete cascade,
  abierto_el              timestamptz not null default now(),
  informado_presidente_el timestamptz,
  notificado_el           date,
  fecha_limite            date,
  resultado               text check (resultado in ('liquidado', 'baja')),
  cerrado_el              timestamptz,
  notas                   text,
  constraint cierre_completo check ((resultado is null) = (cerrado_el is null))
);

-- Un solo proceso abierto por empresa.
create unique index if not exists procesos_mora_abierto
  on public.procesos_mora (empresa_id) where resultado is null;

-- ─── Documentos y aceptaciones ─────────────────────────────────────────────
create table if not exists public.documentos (
  id                  uuid primary key default gen_random_uuid(),
  slug                text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  titulo              text not null,
  version             text not null,
  archivo_path        text not null,
  requiere_aceptacion boolean not null default false,
  orden               integer not null default 0,
  activo              boolean not null default true,
  creado_en           timestamptz not null default now(),
  unique (slug, version)
);

create table if not exists public.aceptaciones (
  id           bigint generated always as identity primary key,
  documento_id uuid not null references public.documentos(id) on delete cascade,
  usuario_id   uuid references auth.users(id) on delete set null default auth.uid(),
  empresa_id   uuid not null references public.empresas(id) on delete cascade,
  aceptado_el  timestamptz not null default now(),
  ip           text,
  unique (documento_id, empresa_id)
);

insert into public.documentos (slug, titulo, version, archivo_path, requiere_aceptacion, orden) values
  ('estatutos', 'Estatutos Sociales', 'vigente', 'estatutos.pdf', false, 1),
  ('reglamento-interior', 'Reglamento Interior', '2.0', 'reglamento-interior-v2.pdf', true, 2),
  ('codigo-de-etica', 'Código de Ética — Convenio de Adhesión y Compromiso', '2026', 'codigo-de-etica-2026.pdf', true, 3)
on conflict (slug, version) do nothing;

-- ─── Aplicar pagos a cargos ─────────────────────────────────────────────────
-- Reparte lo que quede libre de cada pago validado (del más antiguo al más
-- nuevo) entre los cargos pendientes (del que vence primero al último).
-- Se llama al validar un pago, al registrar uno manual, al generar cargos y al
-- cancelar un cargo. Correrla de más no cambia nada.
create or replace function public.cobranza_aplicar(p_empresa uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  p record;
  c record;
  libre numeric(12, 2);
  toca numeric(12, 2);
begin
  -- Una aplicación a la vez por empresa.
  perform 1 from public.empresas where id = p_empresa for update;

  for p in
    select pg.id, pg.monto - coalesce((select sum(a.monto) from public.aplicaciones a where a.pago_id = pg.id), 0) as libre
    from public.pagos pg
    where pg.empresa_id = p_empresa and pg.estatus = 'validado'
    order by pg.fecha_pago, pg.creado_en
  loop
    libre := p.libre;
    continue when libre <= 0;

    for c in
      select cg.id, cg.monto - coalesce((select sum(a.monto) from public.aplicaciones a where a.cargo_id = cg.id), 0) as pendiente
      from public.cargos cg
      where cg.empresa_id = p_empresa and cg.cancelado_el is null
      order by cg.vence_el, cg.periodo, cg.creado_en
    loop
      continue when c.pendiente <= 0;
      toca := least(libre, c.pendiente);
      insert into public.aplicaciones (pago_id, cargo_id, monto) values (p.id, c.id, toca);
      libre := libre - toca;
      exit when libre <= 0;
    end loop;
  end loop;
end;
$$;

-- ─── Generar la cuota mensual (la llama el cron el día 1) ──────────────────
create or replace function public.cobranza_generar_mes(p_mes date default null)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  aj public.cobranza_ajustes;
  mes date := date_trunc('month', coalesce(p_mes, public.hoy_bc()))::date;
  nuevos integer;
  e record;
begin
  if not (coalesce(auth.role(), '') = 'service_role' or public.soy_tesoreria()) then
    raise exception 'Solo la tesorería puede generar cargos' using errcode = '42501';
  end if;

  select * into aj from public.cobranza_ajustes;
  if mes < aj.inicio then
    return 0;
  end if;

  with insertados as (
    insert into public.cargos (empresa_id, concepto, periodo, monto, vence_el)
    select id, 'mensualidad', mes, aj.cuota_mensual, mes + (aj.dia_vencimiento - 1)
    from public.empresas
    where cobranza_activa
    on conflict do nothing
    returning empresa_id
  )
  select count(*) into nuevos from insertados;

  -- Saldo a favor de pagos adelantados.
  for e in select id from public.empresas where cobranza_activa loop
    perform public.cobranza_aplicar(e.id);
  end loop;

  return nuevos;
end;
$$;

-- ─── Inscripción al dar de alta una empresa ────────────────────────────────
create or replace function public.al_crear_empresa_cargo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  aj public.cobranza_ajustes;
  hoy date := public.hoy_bc();
begin
  select * into aj from public.cobranza_ajustes;
  if new.cobranza_activa then
    insert into public.cargos (empresa_id, concepto, periodo, monto, vence_el)
    values (new.id, 'inscripcion', hoy, aj.inscripcion, hoy + aj.dia_vencimiento)
    on conflict do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists empresas_cargo_inscripcion on public.empresas;
create trigger empresas_cargo_inscripcion
  after insert on public.empresas
  for each row execute function public.al_crear_empresa_cargo();

-- ─── Acciones de la tesorería ──────────────────────────────────────────────
create or replace function public.cobranza_validar_pago(p_pago uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  emp uuid;
begin
  if not public.soy_tesoreria() then
    raise exception 'Solo la tesorería valida pagos' using errcode = '42501';
  end if;
  update public.pagos
     set estatus = 'validado', motivo_rechazo = null, validado_por = auth.uid(), validado_el = now()
   where id = p_pago and estatus = 'en_revision'
  returning empresa_id into emp;
  if emp is null then
    raise exception 'El pago no existe o ya fue revisado' using errcode = 'P0001';
  end if;
  perform public.cobranza_aplicar(emp);
end;
$$;

create or replace function public.cobranza_rechazar_pago(p_pago uuid, p_motivo text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.soy_tesoreria() then
    raise exception 'Solo la tesorería rechaza pagos' using errcode = '42501';
  end if;
  if length(trim(coalesce(p_motivo, ''))) = 0 then
    raise exception 'Escribe el motivo del rechazo' using errcode = 'P0001';
  end if;
  update public.pagos
     set estatus = 'rechazado', motivo_rechazo = trim(p_motivo), validado_por = auth.uid(), validado_el = now()
   where id = p_pago and estatus = 'en_revision';
  if not found then
    raise exception 'El pago no existe o ya fue revisado' using errcode = 'P0001';
  end if;
end;
$$;

create or replace function public.cobranza_pago_manual(
  p_empresa uuid,
  p_monto numeric,
  p_fecha date,
  p_metodo text,
  p_referencia text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  nuevo uuid;
begin
  if not public.soy_tesoreria() then
    raise exception 'Solo la tesorería registra pagos manuales' using errcode = '42501';
  end if;
  insert into public.pagos (empresa_id, monto, fecha_pago, metodo, referencia, estatus, subido_por, validado_por, validado_el)
  values (p_empresa, p_monto, p_fecha, p_metodo, nullif(trim(p_referencia), ''), 'validado', auth.uid(), auth.uid(), now())
  returning id into nuevo;
  perform public.cobranza_aplicar(p_empresa);
  return nuevo;
end;
$$;

-- Cargo manual (adeudos anteriores al sistema, correcciones).
create or replace function public.cobranza_cargo_manual(
  p_empresa uuid,
  p_concepto text,
  p_periodo date,
  p_monto numeric,
  p_nota text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  aj public.cobranza_ajustes;
  per date := case when p_concepto = 'mensualidad' then date_trunc('month', p_periodo)::date else p_periodo end;
  nuevo uuid;
begin
  if not public.soy_tesoreria() then
    raise exception 'Solo la tesorería registra cargos' using errcode = '42501';
  end if;
  select * into aj from public.cobranza_ajustes;
  insert into public.cargos (empresa_id, concepto, periodo, monto, vence_el, nota)
  values (
    p_empresa, p_concepto, per, p_monto,
    case when p_concepto = 'mensualidad' then per + (aj.dia_vencimiento - 1) else per + aj.dia_vencimiento end,
    nullif(trim(p_nota), '')
  )
  returning id into nuevo;
  perform public.cobranza_aplicar(p_empresa);
  return nuevo;
exception
  when unique_violation then
    raise exception 'Ese cargo ya existe para la empresa' using errcode = 'P0001';
end;
$$;

-- Cancelar un cargo: lo que se le había aplicado vuelve a repartirse.
create or replace function public.cobranza_cancelar_cargo(p_cargo uuid, p_nota text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  emp uuid;
begin
  if not public.soy_tesoreria() then
    raise exception 'Solo la tesorería cancela cargos' using errcode = '42501';
  end if;
  update public.cargos
     set cancelado_el = now(), nota = coalesce(nullif(trim(p_nota), ''), nota)
   where id = p_cargo and cancelado_el is null
  returning empresa_id into emp;
  if emp is null then
    raise exception 'El cargo no existe o ya estaba cancelado' using errcode = 'P0001';
  end if;
  delete from public.aplicaciones where cargo_id = p_cargo;
  perform public.cobranza_aplicar(emp);
end;
$$;

revoke all on function
  public.cobranza_aplicar(uuid),
  public.al_crear_empresa_cargo()
from public, anon, authenticated;

revoke all on function
  public.cobranza_generar_mes(date),
  public.cobranza_validar_pago(uuid),
  public.cobranza_rechazar_pago(uuid, text),
  public.cobranza_pago_manual(uuid, numeric, date, text, text),
  public.cobranza_cargo_manual(uuid, text, date, numeric, text),
  public.cobranza_cancelar_cargo(uuid, text)
from public, anon;

grant execute on function
  public.cobranza_generar_mes(date),
  public.cobranza_validar_pago(uuid),
  public.cobranza_rechazar_pago(uuid, text),
  public.cobranza_pago_manual(uuid, numeric, date, text, text),
  public.cobranza_cargo_manual(uuid, text, date, numeric, text),
  public.cobranza_cancelar_cargo(uuid, text)
to authenticated;

grant execute on function public.cobranza_generar_mes(date) to service_role;

-- ─── Vistas ─────────────────────────────────────────────────────────────────
-- security_invoker: las vistas respetan las reglas de acceso de quien consulta.
create or replace view public.v_cargos_saldo
with (security_invoker = true) as
select
  c.*,
  coalesce(a.pagado, 0)::numeric(12, 2)           as pagado,
  (c.monto - coalesce(a.pagado, 0))::numeric(12, 2) as pendiente
from public.cargos c
left join (
  select cargo_id, sum(monto) as pagado from public.aplicaciones group by cargo_id
) a on a.cargo_id = c.id
where c.cancelado_el is null;

create or replace view public.v_estado_cuenta
with (security_invoker = true) as
with hoy as (
  select public.hoy_bc() as d, (select dias_mora from public.cobranza_ajustes) as dias_mora
),
cargos as (
  select
    empresa_id,
    sum(pendiente)                                              as saldo,
    sum(pendiente) filter (where vence_el < (select d from hoy)) as vencido,
    min(vence_el) filter (where pendiente > 0 and vence_el < (select d from hoy)) as vencido_desde,
    min(vence_el) filter (where pendiente > 0 and vence_el >= (select d from hoy)) as proximo_vencimiento
  from public.v_cargos_saldo
  group by empresa_id
),
favor as (
  select
    p.empresa_id,
    sum(p.monto - coalesce(a.aplicado, 0)) as saldo_a_favor
  from public.pagos p
  left join (select pago_id, sum(monto) as aplicado from public.aplicaciones group by pago_id) a on a.pago_id = p.id
  where p.estatus = 'validado'
  group by p.empresa_id
),
mora as (
  select distinct on (empresa_id) empresa_id, id, resultado, fecha_limite
  from public.procesos_mora
  order by empresa_id, abierto_el desc
),
base as (
  select
    e.id                                         as empresa_id,
    e.nombre,
    e.slug,
    e.cobranza_activa,
    coalesce(c.saldo, 0)::numeric(12, 2)         as saldo,
    coalesce(c.vencido, 0)::numeric(12, 2)       as vencido,
    coalesce(f.saldo_a_favor, 0)::numeric(12, 2) as saldo_a_favor,
    c.vencido_desde,
    c.proximo_vencimiento,
    case when c.vencido_desde is null then 0 else (select d from hoy) - c.vencido_desde end as dias_atraso,
    m.id           as proceso_mora_id,
    m.resultado    as proceso_mora_resultado,
    m.fecha_limite as mora_fecha_limite
  from public.empresas e
  left join cargos c on c.empresa_id = e.id
  left join favor f on f.empresa_id = e.id
  left join mora m on m.empresa_id = e.id
  where public.soy_consejo()
     or e.id = public.mi_empresa()
     or coalesce(auth.role(), '') = 'service_role'
)
select
  b.*,
  case
    when not b.cobranza_activa and b.proceso_mora_resultado = 'baja' then 'baja'
    when b.dias_atraso > (select dias_mora from hoy)                  then 'mora'
    when b.dias_atraso > 0                                            then 'adeudo'
    when b.saldo > 0                                                  then 'pendiente'
    else 'al_corriente'
  end as estatus
from base b;

-- Empresas con derecho a voto (Reglamento Interior, punto 2).
create or replace view public.v_derecho_voto
with (security_invoker = true) as
select empresa_id, nombre, slug, estatus
from public.v_estado_cuenta
where cobranza_activa and estatus in ('al_corriente', 'pendiente');

-- ─── Reglas de acceso (RLS) ─────────────────────────────────────────────────
alter table public.datos_fiscales enable row level security;
alter table public.cargos         enable row level security;
alter table public.pagos          enable row level security;
alter table public.aplicaciones   enable row level security;
alter table public.facturas       enable row level security;
alter table public.recordatorios  enable row level security;
alter table public.procesos_mora  enable row level security;
alter table public.documentos     enable row level security;
alter table public.aceptaciones   enable row level security;

-- Datos fiscales: la empresa los captura; la tesorería también puede.
drop policy if exists "lee datos fiscales" on public.datos_fiscales;
drop policy if exists "agrega datos fiscales" on public.datos_fiscales;
drop policy if exists "cambia datos fiscales" on public.datos_fiscales;
create policy "lee datos fiscales" on public.datos_fiscales for select to authenticated
  using (empresa_id = public.mi_empresa() or public.soy_consejo());
create policy "agrega datos fiscales" on public.datos_fiscales for insert to authenticated
  with check (empresa_id = public.mi_empresa() or public.soy_tesoreria());
create policy "cambia datos fiscales" on public.datos_fiscales for update to authenticated
  using (empresa_id = public.mi_empresa() or public.soy_tesoreria())
  with check (empresa_id = public.mi_empresa() or public.soy_tesoreria());

-- Cargos y aplicaciones: solo lectura; se escriben con las funciones de arriba.
drop policy if exists "lee cargos" on public.cargos;
create policy "lee cargos" on public.cargos for select to authenticated
  using (empresa_id = public.mi_empresa() or public.soy_consejo());

drop policy if exists "lee aplicaciones" on public.aplicaciones;
create policy "lee aplicaciones" on public.aplicaciones for select to authenticated
  using (exists (
    select 1 from public.pagos p
    where p.id = pago_id and (p.empresa_id = public.mi_empresa() or public.soy_consejo())
  ));

-- Pagos: el socio sube los suyos (siempre en revisión).
drop policy if exists "lee pagos" on public.pagos;
drop policy if exists "socio sube su pago" on public.pagos;
create policy "lee pagos" on public.pagos for select to authenticated
  using (empresa_id = public.mi_empresa() or public.soy_consejo());
create policy "socio sube su pago" on public.pagos for insert to authenticated
  with check (
    empresa_id = public.mi_empresa()
    and estatus = 'en_revision'
    and subido_por = auth.uid()
  );

-- Facturas: el socio lee las suyas; la tesorería las registra.
drop policy if exists "lee facturas" on public.facturas;
drop policy if exists "tesoreria agrega facturas" on public.facturas;
drop policy if exists "tesoreria cambia facturas" on public.facturas;
create policy "lee facturas" on public.facturas for select to authenticated
  using (empresa_id = public.mi_empresa() or public.soy_consejo());
create policy "tesoreria agrega facturas" on public.facturas for insert to authenticated
  with check (public.soy_tesoreria());
create policy "tesoreria cambia facturas" on public.facturas for update to authenticated
  using (public.soy_tesoreria()) with check (public.soy_tesoreria());

-- Recordatorios: los escribe el cron (llave de servicio); el consejo los lee.
drop policy if exists "consejo lee recordatorios" on public.recordatorios;
create policy "consejo lee recordatorios" on public.recordatorios for select to authenticated
  using (public.soy_consejo());

-- Procesos de mora: el socio ve el suyo (cuenta regresiva); la tesorería los lleva.
drop policy if exists "lee procesos de mora" on public.procesos_mora;
drop policy if exists "tesoreria abre procesos de mora" on public.procesos_mora;
drop policy if exists "tesoreria cambia procesos de mora" on public.procesos_mora;
create policy "lee procesos de mora" on public.procesos_mora for select to authenticated
  using (empresa_id = public.mi_empresa() or public.soy_consejo());
create policy "tesoreria abre procesos de mora" on public.procesos_mora for insert to authenticated
  with check (public.soy_tesoreria());
create policy "tesoreria cambia procesos de mora" on public.procesos_mora for update to authenticated
  using (public.soy_tesoreria()) with check (public.soy_tesoreria());

-- Documentos: todos los del panel los leen.
drop policy if exists "panel lee documentos" on public.documentos;
create policy "panel lee documentos" on public.documentos for select to authenticated
  using (activo or public.soy_consejo());

-- Aceptaciones: la empresa registra la suya una vez; el consejo ve todas.
drop policy if exists "lee aceptaciones" on public.aceptaciones;
drop policy if exists "empresa acepta" on public.aceptaciones;
create policy "lee aceptaciones" on public.aceptaciones for select to authenticated
  using (empresa_id = public.mi_empresa() or public.soy_consejo());
create policy "empresa acepta" on public.aceptaciones for insert to authenticated
  with check (empresa_id = public.mi_empresa() and usuario_id = auth.uid());

-- Permisos por tabla (las políticas de arriba deciden qué filas).
revoke all on
  public.cobranza_ajustes, public.datos_fiscales, public.cargos, public.pagos,
  public.aplicaciones, public.facturas, public.recordatorios, public.procesos_mora,
  public.documentos, public.aceptaciones
from anon, authenticated;

grant select on
  public.cobranza_ajustes, public.datos_fiscales, public.cargos, public.pagos,
  public.aplicaciones, public.facturas, public.recordatorios, public.procesos_mora,
  public.documentos, public.aceptaciones
to authenticated;

grant insert (empresa_id, rfc, razon_social, regimen, cp, uso_cfdi, email_facturas),
      update (rfc, razon_social, regimen, cp, uso_cfdi, email_facturas)
  on public.datos_fiscales to authenticated;
grant insert (empresa_id, monto, fecha_pago, metodo, referencia, comprobante_path)
  on public.pagos to authenticated;
grant insert (empresa_id, pago_id, cargo_id, uuid, facturama_id, total, pdf_path, xml_path),
      update (uuid, facturama_id, total, pdf_path, xml_path, estatus)
  on public.facturas to authenticated;
grant insert (empresa_id, notas),
      update (informado_presidente_el, notificado_el, fecha_limite, resultado, cerrado_el, notas)
  on public.procesos_mora to authenticated;
grant insert (documento_id, empresa_id, ip) on public.aceptaciones to authenticated;

revoke all on public.v_cargos_saldo, public.v_estado_cuenta, public.v_derecho_voto from anon;
grant select on public.v_cargos_saldo, public.v_estado_cuenta, public.v_derecho_voto to authenticated;

-- ─── Storage: tres carpetas privadas ───────────────────────────────────────
-- comprobantes/<empresa_id>/…  facturas/<empresa_id>/…  documentos/<archivo>.pdf
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('comprobantes', 'comprobantes', false, 5242880, array['application/pdf', 'image/jpeg', 'image/png', 'image/webp']),
  ('facturas',     'facturas',     false, 5242880, array['application/pdf', 'application/xml', 'text/xml']),
  ('documentos',   'documentos',   false, 20971520, array['application/pdf'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "comprobantes: socio sube a su carpeta" on storage.objects;
drop policy if exists "comprobantes: lectura" on storage.objects;
drop policy if exists "facturas: lectura" on storage.objects;
drop policy if exists "facturas: tesoreria sube" on storage.objects;
drop policy if exists "facturas: tesoreria reemplaza" on storage.objects;
drop policy if exists "documentos: lectura" on storage.objects;

create policy "comprobantes: socio sube a su carpeta"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'comprobantes'
    and ((storage.foldername(name))[1] = public.mi_empresa()::text or public.soy_tesoreria())
  );

create policy "comprobantes: lectura"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'comprobantes'
    and ((storage.foldername(name))[1] = public.mi_empresa()::text or public.soy_consejo())
  );

create policy "facturas: lectura"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'facturas'
    and ((storage.foldername(name))[1] = public.mi_empresa()::text or public.soy_consejo())
  );

create policy "facturas: tesoreria sube"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'facturas' and public.soy_tesoreria());

create policy "facturas: tesoreria reemplaza"
  on storage.objects for update to authenticated
  using (bucket_id = 'facturas' and public.soy_tesoreria());

create policy "documentos: lectura"
  on storage.objects for select to authenticated
  using (bucket_id = 'documentos');
