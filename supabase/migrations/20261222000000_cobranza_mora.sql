-- ============================================================================
-- AATOPBC · Cobranza · Paso 6: procedimiento de mora (Estatutos, Art. 20)
--
-- Pasos de un proceso de mora (tabla procesos_mora):
--   1. Abierto: el cron lo abre al pasar de los días de mora (o la Tesorería a mano).
--   2. Informado a la Presidencia.
--   3. Notificado al socio: corre el plazo para liquidar (fecha_limite).
--   4. Cerrado: liquidado, o baja (la empresa deja de generar cuota).
--
-- Plazos (días) en cobranza_ajustes: plazo_notificar (10) y plazo_liquidar (30).
-- Se puede correr más de una vez.
-- ============================================================================

alter table public.cobranza_ajustes
  add column if not exists plazo_notificar integer not null default 10 check (plazo_notificar > 0),
  add column if not exists plazo_liquidar  integer not null default 30 check (plazo_liquidar > 0);

create or replace function public.cobranza_mora_abrir(p_empresa uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  nuevo uuid;
begin
  if not public.soy_tesoreria() then
    raise exception 'Solo la tesorería abre procesos de mora' using errcode = '42501';
  end if;
  insert into public.procesos_mora (empresa_id) values (p_empresa) returning id into nuevo;
  return nuevo;
exception
  when unique_violation then
    raise exception 'La empresa ya tiene un proceso de mora abierto' using errcode = 'P0001';
end;
$$;

create or replace function public.cobranza_mora_informar(p_proceso uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.soy_tesoreria() then
    raise exception 'Solo la tesorería registra este paso' using errcode = '42501';
  end if;
  update public.procesos_mora
     set informado_presidente_el = coalesce(informado_presidente_el, now())
   where id = p_proceso and resultado is null;
  if not found then
    raise exception 'El proceso no existe o ya está cerrado' using errcode = 'P0001';
  end if;
end;
$$;

-- Notificación al socio: la fecha límite es la notificación + plazo_liquidar.
create or replace function public.cobranza_mora_notificar(p_proceso uuid, p_fecha date)
returns date
language plpgsql
security definer
set search_path = ''
as $$
declare
  limite date;
begin
  if not public.soy_tesoreria() then
    raise exception 'Solo la tesorería registra este paso' using errcode = '42501';
  end if;
  if p_fecha is null or p_fecha > public.hoy_bc() then
    raise exception 'La fecha de notificación no puede ser futura' using errcode = 'P0001';
  end if;
  update public.procesos_mora
     set notificado_el = p_fecha,
         fecha_limite = p_fecha + (select plazo_liquidar from public.cobranza_ajustes),
         informado_presidente_el = coalesce(informado_presidente_el, now())
   where id = p_proceso and resultado is null
  returning fecha_limite into limite;
  if limite is null then
    raise exception 'El proceso no existe o ya está cerrado' using errcode = 'P0001';
  end if;
  return limite;
end;
$$;

-- Cierre: liquidado, o baja (Art. 20: el Consejo da de baja y lo anota en el Libro de Registro).
create or replace function public.cobranza_mora_cerrar(p_proceso uuid, p_resultado text, p_nota text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  emp uuid;
begin
  if not public.soy_tesoreria() then
    raise exception 'Solo la tesorería cierra procesos de mora' using errcode = '42501';
  end if;
  if p_resultado not in ('liquidado', 'baja') then
    raise exception 'Resultado no válido' using errcode = 'P0001';
  end if;
  if p_resultado = 'baja' and length(trim(coalesce(p_nota, ''))) = 0 then
    raise exception 'Escribe el acuerdo del Consejo (fecha y número de acta)' using errcode = 'P0001';
  end if;

  update public.procesos_mora
     set resultado = p_resultado,
         cerrado_el = now(),
         notas = nullif(trim(concat_ws(E'\n', notas, nullif(trim(p_nota), ''))), '')
   where id = p_proceso and resultado is null
  returning empresa_id into emp;
  if emp is null then
    raise exception 'El proceso no existe o ya está cerrado' using errcode = 'P0001';
  end if;

  if p_resultado = 'baja' then
    update public.empresas set cobranza_activa = false where id = emp;
  end if;
end;
$$;

revoke all on function
  public.cobranza_mora_abrir(uuid),
  public.cobranza_mora_informar(uuid),
  public.cobranza_mora_notificar(uuid, date),
  public.cobranza_mora_cerrar(uuid, text, text)
from public, anon;

grant execute on function
  public.cobranza_mora_abrir(uuid),
  public.cobranza_mora_informar(uuid),
  public.cobranza_mora_notificar(uuid, date),
  public.cobranza_mora_cerrar(uuid, text, text)
to authenticated;
