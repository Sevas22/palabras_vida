-- ═══════════════════════════════════════════════════════════════
-- Por dónde salió cada enlace
--
-- Los de correo los pide la propia persona, así que se limitan por cuenta
-- y no cuentan como "ya se le envió" en el panel.
-- ═══════════════════════════════════════════════════════════════

alter table enlaces_acceso
  add column if not exists canal text not null default 'whatsapp'
  check (canal in ('whatsapp', 'correo'));
