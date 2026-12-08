-- v409 — Gestão: o modelo de tarefa guarda também os campos fixos da coluna da direita (08/12/2026, 0.3.393). Etapa B.
--
-- POR QUÊ: pedido do usuário (print do editor de modelo): o modelo deve ser editado na MESMA janela da Nova tarefa, com
--   todos os campos que fazem sentido. Prioridade, etiquetas (com a Região), prazo e campos personalizados (com Produtos)
--   já tinham coluna. Faltavam responsáveis, seguidores, empresa, estimativa e pontos — vão juntos numa coluna só:
--   valores jsonb = { responsaveis?: text[], seguidores?: text[], id_empresa?: text, estimativa_min?: int, pontos?: num }.
--   Ao usar o modelo, a Nova tarefa só preenche o que está vazio (igual ao resto do modelo).
--
-- O QUE FAZ
--   gestao_subtarefa_modelos.valores jsonb not null default '{}' (objeto)
--   Nada muda ao aplicar: todo modelo nasce com valores vazios. As automações seguem usando só as subtarefas.
--
-- REAPLICAR: idempotente. ROLLBACK: scripts/sql/v409_gestao_modelo_valores_rollback.sql

begin;

do $$ begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'gestao_subtarefa_modelos' and column_name = 'padrao') then
    raise exception 'v409: falta a v408 (modelo padrão da lista)';
  end if;
end $$;

alter table public.gestao_subtarefa_modelos add column if not exists valores jsonb not null default '{}'::jsonb;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'gestao_subtarefa_modelos_valores_obj') then
    alter table public.gestao_subtarefa_modelos add constraint gestao_subtarefa_modelos_valores_obj check (jsonb_typeof(valores) = 'object');
  end if;
end $$;
comment on column public.gestao_subtarefa_modelos.valores is
  'v409: campos fixos que o modelo preenche na Nova tarefa: responsaveis, seguidores (e-mails), id_empresa, estimativa_min, pontos.';

-- Confere
do $$ begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'gestao_subtarefa_modelos' and column_name = 'valores') then
    raise exception 'v409: coluna não criada';
  end if;
end $$;

notify pgrst, 'reload schema';

commit;
