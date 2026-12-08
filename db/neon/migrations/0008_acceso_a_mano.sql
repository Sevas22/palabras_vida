-- Permite que el administrador meta a alguien a una escuela a mano.
--
-- Hasta ahora una inscripción solo podía venir de un comprobante o de un
-- código. Falta el tercer caso real: el becado, el líder invitado, o el
-- arreglo de un caso que se torció. Guardarlo como 'comprobante' haría
-- creer que esa persona pagó, y el historial de quién pagó qué es
-- justamente lo que no conviene ensuciar.
--
-- En accesos esta vía ya existía ('regalo'); solo faltaba en inscripciones.

alter table inscripciones drop constraint if exists inscripciones_via_check;

alter table inscripciones
  add constraint inscripciones_via_check
  check (via in ('comprobante', 'codigo', 'regalo'));
