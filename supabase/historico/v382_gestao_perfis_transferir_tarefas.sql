-- v382 — Gestão: perfis de acesso e passar as tarefas de quem sai (01/12/2026, 0.3.353; Etapa 3 de Membros e acessos).
--
-- POR QUÊ (plano aprovado pelo usuário em 01/12/2026, inspirado em Jira, Trello e ClickUp): entrada e saída de pessoas
-- eram à mão. Decisões do usuário:
--   1) PERFIS DE ACESSO: modelos com nome (ex.: "Técnico Teresópolis") = equipes (com papel e nível em cada uma) +
--      unidades, aplicados a uma pessoa em 1 clique e sugeridos pelo cargo/função dela. (O "copiar acesso de outra
--      pessoa" não precisa de banco: usa as RPCs de sempre.)
--   2) AO TIRAR DA GESTÃO: as tarefas ABERTAS em que a pessoa é responsável passam para quem o gestor escolher (ou ficam
--      sem responsável); como seguidora, ela sai das abertas. As concluídas ficam no nome dela (histórico).
--
-- O QUE MUDA:
--   gestao_perfis_acesso (só gestor lê e grava; RLS).
--   gestao_transferir_tarefas(p_de, p_para, p_motivo) → {responsavel, seguidor}: só gestor; tarefa aberta = status que
--   não é do tipo 'concluido'. Troca o vínculo (gestao_tarefa_vinculados) e o nome no texto `responsavel` da tarefa,
--   e registra cada troca em gestao_vinculo_log (como gestao_vincular/gestao_desvincular). p_para nulo = sem responsável.
-- Só acrescenta. REAPLICAR: idempotente. Rollback: scripts/sql/v382_gestao_perfis_transferir_tarefas_rollback.sql
begin;

do $$ begin
  if to_regprocedure('public.gestao_eh_gestor(text)') is null or to_regclass('public.gestao_vinculo_log') is null
     or to_regclass('public.gestao_tarefa_vinculados') is null then
    raise exception 'v382: faltam gestao_eh_gestor / gestao_vinculo_log / gestao_tarefa_vinculados';
  end if;
end $$;

-- ── 1) Perfis de acesso ─────────────────────────────────────────────────────────────────────────────────────────────
create table if not exists public.gestao_perfis_acesso (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  descricao text,
  -- [{ "id_equipe": uuid, "papel": "membro"|"supervisor", "nivel": gestao_nivel }]
  equipes jsonb not null default '[]'::jsonb,
  -- unidades que a pessoa vê na Gestão (null = não mexe; vazio = todas)
  unidades text[],
  -- cargos/funções (do cadastro de usuários) para sugerir o perfil
  cargos text[] not null default '{}',
  criado_por text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  constraint gestao_perfis_acesso_equipes_lista check (jsonb_typeof(equipes) = 'array')
);
create unique index if not exists gestao_perfis_acesso_nome_uk on public.gestao_perfis_acesso (lower(btrim(nome)));

alter table public.gestao_perfis_acesso enable row level security;
revoke all on public.gestao_perfis_acesso from public, anon;
grant select, insert, update, delete on public.gestao_perfis_acesso to authenticated;
drop policy if exists gestao_perfis_acesso_gestor on public.gestao_perfis_acesso;
create policy gestao_perfis_acesso_gestor on public.gestao_perfis_acesso for all to authenticated
  using (coalesce(public.gestao_eh_gestor(public.gestao_email()), false))
  with check (coalesce(public.gestao_eh_gestor(public.gestao_email()), false));

comment on table public.gestao_perfis_acesso is 'Perfis de acesso da Gestão (v382): equipes + papel/nível + unidades, aplicados a uma pessoa e sugeridos pelo cargo.';

-- ── 2) Passar as tarefas abertas de quem sai ────────────────────────────────────────────────────────────────────────
create or replace function public.gestao_transferir_tarefas(p_de text, p_para text, p_motivo text default null)
returns jsonb language plpgsql security definer set search_path to 'public' as $function$
declare
  v_ator text := public.gestao_email();
  v_de text := lower(btrim(coalesce(p_de, '')));
  v_para text := nullif(lower(btrim(coalesce(p_para, ''))), '');
  v_nome_de text;
  v_nome_para text;
  n_resp int := 0;
  n_seg int := 0;
  r record;
