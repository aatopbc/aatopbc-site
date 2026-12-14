-- ============================================================================
-- AATOPBC · Mapa de Baches · Oficio mensual
--
-- Destinatario y texto del oficio que se imprime en /panel/baches/oficio. Se
-- guardan una vez y se reusan cada mes. Solo la AATOPBC los lee y los cambia.
-- Se puede correr más de una vez.
-- ============================================================================

create table if not exists public.baches_oficio (
  id             boolean primary key default true check (id),  -- una sola fila
  dependencia    text not null default 'Secretaría de Turismo del Estado de Baja California',
  titular        text not null default '',
  cargo          text not null default '',
  texto          text not null default
    'Por este medio, la Asociación de Anfitriones y Tour Operadores de Baja California, A.C. (AATOPBC) '
    'le hace llegar el reporte mensual de baches registrados por los operadores de transporte turístico '
    'de nuestras empresas asociadas a través del Mapa de Baches (aatopbc.com/baches). Le solicitamos '
    'atentamente su apoyo para gestionar ante las dependencias correspondientes la reparación de los '
    'tramos señalados, en beneficio de la seguridad de los visitantes y de la imagen turística del estado.',
  actualizado_en timestamptz not null default now(),
  constraint baches_oficio_largo check (
    length(dependencia) <= 200 and length(titular) <= 120 and length(cargo) <= 120 and length(texto) <= 3000
  )
);
insert into public.baches_oficio (id) values (true) on conflict (id) do nothing;

alter table public.baches_oficio enable row level security;

drop policy if exists "baches: la AATOPBC lee el oficio" on public.baches_oficio;
create policy "baches: la AATOPBC lee el oficio"
  on public.baches_oficio for select
  to authenticated
  using (public.soy_admin());

revoke all on public.baches_oficio from anon, authenticated;
grant select on public.baches_oficio to authenticated;

create or replace function public.baches_admin_guardar_oficio(
  p_dependencia text, p_titular text, p_cargo text, p_texto text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.soy_admin() then
    raise exception 'Solo la AATOPBC puede cambiar el oficio' using errcode = '42501';
  end if;
  update public.baches_oficio
    set dependencia = btrim(coalesce(p_dependencia, '')),
        titular = btrim(coalesce(p_titular, '')),
        cargo = btrim(coalesce(p_cargo, '')),
        texto = btrim(coalesce(p_texto, '')),
        actualizado_en = now()
    where id;
end;
$$;

revoke all on function public.baches_admin_guardar_oficio(text, text, text, text) from public, anon;
grant execute on function public.baches_admin_guardar_oficio(text, text, text, text) to authenticated;
