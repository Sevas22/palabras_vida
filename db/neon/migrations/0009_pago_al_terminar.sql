-- ═══════════════════════════════════════════════════════════════
-- Pago al terminar el módulo
--
-- El modelo cambia de "pagas y se te abre" a "estudias y pagas al
-- terminar":
--
--   1. Al inscribirse se paga la MATRÍCULA (el precio de la promoción).
--      Aprobarla abre el módulo 1.
--   2. El alumno va marcando sus clases como vistas.
--   3. Al completar las seis clases de un módulo le toca pagar ese
--      módulo ($ 50.000). Mientras el pago está en revisión ve
--      «Estamos comprobando tu pago» y el siguiente sigue cerrado.
--   4. Aprobar el pago del módulo N abre el módulo N+1.
-- ═══════════════════════════════════════════════════════════════

-- ---------------------------------------------------------------
-- Qué clases ha terminado cada persona.
--
-- Una fila por (persona, clase): marcarla dos veces no hace nada y
-- desmarcarla es borrar la fila. Es lo que decide cuándo un módulo
-- está terminado y le toca pagarlo.
-- ---------------------------------------------------------------
create table if not exists progreso_clases (
  usuario_id     uuid not null references usuarios(id) on delete cascade,
  clase_id       uuid not null references clases(id)   on delete cascade,
  completada_en  timestamptz not null default now(),
  primary key (usuario_id, clase_id)
);

create index if not exists progreso_clase_idx on progreso_clases (clase_id);

-- ---------------------------------------------------------------
-- Dos clases de pago: la matrícula y el de cada módulo.
--
-- Antes el comprobante de la inscripción contaba como el pago del
-- módulo 1. Ahora es la matrícula, y los módulos se pagan al final.
-- ---------------------------------------------------------------
alter table pagos add column if not exists tipo text not null default 'modulo';

alter table pagos drop constraint if exists pagos_tipo_check;
alter table pagos
  add constraint pagos_tipo_check check (tipo in ('matricula', 'modulo'));

-- Los pagos que nacieron con la inscripción pasan a ser su matrícula.
update pagos p
set tipo = 'matricula', modulo_id = null
where p.tipo = 'modulo'
  and p.concepto in ('Módulo 1', 'Matrícula')
  and p.created_at <= (select i.created_at + interval '1 minute'
                       from inscripciones i where i.id = p.inscripcion_id);

-- Un pago en efectivo o una beca se registran sin comprobante: el
-- administrador marca el módulo como pagado desde la ficha del alumno.
alter table pagos alter column comprobante_path drop not null;

-- Como mucho un pago vivo (en revisión o aprobado) por módulo y alumno.
-- Los rechazados no cuentan: quien envió una foto ilegible puede volver
-- a intentarlo.
create unique index if not exists pagos_modulo_vivo_idx
  on pagos (inscripcion_id, modulo_id)
  where modulo_id is not null and estado <> 'rechazado';

create index if not exists pagos_tipo_idx on pagos (tipo, estado);
