-- ============================================================================
-- AATOPBC · Observatorio Turístico · Recordatorios por correo
--
-- - `recordatorios_observatorio`: un renglón por correo enviado (o fallido).
--   La restricción única evita mandar dos veces el mismo aviso a la misma
--   persona. `usuario` es el correo de `accesos`, porque quien nunca ha
--   entrado al panel todavía no tiene cuenta. `prueba` separa los envíos de
--   prueba para que no bloqueen el envío real.
-- - `obs_empresas.recordatorios`: en false, la empresa no recibe avisos.
-- - Solo la AATOPBC lee la tabla; solo el servidor (llave secreta) escribe.
-- - Qué se manda y cuándo: src/modulos/observatorio/recordatorios*.ts
--
-- Se puede correr más de una vez.
-- ============================================================================

alter table public.obs_empresas
  add column if not exists recordatorios boolean not null default true;

create table if not exists public.recordatorios_observatorio (
  id         bigint generated always as identity primary key,
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  usuario    text not null check (usuario = lower(trim(usuario))),
  -- Lunes de la semana que falta reportar.
  semana     date not null check (extract(isodow from semana) = 1),
  tipo       text not null check (tipo in ('lunes', 'miercoles')),
  estado     text not null default 'pendiente' check (estado in ('pendiente', 'enviado', 'error')),
  error      text,
  prueba     boolean not null default false,
  fecha      timestamptz not null default now(),
  unique (usuario, semana, tipo, prueba)
);

create index if not exists recordatorios_observatorio_semana
  on public.recordatorios_observatorio (semana, empresa_id);

alter table public.recordatorios_observatorio enable row level security;

drop policy if exists "recordatorios obs: solo AATOPBC lee" on public.recordatorios_observatorio;
create policy "recordatorios obs: solo AATOPBC lee"
  on public.recordatorios_observatorio for select
  to authenticated
  using (public.soy_admin());

revoke all on public.recordatorios_observatorio from anon, authenticated;
grant select on public.recordatorios_observatorio to authenticated;
grant select, insert, update, delete on public.recordatorios_observatorio to service_role;

-- La AATOPBC pausa o reanuda los recordatorios de una empresa.
create or replace function public.obs_recordatorios(p_empresa uuid, p_activos boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.soy_admin() then
    raise exception 'Solo la AATOPBC cambia los recordatorios' using errcode = '42501';
  end if;
  update public.obs_empresas set recordatorios = p_activos where empresa_id = p_empresa;
  if not found then
    raise exception 'La empresa no está en el Observatorio' using errcode = 'P0001';
  end if;
end;
$$;

revoke all on function public.obs_recordatorios(uuid, boolean) from public, anon;
grant execute on function public.obs_recordatorios(uuid, boolean) to authenticated;
