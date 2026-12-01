-- Rollback da v380 (os formulários seguem a lista de Produtos por qualquer caminho).
-- Tira o gatilho e a função. Os formulários ficam como estão. Volte o código para a 0.3.349 antes (ou não: o campo
-- Produtos travado nos Campos personalizados é inofensivo).
begin;

drop trigger if exists gestao_produtos_formularios on public.gestao_campos;
drop function if exists public.gestao_produtos_formularios_trg();

notify pgrst, 'reload schema';

commit;
