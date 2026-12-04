-- Matrícula de FORMA: cohortes, inscripciones, pagos y códigos de acceso.
--
-- El pago es manual —transferencia y foto del comprobante—, que es como se
-- mueve el dinero en la práctica aquí. No hay pasarela: hay una persona
-- mirando una imagen y diciendo sí o no. El esquema refleja eso.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------
-- Cohortes
--
-- Una promoción concreta de una escuela: "Líderes, primera promoción 2026".
-- Hacen falta aunque el plan de estudios sea el mismo siempre, porque la
-- gente empieza por tandas y el desbloqueo semanal se cuenta desde la fecha
-- de inicio de SU tanda, no desde que se creó el curso.
-- ---------------------------------------------------------------
create table if not exists cohortes (
  id            uuid primary key default gen_random_uuid(),
  escuela_id    uuid not null references escuelas(id) on delete cascade,

  nombre        text not null,              -- "Primera promoción 2026"
  descripcion   text not null default '',

  fecha_inicio  date,
  fecha_fin     date,

  -- En pesos enteros. Sin centavos y sin decimales: nadie cobra $50.000,37,
  -- y un entero no arrastra los errores de redondeo de un float.
  precio_cop    integer check (precio_cop is null or precio_cop >= 0),
  -- null = sin tope de personas.
  cupo          smallint check (cupo is null or cupo > 0),

  -- A qué cuenta consignar. Texto libre porque cada temporada cambian el
  -- número de Nequi o abren otra cuenta, y eso no merece una migración.
  datos_pago    text not null default '',

  --   borrador      se está preparando, nadie la ve
  --   inscripciones abierta, se puede entrar
  --   en_curso      ya empezó, no entra nadie más
  --   cerrada       terminó
  estado        text not null default 'borrador'
                  check (estado in ('borrador', 'inscripciones', 'en_curso', 'cerrada')),

  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists cohortes_escuela_idx on cohortes (escuela_id, estado);

-- ---------------------------------------------------------------
-- Inscripciones
--
-- La solicitud de una persona para entrar a una cohorte. Es la fila que
-- decide si ve el contenido o no.
--
-- El unique deja entrar a varias escuelas a la vez pero no dos veces a la
-- misma. Si algún día se quiere limitar a una sola, es una regla de la
-- interfaz y no hace falta tocar el esquema.
-- ---------------------------------------------------------------
create table if not exists inscripciones (
  id             uuid primary key default gen_random_uuid(),
  usuario_id     uuid not null references usuarios(id) on delete cascade,
  cohorte_id     uuid not null references cohortes(id) on delete cascade,

  estado         text not null default 'pendiente'
                   check (estado in ('pendiente', 'aprobada', 'rechazada', 'cancelada')),

  -- Cómo llegó: subió comprobante, o le dieron un código.
  via            text not null default 'comprobante'
                   check (via in ('comprobante', 'codigo')),

  motivo_rechazo text,
  nota_admin     text,

  -- Queda en null cuando revisa el panel antiguo, que entra con la
  -- contraseña única y no tiene usuario propio todavía.
  revisada_por   uuid references usuarios(id) on delete set null,
  revisada_en    timestamptz,

  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),

  unique (usuario_id, cohorte_id)
);

create index if not exists inscripciones_estado_idx on inscripciones (estado, created_at desc);
create index if not exists inscripciones_usuario_idx on inscripciones (usuario_id);
create index if not exists inscripciones_cohorte_idx on inscripciones (cohorte_id, estado);

-- ---------------------------------------------------------------
-- Pagos
--
-- Tabla aparte y no un par de columnas en `inscripciones` porque un pago no
-- siempre es uno solo: si mañana se cobra por mensualidades, o alguien paga
-- en dos partes, o manda el comprobante otra vez porque el primero salió
-- borroso, aquí caben todos sin cambiar nada.
--
-- El comprobante vive en el bucket PRIVADO: es un documento bancario con
-- nombre y número de cuenta a la vista. Nunca en el bucket público.
-- ---------------------------------------------------------------
create table if not exists pagos (
  id                uuid primary key default gen_random_uuid(),
  inscripcion_id    uuid not null references inscripciones(id) on delete cascade,

  comprobante_path  text not null,
  comprobante_mime  text,
  comprobante_bytes bigint,

  monto_cop         integer check (monto_cop is null or monto_cop >= 0),
  metodo            text,                      -- "Nequi", "Bancolombia"
  referencia        text,                      -- número de la transacción
  concepto          text not null default '',  -- "Matrícula", "Mensualidad de octubre"

  estado            text not null default 'pendiente'
                      check (estado in ('pendiente', 'aprobado', 'rechazado')),

  revisado_por      uuid references usuarios(id) on delete set null,
  revisado_en       timestamptz,
  nota              text,

  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index if not exists pagos_inscripcion_idx on pagos (inscripcion_id, created_at desc);
create index if not exists pagos_estado_idx on pagos (estado, created_at desc);

-- ---------------------------------------------------------------
-- Códigos de acceso
--
-- La vía alterna: alguien becado, un pastor invitado, el que pagó en
-- efectivo en la reunión del domingo. Entra con un código y se salta el
-- comprobante.
-- ---------------------------------------------------------------
create table if not exists codigos_acceso (
  id            uuid primary key default gen_random_uuid(),
  codigo        text not null unique,
  cohorte_id    uuid not null references cohortes(id) on delete cascade,

  usos_maximos  smallint not null default 1 check (usos_maximos > 0),
  usos          smallint not null default 0,
  expira_en     timestamptz,
  nota          text,                          -- "Becados del grupo de jóvenes"

  created_at    timestamptz not null default now()
);

create index if not exists codigos_cohorte_idx on codigos_acceso (cohorte_id);

-- ---------------------------------------------------------------
-- updated_at automático
-- ---------------------------------------------------------------
drop trigger if exists cohortes_touch_updated_at on cohortes;
create trigger cohortes_touch_updated_at
  before update on cohortes
  for each row execute function touch_updated_at();

drop trigger if exists inscripciones_touch_updated_at on inscripciones;
create trigger inscripciones_touch_updated_at
  before update on inscripciones
  for each row execute function touch_updated_at();

drop trigger if exists pagos_touch_updated_at on pagos;
create trigger pagos_touch_updated_at
  before update on pagos
  for each row execute function touch_updated_at();

-- ---------------------------------------------------------------
-- Una cohorte por escuela para empezar, en borrador.
--
-- En borrador a propósito: nadie las ve hasta que el administrador les
-- ponga fecha, precio y datos de pago. Es mejor dejarle algo que editar que
-- una pantalla vacía, pero sin inventarle un precio.
-- ---------------------------------------------------------------
insert into cohortes (escuela_id, nombre, descripcion, estado)
select id, 'Primera promoción', 'Pendiente de fechas, precio y datos de pago.', 'borrador'
from escuelas
where not exists (select 1 from cohortes where cohortes.escuela_id = escuelas.id);
