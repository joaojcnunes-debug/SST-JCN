-- Rollback da v392 (aprovação de desconto e painel do comercial, Fase 4). Volte o código para a 0.3.371 antes.
-- Os orçamentos aguardando aprovação voltam ao rascunho; os pedidos são apagados (a aprovação some de dados.precificacao no
-- próximo save do rascunho, e o PDF volta a bloquear o vermelho). O gatilho da precificação volta ao da v390.
begin;

drop trigger if exists trg_comercial_orcamentos_a0_situacao on public.comercial_orcamentos;
drop function if exists public.comercial_orcamentos_situacao_trg();

update public.comercial_orcamentos set situacao = 'rascunho' where situacao = 'aguardando_aprovacao';
update public.comercial_orcamentos set dados = jsonb_set(dados, '{precificacao}', (dados -> 'precificacao') - 'aprovacao')
 where dados -> 'precificacao' ? 'aprovacao' and situacao = 'rascunho';

create or replace function public.comercial_orcamentos_precificar_trg()
returns trigger language plpgsql security definer set search_path = public as $$
declare r jsonb;
begin
  if new.situacao <> 'rascunho' or new.dados is null then return new; end if;
  begin
    r := public.comercial_precificar_interno(new.marca, new.modelo, new.dados);
  exception when others then
    r := jsonb_build_object('erro', sqlerrm, 'calculadoEm', now());
  end;
  if r is null then
    new.dados := new.dados - 'precificacao';
  else
    new.dados := jsonb_set(new.dados, '{precificacao}', public.comercial_precificacao_publica(r));
  end if;
  return new;
end $$;

drop function if exists public.comercial_painel(integer, text);
drop function if exists public.comercial_cancelar_aprovacao(uuid);
drop function if exists public.comercial_decidir_aprovacao(uuid, text, text);
drop function if exists public.comercial_pedir_aprovacao(text, text);
drop function if exists public.comercial_avisar_pessoa(text, text, text);
drop function if exists public.comercial_nome_usuario(text);
drop function if exists public.comercial_assinatura_orcamento(text, text, numeric, jsonb);
drop table if exists public.comercial_orcamento_aprovacoes;
delete from public.gestao_notificacoes where tipo = 'comercial_desconto';

alter table public.comercial_orcamentos drop constraint if exists comercial_orcamentos_situacao_check;
alter table public.comercial_orcamentos add constraint comercial_orcamentos_situacao_check
  check (situacao in ('rascunho', 'enviado', 'aprovado', 'recusado'));

notify pgrst, 'reload schema';
commit;
