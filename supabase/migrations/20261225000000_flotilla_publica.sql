-- ============================================================================
-- AATOPBC · Censo de flotilla: totales para el sitio público
--
-- - La tabla flotilla sigue cerrada: esta función entrega solo las sumas de
--   todas las empresas juntas. Sin nombres, placas ni cuántas empresas son.
-- - Cuentan las unidades activas de empresas visibles en el sitio.
-- - Devuelve null mientras haya menos de 5 empresas con unidades, para que
--   nadie deduzca de quién son. Con null, el sitio no muestra la sección.
--
-- Se puede correr más de una vez.
-- ============================================================================

create or replace function public.flotilla_publica()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with unidades as (
    select f.empresa_id, f.tipo, f.capacidad, f.cruza
    from public.flotilla f
    join public.empresas e on e.id = f.empresa_id
    where f.activo and e.activo
  )
  select case when (select count(distinct empresa_id) from unidades) >= 5 then
    jsonb_build_object(
      'unidades', (select count(*) from unidades),
      'asientos', (select sum(capacidad) from unidades),
      'cruzan', (select count(*) from unidades where cruza),
      'tipos', (
        select jsonb_object_agg(t.tipo, t.cuantas)
        from (select tipo, count(*) as cuantas from unidades group by tipo) t
      )
    )
  end
$$;

revoke all on function public.flotilla_publica() from public;
grant execute on function public.flotilla_publica() to anon, authenticated;
