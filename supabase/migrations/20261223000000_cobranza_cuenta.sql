-- ============================================================================
-- AATOPBC · Cobranza · Cuenta bancaria donde pagan los socios
--
-- Se muestra en /panel/estado-cuenta, arriba del formulario de comprobante.
-- Los datos se capturan en Supabase, NO en este archivo: el repositorio es
-- público. Mientras la tabla esté vacía, el panel no muestra nada.
-- Se puede correr más de una vez.
-- ============================================================================

create table if not exists public.cobranza_cuenta (
  id      boolean primary key default true check (id),
  banco   text not null,
  titular text not null,
  cuenta  text,
  clabe   text not null check (clabe ~ '^[0-9]{18}$'),
  rfc     text
);

alter table public.cobranza_cuenta enable row level security;

-- La leen los titulares de las empresas y el Consejo. Solo se edita desde Supabase.
drop policy if exists "socios leen la cuenta" on public.cobranza_cuenta;
create policy "socios leen la cuenta"
  on public.cobranza_cuenta for select
  to authenticated
  using (public.mi_empresa_titular() is not null or public.soy_consejo());

revoke all on public.cobranza_cuenta from anon, authenticated;
grant select on public.cobranza_cuenta to authenticated;
