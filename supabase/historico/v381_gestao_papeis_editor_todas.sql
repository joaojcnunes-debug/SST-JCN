-- v381 — Gestão: papéis com nome e o "Editor de todas as tarefas" (01/12/2026, 0.3.352; Etapa 2 de Membros e acessos).
--
-- POR QUÊ (plano aprovado pelo usuário em 01/12/2026, inspirado em Jira, Trello e ClickUp): os 6 níveis viram 4 papéis
-- com nome — Leitor, Comentarista, Editor e Gestor da lista — mais a chave "vê só as tarefas em que está". Faltava um
-- nível: quem precisava ver e editar TODAS as tarefas só tinha o `full`, que também configura a lista. E o banco deixava
-- qualquer nível de edição (inclusive o de "só as próprias") mudar status, campos e automações da lista.
--
-- O QUE MUDA (decisões do usuário):
--   1) nível novo `edit_all` = Editor de todas as tarefas: vê todas, cria, edita, move e exclui tarefas, NÃO configura a
--      lista. Ordem 3 (como `edit`) e "vê todas" (como `full`).
--        papel          só as tarefas em que está   todas as tarefas
--        Leitor         view                        view_all
--        Comentarista   comment                     comment_all
--        Editor         edit                        edit_all   (novo)
--        Gestor da lista  —                         full
--   2) gestao_nivel_menor e gestao_resolver_nivel: "edita + vê todas" sem ser `full` vira `edit_all` (antes virava
--      `full`). Só muda para quem somava um grant de editar-as-próprias com um de ver-todas na mesma especificidade.
--   3) configurar a lista (status, campos personalizados e automações) passa a exigir Gestor da lista (`full`) ou gestor
--      da Gestão: gestao_pode_configurar_q(id_quadro) nas políticas de escrita das três tabelas. Ler continua igual.
--   4) quem tem `full` hoje continua `full` (= Gestor da lista): ninguém perde nada. Dar acesso continua só com os
--      gestores da Gestão.
--
-- O valor novo do tipo só aparece como TEXTO nas funções (n::text), então roda numa transação só (como a v304).
-- REAPLICAR: idempotente. Rollback: scripts/sql/v381_gestao_papeis_editor_todas_rollback.sql

alter type public.gestao_nivel add value if not exists 'edit_all';

begin;

do $$ begin
  if to_regprocedure('public.gestao_resolver_nivel(text,gestao_recurso,text)') is null
     or to_regprocedure('public.gestao_nivel_menor(gestao_nivel,gestao_nivel)') is null then
    raise exception 'v381: faltam gestao_resolver_nivel / gestao_nivel_menor (v304/v352)';
  end if;
end $$;

-- 1) ordem (o que FAZ) e "vê todas" (o que VÊ)
create or replace function public.gestao_nivel_ord(n gestao_nivel)
returns integer language sql immutable set search_path to 'public' as $function$
  select case n::text
           when 'view' then 1 when 'view_all' then 1
           when 'comment' then 2 when 'comment_all' then 2
           when 'edit' then 3 when 'edit_all' then 3
           when 'full' then 4
         end
$function$;

create or replace function public.gestao_nivel_ve_todas(n gestao_nivel)
returns boolean language sql immutable set search_path to 'public' as $function$
  select coalesce(n::text in ('full', 'edit_all', 'view_all', 'comment_all'), false)
$function$;

-- 2) o menor de dois níveis (acesso da equipe × nível do membro; v352)
create or replace function public.gestao_nivel_menor(a gestao_nivel, b gestao_nivel)
returns gestao_nivel language sql immutable set search_path to 'public' as $function$
  select case
    when a is null then b
    when b is null then a
    when public.gestao_nivel_ve_todas(a) and public.gestao_nivel_ve_todas(b) then
      (case least(public.gestao_nivel_ord(a), public.gestao_nivel_ord(b)) when 4 then 'full' when 3 then 'edit_all' when 2 then 'comment_all' else 'view_all' end)::public.gestao_nivel
    else
      (case least(public.gestao_nivel_ord(a), public.gestao_nivel_ord(b)) when 4 then 'edit' when 3 then 'edit' when 2 then 'comment' else 'view' end)::public.gestao_nivel
  end
$function$;

-- 2) o nível efetivo (corpo da v352; muda só a última montagem: "vê todas" com capacidade 3 = edit_all)
create or replace function public.gestao_resolver_nivel(p_email text, p_recurso_tipo gestao_recurso, p_recurso_id text)
returns gestao_nivel language plpgsql stable security definer set search_path to 'public' as $function$
declare
  v_papel public.gestao_papel; v_quadro text; v_pasta uuid; v_espaco uuid; v_dono text;
  v_esp int; v_cap int; v_todas boolean; v_teto int; v_teto_todas boolean;
