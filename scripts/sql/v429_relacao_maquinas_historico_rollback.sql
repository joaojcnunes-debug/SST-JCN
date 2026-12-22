-- Rollback da v429 — tira a Relação de Máquinas do botão "Histórico" (a trilha continua gravando normalmente).
begin;
delete from public.auditoria_doc_regras where tabela = 'relacao_maquinas';
do $$
declare
  v_def  text := pg_get_functiondef('public.auditoria_doc_visivel(text, text)'::regprocedure);
  v_novo text := regexp_replace(v_def, E'\n\\s*when ''relacao_maquinas''\\s+then ''id''', '');
begin
  if v_novo <> v_def then execute v_novo; end if;
end $$;
update public.auditoria_eventos set doc_tabela = null, doc_id = null where tabela = 'relacao_maquinas' and doc_tabela = 'relacao_maquinas';
update public.auditoria_tabelas set coluna_titulo = null where tabela = 'relacao_maquinas' and coluna_titulo = 'unidade';
commit;
