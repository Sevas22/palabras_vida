-- ═══════════════════════════════════════════════════════════════
-- Enlaces personales para crear o recuperar la contraseña
--
-- Quien se importa de las listas viejas no recibe una clave: recibe un
-- enlace suyo, de un solo uso y con vencimiento, y la crea él mismo. El
-- mismo mecanismo sirve para quien la olvida.
--
-- Se guarda el HASH del token, nunca el token, igual que en sesiones.
-- ═══════════════════════════════════════════════════════════════

create table if not exists enlaces_acceso (
  id          uuid primary key default gen_random_uuid(),
  usuario_id  uuid not null references usuarios(id) on delete cascade,
  token_hash  text not null unique,
  motivo      text not null check (motivo in ('activacion', 'recuperacion')),
  expira_en   timestamptz not null,
  usado_en    timestamptz,
  creado_por  uuid references usuarios(id) on delete set null,
  created_at  timestamptz not null default now()
);

create index if not exists enlaces_acceso_usuario_idx
  on enlaces_acceso (usuario_id, created_at desc);

-- true = la cuenta la creó la escuela y la persona aún no ha puesto su clave.
alter table usuarios
  add column if not exists clave_pendiente boolean not null default false;

-- Cuándo autorizó el tratamiento de sus datos (Ley 1581 de 2012).
alter table usuarios
  add column if not exists acepta_datos_en timestamptz;

-- "Olvidé mi contraseña": una petición viva por persona, que el panel atiende.
create table if not exists solicitudes_clave (
  usuario_id  uuid primary key references usuarios(id) on delete cascade,
  created_at  timestamptz not null default now()
);
