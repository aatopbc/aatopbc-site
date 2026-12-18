-- ============================================================================
-- AATOPBC · Panel de socios: colaboradores de una empresa
--
-- - Cada empresa tiene un correo titular y hasta 3 colaboradores.
-- - Un colaborador entra a su empresa con todo el panel (contacto, ficha,
--   productos, Bolsa, Observatorio, documentos) MENOS la cobranza: estado de
--   cuenta, pagos, comprobantes, facturas, procesos de mora, datos fiscales y
--   aceptación de documentos. Eso lo ve solo el titular.
-- - Una cuenta nueva ya no saca a las demás de la empresa. Al quitar un correo,
--   solo ese correo deja de entrar (al_quitar_acceso ya lo hacía así).
-- - La AATOPBC los agrega y quita desde /panel/admin.
--
-- Se puede correr más de una vez.
-- ============================================================================

-- ─── Accesos: titular o colaborador ────────────────────────────────────────
alter table public.accesos
  add column if not exists colaborador boolean not null default false;

-- Un colaborador siempre pertenece a una empresa y no tiene otros cargos.
alter table public.accesos drop constraint if exists colaborador_de_empresa;
alter table public.accesos add constraint colaborador_de_empresa
  check (not colaborador or (empresa_id is not null and not es_admin and rol_consejo is null));

-- Antes: un solo correo por empresa. Ahora: un solo titular por empresa.
alter table public.accesos drop constraint if exists accesos_empresa_id_key;
create unique index if not exists accesos_un_titular
  on public.accesos (empresa_id)
  where empresa_id is not null and not colaborador;

-- Varias cuentas pueden pertenecer a la misma empresa.
alter table public.usuarios_empresa drop constraint if exists usuarios_empresa_empresa_id_key;
create index if not exists usuarios_empresa_por_empresa on public.usuarios_empresa (empresa_id);

-- Hasta 3 colaboradores por empresa.
create or replace function public.limite_colaboradores()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Cuenta los demás colaboradores de la empresa (sin esta misma fila).
  if new.colaborador and (
    select count(*) from public.accesos
    where empresa_id = new.empresa_id
      and colaborador
      and email <> new.email
      and email is distinct from (case when tg_op = 'UPDATE' then old.email end)
  ) >= 3 then
    raise exception 'Cada empresa puede tener hasta 3 colaboradores' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists accesos_limite_colaboradores on public.accesos;
create trigger accesos_limite_colaboradores
  before insert or update on public.accesos
  for each row execute function public.limite_colaboradores();

-- La AATOPBC indica si el correo nuevo es colaborador.
grant insert (email, empresa_id, colaborador) on public.accesos to authenticated;

-- ─── Ligar una cuenta con su empresa, sin sacar a las demás ────────────────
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

revoke all on function public.ligar_usuario(uuid, text) from public, anon, authenticated;
revoke all on function public.limite_colaboradores() from public, anon, authenticated;

-- ─── Quién es quién ─────────────────────────────────────────────────────────
-- La empresa de la cuenta, solo si entra como titular (no como colaborador).
create or replace function public.mi_empresa_titular()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select ue.empresa_id
  from public.usuarios_empresa ue
  join auth.users u on u.id = ue.user_id
  join public.accesos a on a.email = lower(trim(u.email)) and a.empresa_id = ue.empresa_id
  where ue.user_id = auth.uid() and not a.colaborador
$$;

create or replace function public.soy_colaborador()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.accesos a
    join auth.users u on lower(trim(u.email)) = a.email
    where u.id = auth.uid() and a.colaborador
  )
$$;

revoke all on function public.mi_empresa_titular(), public.soy_colaborador() from public, anon;
grant execute on function public.mi_empresa_titular(), public.soy_colaborador() to authenticated, service_role;

