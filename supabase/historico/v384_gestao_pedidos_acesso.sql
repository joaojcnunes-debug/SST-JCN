-- v384 — Gestão: pedir acesso a uma lista (02/12/2026, 0.3.355; Etapa 4b de Membros e acessos).
--
-- POR QUÊ (plano aprovado pelo usuário em 01/12/2026, inspirado no "Request access" do ClickUp e do Jira): quem não tem
-- acesso a uma lista não tinha como pedir — o pedido ia por fora. Decisões do usuário: botão "Pedir acesso" na barra
-- lateral, que mostra só o NOME e o caminho das listas que a pessoa não vê (nada das tarefas), e o mesmo pedido a partir
-- de um link de lista sem acesso. O gestor recebe o aviso e aprova pondo a pessoa numa equipe (o acesso continua por
-- equipe, decisão da 0.3.910).
--
-- O QUE MUDA:
--   gestao_pedidos_acesso: quem pediu, qual lista, mensagem, situação (pendente/aprovado/recusado), quem decidiu.
--     RLS: a pessoa lê os próprios; o gestor lê todos. Gravar só pelas RPCs.
--   gestao_listas_sem_acesso(): nome e caminho das listas (não pessoais) que o membro da Gestão NÃO vê.
--   gestao_pedir_acesso(lista, mensagem): cria o pedido (ou devolve o pendente que já existe) e avisa os gestores.
--   gestao_decidir_pedido(id, aprovar, equipe, nível, resposta): só gestor. Aprovar põe a pessoa na equipe com o nível;
--     se a equipe ainda não alcança a lista, ela ganha o acesso à lista. Avisa quem pediu.
-- Só acrescenta. REAPLICAR: idempotente. Rollback: scripts/sql/v384_gestao_pedidos_acesso_rollback.sql
begin;

do $$ begin
  if to_regprocedure('public.gestao_equipe_definir_membro(uuid,text,text,boolean)') is null
     or to_regprocedure('public.gestao_equipe_alterar_acesso(uuid,gestao_recurso,text,gestao_nivel,text)') is null
     or to_regprocedure('public.gestao_avisar(text,text,text,text,text,text)') is null then
    raise exception 'v384: faltam as funções de equipe / gestao_avisar';
  end if;
end $$;

create table if not exists public.gestao_pedidos_acesso (
  id uuid primary key default gen_random_uuid(),
  solicitante text not null check (solicitante = lower(solicitante)),
  id_quadro text not null references public.gestao_quadros(id_quadro) on delete cascade,
  mensagem text,
  status text not null default 'pendente' check (status in ('pendente', 'aprovado', 'recusado')),
  criado_em timestamptz not null default now(),
  decidido_por text,
  decidido_em timestamptz,
  resposta text,
  id_equipe uuid references public.gestao_equipes(id) on delete set null
);
create unique index if not exists gestao_pedidos_acesso_pendente_uk on public.gestao_pedidos_acesso (solicitante, id_quadro) where status = 'pendente';
create index if not exists gestao_pedidos_acesso_status_idx on public.gestao_pedidos_acesso (status, criado_em desc);

alter table public.gestao_pedidos_acesso enable row level security;
revoke all on public.gestao_pedidos_acesso from public, anon, authenticated;
grant select on public.gestao_pedidos_acesso to authenticated;
drop policy if exists gestao_pedidos_acesso_sel on public.gestao_pedidos_acesso;
create policy gestao_pedidos_acesso_sel on public.gestao_pedidos_acesso for select to authenticated
  using (solicitante = public.gestao_email() or coalesce(public.gestao_eh_gestor(public.gestao_email()), false));
comment on table public.gestao_pedidos_acesso is 'Pedidos de acesso a listas da Gestão (v384). Gravar só por gestao_pedir_acesso / gestao_decidir_pedido.';

-- Nome e caminho das listas que o membro da Gestão não vê (só isso: nada das tarefas). Gestor vê tudo: lista vazia.
create or replace function public.gestao_listas_sem_acesso()
returns table (id_quadro text, nome text, caminho text, pedido_pendente boolean)
language plpgsql stable security definer set search_path to 'public' as $function$
#variable_conflict use_column
declare v_email text := public.gestao_email();
begin
  if v_email is null or public.gestao_papel_de(v_email) is null then return; end if;
  if coalesce(public.gestao_eh_gestor(v_email), false) then return; end if;
  return query
  select q.id_quadro::text, q.nome::text,
         concat_ws(' › ', e.nome, pa.nome, q.nome)::text,
         exists (select 1 from public.gestao_pedidos_acesso p where p.solicitante = v_email and p.id_quadro = q.id_quadro and p.status = 'pendente')
    from public.gestao_quadros q
    left join public.gestao_espacos e on e.id = q.id_espaco
    left join public.gestao_pastas pa on pa.id = q.id_pasta
   where q.dono_email is null
     and public.gestao_resolver_nivel(v_email, 'list', q.id_quadro) is null
   order by e.nome nulls last, pa.nome nulls first, q.nome;
end $function$;

create or replace function public.gestao_pedir_acesso(p_id_quadro text, p_mensagem text default null)
returns uuid language plpgsql security definer set search_path to 'public' as $function$
declare
  v_email text := public.gestao_email();
  v_nome text;
  v_lista text;
  v_id uuid;
  g record;
