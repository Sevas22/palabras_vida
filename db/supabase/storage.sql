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
    'image/avif',
    -- Documentos descargables de la sección Recursos. Sin estos, el panel
    -- deja elegir un PDF y Supabase lo rechaza al subirlo.
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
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


-- ╔═══════════════════════════════════════════════════════════════════════╗
-- ║  Bucket PRIVADO "privado" — comprobantes de pago de FORMA             ║
-- ╚═══════════════════════════════════════════════════════════════════════╝
--
-- Separado del bucket "media" y con public = false porque lo que guarda es
-- distinto en naturaleza: un comprobante es un documento bancario con el
-- nombre de la persona y un número de cuenta a la vista. Que sea "difícil de
-- adivinar" no basta — una URL pública se puede reenviar, indexar y guardar.
--
-- Aquí no hay política de lectura ni de escritura a propósito. La única
-- forma de entrar o salir es una URL firmada que emite el servidor con la
-- clave secreta, después de comprobar quién pregunta.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'privado',
  'privado',
  false,
  10485760,            -- 10 MB: es la foto de un recibo, no un video
  array[
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/heic',      -- lo que sale de un iPhone sin convertir
    'application/pdf'  -- el comprobante que descarga la app del banco
  ]
)
on conflict (id) do update
  set public             = excluded.public,
      file_size_limit    = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Por si el bucket se creó antes a mano y quedó público.
update storage.buckets set public = false where id = 'privado';


-- ╔═══════════════════════════════════════════════════════════════════════╗
-- ║  Bucket PRIVADO "curso" — el material de las clases de FORMA          ║
-- ╚═══════════════════════════════════════════════════════════════════════╝
--
-- Tercer bucket, y no una carpeta dentro de "privado", porque guarda otra
-- cosa y con otras reglas: los comprobantes son fotos de 10 MB y esto son
-- videos de clase. Mezclarlos obligaría a subirle el límite al bucket de
-- los comprobantes, y entonces cualquier fallo de validación dejaría entrar
-- un archivo de 50 MB por la puerta de los recibos.
--
-- Tampoco va en "media": ese es de lectura pública, que es justo lo que no
-- puede ser el contenido que alguien pagó. Una sola URL reenviada por
-- WhatsApp tumbaría el curso entero.
--
-- Igual que "privado": sin política de lectura ni de escritura. Solo se
-- entra con URL firmada, y el servidor la firma únicamente después de
-- comprobar que esa persona tiene abierto ese módulo.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'curso',
  'curso',
  false,
  52428800,            -- 50 MB: el techo del plan gratuito de Supabase
  array[
    'video/mp4',
    'video/quicktime',
    'video/webm',
    'audio/mpeg',
    'audio/mp4',
    'audio/x-m4a',
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'image/jpeg',
    'image/png',
    'image/webp'
  ]
)
on conflict (id) do update
  set public             = excluded.public,
      file_size_limit    = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

update storage.buckets set public = false where id = 'curso';

-- ---------------------------------------------------------------
-- Sobre el video y los 50 MB
--
-- Una clase grabada de 45 minutos pesa entre 300 y 600 MB, así que NO cabe
-- aquí mientras el proyecto esté en el plan gratuito. Mientras tanto hay dos
-- salidas, y las dos están contempladas en la tabla `materiales`:
--
--   proveedor = 'supabase'  → PDFs, imágenes y audio de la clase: eso sí cabe.
--   proveedor = 'externo'   → el video, pegando el enlace de YouTube o Vimeo.
--
-- Cuando todo se mude al VPS, se añade 'vps' al check de esa tabla y se
-- cambia la función que resuelve la URL. Las filas no se tocan: guardan una
-- ruta relativa, nunca una URL completa.
-- ---------------------------------------------------------------