-- Lista de accesos para /panel/admin, ahora con la marca de colaborador.
drop function if exists public.accesos_admin();
create function public.accesos_admin()
returns table (
  email text, empresa_id uuid, es_admin boolean, colaborador boolean, ultimo_ingreso timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.soy_admin() then
    raise exception 'Solo la AATOPBC puede ver los accesos' using errcode = '42501';
  end if;
  return query
    select a.email, a.empresa_id, a.es_admin, a.colaborador, u.last_sign_in_at
    from public.accesos a
    left join auth.users u on lower(trim(u.email)) = a.email
    order by a.es_admin desc, a.colaborador, a.email;
end;
$$;

revoke all on function public.accesos_admin() from public, anon;
grant execute on function public.accesos_admin() to authenticated;

-- ─── Cobranza: solo el titular ─────────────────────────────────────────────
-- Mismas reglas de 20261218000000_cobranza.sql, con mi_empresa_titular()
-- en lugar de mi_empresa().
drop policy if exists "lee datos fiscales" on public.datos_fiscales;
drop policy if exists "agrega datos fiscales" on public.datos_fiscales;
drop policy if exists "cambia datos fiscales" on public.datos_fiscales;
create policy "lee datos fiscales" on public.datos_fiscales for select to authenticated
  using (empresa_id = public.mi_empresa_titular() or public.soy_consejo());
create policy "agrega datos fiscales" on public.datos_fiscales for insert to authenticated
  with check (empresa_id = public.mi_empresa_titular() or public.soy_tesoreria());
create policy "cambia datos fiscales" on public.datos_fiscales for update to authenticated
  using (empresa_id = public.mi_empresa_titular() or public.soy_tesoreria())
  with check (empresa_id = public.mi_empresa_titular() or public.soy_tesoreria());

drop policy if exists "lee cargos" on public.cargos;
create policy "lee cargos" on public.cargos for select to authenticated
  using (empresa_id = public.mi_empresa_titular() or public.soy_consejo());

drop policy if exists "lee aplicaciones" on public.aplicaciones;
create policy "lee aplicaciones" on public.aplicaciones for select to authenticated
  using (exists (
    select 1 from public.pagos p
    where p.id = pago_id and (p.empresa_id = public.mi_empresa_titular() or public.soy_consejo())
  ));

drop policy if exists "lee pagos" on public.pagos;
drop policy if exists "socio sube su pago" on public.pagos;
create policy "lee pagos" on public.pagos for select to authenticated
  using (empresa_id = public.mi_empresa_titular() or public.soy_consejo());
create policy "socio sube su pago" on public.pagos for insert to authenticated
  with check (
    empresa_id = public.mi_empresa_titular()
    and estatus = 'en_revision'
    and subido_por = auth.uid()
  );

drop policy if exists "lee facturas" on public.facturas;
create policy "lee facturas" on public.facturas for select to authenticated
  using (empresa_id = public.mi_empresa_titular() or public.soy_consejo());

drop policy if exists "lee procesos de mora" on public.procesos_mora;
create policy "lee procesos de mora" on public.procesos_mora for select to authenticated
  using (empresa_id = public.mi_empresa_titular() or public.soy_consejo());

drop policy if exists "lee aceptaciones" on public.aceptaciones;
drop policy if exists "empresa acepta" on public.aceptaciones;
create policy "lee aceptaciones" on public.aceptaciones for select to authenticated
  using (empresa_id = public.mi_empresa_titular() or public.soy_consejo());
create policy "empresa acepta" on public.aceptaciones for insert to authenticated
  with check (empresa_id = public.mi_empresa_titular() and usuario_id = auth.uid());

drop policy if exists "comprobantes: socio sube a su carpeta" on storage.objects;
drop policy if exists "comprobantes: lectura" on storage.objects;
drop policy if exists "facturas: lectura" on storage.objects;
create policy "comprobantes: socio sube a su carpeta"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'comprobantes'
    and ((storage.foldername(name))[1] = public.mi_empresa_titular()::text or public.soy_tesoreria())
  );
create policy "comprobantes: lectura"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'comprobantes'
    and ((storage.foldername(name))[1] = public.mi_empresa_titular()::text or public.soy_consejo())
  );
create policy "facturas: lectura"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'facturas'
    and ((storage.foldername(name))[1] = public.mi_empresa_titular()::text or public.soy_consejo())
  );

-- La vista del estado de cuenta: el colaborador ya no ve ni la fila de su
-- empresa. Se rehace con la misma definición, cambiando solo esa función.
-- (Si ya se corrió, no encuentra mi_empresa() y la deja igual.)
do $$
declare
  definicion text := pg_get_viewdef('public.v_estado_cuenta'::regclass, true);
begin
  if definicion like '%mi_empresa()%' then
    execute 'create or replace view public.v_estado_cuenta with (security_invoker = true) as '
      || replace(definicion, 'mi_empresa()', 'mi_empresa_titular()');
  end if;
end;
$$;
