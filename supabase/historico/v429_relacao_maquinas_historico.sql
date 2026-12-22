-- v429 — Relação de Máquinas: botão "Histórico" (quem mudou o quê), como na Inspeção (0.3.422, 22/12/2026).
--
-- A trilha (auditoria_eventos, gatilho trg_auditoria) já grava a tabela relacao_maquinas desde a v428; faltava dizer
-- que cada linha é dona de si (auditoria_doc_regras) e ensinar auditoria_doc_visivel() a perguntar à própria relação
-- "você me vê?" (respeita a RLS de relacao_maquinas: quem não tem o módulo não vê o histórico).
--
-- A troca em auditoria_doc_visivel() é feita no TEXTO ATUAL da função (pg_get_functiondef), acrescentando um
-- `when 'relacao_maquinas' then 'id'` no case — vale igual em bancos onde a lista de documentos já mudou.
-- Rollback: scripts/sql/v429_relacao_maquinas_historico_rollback.sql

begin;

insert into public.auditoria_doc_regras (tabela, ordem, doc_tabela, coluna, via_tabela, via_coluna, filtro_coluna, filtro_valor)
values ('relacao_maquinas', 1, 'relacao_maquinas', 'id', null, null, null, null)
on conflict (tabela, ordem) do update
  set doc_tabela = excluded.doc_tabela, coluna = excluded.coluna,
      via_tabela = null, via_coluna = null, filtro_coluna = null, filtro_valor = null;

do $$
declare
  v_def  text := pg_get_functiondef('public.auditoria_doc_visivel(text, text)'::regprocedure);
  v_novo text;
begin
  if v_def ~ 'when ''relacao_maquinas''' then
    raise notice 'auditoria_doc_visivel já conhece relacao_maquinas';
    return;
  end if;
  -- Acrescenta antes do "end;" que fecha o case do v_pk.
  v_novo := regexp_replace(v_def, '(v_pk := case p_doc_tabela.*?)(\n\s*end;)',
                           E'\\1\n    when ''relacao_maquinas''            then ''id''\\2');
  if v_novo = v_def then
    raise exception 'v429: não achei o case de auditoria_doc_visivel(); confira a função antes de aplicar';
  end if;
  execute v_novo;
end $$;

-- Título dos eventos = nome da unidade (senão o histórico mostra só o id).
update public.auditoria_tabelas set coluna_titulo = 'unidade' where tabela = 'relacao_maquinas' and coluna_titulo is null;
update public.auditoria_eventos e
   set titulo = coalesce(e.depois ->> 'unidade', e.antes ->> 'unidade')
 where e.tabela = 'relacao_maquinas' and e.titulo is null and coalesce(e.depois ->> 'unidade', e.antes ->> 'unidade') is not null;

-- Eventos já gravados da relação (desde a v428): passam a pertencer à própria relação.
update public.auditoria_eventos
   set doc_tabela = 'relacao_maquinas', doc_id = registro_id
 where tabela = 'relacao_maquinas' and doc_id is null and registro_id is not null;

do $$
begin
  if not public.auditoria_doc_visivel('relacao_maquinas', '00000000-0000-0000-0000-000000000000') is not null then
    raise exception 'v429: auditoria_doc_visivel não respondeu';
  end if;
  if pg_get_functiondef('public.auditoria_doc_visivel(text, text)'::regprocedure) !~ 'when ''relacao_maquinas''' then
    raise exception 'v429: relacao_maquinas não entrou em auditoria_doc_visivel()';
  end if;
end $$;

commit;
