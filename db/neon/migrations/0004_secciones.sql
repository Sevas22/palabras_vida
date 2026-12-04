-- Las subpáginas del sitio gratuito.
--
-- Hasta ahora el contenido solo se dividía por formato (audio o video). Eso
-- sirve para listar, pero no dice de qué programa es: "Cartas sin filtro" y
-- "Biblia aventuras" son espacios distintos aunque los dos sean video.
--
-- Se guardan en tabla y no en una lista fija del código porque el pastor
-- va a querer renombrarlas, reordenarlas o apagar una sin esperar un
-- despliegue. La sección es opcional: el contenido que ya existe se queda
-- sin sección hasta que alguien se la asigne desde el panel.

create table if not exists secciones (
  id          uuid primary key default gen_random_uuid(),

  slug        text not null unique,      -- "cartas-sin-filtro"
  nombre      text not null,             -- "Cartas sin filtro"
  lema        text not null default '',  -- frase corta bajo el título
  descripcion text not null default '',

  -- Color de acento de la subpágina. Se guarda aquí y no en el CSS para que
  -- añadir un programa nuevo no obligue a tocar la hoja de estilos.
  color       text not null default '#b89b5e',

  orden       smallint not null default 0,
  activa      boolean  not null default true,

  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists secciones_orden_idx on secciones (activa, orden);

-- on delete set null: borrar un programa no debe borrar las prédicas que
-- se publicaron en él. Quedan sin sección, visibles, y se reasignan.
alter table content
  add column if not exists seccion_id uuid references secciones(id) on delete set null;

create index if not exists content_seccion_idx
  on content (seccion_id, published_at desc nulls last);

drop trigger if exists secciones_touch_updated_at on secciones;
create trigger secciones_touch_updated_at
  before update on secciones
  for each row execute function touch_updated_at();

-- ---------------------------------------------------------------
-- Las cuatro subpáginas con las que arranca el sitio.
--
-- Los colores son de la paleta de Palabras de Vida (sobre crema), no de
-- FORMA: la escuela tiene su propia identidad y no debe mezclarse.
-- Se pueden cambiar desde el panel.
-- ---------------------------------------------------------------
insert into secciones (slug, nombre, lema, descripcion, color, orden) values
  ('predicaciones',     'Predicaciones',     'La Palabra, domingo a domingo',
   'Los mensajes de cada reunión, para volver a escucharlos cuando los necesites.',
   '#b89b5e', 1),

  ('cartas-sin-filtro', 'Cartas sin filtro', 'Lo que no se dice en voz alta',
   'Conversaciones honestas sobre lo que de verdad pesa: la duda, el dolor y las preguntas incómodas.',
   '#c2543f', 2),

  ('pa-toda-la-vida',   'Pa'' toda la vida',  'Para los que caminan juntos',
   'Familia, matrimonio y decisiones que duran. Lo que se construye despacio.',
   '#4a7c6f', 3),

  ('biblia-aventuras',  'Biblia aventuras',  'La Palabra para los pequeños',
   'Historias, canciones y material para que los niños descubran la Biblia jugando.',
   '#d9893f', 4)
on conflict (slug) do nothing;
