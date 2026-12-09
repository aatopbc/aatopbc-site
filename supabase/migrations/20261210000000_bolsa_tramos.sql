-- ============================================================================
-- AATOPBC · Panel de socios · Bolsa de Tramos Vacíos (piloto)
--
-- Las empresas publican los tramos en que sus unidades viajarán vacías para
-- que otro socio les asigne un servicio. La asociación solo pone en contacto.
--
-- - `bolsa_participantes`: empresas habilitadas en el piloto. Solo la AATOPBC
--   (administradores del panel) la cambia. Quitar una empresa le quita el
--   acceso en su siguiente acción: todas las reglas consultan esta tabla.
-- - `zonas`: catálogo de origen y destino. Solo la AATOPBC lo edita.
-- - `tramos`: cada empresa publica los suyos y SOLO ella cambia su estatus.
--   La AATOPBC puede borrar cualquier tramo (moderación).
-- - "Hoy" se calcula con la hora de Tijuana.
-- ============================================================================

-- ─── Fecha de hoy en Tijuana ────────────────────────────────────────────────
create or replace function public.hoy_tijuana()
returns date
language sql
stable
set search_path = ''
as $$
  select (now() at time zone 'America/Tijuana')::date
$$;
grant execute on function public.hoy_tijuana() to authenticated;

-- ─── Empresas habilitadas en la Bolsa ───────────────────────────────────────
create table public.bolsa_participantes (
  empresa_id uuid primary key references public.empresas(id) on delete cascade,
  creado_en  timestamptz not null default now()
);

alter table public.bolsa_participantes enable row level security;

create or replace function public.en_la_bolsa()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.bolsa_participantes p
    where p.empresa_id = public.mi_empresa()
  )
$$;
revoke all on function public.en_la_bolsa() from public, anon;
grant execute on function public.en_la_bolsa() to authenticated;

create policy "bolsa: participantes se ven entre si"
  on public.bolsa_participantes for select
  to authenticated
  using (public.en_la_bolsa() or public.soy_admin());

create policy "bolsa: la AATOPBC habilita empresas"
  on public.bolsa_participantes for insert
  to authenticated
  with check (public.soy_admin());

create policy "bolsa: la AATOPBC deshabilita empresas"
  on public.bolsa_participantes for delete
  to authenticated
  using (public.soy_admin());

grant select on public.bolsa_participantes to authenticated;
grant insert (empresa_id), delete on public.bolsa_participantes to authenticated;

-- ─── Zonas de origen y destino ──────────────────────────────────────────────
create table public.zonas (
  id        uuid primary key default gen_random_uuid(),
  region    text not null check (length(trim(region)) between 1 and 60),
  nombre    text not null check (length(trim(nombre)) between 1 and 80),
  orden     integer not null default 0,
  creado_en timestamptz not null default now()
);
create unique index zonas_nombre_unico on public.zonas (lower(nombre));

alter table public.zonas enable row level security;

create policy "bolsa: participantes leen las zonas"
  on public.zonas for select
  to authenticated
  using (public.en_la_bolsa() or public.soy_admin());

grant select on public.zonas to authenticated;

