-- ============================================================================
-- AATOPBC · Panel de socios · Fase 2: acceso por correo
--
-- - `accesos`: la lista de correos que pueden entrar al panel y a qué empresa
--   pertenece cada uno (o si es administrador). Solo la AATOPBC la edita.
-- - Nadie fuera de esa lista puede crear cuenta: la base lo rechaza, aunque
--   alguien llame directo a la API de Supabase.
-- - Al crear la cuenta (primer enlace), se liga sola a su empresa.
-- ============================================================================

create table public.accesos (
  email      text primary key check (email = lower(trim(email)) and email like '%_@_%'),
  empresa_id uuid unique references public.empresas(id) on delete cascade,
  es_admin   boolean not null default false,
  creado_en  timestamptz not null default now(),
  constraint acceso_con_destino check (es_admin or empresa_id is not null)
);

-- Sin políticas: con la llave pública nadie la lee ni la cambia.
alter table public.accesos enable row level security;

-- ─── Ligar una cuenta con su empresa ────────────────────────────────────────
create or replace function public.ligar_usuario(p_user_id uuid, p_email text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  a public.accesos;
begin
  select * into a from public.accesos where email = lower(trim(p_email));
  if not found then
    return;
  end if;

  if a.empresa_id is not null then
    -- Una cuenta por empresa: si la empresa ya tenía otra, se reemplaza.
    delete from public.usuarios_empresa
      where empresa_id = a.empresa_id and user_id <> p_user_id;
    insert into public.usuarios_empresa (user_id, empresa_id)
      values (p_user_id, a.empresa_id)
      on conflict (user_id) do update set empresa_id = excluded.empresa_id;
  end if;

  if a.es_admin then
    insert into public.administradores (user_id)
      values (p_user_id)
      on conflict (user_id) do nothing;
  end if;
end;
$$;

-- Antes de crear una cuenta: solo correos de la lista.
create or replace function public.solo_correos_autorizados()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.email is null
     or not exists (select 1 from public.accesos where email = lower(trim(new.email))) then
    raise exception 'Correo sin acceso al panel de socios'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;

-- Después de crearla: ligarla a su empresa.
create or replace function public.al_crear_usuario()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.ligar_usuario(new.id, new.email);
  return new;
end;
$$;

create trigger panel_solo_correos_autorizados
  before insert on auth.users
  for each row execute function public.solo_correos_autorizados();

create trigger panel_ligar_usuario
  after insert on auth.users
  for each row execute function public.al_crear_usuario();

-- Si la AATOPBC agrega un correo de alguien que ya tiene cuenta, se liga al momento.
create or replace function public.al_cambiar_acceso()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid;
begin
  select id into uid from auth.users where email = new.email;
  if uid is not null then
    perform public.ligar_usuario(uid, new.email);
  end if;
  return new;
end;
$$;

create trigger accesos_ligar
  after insert or update on public.accesos
  for each row execute function public.al_cambiar_acceso();

-- ─── Ayudas para las reglas de seguridad (se usan desde la fase 3) ─────────
create or replace function public.mi_empresa()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select empresa_id from public.usuarios_empresa where user_id = auth.uid()
$$;

create or replace function public.soy_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.administradores where user_id = auth.uid())
$$;

revoke all on function public.ligar_usuario(uuid, text) from public, anon, authenticated;
revoke all on function public.solo_correos_autorizados() from public, anon, authenticated;
revoke all on function public.al_crear_usuario() from public, anon, authenticated;
revoke all on function public.al_cambiar_acceso() from public, anon, authenticated;
revoke all on function public.mi_empresa() from public, anon;
revoke all on function public.soy_admin() from public, anon;
grant execute on function public.mi_empresa() to authenticated;
grant execute on function public.soy_admin() to authenticated;

-- ─── Lista inicial ──────────────────────────────────────────────────────────
-- Cada empresa entra con el correo del directorio 2026.
insert into public.accesos (email, empresa_id)
select lower(trim(email)), id
from public.empresas
where email is not null and trim(email) <> '';

-- Administradores de la AATOPBC.
insert into public.accesos (email, es_admin)
values ('admin@aatopbc.com', true)
on conflict (email) do update set es_admin = true;
