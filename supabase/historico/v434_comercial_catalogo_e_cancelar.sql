-- v434 — Comercial: catálogo de preços com Editar/Excluir e "Cancelar o pedido" só de quem pediu (0.3.428, 22/12/2026).
--
-- POR QUÊ (conferência do roteiro do treinamento; o usuário mandou corrigir):
--   1) comercial_catalogo_precos aceitava gravar e apagar de qualquer um com acesso ao Comercial (comercial_pode_usar),
--      fora da regra do Comercial confidencial (v432): criar/alterar = "Editar", apagar = "Excluir". O gatilho
--      comercial_catalogo_precificacao_trg continua exigindo "Mudar preços do catálogo" para item calculado/periodicidade.
--   2) comercial_cancelar_aprovacao deixava quem aprova cancelar o pedido de outra pessoa; quem aprova já tem Aprovar/Recusar.
-- Rollback: scripts/sql/v434_comercial_catalogo_e_cancelar_rollback.sql

begin;

drop policy if exists catalogo_precos_ins on public.comercial_catalogo_precos;
drop policy if exists catalogo_precos_upd on public.comercial_catalogo_precos;
drop policy if exists catalogo_precos_del on public.comercial_catalogo_precos;
create policy catalogo_precos_ins on public.comercial_catalogo_precos for insert to authenticated
  with check (public.comercial_pode('editar'));
create policy catalogo_precos_upd on public.comercial_catalogo_precos for update to authenticated
  using (public.comercial_pode('editar')) with check (public.comercial_pode('editar'));
create policy catalogo_precos_del on public.comercial_catalogo_precos for delete to authenticated
  using (public.comercial_pode('excluir'));

-- Troca só a linha da regra (o resto da função fica como está).
do $$
declare v_def text; v_novo text;
begin
  v_def := pg_get_functiondef('public.comercial_cancelar_aprovacao(uuid)'::regprocedure);
  v_novo := regexp_replace(v_def,
    'if a\.pedido_por <> eu and not public\.comercial_pode\(''aprovar_desconto''\) then raise exception ''[^'']*'';',
    'if a.pedido_por <> eu then raise exception ''Só quem pediu cancela o pedido. Quem aprova usa Aprovar ou Recusar.'';', 'i');
  if v_novo = v_def then raise exception 'v434: regra de cancelar não encontrada em comercial_cancelar_aprovacao'; end if;
  execute v_novo;
end $$;

notify pgrst, 'reload schema';

commit;
