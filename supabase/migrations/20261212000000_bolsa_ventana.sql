-- ============================================================================
-- AATOPBC · Bolsa de Tramos Vacíos: ventana de tiempo disponible
--
-- En lugar de una "hora aprox. de salida", el tramo indica la ventana en que
-- la unidad está disponible: desde `hora` hasta `hora_hasta`.
-- - Las dos son opcionales; "hasta" solo con "desde" y siempre después.
-- - Los tramos ya publicados quedan con su hora como "desde".
--
-- Correr ANTES de publicar el código que la usa. Se puede correr más de una vez.
-- ============================================================================

alter table public.tramos
  add column if not exists hora_hasta text
    check (hora_hasta is null or hora_hasta ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$');

alter table public.tramos drop constraint if exists tramos_ventana_ordenada;
alter table public.tramos
  add constraint tramos_ventana_ordenada
    check (hora_hasta is null or (hora is not null and hora_hasta > hora));

-- La empresa puede escribir la nueva columna al publicar (y nada más).
grant insert (hora_hasta) on public.tramos to authenticated;
