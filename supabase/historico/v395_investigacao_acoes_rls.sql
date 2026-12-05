-- v395 — Investigação de Acidente: ações do plano 5W2H só para quem vê a empresa da investigação (05/12/2026, 0.3.376).
--
-- POR QUÊ (auditoria dos indicadores, docs/indicadores/AUDITORIA.md §8):
--   A v113 criou investigacao_acoes com "auth read" e "auth write" = true. Com acesso ao módulo, qualquer usuário
--   lia e gravava as ações de TODAS as empresas (a restritiva rls_modulo só confere o módulo, não a empresa).
--
-- O QUE MUDA:
--   As duas políticas abertas saem. Entram as mesmas regras da tabela-mãe (investigacoes_acidente), aplicadas pela
--   investigação dona da ação:
--     ler    = caller_pode_ver_empresa(empresa da investigação)
--     gravar = caller_pode_editar() e caller_pode_ver_empresa(empresa da investigação)
--   A restritiva rls_modulo (v236) continua.
--
-- REAPLICAR: idempotente. Rollback: scripts/sql/v395_investigacao_acoes_rls_rollback.sql.

begin;

drop policy if exists "auth read investigacao_acoes"  on public.investigacao_acoes;
drop policy if exists "auth write investigacao_acoes" on public.investigacao_acoes;

drop policy if exists investig_acoes_select on public.investigacao_acoes;
create policy investig_acoes_select on public.investigacao_acoes
  for select to authenticated
  using (exists (
    select 1 from public.investigacoes_acidente i
    where i.id_investigacao = investigacao_acoes.id_investigacao
      and public.caller_pode_ver_empresa(i.id_empresa)
  ));

drop policy if exists investig_acoes_insert on public.investigacao_acoes;
create policy investig_acoes_insert on public.investigacao_acoes
  for insert to authenticated
  with check (public.caller_pode_editar() and exists (
    select 1 from public.investigacoes_acidente i
    where i.id_investigacao = investigacao_acoes.id_investigacao
      and public.caller_pode_ver_empresa(i.id_empresa)
  ));

drop policy if exists investig_acoes_update on public.investigacao_acoes;
create policy investig_acoes_update on public.investigacao_acoes
  for update to authenticated
  using (public.caller_pode_editar() and exists (
    select 1 from public.investigacoes_acidente i
    where i.id_investigacao = investigacao_acoes.id_investigacao
      and public.caller_pode_ver_empresa(i.id_empresa)
  ))
  with check (public.caller_pode_editar() and exists (
    select 1 from public.investigacoes_acidente i
    where i.id_investigacao = investigacao_acoes.id_investigacao
      and public.caller_pode_ver_empresa(i.id_empresa)
  ));

drop policy if exists investig_acoes_delete on public.investigacao_acoes;
create policy investig_acoes_delete on public.investigacao_acoes
  for delete to authenticated
  using (public.caller_pode_editar() and exists (
    select 1 from public.investigacoes_acidente i
    where i.id_investigacao = investigacao_acoes.id_investigacao
      and public.caller_pode_ver_empresa(i.id_empresa)
  ));

commit;
