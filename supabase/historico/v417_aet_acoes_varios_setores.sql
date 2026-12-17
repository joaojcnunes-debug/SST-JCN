-- v417 (0.3.407, 2026-12-17) — AET › Plano de Ação: uma ação pode valer para VÁRIOS setores (pedido do usuário:
-- "selecionar o setor e não ficar amarrado a fazer ações por setores").
--
-- `id_setores` (uuid[], sem FK — os setores do AET são JSONB em aet_relatorios.setores, como `id_setor`) guarda os
-- setores marcados; `todos_setores` marca a ação que vale para o laudo inteiro (inclusive setores criados depois).
-- Nenhum marcado e todos_setores = false → ação geral do laudo.
-- `id_setor` continua (compatibilidade): a tela grava nele o primeiro setor marcado.
-- Backfill: cada ação existente fica com o setor que já tinha. Nada se perde.

alter table public.aet_acoes
  add column if not exists id_setores uuid[] not null default '{}',
  add column if not exists todos_setores boolean not null default false;

update public.aet_acoes
   set id_setores = array[id_setor]
 where id_setor is not null
   and coalesce(array_length(id_setores, 1), 0) = 0;

comment on column public.aet_acoes.id_setores is
  'v417: setores (ids do JSONB aet_relatorios.setores, sem FK) a que a ação se aplica. Vazio + todos_setores=false = ação geral do laudo.';
comment on column public.aet_acoes.todos_setores is
  'v417: a ação vale para todos os setores do laudo (inclusive os criados depois).';
