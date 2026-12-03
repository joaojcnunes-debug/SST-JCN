-- Rollback da v385 (papel padrão da equipe).
-- Tira a função e a coluna. O nível de cada membro fica como está (inclusive o que foi aplicado pelo padrão).
-- Volte o código para a 0.3.355 antes.
begin;

drop function if exists public.gestao_equipe_definir_padrao(uuid, public.gestao_nivel, boolean, text);
alter table public.gestao_equipes drop column if exists nivel_padrao;

notify pgrst, 'reload schema';

commit;
