-- Rollback da v379 (bloqueio na biblioteca psicossocial; campos da AEP no risco da inspeção).
-- As opções bloqueadas voltam a ATIVAS (o status 'bloqueado' deixa de existir). As 5 colunas novas de riscos saem
-- (APAGA o que foi gravado nelas).
begin;

update public.psi_biblioteca_itens set status = 'ativo' where status = 'bloqueado';
alter table public.psi_biblioteca_itens drop constraint if exists psi_biblioteca_itens_status_check;
alter table public.psi_biblioteca_itens add constraint psi_biblioteca_itens_status_check
  check (status = any (array['ativo', 'pendente', 'recusado']));

alter table public.riscos drop column if exists descricao_risco;
alter table public.riscos drop column if exists danos_saude;
alter table public.riscos drop column if exists evidencias;
alter table public.riscos drop column if exists sugestoes_iniciais;
alter table public.riscos drop column if exists acoes_risco;

notify pgrst, 'reload schema';

commit;
