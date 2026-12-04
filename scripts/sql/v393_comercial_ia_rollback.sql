-- Rollback da v393 (assistente IA do Comercial, Fase 5 etapa 1). Volte o código para a 0.3.372 antes.
-- Apaga o histórico dos textos gerados e o registro de uso da IA.
begin;

drop function if exists public.comercial_ia_uso_painel(integer);
drop function if exists public.comercial_ia_saldo();
drop function if exists public.comercial_ia_usar_texto(uuid, jsonb);
drop function if exists public.comercial_ia_concluir(uuid, text, integer, integer, jsonb, text);
drop function if exists public.comercial_ia_reservar(text, text, text, text);
drop function if exists public.comercial_ia_usadas_hoje(text);
drop function if exists public.comercial_ia_limite_dia();
drop table if exists public.comercial_ia_textos;
drop table if exists public.comercial_ia_uso;

notify pgrst, 'reload schema';
commit;
