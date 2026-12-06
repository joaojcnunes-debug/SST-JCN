-- Rollback da v399 (conquistas). Apaga a tabela e os registros.
begin;
drop table if exists public.conquistas;
drop function if exists public.conquistas_autor();
commit;
