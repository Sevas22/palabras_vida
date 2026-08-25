-- Eventos y recursos de la comunidad.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------
-- Eventos
--
-- Un evento es puntual ("el 24 de agosto") o recurrente ("cada domingo
-- a las 10"). Guardamos la regla, no las ocurrencias: generar filas para
-- cada domingo del año llenaría la tabla de ruido y habría que ir
-- creando más. La próxima fecha se calcula al mostrar.
-- ---------------------------------------------------------------
create table if not exists events (
  id               uuid primary key default gen_random_uuid(),

  title            text not null,
  slug             text not null unique,
  description      text not null default '',
  event_type       text,                     -- "Reunión presencial", "Conferencia"
  location         text,                     -- "Auditorio principal"

  recurrence       text not null default 'once'
                     check (recurrence in ('once', 'weekly', 'monthly')),

  -- Puntual: fecha y hora completas.
  starts_at        timestamptz,

  -- Recurrente: la regla. weekday sigue el criterio ISO de JavaScript,
  -- 0 = domingo. time_of_day es la hora local de la reunión.
  weekday          smallint check (weekday between 0 and 6),
  day_of_month     smallint check (day_of_month between 1 and 31),
  time_of_day      time,

  registration_url text,                      -- botón "Inscribirme"
  thumbnail_path   text,                      -- afiche en el bucket

  status           text not null default 'draft'
                     check (status in ('draft', 'published')),

  published_at     timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),

  -- Cada modo de recurrencia necesita sus propios datos. Sin esto se
  -- podría guardar un evento semanal sin decir qué día de la semana.
  constraint events_recurrence_needs_data check (
    (recurrence = 'once'    and starts_at is not null) or
    (recurrence = 'weekly'  and weekday is not null      and time_of_day is not null) or
    (recurrence = 'monthly' and day_of_month is not null and time_of_day is not null)
  )
);

create index if not exists events_published_idx
  on events (status, starts_at nulls last);

-- ---------------------------------------------------------------
-- Recursos
--
-- Cuatro formas: un archivo para descargar, un enlace externo, un texto
-- escrito aquí mismo, o una imagen. Cada una usa columnas distintas, así
-- que la restricción de abajo obliga a que estén las que tocan.
-- ---------------------------------------------------------------
create table if not exists resources (
  id               uuid primary key default gen_random_uuid(),

  kind             text not null
                     check (kind in ('archivo', 'enlace', 'texto', 'imagen')),

  title            text not null,
  slug             text not null unique,
  description      text not null default '',
  category         text,                      -- "Guía de estudio", "Devocional"

  -- archivo / imagen
  storage_path     text,
  file_size_bytes  bigint,
  mime_type        text,

  -- enlace
  external_url     text,

  -- texto
  body             text,

  thumbnail_path   text,                      -- portada opcional
  featured         boolean not null default false,
  download_count   integer not null default 0,

  status           text not null default 'draft'
                     check (status in ('draft', 'published')),

  published_at     timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),

  constraint resources_kind_needs_data check (
    (kind in ('archivo', 'imagen') and storage_path is not null) or
    (kind = 'enlace'               and external_url is not null) or
    (kind = 'texto'                and body         is not null)
  )
);

create index if not exists resources_published_idx
  on resources (status, published_at desc nulls last);

-- ---------------------------------------------------------------
-- updated_at automático (la función ya existe desde 0001)
-- ---------------------------------------------------------------
drop trigger if exists events_touch_updated_at on events;
create trigger events_touch_updated_at
  before update on events
  for each row execute function touch_updated_at();

drop trigger if exists resources_touch_updated_at on resources;
create trigger resources_touch_updated_at
  before update on resources
  for each row execute function touch_updated_at();
