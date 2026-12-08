-- ============================================================================
-- AATOPBC · Panel de socios · Fase 3: edición de contacto, ficha y logo
--
-- - Cada empresa puede cambiar SOLO sus filas (empresas, contactos, productos).
--   En empresas no puede tocar slug, nombre, orden ni activo.
-- - Nadie borra: quitar = activo false.
-- - Historial automático de cada cambio (quién, cuándo, antes y después).
-- - Carpeta de imágenes por empresa en Storage.
-- ============================================================================

-- ─── Ayuda: slug de mi empresa (para la carpeta de imágenes) ───────────────
create or replace function public.mi_slug()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select e.slug from public.empresas e where e.id = public.mi_empresa()
$$;
revoke all on function public.mi_slug() from public, anon;
grant execute on function public.mi_slug() to authenticated;

-- ─── Permisos por columna ───────────────────────────────────────────────────
grant update (
  contacto_principal, ciudad, telefono, email, whatsapp, web, facebook, instagram,
  logo, categorias, eslogan, bio, anios_experiencia, segmentos, diferenciadores,
  cobertura, direccion
) on public.empresas to authenticated;

grant insert (empresa_id, tipo, orden, nombre, puesto, telefono, email, etiqueta, valor, href)
  on public.contactos to authenticated;
grant update (tipo, orden, activo, nombre, puesto, telefono, email, etiqueta, valor, href)
  on public.contactos to authenticated;

grant insert (empresa_id, orden, nombre, descripcion, categorias, capacidad, cobertura,
              duracion, precio, incluye, imagen)
  on public.productos to authenticated;
grant update (orden, activo, nombre, descripcion, categorias, capacidad, cobertura,
              duracion, precio, incluye, imagen)
  on public.productos to authenticated;

-- ─── Reglas: cada empresa, solo lo suyo; la AATOPBC, todo ──────────────────
create policy "empresa edita su ficha"
  on public.empresas for update
  to authenticated
  using (id = public.mi_empresa() or public.soy_admin())
  with check (id = public.mi_empresa() or public.soy_admin());

create policy "admin lee todas las empresas"
  on public.empresas for select
  to authenticated
  using (public.soy_admin());

create policy "empresa agrega contactos"
  on public.contactos for insert
  to authenticated
  with check (empresa_id = public.mi_empresa() or public.soy_admin());

create policy "empresa edita sus contactos"
  on public.contactos for update
  to authenticated
  using (empresa_id = public.mi_empresa() or public.soy_admin())
  with check (empresa_id = public.mi_empresa() or public.soy_admin());

create policy "empresa lee sus contactos"
  on public.contactos for select
  to authenticated
  using (empresa_id = public.mi_empresa() or public.soy_admin());

create policy "empresa agrega productos"
  on public.productos for insert
  to authenticated
  with check (empresa_id = public.mi_empresa() or public.soy_admin());

create policy "empresa edita sus productos"
  on public.productos for update
  to authenticated
  using (empresa_id = public.mi_empresa() or public.soy_admin())
  with check (empresa_id = public.mi_empresa() or public.soy_admin());

create policy "empresa lee sus productos"
  on public.productos for select
  to authenticated
  using (empresa_id = public.mi_empresa() or public.soy_admin());

-- Un contacto o producto no se puede mover a otra empresa.
create or replace function public.no_cambiar_empresa()
returns trigger
language plpgsql
as $$
begin
  if new.empresa_id <> old.empresa_id then
    raise exception 'No se puede mover un registro a otra empresa';
  end if;
  return new;
end;
$$;

create trigger contactos_misma_empresa
  before update on public.contactos
  for each row execute function public.no_cambiar_empresa();

create trigger productos_misma_empresa
  before update on public.productos
  for each row execute function public.no_cambiar_empresa();

-- ─── Historial automático ───────────────────────────────────────────────────
create or replace function public.registrar_historial()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  antes   jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) - 'actualizado_en' end;
  despues jsonb := to_jsonb(new) - 'actualizado_en';
  accion  text;
begin
  if tg_op = 'UPDATE' and antes = despues then
    return new;
  end if;

  accion := case
    when tg_op = 'INSERT' then 'crear'
    when (antes ->> 'activo')::boolean and not (despues ->> 'activo')::boolean then 'eliminar'
    else 'editar'
  end;

  insert into public.historial (empresa_id, user_id, tabla, registro, accion, antes, despues)
  values (
    coalesce((despues ->> 'empresa_id')::uuid, (despues ->> 'id')::uuid),
    auth.uid(),
    tg_table_name,
    (despues ->> 'id')::uuid,
    accion,
    antes,
    despues
  );
  return new;
end;
$$;

create trigger empresas_historial
  after update on public.empresas
  for each row execute function public.registrar_historial();

create trigger contactos_historial
  after insert or update on public.contactos
  for each row execute function public.registrar_historial();

create trigger productos_historial
  after insert or update on public.productos
  for each row execute function public.registrar_historial();

create policy "admin lee el historial"
  on public.historial for select
  to authenticated
  using (public.soy_admin());

grant select on public.historial to authenticated;
