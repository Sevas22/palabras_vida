-- ═══════════════════════════════════════════════════════════════
-- Los códigos de acceso pasan a ser CUPONES DE DESCUENTO
--
-- Un cupón tiene un porcentaje (1 a 100) y un número de usos. Se
-- comparte con quien se quiera y se cierra solo al gastarse.
--
--   · 100 %  → entra sin comprobante y queda aprobado al instante
--             (lo que hacían los códigos hasta ahora).
--   · 1-99 % → la persona paga la matrícula con ese descuento y sube
--             el comprobante como siempre.
--
-- El descuento aplica solo a la matrícula, no a los módulos.
-- ═══════════════════════════════════════════════════════════════

alter table codigos_acceso
  add column if not exists descuento_pct smallint not null default 100;

alter table codigos_acceso drop constraint if exists codigos_acceso_descuento_check;
alter table codigos_acceso
  add constraint codigos_acceso_descuento_check check (descuento_pct between 1 and 100);

-- Con qué cupón se inscribió cada persona, y cuánto le descontó. El
-- porcentaje se copia: si mañana se borra el cupón, la inscripción sigue
-- diciendo cuánto le tocaba pagar.
alter table inscripciones
  add column if not exists codigo_id uuid references codigos_acceso(id) on delete set null;

alter table inscripciones
  add column if not exists descuento_pct smallint
    check (descuento_pct is null or descuento_pct between 1 and 100);