-- Reemplaza el catálogo completo de una sola vez (botón "Guardar cambios").
-- Los tramos publicados guardan el nombre de su zona como texto: no cambian.
create or replace function public.guardar_zonas(p_lista jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.soy_admin() then
    raise exception 'Solo la AATOPBC puede cambiar las zonas' using errcode = '42501';
  end if;
  if jsonb_typeof(p_lista) <> 'array' or jsonb_array_length(p_lista) < 2 then
    raise exception 'Deja al menos dos zonas' using errcode = 'P0001';
  end if;

  delete from public.zonas where true;
  insert into public.zonas (region, nombre, orden)
  select trim(z ->> 'region'), trim(z ->> 'nombre'), (i - 1)::int
  from jsonb_array_elements(p_lista) with ordinality as t(z, i);
end;
$$;
revoke all on function public.guardar_zonas(jsonb) from public, anon;
grant execute on function public.guardar_zonas(jsonb) to authenticated;

-- ─── Tramos ─────────────────────────────────────────────────────────────────
create table public.tramos (
  id             uuid primary key default gen_random_uuid(),
  empresa_id     uuid not null default public.mi_empresa()
                   references public.empresas(id) on delete cascade,
  tipo           text not null check (tipo in ('ida', 'regreso', 'reposicion')),
  origen         text not null check (length(trim(origen)) between 1 and 80),
  destino        text not null check (length(trim(destino)) between 1 and 80),
  fecha          date not null,
  hora           text check (hora is null or hora ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  unidad         text not null check (unidad in
                   ('Automóvil', 'SUV / Suburban', 'Van', 'Sprinter', 'Minibús', 'Autobús')),
  capacidad      integer not null check (capacidad between 1 and 60),
  precio         integer check (precio is null or precio between 0 and 1000000),
  negociable     boolean not null default true,
  whatsapp       text not null check (whatsapp ~ '^[0-9]{11,13}$'),
  notas          text not null default '' check (length(notas) <= 300),
  estatus        text not null default 'Disponible'
                   check (estatus in ('Disponible', 'En negociación', 'Cerrado')),
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  constraint tramo_origen_distinto check (lower(trim(origen)) <> lower(trim(destino)))
);
create index tramos_fecha on public.tramos (fecha);

alter table public.tramos enable row level security;

create trigger tramos_actualizado
  before update on public.tramos
  for each row execute function public.tocar_actualizado();

-- Al publicar: fecha de hoy en adelante y zonas del catálogo.
create or replace function public.revisar_tramo_nuevo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.fecha < public.hoy_tijuana() then
    raise exception 'La fecha del tramo ya pasó' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.zonas where lower(nombre) = lower(trim(new.origen)))
     or not exists (select 1 from public.zonas where lower(nombre) = lower(trim(new.destino))) then
    raise exception 'Origen o destino fuera del catálogo de zonas' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger tramos_revisar_nuevo
  before insert on public.tramos
  for each row execute function public.revisar_tramo_nuevo();

create policy "bolsa: participantes ven los tramos"
  on public.tramos for select
  to authenticated
  using (public.en_la_bolsa() or public.soy_admin());

create policy "bolsa: cada empresa publica los suyos"
  on public.tramos for insert
  to authenticated
  with check (empresa_id = public.mi_empresa() and public.en_la_bolsa());

-- Solo la empresa que publicó cambia el estatus (ni la AATOPBC).
create policy "bolsa: cada empresa cambia el estatus de los suyos"
  on public.tramos for update
  to authenticated
  using (empresa_id = public.mi_empresa() and public.en_la_bolsa())
  with check (empresa_id = public.mi_empresa() and public.en_la_bolsa());

create policy "bolsa: la empresa o la AATOPBC borran"
  on public.tramos for delete
  to authenticated
  using ((empresa_id = public.mi_empresa() and public.en_la_bolsa()) or public.soy_admin());

grant select, delete on public.tramos to authenticated;
-- La empresa sale de la sesión (default), el estatus empieza en "Disponible".
grant insert (tipo, origen, destino, fecha, hora, unidad, capacidad, precio,
              negociable, whatsapp, notas)
  on public.tramos to authenticated;
-- Después de publicar solo se cambia el estatus.
grant update (estatus) on public.tramos to authenticated;

-- ─── Datos iniciales ────────────────────────────────────────────────────────
insert into public.zonas (region, nombre, orden) values
  ('Mexicali', 'Mexicali', 0),
  ('Mexicali', 'Aeropuerto Mexicali', 1),
  ('Mexicali', 'Garita Mexicali', 2),
  ('Tecate', 'Tecate', 3),
  ('Tijuana', 'Tijuana', 4),
  ('Tijuana', 'Aeropuerto Tijuana', 5),
  ('Tijuana', 'CBX (Cross Border Xpress)', 6),
  ('Tijuana', 'Garita San Ysidro / El Chaparral', 7),
  ('Tijuana', 'Garita Otay', 8),
  ('Costa', 'Playas de Rosarito', 9),
  ('Ensenada', 'Ensenada', 10),
  ('Ensenada', 'Valle de Guadalupe', 11),
  ('Ensenada', 'Puerto de cruceros Ensenada', 12),
  ('Sur y golfo', 'San Felipe', 13),
  ('Sur y golfo', 'San Quintín', 14),
  ('Estados Unidos', 'San Diego', 15),
  ('Estados Unidos', 'Aeropuerto San Diego', 16),
  ('Estados Unidos', 'Calexico / El Centro', 17),
  ('Estados Unidos', 'Los Ángeles', 18);

-- Piloto: empieza con Border Tours & Transfers.
insert into public.bolsa_participantes (empresa_id)
select id from public.empresas where slug = 'border-tours-transfers'
on conflict do nothing;
