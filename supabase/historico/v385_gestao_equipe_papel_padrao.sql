-- v385 — Gestão: papel padrão da equipe (03/12/2026, 0.3.356; Etapa A da reorganização da aba Equipes).
--
-- POR QUÊ (pedido do usuário em 03/12/2026: "nessa parte de equipe ainda está meio confuso"): cada pessoa da equipe
-- mostrava o mesmo papel repetido (8 vezes "Gestor da lista") e não havia como dizer "nesta equipe, todos são Editor,
-- menos fulano". Decisão do usuário: a equipe ganha um PAPEL PADRÃO; na tela, quem está no padrão aparece como
-- "padrão da equipe" e a exceção se destaca.
--
-- O QUE MUDA:
--   gestao_equipes.nivel_padrao (o papel de quem entra na equipe). Começa com o papel MAIS COMUM entre os membros de
--   cada equipe (equipe sem membros: Editor de todas, edit_all) — o acesso de ninguém muda.
--   gestao_equipe_definir_padrao(equipe, nível, aplicar, motivo): só gestor. Troca o padrão; com aplicar = true, quem
--   estava no padrão antigo passa para o novo (as exceções ficam). Registra no gestao_acesso_log.
--   O nível que vale continua sendo o de cada membro (gestao_equipe_membros.nivel, v352): o padrão é só o ponto de
--   partida e a régua da tela.
-- REAPLICAR: idempotente. Rollback: scripts/sql/v385_gestao_equipe_papel_padrao_rollback.sql
begin;

do $$ begin
  if to_regprocedure('public.gestao_equipe_definir_nivel(uuid,text,gestao_nivel,text)') is null then
    raise exception 'v385: falta a v352 (nível por membro)';
  end if;
end $$;

alter table public.gestao_equipes add column if not exists nivel_padrao public.gestao_nivel not null default 'edit_all';
comment on column public.gestao_equipes.nivel_padrao is 'v385: papel padrão de quem entra na equipe (cada membro pode ter o seu, gestao_equipe_membros.nivel).';

-- começa com o papel mais comum de cada equipe (só na primeira vez: quem já tem um padrão diferente do default fica)
update public.gestao_equipes e
   set nivel_padrao = m.nivel
  from (select distinct on (id_equipe) id_equipe, coalesce(nivel, 'full') as nivel
          from public.gestao_equipe_membros
         group by id_equipe, coalesce(nivel, 'full')
         order by id_equipe, count(*) desc, coalesce(nivel, 'full')) m
 where m.id_equipe = e.id
   and e.nivel_padrao = 'edit_all'
   and not exists (select 1 from public.gestao_acesso_log l where l.alvo_email = '(equipe) ' || e.id::text);

create or replace function public.gestao_equipe_definir_padrao(p_id_equipe uuid, p_nivel public.gestao_nivel, p_aplicar boolean default false, p_motivo text default null)
returns integer language plpgsql security definer set search_path to 'public' as $function$
declare
  v_ator text := public.gestao_email();
  v_ant public.gestao_nivel;
  v_nome text;
  v_motivo text := trim(coalesce(p_motivo, ''));
  n int := 0;
begin
  if not coalesce(public.gestao_eh_gestor(v_ator), false) then raise exception 'apenas Owner/Admin gerenciam equipes'; end if;
  if p_nivel is null then raise exception 'escolha o papel padrão'; end if;
  select nivel_padrao, nome into v_ant, v_nome from public.gestao_equipes where id = p_id_equipe for update;
  if v_nome is null then raise exception 'equipe não encontrada'; end if;
  if length(v_motivo) < 5 then v_motivo := case when v_motivo = '' then 'sem motivo informado' else 'sem motivo informado: ' || v_motivo end; end if;
  update public.gestao_equipes set nivel_padrao = p_nivel where id = p_id_equipe;
  if coalesce(p_aplicar, false) and v_ant is distinct from p_nivel then
    update public.gestao_equipe_membros set nivel = p_nivel
     where id_equipe = p_id_equipe and coalesce(nivel, 'full') = v_ant;
    get diagnostics n = row_count;
  end if;
  if v_ant is distinct from p_nivel then
    insert into public.gestao_acesso_log (ator_email, alvo_email, acao, nivel_anterior, nivel_novo, motivo)
    values (v_ator, '(equipe) ' || p_id_equipe::text, 'alterou_nivel', v_ant, p_nivel,
            format('papel padrão da equipe "%s"%s: %s', v_nome, case when n > 0 then format(' (aplicado a %s pessoa(s))', n) else '' end, v_motivo));
  end if;
  return n;
end $function$;
revoke all on function public.gestao_equipe_definir_padrao(uuid, public.gestao_nivel, boolean, text) from public, anon;
grant execute on function public.gestao_equipe_definir_padrao(uuid, public.gestao_nivel, boolean, text) to authenticated;

notify pgrst, 'reload schema';

commit;
