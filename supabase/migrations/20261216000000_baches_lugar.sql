-- ============================================================================
-- AATOPBC · Mapa de Baches · Carretera y municipio de cada bache
--
-- Para el oficio mensual a la Secretaría de Turismo. El servidor del sitio le
-- pregunta a OpenStreetMap (Nominatim) una sola vez por bache, con solo las
-- coordenadas, y guarda aquí la respuesta. `lugar_en` dice cuándo se
-- consultó: null = falta (los que ya existían se completan desde
-- /panel/baches → Baches → "Completar carretera y municipio").
--
-- No se publican: el visitante solo ve las columnas que ya veía.
-- Se puede correr más de una vez.
-- ============================================================================

alter table public.baches add column if not exists via text;        -- "Boulevard Lázaro Cárdenas"
alter table public.baches add column if not exists clave text;      -- "MEX 2" (clave de la carretera, si tiene)
alter table public.baches add column if not exists localidad text;  -- "Chapultepec", "Mexicali"
alter table public.baches add column if not exists municipio text;  -- "Ensenada"
alter table public.baches add column if not exists lugar_en timestamptz;

alter table public.baches drop constraint if exists baches_lugar_largo;
alter table public.baches add constraint baches_lugar_largo check (
  coalesce(length(via), 0) <= 200 and coalesce(length(clave), 0) <= 40
  and coalesce(length(localidad), 0) <= 120 and coalesce(length(municipio), 0) <= 120
);

-- Para encontrar rápido los que faltan.
create index if not exists baches_sin_lugar on public.baches (primer_reporte_en) where lugar_en is null;
