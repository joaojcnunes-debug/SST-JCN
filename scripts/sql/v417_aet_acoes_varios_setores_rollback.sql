-- Rollback da v417. ATENÇÃO: ações com mais de um setor ficam só com `id_setor` (o primeiro marcado, que a tela
-- grava junto); "todos os setores" vira ação geral. Rode só se for desfazer a 0.3.407.
alter table public.aet_acoes
  drop column if exists todos_setores,
  drop column if exists id_setores;
