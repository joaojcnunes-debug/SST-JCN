-- Rollback da v413 (Férias e Escala, Etapa 4: avisos). Voltar o app para a 0.3.399.
-- Os avisos já entregues no sino (gestao_notificacoes, tipo 'ferias') ficam; para tirar: delete ... where tipo = 'ferias'.
begin;

do $$ begin
  -- Dois if: sem pg_cron a tabela cron.job nem existe (o "and" não garante a ordem e dá erro).
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    if exists (select 1 from cron.job where jobname = 'rh-ferias-avisos') then
      perform cron.unschedule('rh-ferias-avisos');
    end if;
  end if;
end $$;
drop function if exists public.rh_ferias_avisos_diario();
drop function if exists public.rh_ferias_destinatarios(text);
drop table if exists public.rh_ferias_avisos_enviados;

commit;
