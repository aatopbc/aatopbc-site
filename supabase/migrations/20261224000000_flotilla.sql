-- ============================================================================
-- AATOPBC · Panel de socios · Censo de flotilla
--
-- - Cada empresa da de alta sus unidades: tipo, capacidad (pasajeros, sin
--   contar al chofer), qué placas tiene y si cruza a Estados Unidos.
-- - Una fila por unidad. No se guarda el número de placa, solo su tipo.
-- - Cada empresa (titular y colaboradores) ve y edita solo las suyas; la
--   AATOPBC ve y edita todas. Nada de esto es público.
-- - Nadie borra: quitar = activo false.
-- - Los tipos también están en src/modulos/flotilla/datos.ts: si se cambian,
--   se cambian en los dos.
--
-- Se puede correr más de una vez.
-- ============================================================================

create table if not exists public.flotilla (
  id                uuid primary key default gen_random_uuid(),
  empresa_id        uuid not null references public.empresas(id) on delete cascade,
  tipo              text not null check (tipo in (
                      'sedan', 'crossover', 'minivan', 'suv', 'van', 'van_xl',
                      'minibus', 'bus_corto', 'bus_largo', 'otro'
                    )),
  -- Qué unidad es, solo cuando el tipo es "otro".
  otro_tipo         text not null default '',
  capacidad         integer not null check (capacidad between 1 and 80),
  placas_americanas boolean not null default false,
  placas_estatales  boolean not null default false,
  placas_federales  boolean not null default false,
  cruza             boolean not null,
  activo            boolean not null default true,
  capturado_por     uuid default auth.uid(),
  creado_en         timestamptz not null default now(),
  actualizado_en    timestamptz not null default now(),
  constraint flotilla_otro_tipo check (
    case when tipo = 'otro' then char_length(trim(otro_tipo)) between 2 and 40 else otro_tipo = '' end
  ),
  constraint flotilla_con_placas check (placas_americanas or placas_estatales or placas_federales)
);

create index if not exists flotilla_por_empresa on public.flotilla (empresa_id) where activo;

alter table public.flotilla enable row level security;

drop trigger if exists flotilla_actualizado on public.flotilla;
create trigger flotilla_actualizado
  before update on public.flotilla
  for each row execute function public.tocar_actualizado();

-- ─── Reglas: cada empresa, solo lo suyo; la AATOPBC, todo ──────────────────
drop policy if exists "flotilla: empresa o AATOPBC leen" on public.flotilla;
create policy "flotilla: empresa o AATOPBC leen"
  on public.flotilla for select
  to authenticated
  using (empresa_id = public.mi_empresa() or public.soy_admin());

drop policy if exists "flotilla: empresa o AATOPBC agregan" on public.flotilla;
create policy "flotilla: empresa o AATOPBC agregan"
  on public.flotilla for insert
  to authenticated
  with check (empresa_id = public.mi_empresa() or public.soy_admin());

drop policy if exists "flotilla: empresa o AATOPBC editan" on public.flotilla;
create policy "flotilla: empresa o AATOPBC editan"
  on public.flotilla for update
  to authenticated
  using (empresa_id = public.mi_empresa() or public.soy_admin())
  with check (empresa_id = public.mi_empresa() or public.soy_admin());

-- ─── Permisos ──────────────────────────────────────────────────────────────
-- Supabase da todos los permisos a anon y authenticated en cada tabla nueva:
-- se quitan y se dejan solo los que se usan. Sin update de empresa_id, una
-- unidad no se puede mover a otra empresa.
revoke all on public.flotilla from anon, authenticated;
grant select on public.flotilla to authenticated;
grant insert (empresa_id, tipo, otro_tipo, capacidad, placas_americanas,
              placas_estatales, placas_federales, cruza)
  on public.flotilla to authenticated;
grant update (tipo, otro_tipo, capacidad, placas_americanas, placas_estatales,
              placas_federales, cruza, activo)
  on public.flotilla to authenticated;
