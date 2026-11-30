-- v379 — Biblioteca psicossocial: bloquear opção já usada; e os campos da AEP no risco da inspeção (30/11/2026, 0.3.348).
--
-- POR QUÊ: pedidos do usuário —
--   1) na Biblioteca psicossocial, um botão de bloquear: a opção que já foi usada não deve ser escolhida de novo, mas
--      não pode ser excluída (excluir tira a marcação dos setores e laudos que já a usaram);
--   2) conferir se o "Trazer riscos da AEP" leva tudo para o inventário de risco da inspeção, no lugar certo, e
--      completar o editor de risco com os campos da AEP que faltavam.
--
-- O QUE MUDA:
--   psi_biblioteca_itens.status aceita 'bloqueado' (some da seleção e do padrão; continua onde já foi marcada).
--   riscos ganha 5 colunas de texto, todas opcionais: descricao_risco, danos_saude e, em lista (JSON de textos, como
--   fonte_geradora e medidas_*), evidencias, sugestoes_iniciais e acoes_risco. O Trazer riscos da AEP passa a preencher
--   estas e também fonte geradora, meio de propagação, situação, tempo de exposição, medidas existentes/recomendadas e
--   fator psicossocial. Nada que já existe muda.
-- REAPLICAR: idempotente. Rollback: scripts/sql/v379_biblioteca_bloqueio_riscos_campos_aep_rollback.sql.

begin;

alter table public.psi_biblioteca_itens drop constraint if exists psi_biblioteca_itens_status_check;
alter table public.psi_biblioteca_itens add constraint psi_biblioteca_itens_status_check
  check (status = any (array['ativo', 'pendente', 'recusado', 'bloqueado']));

alter table public.riscos add column if not exists descricao_risco text;
alter table public.riscos add column if not exists danos_saude text;
alter table public.riscos add column if not exists evidencias text;
alter table public.riscos add column if not exists sugestoes_iniciais text;
alter table public.riscos add column if not exists acoes_risco text;

comment on column public.riscos.descricao_risco is 'Descrição do risco (v379; vem da AEP pelo Trazer riscos).';
comment on column public.riscos.danos_saude is 'Danos à saúde (v379).';
comment on column public.riscos.evidencias is 'Evidências, lista em JSON de textos (v379; sinais observados e evidências da AEP).';
comment on column public.riscos.sugestoes_iniciais is 'Sugestões iniciais, lista em JSON de textos (v379).';
comment on column public.riscos.acoes_risco is 'Ações, lista em JSON de textos (v379).';

notify pgrst, 'reload schema';

commit;
