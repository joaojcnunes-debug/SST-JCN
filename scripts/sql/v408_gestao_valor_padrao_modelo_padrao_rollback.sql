-- ROLLBACK da v408: tira o modelo padrão e os campos do modelo (APAGA os valores de campos guardados nos modelos).
-- O valor padrão dos campos fica no layout_tarefa (item "d") e é ignorado pelo app antigo; não precisa mexer.
-- Voltar também o app para a 0.3.390.
begin;
drop index if exists public.gestao_subtarefa_modelos_um_padrao;
drop trigger if exists gestao_modelo_um_padrao on public.gestao_subtarefa_modelos;
drop function if exists public.gestao_modelo_um_padrao();
alter table public.gestao_subtarefa_modelos drop constraint if exists gestao_subtarefa_modelos_campos_obj;
alter table public.gestao_subtarefa_modelos drop column if exists campos, drop column if exists padrao;
notify pgrst, 'reload schema';
commit;
