-- ╔═══════════════════════════════════════════════════════════════════════╗
-- ║  ESTE ARCHIVO VA EN EL SQL EDITOR DE **SUPABASE**                     ║
-- ║                                                                       ║
-- ║  NO en el de Neon. Neon es Postgres puro y no tiene el esquema        ║
-- ║  "storage", que es propio de Supabase.                                ║
-- ║                                                                       ║
-- ║  Supabase → tu proyecto → SQL Editor → pegar → Run                    ║
-- ║                                                                       ║
-- ║  Las migraciones de Neon son otra cosa y van con:  pnpm db:migrate    ║
-- ╚═══════════════════════════════════════════════════════════════════════╝
--
-- Palabras de Vida — bucket de almacenamiento para audios y videos

-- Aviso temprano y legible si esto corre en la base equivocada.
do $$
begin
  if to_regclass('storage.buckets') is null then
    raise exception
      'Base equivocada: no existe el esquema "storage". Este archivo va en el SQL Editor de SUPABASE, no en Neon. Las migraciones de Neon se aplican con: pnpm db:migrate';
  end if;
end
$$;

-- ---------------------------------------------------------------
-- Bucket público "media"
--   file_size_limit: 50 MB es el techo del plan gratuito de Supabase.
--   Si pasas a plan Pro, sube este número Y MAX_UPLOAD_MB en .env.local.
-- ---------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'media',
  'media',
  true,
  52428800,
  array[
    'audio/mpeg',        -- .mp3
    'audio/mp4',         -- .m4a
    'audio/x-m4a',
    'audio/aac',
    'audio/ogg',
    'audio/wav',
    'audio/webm',
    'video/mp4',         -- .mp4
    'video/quicktime',   -- .mov
    'video/webm',
    -- Portadas de los mensajes
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/avif'
  ]
)
on conflict (id) do update
  set public             = excluded.public,
      file_size_limit    = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- ---------------------------------------------------------------
-- Lectura pública. La escritura NO tiene política a propósito:
-- solo entra por URL firmada emitida por el servidor con service_role.
-- ---------------------------------------------------------------
drop policy if exists "media es de lectura pública" on storage.objects;
create policy "media es de lectura pública"
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'media');