begin
  if v_email is null or public.gestao_papel_de(v_email) is null then raise exception 'só quem está na Gestão pede acesso a uma lista'; end if;
  select nome into v_lista from public.gestao_quadros where id_quadro = p_id_quadro and dono_email is null;
  if v_lista is null then raise exception 'lista não encontrada'; end if;
  if public.gestao_resolver_nivel(v_email, 'list', p_id_quadro) is not null then raise exception 'você já tem acesso a esta lista'; end if;
  select id into v_id from public.gestao_pedidos_acesso where solicitante = v_email and id_quadro = p_id_quadro and status = 'pendente';
  if v_id is not null then return v_id; end if;
  insert into public.gestao_pedidos_acesso (solicitante, id_quadro, mensagem)
  values (v_email, p_id_quadro, nullif(left(btrim(coalesce(p_mensagem, '')), 500), ''))
  returning id into v_id;
  select coalesce(nullif(btrim(nome), ''), v_email) into v_nome from public.usuarios where lower(email) = v_email limit 1;
  for g in
    select lower(u.email) as email from public.usuarios u
     where coalesce(u.ativo_sistema, true) and u.perfil <> 'Cliente' and coalesce(public.gestao_eh_gestor(lower(u.email)), false)
  loop
    perform public.gestao_avisar(g.email, 'pedido_acesso', format('%s pediu acesso à lista %s', coalesce(v_nome, v_email), v_lista), null, p_id_quadro, v_email);
  end loop;
  return v_id;
end $function$;

create or replace function public.gestao_decidir_pedido(p_id uuid, p_aprovar boolean, p_id_equipe uuid default null, p_nivel public.gestao_nivel default 'edit_all', p_resposta text default null)
returns void language plpgsql security definer set search_path to 'public' as $function$
declare
  v_ator text := public.gestao_email();
  p public.gestao_pedidos_acesso;
  v_lista text;
  v_pasta uuid;
  v_espaco uuid;
  v_equipe text;
  v_alcanca boolean;
begin
  if not coalesce(public.gestao_eh_gestor(v_ator), false) then raise exception 'apenas Owner/Admin decidem pedidos de acesso'; end if;
  select * into p from public.gestao_pedidos_acesso where id = p_id for update;
  if not found then raise exception 'pedido não encontrado'; end if;
  if p.status <> 'pendente' then raise exception 'este pedido já foi decidido'; end if;
  select nome, id_pasta, id_espaco into v_lista, v_pasta, v_espaco from public.gestao_quadros where id_quadro = p.id_quadro;

  if p_aprovar then
    if p_id_equipe is null then raise exception 'escolha a equipe em que a pessoa entra'; end if;
    select nome into v_equipe from public.gestao_equipes where id = p_id_equipe and ativo;
    if v_equipe is null then raise exception 'equipe não encontrada ou inativa'; end if;
    perform public.gestao_equipe_definir_membro(p_id_equipe, p.solicitante, 'membro', true);
    if p_nivel is not null and p_nivel::text <> 'full' then
      perform public.gestao_equipe_definir_nivel(p_id_equipe, p.solicitante, p_nivel, 'pedido de acesso aprovado');
    end if;
    v_alcanca := exists (select 1 from public.gestao_acessos a
                          where a.id_equipe = p_id_equipe and not coalesce(a.restritivo, false)
                            and ((a.recurso_tipo = 'list' and a.recurso_id = p.id_quadro)
                              or (a.recurso_tipo = 'folder' and a.recurso_id = v_pasta::text)
                              or (a.recurso_tipo = 'space' and a.recurso_id = v_espaco::text)));
    if not v_alcanca then
      perform public.gestao_equipe_alterar_acesso(p_id_equipe, 'list', p.id_quadro, 'full', 'pedido de acesso aprovado');
    end if;
    update public.gestao_pedidos_acesso
       set status = 'aprovado', decidido_por = v_ator, decidido_em = now(), resposta = nullif(btrim(coalesce(p_resposta, '')), ''), id_equipe = p_id_equipe
     where id = p_id;
    perform public.gestao_avisar(p.solicitante, 'acesso_decidido', format('Seu pedido de acesso à lista %s foi aprovado', v_lista), null, p.id_quadro, v_ator);
  else
    update public.gestao_pedidos_acesso
       set status = 'recusado', decidido_por = v_ator, decidido_em = now(), resposta = nullif(btrim(coalesce(p_resposta, '')), '')
     where id = p_id;
    -- recusado: sem id_quadro no aviso (a pessoa não abre a lista)
    perform public.gestao_avisar(p.solicitante, 'acesso_decidido',
      format('Seu pedido de acesso à lista %s foi recusado%s', v_lista, coalesce(': ' || nullif(btrim(coalesce(p_resposta, '')), ''), '')), null, null, v_ator);
  end if;
end $function$;

revoke all on function public.gestao_listas_sem_acesso() from public, anon;
revoke all on function public.gestao_pedir_acesso(text, text) from public, anon;
revoke all on function public.gestao_decidir_pedido(uuid, boolean, uuid, public.gestao_nivel, text) from public, anon;
grant execute on function public.gestao_listas_sem_acesso() to authenticated;
grant execute on function public.gestao_pedir_acesso(text, text) to authenticated;
grant execute on function public.gestao_decidir_pedido(uuid, boolean, uuid, public.gestao_nivel, text) to authenticated;

notify pgrst, 'reload schema';

commit;
