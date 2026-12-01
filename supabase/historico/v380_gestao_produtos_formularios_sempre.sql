-- v380 — Gestão: os formulários seguem a lista de Produtos sempre, por qualquer caminho (01/12/2026, 0.3.350 = Painel 0.3.1056/v413).
--
-- POR QUÊ (pedido do usuário): o produto "CAT" foi incluído pelos Campos personalizados e não aparecia na pergunta
-- Produtos do formulário de Nova solicitação / Cadastro de empresa. A lista oficial é gestao_campos.opcoes do campo
-- Produtos (eb5d9daf…), mas cada formulário guarda a SUA cópia das opções (gestao_formularios.perguntas[].opcoes). Só
-- as funções da tela Produtos (v350 no JCN, v363 no Painel: gestao_produto_criar/renomear/excluir) atualizavam as cópias; os Campos
-- personalizados gravavam direto na lista e os formulários ficavam para trás (a tela Produtos mostrava "em nenhum
-- formulário", e incluir de novo dava "Já existe o produto").
--
-- O QUE MUDA:
--   gatilho depois de mudar gestao_campos.opcoes do campo Produtos: os formulários seguem a lista.
--     - uma opção trocada na mesma posição (renomear)  → gestao_produtos_nos_formularios('renomear', de, para),
--       que mantém a posição em cada formulário;
--     - qualquer outra mudança (incluir, tirar, reordenar…) → gestao_produtos_nos_formularios('alinhar'): o que está
--       na lista fica, na ordem do formulário; o que falta entra no fim; o que saiu da lista sai.
--   As funções da v350 continuam iguais: o gatilho roda primeiro e a chamada delas depois não muda mais nada.
--   No fim, alinha os formulários agora (o "CAT" entra neles).
--   No código (0.3.350), o campo Produtos nos Campos personalizados fica só para ver, com o botão para a tela Produtos.
--
-- No JCN, hoje nenhum formulário tem a pergunta Produtos: o gatilho fica valendo para quando tiver. REAPLICAR: idempotente.
-- Rollback: scripts/sql/v380_gestao_produtos_formularios_sempre_rollback.sql (tira o gatilho; os formulários ficam como
-- estão).
begin;

do $$ begin
  if to_regprocedure('public.gestao_produtos_nos_formularios(text,text,text)') is null then
    raise exception 'v380: falta a v350 (gestao_produtos_nos_formularios)';
  end if;
  if not exists (select 1 from public.gestao_campos where id = 'eb5d9daf-9b81-4903-bfd5-4fea654225e7' and tipo = 'multi') then
    raise exception 'v380: campo Produtos (eb5d9daf…) não encontrado como multi';
  end if;
end $$;

create or replace function public.gestao_produtos_formularios_trg()
returns trigger language plpgsql security definer set search_path = public as $fn$
declare
  v_n integer;
  v_de text;
  v_para text;
begin
  if coalesce(cardinality(old.opcoes), 0) = coalesce(cardinality(new.opcoes), 0) then
    select count(*), max(o), max(nw) into v_n, v_de, v_para
      from unnest(old.opcoes, new.opcoes) u(o, nw)
     where o is distinct from nw;
    if v_n = 1 and v_de is not null and v_para is not null then
      perform public.gestao_produtos_nos_formularios('renomear', v_de, v_para);
      return null;
    end if;
  end if;
  perform public.gestao_produtos_nos_formularios('alinhar');
  return null;
end $fn$;

revoke all on function public.gestao_produtos_formularios_trg() from public, anon, authenticated;

drop trigger if exists gestao_produtos_formularios on public.gestao_campos;
create trigger gestao_produtos_formularios
  after update of opcoes on public.gestao_campos
  for each row
  when (new.id = 'eb5d9daf-9b81-4903-bfd5-4fea654225e7'::uuid and new.opcoes is distinct from old.opcoes)
  execute function public.gestao_produtos_formularios_trg();

-- Alinha agora (o que entrou pelos Campos personalizados antes desta versão, como o "CAT", vai para os formulários).
select 'formulários alinhados', public.gestao_produtos_nos_formularios('alinhar');

notify pgrst, 'reload schema';

commit;
