-- Rollback da v394 (base de conhecimento e regras de serviço do assistente IA, Fase 5 etapa 3). Volte o código para a
-- 0.3.374 antes. Apaga a base de conhecimento e as regras que os gestores cadastraram.
begin;

drop table if exists public.comercial_ia_regras_servicos;
drop table if exists public.comercial_ia_base;
drop function if exists public.comercial_ia_carimbar();

notify pgrst, 'reload schema';
commit;
