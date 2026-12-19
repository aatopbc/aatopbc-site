-- Observatorio: la semana en curso también se puede capturar (y corregir el
-- lunes, cuando termine). Solo se rechazan semanas futuras.
-- Se puede correr más de una vez.

create or replace function public.obs_guardar_semana(p_empresa uuid, p_semana date, p_lineas jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tipos text[] := public.obs_tipos_si_puedo(p_empresa);
begin
  if v_tipos is null then
    raise exception 'Sin acceso al Observatorio' using errcode = '42501';
  end if;
  if p_semana is null or extract(isodow from p_semana) <> 1
     or p_semana < date '2025-12-29' or p_semana > public.hoy_tijuana() then
    raise exception 'Semana no válida: solo la semana en curso o anteriores' using errcode = 'P0001';
  end if;
  perform public.obs_revisar_lineas(p_lineas, v_tipos);

  delete from public.obs_semanas where empresa_id = p_empresa and semana = p_semana;
  insert into public.obs_semanas (empresa_id, semana, tipo, servicios, personas)
  select p_empresa, p_semana, l ->> 'tipo', (l ->> 'servicios')::integer, (l ->> 'personas')::integer
  from jsonb_array_elements(p_lineas) l;
end;
$$;

revoke all on function public.obs_guardar_semana(uuid, date, jsonb) from public, anon;
grant execute on function public.obs_guardar_semana(uuid, date, jsonb) to authenticated;
