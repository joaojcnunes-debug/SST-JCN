-- Rollback da v378 (AEP/AET: sessões de trabalho, conclusão com desfazer e revisão).
-- APAGA as sessões e as correções de tempo dos laudos. As colunas revisao/concluido_por (e concluido_em da AET) saem.
-- A função aep_relatorios_concluido_em volta ao corpo da v265 (só a data).
begin;

drop trigger if exists trg_aep_laudo_sessoes_fechar on public.aep_relatorios;
drop trigger if exists trg_aet_laudo_sessoes_fechar on public.aet_relatorios;
drop trigger if exists trg_aep_relatorios_revisao on public.aep_relatorios;
drop trigger if exists trg_aet_relatorios_revisao on public.aet_relatorios;
drop trigger if exists trg_aet_relatorios_concluido_em on public.aet_relatorios;

drop function if exists public.laudo_desfazer_conclusao(text, uuid);
drop function if exists public.laudo_sessao_corrigir(text, timestamptz, timestamptz, text);
drop function if exists public.laudo_sessao_atividade(text, uuid);
drop function if exists public.laudo_sessao_pausar(text, uuid, text);
drop function if exists public.laudo_sessao_iniciar(text, uuid);
drop function if exists public.laudo_sessoes_fechar_inativas();
drop function if exists public.laudo_sessoes_fechar_por_status_trg();
drop function if exists public.laudo_sessao_pode(text, uuid, text);
drop function if exists public.laudo_sessao_quem(text, uuid);
drop function if exists public.laudo_status(text, uuid);
drop function if exists public.laudo_revisao_trg();

drop table if exists public.laudo_sessoes_correcoes;
drop table if exists public.laudo_sessoes;
drop function if exists public.laudo_empresa(text, uuid);

create or replace function public.aep_relatorios_concluido_em()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.status = 'CONCLUIDO' and (tg_op = 'INSERT' or old.status is distinct from 'CONCLUIDO') then
    new.concluido_em := now();
  elsif new.status <> 'CONCLUIDO' then
    new.concluido_em := null;
  end if;
  return new;
end $$;

alter table public.aep_relatorios drop column if exists revisao;
alter table public.aep_relatorios drop column if exists concluido_por;
alter table public.aet_relatorios drop column if exists revisao;
alter table public.aet_relatorios drop column if exists concluido_em;
alter table public.aet_relatorios drop column if exists concluido_por;

notify pgrst, 'reload schema';

commit;
