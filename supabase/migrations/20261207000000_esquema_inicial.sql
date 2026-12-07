-- ============================================================================
-- AATOPBC · Panel de socios · Fase 1: esquema inicial
--
-- Tablas con los datos que hoy viven en:
--   src/modulos/socios/datos.ts      → empresas (contacto, redes, categorías)
--   src/modulos/socios/perfiles.ts   → empresas (ficha) + contactos (equipo y canales)
--   src/modulos/catalogo/datos.ts    → productos
--
-- En esta fase el público SOLO puede leer lo que está activo. Nadie puede
-- escribir con la llave pública: la carga inicial se hace desde el editor SQL
-- de Supabase (supabase/seed.sql). Las reglas de escritura para cada empresa
-- llegan en la fase 2.
-- ============================================================================

-- Las 10 categorías del sitio (src/modulos/categorias/datos.ts).
create or replace function public.categorias_validas(cats text[])
returns boolean
language sql
immutable
as $$
  select coalesce(cats <@ array[
    'Enoturismo',
    'Corporativo / Incentivos',
    'Reuniones / Congresos',
    'Cultural / Histórico',
    'Turismo de Lujo',
    'Agencias de Viajes',
    'Wellness',
    'Bodas Destino',
    'Aventura / Naturaleza',
    'Transporte'
  ]::text[], false)
$$;

create or replace function public.tocar_actualizado()
returns trigger
language plpgsql
as $$
begin
  new.actualizado_en = now();
  return new;
end;
$$;

-- ─── Empresas (una fila por socio) ──────────────────────────────────────────
create table public.empresas (
  id                 uuid primary key default gen_random_uuid(),
  slug               text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  nombre             text not null unique check (length(trim(nombre)) > 0),
  orden              integer not null default 0,
  activo             boolean not null default true,

  -- Directorio (Socio)
  contacto_principal text not null default '',
  ciudad             text not null default '',
  telefono           text not null default '',
  email              text,
  whatsapp           text not null default '',
  web                text,
  facebook           text,
  instagram          text,
  logo               text,
  categorias         text[] not null default '{}' check (public.categorias_validas(categorias)),

  -- Ficha (PerfilSocio)
  eslogan            text,
  bio                text[],
  anios_experiencia  text,
  segmentos          text[],
  diferenciadores    jsonb check (diferenciadores is null or jsonb_typeof(diferenciadores) = 'array'),
  cobertura          jsonb check (cobertura is null or jsonb_typeof(cobertura) = 'array'),
  direccion          text,

  creado_en          timestamptz not null default now(),
  actualizado_en     timestamptz not null default now()
);

create trigger empresas_actualizado
  before update on public.empresas
  for each row execute function public.tocar_actualizado();

-- ─── Contactos de la ficha ──────────────────────────────────────────────────
-- tipo 'persona' → miembro del equipo (nombre, puesto, teléfono, correo)
-- tipo 'canal'   → contacto extra (etiqueta, valor, enlace)
create table public.contactos (
  id             uuid primary key default gen_random_uuid(),
  empresa_id     uuid not null references public.empresas(id) on delete cascade,
  tipo           text not null check (tipo in ('persona', 'canal')),
  orden          integer not null default 0,
  activo         boolean not null default true,

  nombre         text,
  puesto         text,
  telefono       text,
  email          text,

  etiqueta       text,
  valor          text,
  href           text,

  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),

  constraint contacto_persona_completo check (
    tipo <> 'persona' or (nombre is not null and puesto is not null)
  ),
  constraint contacto_canal_completo check (
    tipo <> 'canal' or (etiqueta is not null and valor is not null)
  )
);

create index contactos_empresa_idx on public.contactos (empresa_id, tipo, orden);

create trigger contactos_actualizado
  before update on public.contactos
  for each row execute function public.tocar_actualizado();

-- ─── Productos y experiencias ───────────────────────────────────────────────
create table public.productos (
  id             uuid primary key default gen_random_uuid(),
  empresa_id     uuid not null references public.empresas(id) on delete cascade,
  orden          integer not null default 0,
  activo         boolean not null default true,

  nombre         text not null check (length(trim(nombre)) > 0),
  descripcion    text not null default '',
  categorias     text[] not null default '{}' check (public.categorias_validas(categorias)),
  capacidad      text,
  cobertura      text,
  duracion       text,
  precio         text,
  incluye        text,
  imagen         text,

  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

create index productos_empresa_idx on public.productos (empresa_id, orden);

create trigger productos_actualizado
  before update on public.productos
  for each row execute function public.tocar_actualizado();

-- ─── Accesos (se usan a partir de la fase 2) ────────────────────────────────
-- Una cuenta por empresa (decisión del plan).
create table public.usuarios_empresa (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  empresa_id uuid not null unique references public.empresas(id) on delete cascade,
  creado_en  timestamptz not null default now()
);

create table public.administradores (
  user_id   uuid primary key references auth.users(id) on delete cascade,
  creado_en timestamptz not null default now()
);

-- Bitácora de cambios (quién cambió qué y cuándo).
create table public.historial (
  id         bigint generated always as identity primary key,
  empresa_id uuid references public.empresas(id) on delete set null,
  user_id    uuid references auth.users(id) on delete set null,
  tabla      text not null,
  registro   uuid,
  accion     text not null check (accion in ('crear', 'editar', 'eliminar')),
  antes      jsonb,
  despues    jsonb,
  creado_en  timestamptz not null default now()
);

create index historial_empresa_idx on public.historial (empresa_id, creado_en desc);

-- ─── Seguridad (Row Level Security) ─────────────────────────────────────────
alter table public.empresas         enable row level security;
alter table public.contactos        enable row level security;
alter table public.productos        enable row level security;
alter table public.usuarios_empresa enable row level security;
alter table public.administradores  enable row level security;
alter table public.historial        enable row level security;

-- Lectura pública: solo lo activo, y solo si la empresa también está activa.
create policy "lectura publica de empresas activas"
  on public.empresas for select
  to anon, authenticated
  using (activo);

create policy "lectura publica de contactos activos"
  on public.contactos for select
  to anon, authenticated
  using (
    activo and exists (
      select 1 from public.empresas e where e.id = empresa_id and e.activo
    )
  );

create policy "lectura publica de productos activos"
  on public.productos for select
  to anon, authenticated
  using (
    activo and exists (
      select 1 from public.empresas e where e.id = empresa_id and e.activo
    )
  );

-- Cada usuario puede ver a qué empresa está ligado (y si es administrador).
create policy "cada usuario ve su empresa"
  on public.usuarios_empresa for select
  to authenticated
  using (user_id = auth.uid());

create policy "cada administrador se ve a si mismo"
  on public.administradores for select
  to authenticated
  using (user_id = auth.uid());

-- historial: sin políticas → nadie lo lee ni escribe con la llave pública.

-- Sin políticas de insert/update/delete: con la llave pública no se puede
-- modificar nada. Se agregan en la fase 2.
grant select on public.empresas, public.contactos, public.productos to anon, authenticated;
grant select on public.usuarios_empresa, public.administradores to authenticated;
revoke insert, update, delete on all tables in schema public from anon, authenticated;
