-- ═══════════════════════════════════════════════════════════════
-- Lo que cada persona respondió en el formulario de Google
--
-- Se guarda aparte de `inscripciones` a propósito: pedir una escuela en el
-- formulario no es haber pagado la matrícula. Forma:
--   { escuelas: [slug], pais, congregacion, autorizacion, pago, inscrito_en }
-- ═══════════════════════════════════════════════════════════════

alter table usuarios
  add column if not exists formulario jsonb;
