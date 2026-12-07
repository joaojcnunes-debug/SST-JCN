-- Rollback da v402 — Brigada de Incêndio: o módulo deixa de existir, sai da lista de todos.
update public.usuarios set modulos_permitidos = array_remove(modulos_permitidos, 'brigada_incendio')
 where 'brigada_incendio' = any(modulos_permitidos);
