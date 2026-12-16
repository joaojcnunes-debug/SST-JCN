-- Rollback da v411 (Férias e Escala, Etapa 2). Voltar o app para a 0.3.397.
-- ATENÇÃO: apaga os períodos aquisitivos, as férias lançadas e os prazos configurados.
-- Os colaboradores criados pela importação FICAM (são o mesmo cadastro dos Equipamentos).
begin;

drop function if exists public.rh_importar_ferias(text, text, jsonb);
drop function if exists public.rh_garantir_periodos();
drop table if exists public.rh_ferias_parcelas;
drop function if exists public.rh_parcelas_trava();
drop table if exists public.rh_periodos;
drop table if exists public.rh_ferias_config;
drop function if exists public.rh_pode_colab(text);

notify pgrst, 'reload schema';
commit;
