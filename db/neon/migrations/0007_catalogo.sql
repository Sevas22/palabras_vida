-- ═══════════════════════════════════════════════════════════════
-- El catálogo de FORMA: módulos, clases, materiales y accesos
--
-- La forma es fija y la dio el cliente: cada escuela tiene 10 módulos,
-- cada módulo 6 clases. Son 240 clases en total entre las cuatro.
--
-- El dinero entra por módulo, no por escuela:
--   una clase suelta        $ 10.000
--   un módulo (6 clases)    $ 50.000   ← una clase de regalo
--   la escuela entera       $ 500.000
--
-- Por eso estar inscrito ya no abre nada por sí solo. Estar inscrito
-- significa "es alumno de esta escuela"; lo que abre contenido es tener
-- un acceso, y los accesos se compran de a un módulo.
-- ═══════════════════════════════════════════════════════════════

-- ---------------------------------------------------------------
-- Módulos: la unidad que se vende.
--
-- El precio vive aquí y no en el código porque son $ 50.000 hoy. Si
-- mañana un módulo vale distinto se cambia esta fila y ya; nada que
-- desplegar.
-- ---------------------------------------------------------------
create table if not exists modulos (
  id          uuid primary key default gen_random_uuid(),

  escuela_id  uuid not null references escuelas(id) on delete cascade,
  numero      smallint not null check (numero between 1 and 99),

  nombre      text not null,
  descripcion text not null default '',

  precio_cop  integer not null default 50000 check (precio_cop >= 0),
  publicado   boolean not null default false,

  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),

  unique (escuela_id, numero)
);

-- ---------------------------------------------------------------
-- Clases: seis por módulo, una por semana.
--
-- `semana` es el desfase DESDE que la persona obtuvo el módulo, no una
-- fecha del calendario. Quien compra el módulo 3 en marzo y quien lo
-- compra en junio tienen cada uno sus seis semanas; con una fecha fija,
-- al segundo se le abriría todo de golpe.
--
-- `abre_en` es la excepción: una fecha absoluta para cuando un grupo
-- avanza junto y el administrador quiere que nadie se adelante. Si está
-- puesta, manda sobre `semana`.
-- ---------------------------------------------------------------
create table if not exists clases (
  id          uuid primary key default gen_random_uuid(),

  modulo_id   uuid not null references modulos(id) on delete cascade,
  numero      smallint not null check (numero between 1 and 99),

  titulo      text not null,
  descripcion text not null default '',

  precio_cop  integer not null default 10000 check (precio_cop >= 0),
  publicada   boolean not null default false,

  semana      smallint not null default 1 check (semana >= 1),
  abre_en     date,

  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),

  unique (modulo_id, numero)
);

create index if not exists clases_modulo_idx on clases (modulo_id, numero);

-- ---------------------------------------------------------------
-- Materiales: lo que cuelga de una clase.
--
-- `proveedor` es la costura por donde se sale de Supabase el día que
-- todo esto se mude a un VPS. La base guarda una ruta relativa, nunca
-- una URL completa: mudarse será añadir 'vps' a este check y cambiar la
-- función que resuelve la URL, no reescribir 240 filas.
--
-- 'externo' es para lo que ya vive fuera y no vamos a mover: un video de
-- YouTube o de Vimeo, un enlace a un documento.
-- ---------------------------------------------------------------
create table if not exists materiales (
  id          uuid primary key default gen_random_uuid(),

  clase_id    uuid not null references clases(id) on delete cascade,

  tipo        text not null check (tipo in ('video', 'audio', 'pdf', 'imagen', 'enlace')),
  titulo      text not null,
  descripcion text not null default '',

  proveedor   text not null default 'supabase' check (proveedor in ('supabase', 'externo')),
  ruta        text,
  url_externa text,

  mime_type        text,
  bytes            bigint,
  duracion_segundos integer,

  orden       smallint not null default 0,

  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),

  -- Cada proveedor exige lo suyo. Sin esto acabarían entrando filas con
  -- las dos columnas vacías, que no apuntan a ningún sitio.
  check (
    (proveedor = 'supabase' and ruta is not null) or
    (proveedor = 'externo'  and url_externa is not null)
  )
);

