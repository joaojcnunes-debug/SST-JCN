-- Rollback da v382 (perfis de acesso; passar as tarefas de quem sai).
-- Tira a função e a tabela de perfis (APAGA os perfis cadastrados). As tarefas já passadas continuam com quem recebeu.
-- Volte o código para a 0.3.352 antes.
begin;

drop function if exists public.gestao_transferir_tarefas(text, text, text);
drop table if exists public.gestao_perfis_acesso;

notify pgrst, 'reload schema';

commit;
