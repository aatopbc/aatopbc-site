-- ============================================================================
-- AATOPBC · Bolsa de Tramos Vacíos · Corrección de permisos
--
-- Supabase da todos los permisos a `anon` y `authenticated` en cada tabla y
-- función nueva. Las reglas por fila ya impedían tocar tramos ajenos, pero con
-- esos permisos una empresa podía cambiar más que el estatus de los suyos
-- (fecha, WhatsApp…). Aquí se quitan y se dejan solo los que la Bolsa usa.
-- Se puede correr más de una vez.
-- ============================================================================

revoke all on public.zonas, public.bolsa_participantes, public.tramos from anon, authenticated;

-- Zonas: se leen; solo cambian con guardar_zonas() (AATOPBC).
grant select on public.zonas to authenticated;

-- Empresas del piloto: se leen; la AATOPBC agrega y quita (reglas por fila).
grant select, delete on public.bolsa_participantes to authenticated;
grant insert (empresa_id) on public.bolsa_participantes to authenticated;

-- Tramos: la empresa sale de la sesión y el estatus empieza en "Disponible";
-- después de publicar solo se cambia el estatus.
grant select, delete on public.tramos to authenticated;
grant insert (tipo, origen, destino, fecha, hora, unidad, capacidad, precio,
              negociable, whatsapp, notas)
  on public.tramos to authenticated;
grant update (estatus) on public.tramos to authenticated;

-- Funciones: nada para visitantes sin sesión.
revoke all on function public.hoy_tijuana() from public, anon;
revoke all on function public.en_la_bolsa() from public, anon;
revoke all on function public.guardar_zonas(jsonb) from public, anon;
revoke all on function public.revisar_tramo_nuevo() from public, anon, authenticated;
grant execute on function public.hoy_tijuana() to authenticated;
grant execute on function public.en_la_bolsa() to authenticated;
grant execute on function public.guardar_zonas(jsonb) to authenticated;
