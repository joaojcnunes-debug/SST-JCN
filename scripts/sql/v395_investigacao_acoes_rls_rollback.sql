-- Rollback da v395: volta as políticas abertas da v113 em investigacao_acoes.
-- ATENÇÃO: reabre a leitura e a gravação de ações de todas as empresas. Só use se a v395 quebrar o módulo.
begin;

drop policy if exists investig_acoes_select on public.investigacao_acoes;
drop policy if exists investig_acoes_insert on public.investigacao_acoes;
drop policy if exists investig_acoes_update on public.investigacao_acoes;
drop policy if exists investig_acoes_delete on public.investigacao_acoes;

drop policy if exists "auth read investigacao_acoes" on public.investigacao_acoes;
create policy "auth read investigacao_acoes"
  on public.investigacao_acoes for select to authenticated using (true);
drop policy if exists "auth write investigacao_acoes" on public.investigacao_acoes;
create policy "auth write investigacao_acoes"
  on public.investigacao_acoes for all to authenticated
  using (true) with check (true);

commit;
