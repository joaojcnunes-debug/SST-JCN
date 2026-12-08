-- v406 — Gestão: a janela da subtarefa não diz mais que quem só ABRIU foi quem CRIOU (08/12/2026, 0.3.389)
--
-- POR QUÊ (pedido do usuário, 08/12/2026): o Phelipe abriu a subtarefa "Inspeção na Pasta" só para mudar o status e a
--   janela passou a dizer "Criada por Phelipe Klein em 08/12/2026 11:30". A janela de uma subtarefa só é criada na
--   PRIMEIRA vez que alguém a abre (gestao_subtarefa_abrir), e gravava quem abriu e a hora em que abriu. Abrir e mudar
--   o status é coisa do Histórico, não da criação.
--
-- O QUE FAZ
--   gestao_subtarefa_abrir: a janela nasce com a data em que a SUBTAREFA foi criada (gestao_subtarefas.created_at).
--     Quem abriu só vira "criador" se abriu logo ao criar (até 2 min: é a mesma pessoa, ex.: Nova subtarefa).
--     Depois disso, created_by = 'subtarefa' (sem pessoa): a tela mostra só "Criada em <data>".
--   gestao_subtarefa_abrir_automacao: mesma data (continua 'automacao').
--   Corrige as janelas que já existem e foram abertas depois (mesma regra).
--
-- REAPLICAR: idempotente.
-- ROLLBACK: scripts/sql/v406_gestao_subtarefa_criador_rollback.sql (volta as funções; os dados corrigidos ficam).

CREATE OR REPLACE FUNCTION public.gestao_subtarefa_abrir(p_id_subtarefa text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare s record; v_pai record; v_id text; v_criador text;
begin
  select * into s from public.gestao_subtarefas where id = p_id_subtarefa for update;
  if not found then
    raise exception 'Subtarefa não encontrada.' using errcode = 'P0002';
  end if;
  select id_tarefa, id_quadro, id_unidade into v_pai from public.gestao_tarefas where id_tarefa = s.id_tarefa;
  if not (public.gestao_pode_ver(v_pai.id_quadro) and public.gestao_ve_tarefa(v_pai.id_tarefa)) then
    raise exception 'Sem acesso a esta tarefa.' using errcode = '42501';
  end if;
  if s.id_tarefa_filha is not null then
    return s.id_tarefa_filha;
  end if;

  -- v406: quem abre depois não é quem criou (abrir/mudar status fica no Histórico).
  v_criador := case when s.created_at is null or now() - s.created_at <= interval '2 minutes'
                    then public.gestao_email() else 'subtarefa' end;
  v_id := 'TRF-' || upper(substr(md5(gen_random_uuid()::text), 1, 8));
  perform set_config('gestao.sync_sub', 'on', true);
  insert into public.gestao_tarefas (id_tarefa, id_quadro, titulo, status, id_tarefa_pai, id_unidade, created_by, created_at, updated_at)
  values (v_id, v_pai.id_quadro, s.texto, public.gestao_status_para_feito(v_pai.id_quadro, s.feito),
          v_pai.id_tarefa, v_pai.id_unidade, v_criador, coalesce(s.created_at, now()), now());
  if s.responsavel_email is not null then
    insert into public.gestao_tarefa_vinculados (id_tarefa, usuario_email, tipo, origem)
    values (v_id, lower(s.responsavel_email), 'responsavel', 'subtarefa')
    on conflict do nothing;
  end if;
  -- v359: na linha do Runrun, TODOS os alocados entram como responsáveis da janela (só quem tem usuário). Dali em
  -- diante a janela vale (0.3.296): tirar alguém nela tira da lista de Alocados.
  insert into public.gestao_tarefa_vinculados (id_tarefa, usuario_email, tipo, origem)
  select distinct v_id, lower(a ->> 'email'), 'responsavel', 'subtarefa'
    from jsonb_array_elements(case when jsonb_typeof(s.alocados) = 'array' then s.alocados else '[]'::jsonb end) a
   where coalesce(a ->> 'email', '') <> ''
     and exists (select 1 from public.usuarios u where lower(u.email) = lower(a ->> 'email'))
  on conflict do nothing;
  update public.gestao_subtarefas set id_tarefa_filha = v_id where id = s.id;
  perform set_config('gestao.sync_sub', '', true);
  return v_id;
end $function$;

CREATE OR REPLACE FUNCTION public.gestao_subtarefa_abrir_automacao(p_id_subtarefa text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare s record; v_pai record; v_id text;
begin
  select * into s from public.gestao_subtarefas where id = p_id_subtarefa for update;
  if not found then return null; end if;
  if s.id_tarefa_filha is not null then return s.id_tarefa_filha; end if;
  select id_tarefa, id_quadro, id_unidade into v_pai from public.gestao_tarefas where id_tarefa = s.id_tarefa;
  if not found then return null; end if;

  v_id := 'TRF-' || upper(substr(md5(gen_random_uuid()::text), 1, 8));
  perform set_config('gestao.sync_sub', 'on', true);
  insert into public.gestao_tarefas (id_tarefa, id_quadro, titulo, status, id_tarefa_pai, id_unidade, created_by, created_at, updated_at)
  values (v_id, v_pai.id_quadro, s.texto, public.gestao_status_para_feito(v_pai.id_quadro, s.feito),
          v_pai.id_tarefa, v_pai.id_unidade, 'automacao', coalesce(s.created_at, now()), now());
  if s.responsavel_email is not null then
    insert into public.gestao_tarefa_vinculados (id_tarefa, usuario_email, tipo, origem)
    values (v_id, lower(s.responsavel_email), 'responsavel', 'subtarefa')
    on conflict do nothing;
  end if;
  insert into public.gestao_tarefa_vinculados (id_tarefa, usuario_email, tipo, origem)
  select distinct v_id, lower(a ->> 'email'), 'responsavel', 'subtarefa'
    from jsonb_array_elements(case when jsonb_typeof(s.alocados) = 'array' then s.alocados else '[]'::jsonb end) a
   where coalesce(a ->> 'email', '') <> ''
     and exists (select 1 from public.usuarios u where lower(u.email) = lower(a ->> 'email'))
  on conflict do nothing;
  update public.gestao_subtarefas set id_tarefa_filha = v_id where id = s.id;
  perform set_config('gestao.sync_sub', '', true);
  return v_id;
end $function$;

-- Corrige as janelas que já existem e foram abertas depois de a subtarefa ser criada: a data volta para a da
-- criação e, se o "criador" era só quem abriu, fica sem pessoa.
UPDATE public.gestao_tarefas t
   SET created_at = s.created_at,
       created_by = CASE WHEN t.created_by LIKE '%@%' THEN 'subtarefa' ELSE t.created_by END
  FROM public.gestao_subtarefas s
 WHERE s.id_tarefa_filha = t.id_tarefa
   AND s.created_at IS NOT NULL
   AND t.created_at > s.created_at + interval '2 minutes';

NOTIFY pgrst, 'reload schema';
