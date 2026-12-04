-- Usuarios reales y las escuelas de FORMA.
--
-- Hasta ahora el panel se abría con una contraseña única compartida: sirve
-- para una persona que publica prédicas, no para una escuela donde cada
-- estudiante entra a lo suyo y paga por ello.
--
-- Esta migración NO toca el acceso actual del panel. La contraseña única
-- sigue funcionando mientras se construye el resto; cuando el administrador
-- tenga su usuario real (scripts/crear-admin.mjs) se retira.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------
-- Usuarios
--
-- El email se guarda SIEMPRE en minúsculas (lo normaliza lib/usuarios.ts).
-- Así el unique de la columna basta y no hace falta un índice funcional:
-- "Pastor@..." y "pastor@..." no pueden coexistir.
-- ---------------------------------------------------------------
create table if not exists usuarios (
  id             uuid primary key default gen_random_uuid(),

  nombre         text not null,
  apellido       text not null default '',
  email          text not null unique,
  telefono       text,
  -- Cédula. La piden para el certificado al terminar la escuela.
  documento      text,

  -- Formato: pbkdf2$<iteraciones>$<sal>$<hash>. Lleva las iteraciones dentro
  -- para poder subirlas más adelante sin invalidar las contraseñas viejas.
  password_hash  text not null,

  -- 'profesor' se incluye desde ya aunque todavía no se use: ampliar un
  -- check constraint obliga a otra migración, y no cuesta nada preverlo.
  rol            text not null default 'estudiante'
                   check (rol in ('admin', 'profesor', 'estudiante')),

  activo         boolean not null default true,
  ultimo_acceso  timestamptz,

  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

-- ---------------------------------------------------------------
-- Sesiones
--
-- Se guardan en la base y no solo en una cookie firmada porque en un curso
-- pago hace falta poder cerrar una sesión concreta: cuentas compartidas,
-- un equipo prestado, un reembolso. Con cookie firmada sin estado no hay
-- forma de revocar nada hasta que expire.
--
-- Se guarda el HASH del token, no el token: si alguien lee la tabla no se
-- lleva sesiones vivas, igual que con las contraseñas.
-- ---------------------------------------------------------------
create table if not exists sesiones (
  id          uuid primary key default gen_random_uuid(),
  usuario_id  uuid not null references usuarios(id) on delete cascade,

  token_hash  text not null unique,
  expira_en   timestamptz not null,

  -- Para que el usuario pueda reconocer sus sesiones y cerrarlas.
  ip          text,
  agente      text,

  created_at  timestamptz not null default now()
);

create index if not exists sesiones_usuario_idx on sesiones (usuario_id);
create index if not exists sesiones_expira_idx  on sesiones (expira_en);

-- ---------------------------------------------------------------
-- Escuelas de FORMA
--
-- Las cuatro áreas de la Escuela de Formación Mazurén. Los colores vienen
-- del kit de marca (public/marca/LEEME-marca-forma.md) y son parte de la
-- identidad: cada escuela se reconoce por el suyo.
-- ---------------------------------------------------------------
create table if not exists escuelas (
  id          uuid primary key default gen_random_uuid(),

  slug        text not null unique,
  nombre      text not null,
  lema        text not null default '',
  descripcion text not null default '',

  color       text not null,
  orden       smallint not null default 0,
  activa      boolean  not null default true,

  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists escuelas_orden_idx on escuelas (activa, orden);

drop trigger if exists usuarios_touch_updated_at on usuarios;
create trigger usuarios_touch_updated_at
  before update on usuarios
  for each row execute function touch_updated_at();

drop trigger if exists escuelas_touch_updated_at on escuelas;
create trigger escuelas_touch_updated_at
  before update on escuelas
  for each row execute function touch_updated_at();

insert into escuelas (slug, nombre, lema, descripcion, color, orden) values
  ('lideres',          'Líderes',           'Servir antes que dirigir',
   'Fundamentos del liderazgo cristiano: carácter, autoridad y el cuidado de las personas.',
   '#25A7AA', 1),

  ('predicadores',     'Predicadores',      'Que la Palabra se entienda',
   'Cómo estudiar un texto, construir un mensaje y entregarlo con claridad y respeto.',
   '#E8622C', 2),

  ('lideres-celula',   'Líderes de Célula', 'La iglesia en la sala de tu casa',
   'Abrir, sostener y multiplicar una célula: la reunión, el grupo y el acompañamiento.',
   '#F0B43C', 3),

  ('alcance',          'Alcance',           'Hasta el último rincón',
   'Evangelismo y misión: cómo salir, a quién, y qué hacer con los que responden.',
   '#D2365A', 4)
on conflict (slug) do nothing;
