-- Rollback da v377: apaga o catálogo de modelos prontos (ATENÇÃO: perde os modelos gravados).
begin;
drop table if exists public.comercial_modelos_orcamento;
notify pgrst, 'reload schema';
commit;
