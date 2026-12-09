-- ============================================================================
-- AATOPBC · Panel de socios · Fase 5: administración (/panel/admin)
--
-- - La AATOPBC ve y cambia los correos de acceso de las empresas. Los correos
--   de administrador no se tocan desde el panel.
-- - Al cambiar o quitar el correo de una empresa, la cuenta anterior deja de
--   entrar a esa empresa al momento.
-- - La AATOPBC agrega empresas, les cambia el nombre y las oculta o muestra.
-- - Historial legible (con el correo de quien hizo el cambio) y "deshacer".
-- - Una empresa oculta puede seguir entrando al panel a completar su ficha.
--
-- Todo lo de administración pasa por funciones que revisan soy_admin().
-- Se puede correr más de una vez.
-- ============================================================================

-- ─── Una empresa lee su propia fila aunque esté oculta ─────────────────────
drop policy if exists "empresa lee su ficha" on public.empresas;
create policy "empresa lee su ficha"
  on public.empresas for select
  to authenticated
  using (id = public.mi_empresa());

-- ─── Accesos: la AATOPBC administra los de las empresas ────────────────────
drop policy if exists "admin lee los accesos" on public.accesos;
drop policy if exists "admin agrega accesos" on public.accesos;
drop policy if exists "admin cambia accesos" on public.accesos;
drop policy if exists "admin quita accesos" on public.accesos;

create policy "admin lee los accesos"
  on public.accesos for select
  to authenticated
  using (public.soy_admin());

create policy "admin agrega accesos"
  on public.accesos for insert
  to authenticated
  with check (public.soy_admin() and not es_admin);

create policy "admin cambia accesos"
  on public.accesos for update
  to authenticated
  using (public.soy_admin() and not es_admin)
  with check (public.soy_admin() and not es_admin);

create policy "admin quita accesos"
  on public.accesos for delete
  to authenticated
  using (public.soy_admin() and not es_admin);

revoke all on public.accesos from anon, authenticated;
grant select, delete on public.accesos to authenticated;
grant insert (email, empresa_id) on public.accesos to authenticated;
grant update (email) on public.accesos to authenticated;

-- Si el correo de una empresa cambia o se quita, la cuenta anterior se desliga.
create or replace function public.al_quitar_acceso()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.empresa_id is not null then
    delete from public.usuarios_empresa ue
      using auth.users u
      where ue.user_id = u.id
        and ue.empresa_id = old.empresa_id
        and not exists (
          select 1 from public.accesos a
          where a.empresa_id = old.empresa_id and a.email = lower(trim(u.email))
        );
  end if;
  return null;
end;
$$;

drop trigger if exists accesos_desligar on public.accesos;
create trigger accesos_desligar
  after update or delete on public.accesos
  for each row execute function public.al_quitar_acceso();

-- Lista de accesos con la fecha de la última entrada al panel.
create or replace function public.accesos_admin()
returns table (email text, empresa_id uuid, es_admin boolean, ultimo_ingreso timestamptz)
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
    select a.email, a.empresa_id, a.es_admin, u.last_sign_in_at
    from public.accesos a
    left join auth.users u on lower(trim(u.email)) = a.email
    order by a.es_admin desc, a.email;
end;
$$;

