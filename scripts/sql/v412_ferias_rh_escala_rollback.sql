-- Rollback da v412 (Férias e Escala, Etapa 3). Voltar o app para a 0.3.398.
-- ATENÇÃO: apaga as escalas e o gestor gravado nos colaboradores. Os colaboradores criados pela importação FICAM.
begin;

drop function if exists public.rh_importar_escala(text, text, date, jsonb);
drop table if exists public.rh_escalas;
drop index if exists public.ix_colab_chabra_gestor;
alter table public.colaboradores_chabra drop constraint if exists colaboradores_chabra_gestor_nao_proprio;
alter table public.colaboradores_chabra drop column if exists id_gestor;

notify pgrst, 'reload schema';
commit;
