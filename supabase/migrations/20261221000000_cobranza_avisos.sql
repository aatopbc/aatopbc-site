-- ============================================================================
-- AATOPBC · Cobranza · Paso 4: correos automáticos
--
-- - avisos_mora: a quién le llega la alerta cuando una empresa pasa de los
--   días de mora (Estatutos, Art. 20). Se edita en Table Editor →
--   cobranza_ajustes. Arranca con Tesorería, Presidencia y los correos de
--   Vino Sobre Ruedas (Presidente: Iván Cortez).
-- - El resto (qué correo sale cada día) vive en src/modulos/cobranza/cron.ts
--   y lo corre /api/cron/diario con la llave secreta (SUPABASE_SECRET_KEY).
--
-- Se puede correr más de una vez.
-- ============================================================================

alter table public.cobranza_ajustes
  add column if not exists avisos_mora text[] not null default '{}';

update public.cobranza_ajustes
set avisos_mora = (
  select array_agg(distinct correo order by correo)
  from (
    select unnest(array['tesoreria@aatopbc.com', 'presidencia@aatopbc.com']) as correo
    union
    select lower(trim(e.email)) from public.empresas e
    where e.slug = 'vino-sobre-ruedas' and e.email is not null and trim(e.email) <> ''
    union
    select a.email from public.accesos a
    join public.empresas e on e.id = a.empresa_id
    where e.slug = 'vino-sobre-ruedas' and not a.colaborador
  ) c
)
where cardinality(avisos_mora) = 0;

-- Correos a los que se manda la cobranza de cada empresa: su correo titular
-- de acceso y el correo de facturas. Solo para el cron (llave secreta).
create or replace view public.v_correos_cobranza
with (security_invoker = true) as
select e.id as empresa_id, array_agg(distinct c.correo order by c.correo) as correos
from public.empresas e
join (
  select empresa_id, email as correo from public.accesos where empresa_id is not null and not colaborador
  union
  select empresa_id, lower(trim(email_facturas)) from public.datos_fiscales
) c on c.empresa_id = e.id
group by e.id;

revoke all on public.v_correos_cobranza from anon, authenticated;
grant select on public.v_correos_cobranza to service_role;