-- ─── Empresas: agregar, renombrar, ocultar o mostrar ───────────────────────
create or replace function public.admin_crear_empresa(
  p_nombre text, p_slug text, p_ciudad text, p_contacto text, p_email text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  nuevo uuid;
begin
  if not public.soy_admin() then
    raise exception 'Solo la AATOPBC puede agregar empresas' using errcode = '42501';
  end if;

  -- Empieza oculta: se muestra en el sitio cuando su ficha esté lista.
  insert into public.empresas (nombre, slug, ciudad, contacto_principal, email, activo, orden)
  values (
    trim(p_nombre), p_slug, trim(p_ciudad), trim(p_contacto), lower(trim(p_email)), false,
    (select coalesce(max(orden), 0) + 1 from public.empresas)
  )
  returning id into nuevo;

  insert into public.accesos (email, empresa_id) values (lower(trim(p_email)), nuevo);
  return nuevo;
end;
$$;

create or replace function public.admin_guardar_empresa(p_id uuid, p_nombre text, p_activo boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.soy_admin() then
    raise exception 'Solo la AATOPBC puede cambiar esto' using errcode = '42501';
  end if;
  update public.empresas
    set nombre = trim(p_nombre), activo = p_activo
    where id = p_id;
  if not found then
    raise exception 'Esa empresa no existe' using errcode = 'P0002';
  end if;
end;
$$;

-- ─── Historial legible ──────────────────────────────────────────────────────
create or replace function public.historial_admin(p_empresa uuid default null, p_limite integer default 100)
returns table (
  id bigint, creado_en timestamptz, empresa_id uuid, empresa text, tabla text,
  registro uuid, accion text, antes jsonb, despues jsonb, quien text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.soy_admin() then
    raise exception 'Solo la AATOPBC puede ver el historial' using errcode = '42501';
  end if;
  return query
    select h.id, h.creado_en, h.empresa_id, e.nombre, h.tabla, h.registro, h.accion,
           h.antes, h.despues, u.email::text
    from public.historial h
    left join public.empresas e on e.id = h.empresa_id
    left join auth.users u on u.id = h.user_id
    where p_empresa is null or h.empresa_id = p_empresa
    order by h.id desc
    limit least(greatest(coalesce(p_limite, 100), 1), 500);
end;
$$;

-- ─── Deshacer un cambio del historial ──────────────────────────────────────
-- crear   → el registro nuevo se quita (activo = false).
-- editar / eliminar → regresan SOLO los campos que ese cambio tocó, con su
--                     valor anterior. Lo demás que se haya cambiado después
--                     se respeta. Deshacer también queda en el historial.
create or replace function public.deshacer_cambio(p_id bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  h          public.historial;
  permitidas text[];
  columnas   text[];
begin
  if not public.soy_admin() then
    raise exception 'Solo la AATOPBC puede deshacer cambios' using errcode = '42501';
  end if;

  select * into h from public.historial where historial.id = p_id;
  if not found then
    raise exception 'Ese cambio no existe' using errcode = 'P0002';
  end if;

  permitidas := case h.tabla
    when 'empresas' then array[
      'nombre', 'activo', 'contacto_principal', 'ciudad', 'telefono', 'email', 'whatsapp',
      'web', 'facebook', 'instagram', 'logo', 'categorias', 'eslogan', 'bio',
      'anios_experiencia', 'segmentos', 'diferenciadores', 'cobertura', 'direccion']
    when 'contactos' then array[
      'tipo', 'orden', 'activo', 'nombre', 'puesto', 'telefono', 'email', 'etiqueta', 'valor', 'href']
    when 'productos' then array[
      'orden', 'activo', 'nombre', 'descripcion', 'categorias', 'capacidad', 'cobertura',
      'duracion', 'precio', 'incluye', 'imagen']
  end;
  if permitidas is null or h.registro is null then
    raise exception 'Este cambio no se puede deshacer' using errcode = '22023';
  end if;

  if h.accion = 'crear' then
    if h.tabla = 'empresas' then
      raise exception 'Para quitar una empresa, ocúltala' using errcode = '22023';
    end if;
    execute format('update public.%I set activo = false where id = $1', h.tabla) using h.registro;
    return;
  end if;

  select array_agg(k order by k) into columnas
  from jsonb_object_keys(h.antes) as k
  where k = any (permitidas)
    and (h.antes -> k) is distinct from (h.despues -> k);

  if columnas is null then
    return;
  end if;

  execute format(
    'update public.%1$I t set (%2$s) = (select %3$s from jsonb_populate_record(null::public.%1$I, $1) r) where t.id = $2',
    h.tabla,
    (select string_agg(format('%I', c), ', ') from unnest(columnas) c),
    (select string_agg(format('r.%I', c), ', ') from unnest(columnas) c)
  )
  using h.antes, h.registro;
end;
$$;

-- ─── Permisos de las funciones ─────────────────────────────────────────────
revoke all on function public.al_quitar_acceso() from public, anon, authenticated;
revoke all on function public.accesos_admin() from public, anon;
revoke all on function public.admin_crear_empresa(text, text, text, text, text) from public, anon;
revoke all on function public.admin_guardar_empresa(uuid, text, boolean) from public, anon;
revoke all on function public.historial_admin(uuid, integer) from public, anon;
revoke all on function public.deshacer_cambio(bigint) from public, anon;
grant execute on function public.accesos_admin() to authenticated;
grant execute on function public.admin_crear_empresa(text, text, text, text, text) to authenticated;
grant execute on function public.admin_guardar_empresa(uuid, text, boolean) to authenticated;
grant execute on function public.historial_admin(uuid, integer) to authenticated;
grant execute on function public.deshacer_cambio(bigint) to authenticated;
