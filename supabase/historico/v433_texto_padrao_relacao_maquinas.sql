-- v433 — Texto padrão da Relação de Máquinas e Equipamentos (0.3.426, 22/12/2026).
--
-- POR QUÊ (pedido do usuário, plano aprovado): "Criar texto padrão para relação de máquinas" — os mesmos capítulos
--   editáveis (introdução, base legal, considerações…) dos outros laudos, impressos antes/depois da tabela das máquinas.
--
-- O QUE MUDA: textos_padrao passa a aceitar modulo = 'relacao_maquinas'. Nada mais (as regras de acesso de
--   textos_padrao são as mesmas de todos os módulos).
-- Rollback: scripts/sql/v433_texto_padrao_relacao_maquinas_rollback.sql

begin;

alter table public.textos_padrao drop constraint if exists textos_padrao_modulo_check;
alter table public.textos_padrao add constraint textos_padrao_modulo_check check (modulo = any (array[
  'sst', 'conformidade', 'nao_conformidade', 'analise_quimicos', 'apreciacao_maquinas', 'aep', 'aet', 'psicossocial',
  'plano_acao', 'qps', 'relacao_maquinas'
]::text[]));

notify pgrst, 'reload schema';

commit;