begin
  if not coalesce(public.gestao_eh_gestor(v_ator), false) then raise exception 'apenas Owner/Admin passam tarefas de outra pessoa'; end if;
  if v_de = '' then raise exception 'escolha de quem são as tarefas'; end if;
  if v_para = v_de then raise exception 'escolha outra pessoa para receber as tarefas'; end if;
  if v_para is not null and public.gestao_papel_de(v_para) is null then
    raise exception 'quem recebe as tarefas precisa estar na Gestão';
  end if;
  select nome into v_nome_de from public.usuarios where lower(email) = v_de limit 1;
  if v_para is not null then select nome into v_nome_para from public.usuarios where lower(email) = v_para limit 1; end if;

  -- Responsável nas abertas
  for r in
    select t.id_tarefa, t.responsavel
      from public.gestao_tarefa_vinculados v
      join public.gestao_tarefas t on t.id_tarefa = v.id_tarefa
      left join public.gestao_status s on s.id_quadro = t.id_quadro and s.slug = t.status
     where lower(v.usuario_email) = v_de and v.tipo = 'responsavel' and coalesce(s.tipo, '') <> 'concluido'
  loop
    delete from public.gestao_tarefa_vinculados where id_tarefa = r.id_tarefa and lower(usuario_email) = v_de and tipo = 'responsavel';
    insert into public.gestao_vinculo_log (ator_email, alvo_email, acao, tipo, id_tarefa)
      values (v_ator, v_de, 'desvinculou', 'responsavel', r.id_tarefa);
    if v_para is not null then
      insert into public.gestao_tarefa_vinculados (id_tarefa, usuario_email, tipo, origem)
        values (r.id_tarefa, v_para, 'responsavel', 'app') on conflict (id_tarefa, usuario_email, tipo) do nothing;
      insert into public.gestao_vinculo_log (ator_email, alvo_email, acao, tipo, id_tarefa)
        values (v_ator, v_para, 'vinculou', 'responsavel', r.id_tarefa);
    end if;
    -- o nome no texto de responsáveis ("Ana Souza, João Lima"): troca (ou tira) o de quem sai, sem repetir
    if v_nome_de is not null and r.responsavel is not null then
      update public.gestao_tarefas t
         set responsavel = nullif((
               select string_agg(x, ', ' order by o)
                 from (select x, min(o) as o
                         from (select case when btrim(y) = v_nome_de then v_nome_para else btrim(y) end as x, o
                                 from unnest(string_to_array(r.responsavel, ',')) with ordinality u(y, o)) a
                        where coalesce(x, '') <> ''
                        group by x) b), '')
       where t.id_tarefa = r.id_tarefa;
    end if;
    n_resp := n_resp + 1;
  end loop;

  -- Seguidor nas abertas: sai
  for r in
    select v.id_tarefa
      from public.gestao_tarefa_vinculados v
      join public.gestao_tarefas t on t.id_tarefa = v.id_tarefa
      left join public.gestao_status s on s.id_quadro = t.id_quadro and s.slug = t.status
     where lower(v.usuario_email) = v_de and v.tipo = 'seguidor' and coalesce(s.tipo, '') <> 'concluido'
  loop
    delete from public.gestao_tarefa_vinculados where id_tarefa = r.id_tarefa and lower(usuario_email) = v_de and tipo = 'seguidor';
    insert into public.gestao_vinculo_log (ator_email, alvo_email, acao, tipo, id_tarefa)
      values (v_ator, v_de, 'desvinculou', 'seguidor', r.id_tarefa);
    n_seg := n_seg + 1;
  end loop;

  return jsonb_build_object('responsavel', n_resp, 'seguidor', n_seg, 'para', v_para, 'motivo', nullif(btrim(coalesce(p_motivo, '')), ''));
end $function$;

revoke all on function public.gestao_transferir_tarefas(text, text, text) from public, anon;
grant execute on function public.gestao_transferir_tarefas(text, text, text) to authenticated;

notify pgrst, 'reload schema';

commit;