begin
  v_papel := public.gestao_papel_de(p_email);
  if v_papel is null then return null; end if;
  if v_papel in ('owner','admin') then return 'full'; end if;

  if    p_recurso_tipo='task' then select id_quadro into v_quadro from public.gestao_tarefas where id_tarefa=p_recurso_id;
  elsif p_recurso_tipo='list' then v_quadro := p_recurso_id; end if;
  if v_quadro is not null then select id_espaco, id_pasta, dono_email into v_espaco, v_pasta, v_dono from public.gestao_quadros where id_quadro=v_quadro;
  elsif p_recurso_tipo='folder' then v_pasta := p_recurso_id::uuid; select id_espaco into v_espaco from public.gestao_pastas where id=v_pasta;
  elsif p_recurso_tipo='space' then v_espaco := p_recurso_id::uuid; end if;

  -- Meu Quadro: dono = full; supervisor da equipe do dono = edit; ninguém mais (não herda grant).
  if v_dono is not null then
    if lower(v_dono) = lower(p_email) then return 'full'; end if;
    if public.gestao_supervisiona(p_email, v_dono) then return 'edit'; end if;
    return null;
  end if;

  -- Grant mais específico (task > list > folder > space). Principal = o próprio e-mail OU uma
  -- equipe ativa em que ele é membro. Na mesma especificidade os grants somam: a maior
  -- capacidade, e "vê todas" se algum deles vê.
  select max(case a.recurso_tipo when 'task' then 4 when 'list' then 3 when 'folder' then 2 else 1 end) into v_esp
    from public.gestao_acessos a
   where (lower(a.usuario_email)=lower(p_email) or a.id_equipe in (select public.gestao_equipes_de(p_email)))
     and ((a.recurso_tipo='task' and p_recurso_tipo='task' and a.recurso_id=p_recurso_id) or (a.recurso_tipo='list' and a.recurso_id=v_quadro)
       or (a.recurso_tipo='folder' and a.recurso_id=v_pasta::text) or (a.recurso_tipo='space' and a.recurso_id=v_espaco::text));
  if v_esp is null then return null; end if;

  -- v366: acesso que vem por EQUIPE vale no nível do MEMBRO (o menor entre o do acesso da equipe e o dele).
  select max(public.gestao_nivel_ord(public.gestao_nivel_menor(a.nivel, m.nivel))),
         bool_or(public.gestao_nivel_ve_todas(public.gestao_nivel_menor(a.nivel, m.nivel))) into v_cap, v_todas
    from public.gestao_acessos a
    left join public.gestao_equipe_membros m on a.id_equipe is not null and m.id_equipe = a.id_equipe and lower(m.usuario_email) = lower(p_email)
   where (lower(a.usuario_email)=lower(p_email) or a.id_equipe in (select public.gestao_equipes_de(p_email)))
     and ((a.recurso_tipo='task' and p_recurso_tipo='task' and a.recurso_id=p_recurso_id) or (a.recurso_tipo='list' and a.recurso_id=v_quadro)
       or (a.recurso_tipo='folder' and a.recurso_id=v_pasta::text) or (a.recurso_tipo='space' and a.recurso_id=v_espaco::text))
     and case a.recurso_tipo when 'task' then 4 when 'list' then 3 when 'folder' then 2 else 1 end = v_esp;

  -- Restritivo: teto nos dois eixos (a menor capacidade; "vê todas" só se todos os tetos veem).
  select min(public.gestao_nivel_ord(public.gestao_nivel_menor(a.nivel, m.nivel))),
         bool_and(public.gestao_nivel_ve_todas(public.gestao_nivel_menor(a.nivel, m.nivel))) into v_teto, v_teto_todas
    from public.gestao_acessos a
    left join public.gestao_equipe_membros m on a.id_equipe is not null and m.id_equipe = a.id_equipe and lower(m.usuario_email) = lower(p_email)
   where (lower(a.usuario_email)=lower(p_email) or a.id_equipe in (select public.gestao_equipes_de(p_email))) and a.restritivo
     and ((a.recurso_tipo='task' and p_recurso_tipo='task' and a.recurso_id=p_recurso_id) or (a.recurso_tipo='list' and a.recurso_id=v_quadro)
       or (a.recurso_tipo='folder' and a.recurso_id=v_pasta::text) or (a.recurso_tipo='space' and a.recurso_id=v_espaco::text));
  if v_teto is not null then
    v_cap := least(v_cap, v_teto);
    v_todas := v_todas and v_teto_todas;
  end if;

  -- v381: capacidade 3 vendo todas = Editor de todas (edit_all); só a capacidade 4 (full) é Gestor da lista.
  if v_todas then
    return (case when v_cap >= 4 then 'full' when v_cap = 3 then 'edit_all' when v_cap = 2 then 'comment_all' else 'view_all' end)::public.gestao_nivel;
  end if;
  return (case when v_cap >= 3 then 'edit' when v_cap = 2 then 'comment' else 'view' end)::public.gestao_nivel;
end $function$;

-- 3) configurar a lista = Gestor da lista (full) ou gestor da Gestão (que o resolvedor já devolve como full)
create or replace function public.gestao_pode_configurar_q(p text)
returns boolean language sql stable security definer set search_path to 'public' as $function$
  select coalesce(public.gestao_resolver_nivel(public.gestao_email(), 'list', p)::text = 'full', false);
$function$;
revoke all on function public.gestao_pode_configurar_q(text) from public, anon;
grant execute on function public.gestao_pode_configurar_q(text) to authenticated;

drop policy if exists gestao_status_wr on public.gestao_status;
create policy gestao_status_wr on public.gestao_status for all to authenticated
  using (public.gestao_pode_configurar_q(id_quadro)) with check (public.gestao_pode_configurar_q(id_quadro));

drop policy if exists gestao_campos_wr on public.gestao_campos;
create policy gestao_campos_wr on public.gestao_campos for all to authenticated
  using (public.gestao_pode_configurar_q(id_quadro)) with check (public.gestao_pode_configurar_q(id_quadro));

drop policy if exists gestao_autom_wr on public.gestao_automacoes;
create policy gestao_autom_wr on public.gestao_automacoes for all to authenticated
  using (public.gestao_pode_configurar_q(id_quadro)) with check (public.gestao_pode_configurar_q(id_quadro));

notify pgrst, 'reload schema';

commit;
