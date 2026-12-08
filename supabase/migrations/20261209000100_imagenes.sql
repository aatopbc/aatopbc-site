-- ============================================================================
-- AATOPBC · Panel de socios · Fase 3: carpeta de imágenes (Supabase Storage)
--
-- Bucket público "empresas": cualquiera ve las imágenes (se muestran en el
-- sitio); cada empresa solo sube a su carpeta empresas/<slug>/.
-- Solo JPG, PNG o WebP de hasta 4 MB.
-- ============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('empresas', 'empresas', true, 4194304, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "empresa sube a su carpeta"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'empresas'
    and ((storage.foldername(name))[1] = public.mi_slug() or public.soy_admin())
  );

create policy "empresa reemplaza en su carpeta"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'empresas'
    and ((storage.foldername(name))[1] = public.mi_slug() or public.soy_admin())
  );

create policy "empresa borra de su carpeta"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'empresas'
    and ((storage.foldername(name))[1] = public.mi_slug() or public.soy_admin())
  );