create index if not exists materiales_clase_idx on materiales (clase_id, orden);

-- ---------------------------------------------------------------
-- Accesos: quién tiene abierto qué.
--
-- Las dos columnas son nulables y el check obliga a que venga
-- exactamente una. Así vender un módulo entero y vender una clase
-- suelta son la misma tabla y la misma consulta.
--
-- `via` deja constancia de por qué entró. 'regalo' existe para que el
-- administrador pueda abrirle un módulo a alguien sin inventarse un
-- pago que nunca ocurrió.
-- ---------------------------------------------------------------
create table if not exists accesos (
  id          uuid primary key default gen_random_uuid(),

  usuario_id  uuid not null references usuarios(id) on delete cascade,
  modulo_id   uuid references modulos(id) on delete cascade,
  clase_id    uuid references clases(id)  on delete cascade,

  via         text not null default 'pago' check (via in ('pago', 'codigo', 'regalo', 'matricula')),
  pago_id     uuid references pagos(id) on delete set null,
  otorgado_por uuid references usuarios(id) on delete set null,
  nota        text,

  created_at  timestamptz not null default now(),

  check (num_nonnulls(modulo_id, clase_id) = 1)
);

-- Un índice parcial por cada forma de acceso: no se le puede dar dos
-- veces el mismo módulo a la misma persona, y un unique normal no sirve
-- porque la otra columna va en null.
create unique index if not exists accesos_usuario_modulo_idx
  on accesos (usuario_id, modulo_id) where modulo_id is not null;

create unique index if not exists accesos_usuario_clase_idx
  on accesos (usuario_id, clase_id) where clase_id is not null;

-- ---------------------------------------------------------------
-- Un pago ahora dice qué compró.
--
-- Hasta aquí todos los pagos eran la matrícula. Desde ahora un pago
-- puede ser el módulo 4 o la clase 2 del módulo 7, y hace falta saber
-- cuál para abrir lo correcto al aprobarlo.
-- ---------------------------------------------------------------
alter table pagos add column if not exists modulo_id uuid references modulos(id) on delete set null;
alter table pagos add column if not exists clase_id  uuid references clases(id)  on delete set null;

create index if not exists pagos_modulo_idx on pagos (modulo_id) where modulo_id is not null;

-- ---------------------------------------------------------------
-- Mantener updated_at
-- ---------------------------------------------------------------
drop trigger if exists modulos_touch_updated_at on modulos;
create trigger modulos_touch_updated_at
  before update on modulos
  for each row execute function touch_updated_at();

drop trigger if exists clases_touch_updated_at on clases;
create trigger clases_touch_updated_at
  before update on clases
  for each row execute function touch_updated_at();

drop trigger if exists materiales_touch_updated_at on materiales;
create trigger materiales_touch_updated_at
  before update on materiales
  for each row execute function touch_updated_at();

-- ---------------------------------------------------------------
-- El esqueleto: 10 módulos por escuela, 6 clases por módulo.
--
-- Se siembra entero porque la forma ya está decidida y es igual en las
-- cuatro escuelas. Crear 240 clases a mano serían días de trabajo; así
-- el administrador abre el panel y lo que le toca es ponerles nombre.
--
-- Todo nace sin publicar: hasta que alguien lo revise, el alumno no ve
-- una sola fila de esto.
-- ---------------------------------------------------------------
insert into modulos (escuela_id, numero, nombre)
select e.id, n, 'Módulo ' || n
from escuelas e cross join generate_series(1, 10) as n
on conflict (escuela_id, numero) do nothing;

insert into clases (modulo_id, numero, titulo, semana)
select m.id, n, 'Clase ' || n, n
from modulos m cross join generate_series(1, 6) as n
on conflict (modulo_id, numero) do nothing;
