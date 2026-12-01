-- Rollback da v381 (papéis com nome e o Editor de todas as tarefas).
-- Volta as funções de nível ao corpo da v352 e a escrita de status, campos e automações a quem edita a lista
-- (gestao_pode_editar_q). O valor 'edit_all' do tipo não sai (o Postgres não remove valor de enum): os acessos e
-- membros com 'edit_all' viram 'full', que era o que "edita + vê todas" dava antes. Volte o código para a 0.3.351 antes.
begin;

update public.gestao_acessos set nivel = 'full' where nivel::text = 'edit_all';
update public.gestao_equipe_membros set nivel = 'full' where nivel::text = 'edit_all';

create or replace function public.gestao_nivel_ord(n gestao_nivel)
returns integer language sql immutable set search_path to 'public' as $function$
  select case n::text
           when 'view' then 1 when 'view_all' then 1
           when 'comment' then 2 when 'comment_all' then 2
           when 'edit' then 3
           when 'full' then 4
         end
$function$;

create or replace function public.gestao_nivel_ve_todas(n gestao_nivel)
returns boolean language sql immutable set search_path to 'public' as $function$
  select coalesce(n::text in ('full', 'view_all', 'comment_all'), false)
$function$;

create or replace function public.gestao_nivel_menor(a gestao_nivel, b gestao_nivel)
returns gestao_nivel language sql immutable set search_path to 'public' as $function$
  select case
    when a is null then b
    when b is null then a
    when public.gestao_nivel_ve_todas(a) and public.gestao_nivel_ve_todas(b) then
      (case least(public.gestao_nivel_ord(a), public.gestao_nivel_ord(b)) when 4 then 'full' when 3 then 'full' when 2 then 'comment_all' else 'view_all' end)::public.gestao_nivel
    else
      (case least(public.gestao_nivel_ord(a), public.gestao_nivel_ord(b)) when 4 then 'edit' when 3 then 'edit' when 2 then 'comment' else 'view' end)::public.gestao_nivel
  end
$function$;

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

  if v_todas then
    return (case when v_cap >= 3 then 'full' when v_cap = 2 then 'comment_all' else 'view_all' end)::public.gestao_nivel;
  end if;
  return (case when v_cap >= 3 then 'edit' when v_cap = 2 then 'comment' else 'view' end)::public.gestao_nivel;
end $function$;

drop policy if exists gestao_status_wr on public.gestao_status;
create policy gestao_status_wr on public.gestao_status for all to authenticated
  using (public.gestao_pode_editar_q(id_quadro)) with check (public.gestao_pode_editar_q(id_quadro));
drop policy if exists gestao_campos_wr on public.gestao_campos;
create policy gestao_campos_wr on public.gestao_campos for all to authenticated
  using (public.gestao_pode_editar_q(id_quadro)) with check (public.gestao_pode_editar_q(id_quadro));
drop policy if exists gestao_autom_wr on public.gestao_automacoes;
create policy gestao_autom_wr on public.gestao_automacoes for all to authenticated
  using (public.gestao_pode_editar_q(id_quadro)) with check (public.gestao_pode_editar_q(id_quadro));
drop function if exists public.gestao_pode_configurar_q(text);

notify pgrst, 'reload schema';

commit;
