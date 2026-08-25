-- Portada propia para cada mensaje.
--
-- Ya existía thumbnail_url para imágenes alojadas fuera. Añadimos
-- thumbnail_path para las que subimos nosotros al bucket: guardar la ruta
-- —y no la URL completa— permite borrar el archivo cuando se borra el
-- contenido, igual que hacemos con el audio.

alter table content
  add column if not exists thumbnail_path text;
