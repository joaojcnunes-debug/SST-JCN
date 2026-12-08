-- ROLLBACK da v409: tira a coluna valores dos modelos (APAGA responsáveis, seguidores, empresa, estimativa e pontos
-- guardados nos modelos). Voltar também o app para a 0.3.392.
begin;
alter table public.gestao_subtarefa_modelos drop constraint if exists gestao_subtarefa_modelos_valores_obj;
alter table public.gestao_subtarefa_modelos drop column if exists valores;
notify pgrst, 'reload schema';
commit;
