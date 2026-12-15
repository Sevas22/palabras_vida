-- ═══════════════════════════════════════════════════════════════
-- Seguridad por filas en todas las tablas
--
-- Supabase publica el esquema public por su API REST. Sin RLS, cualquiera
-- con la clave pública del proyecto podría leer cédulas, celulares y hashes.
-- Se activa SIN políticas: por la API no sale nada. Nuestro servidor entra
-- como dueño de las tablas y no le afecta.
-- ═══════════════════════════════════════════════════════════════

do $$
declare tabla record;
begin
  for tabla in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', tabla.tablename);
  end loop;
end $$;
