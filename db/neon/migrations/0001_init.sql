-- Palabras de Vida — esquema inicial (Neon Postgres)
-- Aplicar con:  pnpm db:migrate
--
-- No hay Row Level Security: a esta base solo se conecta nuestro servidor,
-- con el rol dueño. El navegador nunca habla directo con Postgres — pasa por
-- las rutas de /api, que son las que filtran borradores y verifican sesión.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------
-- Contenido: prédicas en video y podcasts en audio
-- ---------------------------------------------------------------
create table if not exists content (
  id              uuid primary key default gen_random_uuid(),

  kind            text not null check (kind in ('audio', 'video')),
  title           text not null,
  slug            text not null unique,
  description     text not null default '',

  -- Metadatos editoriales
  series          text,                       -- "Serie: Palabras que sanan"
  episode_label   text,                       -- "Episodio 08" / "Prédica dominical"
  speaker         text,                       -- nombre del predicador

  -- El archivo vive en Supabase Storage; aquí solo va la referencia
  storage_path    text,                       -- "audio/2026/vuelve-a-empezar-a3f2.mp4"
  file_size_bytes bigint,
  mime_type       text,
  duration_seconds integer,

  -- Alternativa: contenido alojado fuera (YouTube, etc.)
  external_url    text,
  thumbnail_url   text,

  status          text not null default 'draft' check (status in ('draft', 'published')),
  featured        boolean not null default false,
  play_count      integer not null default 0,

  published_at    timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),

  -- Debe tener archivo propio o enlace externo, nunca ninguno de los dos
  constraint content_needs_source check (storage_path is not null or external_url is not null)
);

create index if not exists content_published_idx
  on content (status, published_at desc nulls last);

create index if not exists content_kind_idx
  on content (kind, published_at desc nulls last);

-- ---------------------------------------------------------------
-- updated_at automático
-- ---------------------------------------------------------------
create or replace function touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists content_touch_updated_at on content;
create trigger content_touch_updated_at
  before update on content
  for each row execute function touch_updated_at();
