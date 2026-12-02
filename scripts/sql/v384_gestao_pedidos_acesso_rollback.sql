-- Rollback da v384 (pedir acesso a uma lista).
-- Tira as funções e a tabela de pedidos (APAGA os pedidos). Quem foi posto em equipe por um pedido aprovado continua
-- na equipe. Volte o código para a 0.3.354 antes.
begin;

drop function if exists public.gestao_decidir_pedido(uuid, boolean, uuid, public.gestao_nivel, text);
drop function if exists public.gestao_pedir_acesso(text, text);
drop function if exists public.gestao_listas_sem_acesso();
drop table if exists public.gestao_pedidos_acesso;

notify pgrst, 'reload schema';

commit;
