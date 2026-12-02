-- Rollback da v383 (aberto para toda a Gestão; motivo opcional).
-- Fecha tudo (as listas e espaços abertos voltam a privados: as colunas saem), tira gatilhos e a RPC, e volta o
-- resolvedor, o acesso efetivo, a política de espaços e as 5 funções de acesso ao corpo de antes (motivo obrigatório).
-- Volte o código para a 0.3.353 antes.
begin;

drop trigger if exists gestao_quadros_aberto_guarda on public.gestao_quadros;
drop trigger if exists gestao_espacos_aberto_guarda on public.gestao_espacos;
drop function if exists public.gestao_aberto_guarda_trg();
drop function if exists public.gestao_definir_aberto(text, text, public.gestao_nivel, text);

drop policy if exists gestao_espacos_sel on public.gestao_espacos;
create policy gestao_espacos_sel on public.gestao_espacos for select to authenticated using (
  public.gestao_eh_gestor(public.gestao_email())
  or exists (select 1 from public.gestao_acessos a
              where a.recurso_tipo = 'space' and a.recurso_id = gestao_espacos.id::text
                and (lower(a.usuario_email) = public.gestao_email() or a.id_equipe in (select public.gestao_equipes_de(public.gestao_email()))))
  or exists (select 1 from public.gestao_quadros q where q.id_espaco = gestao_espacos.id and public.gestao_pode_ver(q.id_quadro))
);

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

CREATE OR REPLACE FUNCTION public.gestao_acessos_efetivos(p_email text DEFAULT NULL::text, p_id_quadro text DEFAULT NULL::text)
 RETURNS TABLE(email text, nome text, id_quadro text, quadro text, nivel gestao_nivel, origens jsonb, unidades text[])
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
#variable_conflict use_column
begin
  if not coalesce(public.gestao_eh_gestor(public.gestao_email()), false) then
    raise exception 'apenas gestores da GestÃ£o veem os acessos' using errcode = '42501';
  end if;

  return query
  with pessoas as (
    select lower(u.email)::text as email, u.nome::text as nome, public.gestao_papel_de(u.email) as papel
      from public.usuarios u
     where u.ativo_sistema = true
       and u.perfil is distinct from 'Cliente'
       and (p_email is null or lower(u.email) = lower(p_email))
  ), quadros as (
    select q.id_quadro, q.nome, q.id_pasta, q.id_espaco
      from public.gestao_quadros q
     where q.dono_email is null
       and (p_id_quadro is null or q.id_quadro = p_id_quadro)
  )
  select p.email, p.nome, q.id_quadro::text, q.nome::text, n.nivel,
         case when p.papel in ('owner', 'admin') then jsonb_build_array(jsonb_build_object('tipo', 'gestor'))
         else coalesce((
           select jsonb_agg(jsonb_build_object(
                    'tipo', case when a.id_equipe is null then 'direto' else 'equipe' end,
                    'equipe', e.nome,
                    'recurso', a.recurso_tipo,
                    'nome_recurso', case a.recurso_tipo when 'list' then q.nome when 'folder' then pa.nome else es.nome end,
                    'nivel', public.gestao_nivel_menor(a.nivel, (select mm.nivel from public.gestao_equipe_membros mm where a.id_equipe is not null and mm.id_equipe = a.id_equipe and lower(mm.usuario_email) = p.email)),
                    'restritivo', coalesce(a.restritivo, false))
                  order by case a.recurso_tipo when 'list' then 1 when 'folder' then 2 else 3 end, e.nome nulls first)
             from public.gestao_acessos a
             left join public.gestao_equipes e on e.id = a.id_equipe
             left join public.gestao_pastas pa on a.recurso_tipo = 'folder' and pa.id::text = a.recurso_id
             left join public.gestao_espacos es on a.recurso_tipo = 'space' and es.id::text = a.recurso_id
            where (lower(a.usuario_email) = p.email or a.id_equipe in (select public.gestao_equipes_de(p.email)))
              and ((a.recurso_tipo = 'list' and a.recurso_id = q.id_quadro)
                or (a.recurso_tipo = 'folder' and a.recurso_id = q.id_pasta::text)
                or (a.recurso_tipo = 'space' and a.recurso_id = q.id_espaco::text))
         ), '[]'::jsonb) end,
         (select m.unidades from public.gestao_membros m where lower(m.usuario_email) = p.email and m.ativo limit 1)
    from pessoas p
    cross join quadros q
    cross join lateral (select public.gestao_resolver_nivel(p.email, 'list', q.id_quadro) as nivel) n
   where p.papel is not null
     and n.nivel is not null
   order by p.nome, q.nome;
end $function$;

CREATE OR REPLACE FUNCTION public.gestao_alterar_acesso(p_alvo text, p_acao gestao_acao, p_recurso_tipo gestao_recurso, p_recurso_id text, p_nivel_novo gestao_nivel, p_motivo text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_ator text := public.gestao_email(); v_papel public.gestao_papel; v_ator_nivel public.gestao_nivel;
  v_ant public.gestao_nivel; v_log uuid; v_papel_legado text; v_id_quadro text;
begin
  if length(trim(coalesce(p_motivo,''))) < 5 then raise exception 'motivo obrigatório (mínimo 5 caracteres)'; end if;
  v_papel := public.gestao_papel_de(v_ator);
  if v_papel is null then raise exception 'apenas membros da Gestão podem gerenciar acesso'; end if;
  if v_papel = 'membro' then
    v_ator_nivel := public.gestao_resolver_nivel(v_ator, p_recurso_tipo, p_recurso_id);
    if v_ator_nivel is null or public.gestao_nivel_ord(v_ator_nivel) < 3 then raise exception 'sem permissão para gerenciar acesso neste recurso'; end if;
    -- v304: nenhum nível "vê todas as tarefas" é delegável por membro (antes só o full)
    if public.gestao_nivel_ve_todas(p_nivel_novo) then raise exception 'só gestor concede acesso a todas as tarefas do quadro'; end if;
    if public.gestao_nivel_ord(p_nivel_novo) > public.gestao_nivel_ord(v_ator_nivel) then raise exception 'não é possível conceder nível acima do próprio'; end if;
  end if;
  v_ant := (select nivel from public.gestao_acessos where lower(usuario_email)=lower(p_alvo) and recurso_tipo=p_recurso_tipo and recurso_id=p_recurso_id);
  if p_acao in ('removeu','revogou') then
    delete from public.gestao_acessos where lower(usuario_email)=lower(p_alvo) and recurso_tipo=p_recurso_tipo and recurso_id=p_recurso_id;
  else
    v_papel_legado := case when public.gestao_nivel_ord(p_nivel_novo) >= 3 then 'editor' else 'viewer' end;
    v_id_quadro := case when p_recurso_tipo = 'list' then p_recurso_id else null end;
    insert into public.gestao_acessos (id, usuario_email, recurso_tipo, recurso_id, nivel, concedido_por, id_quadro, papel)
      values (gen_random_uuid(), p_alvo, p_recurso_tipo, p_recurso_id, p_nivel_novo, v_ator, v_id_quadro, v_papel_legado)
    on conflict (lower(usuario_email), recurso_tipo, recurso_id) do update
      set nivel = excluded.nivel, concedido_por = excluded.concedido_por,
          id_quadro = excluded.id_quadro, papel = excluded.papel;
  end if;
  insert into public.gestao_acesso_log (ator_email, alvo_email, acao, recurso_tipo, recurso_id, nivel_anterior, nivel_novo, motivo)
    values (v_ator, p_alvo, p_acao, p_recurso_tipo, p_recurso_id, v_ant,
            case when p_acao in ('removeu','revogou') then null else p_nivel_novo end, p_motivo)
    returning id into v_log;
  return v_log;
end $function$;

CREATE OR REPLACE FUNCTION public.gestao_definir_membro(p_alvo text, p_papel gestao_papel, p_ativo boolean, p_motivo text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_ator text := public.gestao_email(); v_ator_papel public.gestao_papel; v_ant public.gestao_papel; v_log uuid;
begin
  if length(trim(coalesce(p_motivo,''))) < 5 then raise exception 'motivo obrigatório (mínimo 5 caracteres)'; end if;
  v_ator_papel := public.gestao_papel_de(v_ator);
  if v_ator_papel is null or v_ator_papel not in ('owner','admin') then raise exception 'apenas Owner/Admin gerenciam o roster'; end if;
  select papel into v_ant from public.gestao_membros where lower(usuario_email)=lower(p_alvo);
  if v_ator_papel = 'admin' and (p_papel = 'owner' or v_ant = 'owner') then
    raise exception 'admin não promove/altera owner';
  end if;
  insert into public.gestao_membros (usuario_email, papel, ativo, adicionado_por)
    values (p_alvo, p_papel, coalesce(p_ativo, true), v_ator)
  on conflict (lower(usuario_email)) do update set papel=excluded.papel, ativo=excluded.ativo;
  insert into public.gestao_acesso_log (ator_email, alvo_email, acao, motivo)
    values (v_ator, p_alvo,
            (case when v_ant is null then 'convidou' when coalesce(p_ativo,true)=false then 'removeu' else 'alterou_papel' end)::public.gestao_acao,
            p_motivo)
    returning id into v_log;
  return v_log;
end $function$;

CREATE OR REPLACE FUNCTION public.gestao_definir_unidades(p_alvo text, p_unidades text[], p_motivo text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_ator text := public.gestao_email(); v_log uuid; v_novas text[]; v_ant text[];
BEGIN
  IF length(trim(coalesce(p_motivo,''))) < 5 THEN RAISE EXCEPTION 'motivo obrigatório (mínimo 5 caracteres)'; END IF;
  IF NOT coalesce(public.gestao_eh_gestor(v_ator), false) THEN RAISE EXCEPTION 'apenas Owner/Admin definem unidades'; END IF;
  SELECT array_agg(gu.id_unidade ORDER BY gu.ordem) INTO v_novas
    FROM public.gestao_unidades gu WHERE gu.id_unidade = ANY (coalesce(p_unidades, '{}'));
  SELECT unidades INTO v_ant FROM public.gestao_membros WHERE lower(usuario_email) = lower(p_alvo);
  IF NOT FOUND THEN RAISE EXCEPTION 'usuário não é membro da Gestão'; END IF;
  UPDATE public.gestao_membros SET unidades = v_novas WHERE lower(usuario_email) = lower(p_alvo);
  INSERT INTO public.gestao_acesso_log (ator_email, alvo_email, acao, motivo)
    VALUES (v_ator, p_alvo, 'alterou_unidades',
            p_motivo || ' [' || coalesce(array_to_string(v_ant, ','), 'todas') || ' → ' || coalesce(array_to_string(v_novas, ','), 'todas') || ']')
    RETURNING id INTO v_log;
  RETURN v_log;
END $function$;

CREATE OR REPLACE FUNCTION public.gestao_equipe_alterar_acesso(p_id_equipe uuid, p_recurso_tipo gestao_recurso, p_recurso_id text, p_nivel gestao_nivel, p_motivo text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_ator text := public.gestao_email(); v_nome text; v_ant public.gestao_nivel;
begin
  if not coalesce(public.gestao_eh_gestor(v_ator), false) then raise exception 'apenas Owner/Admin gerenciam equipes'; end if;
  if length(trim(coalesce(p_motivo,''))) < 5 then raise exception 'motivo obrigatório (mínimo 5 caracteres)'; end if;
  select nome into v_nome from public.gestao_equipes where id=p_id_equipe;
  if v_nome is null then raise exception 'equipe não encontrada'; end if;
  select nivel into v_ant from public.gestao_acessos where id_equipe=p_id_equipe and recurso_tipo=p_recurso_tipo and recurso_id=p_recurso_id;
  if p_nivel is null then
    delete from public.gestao_acessos where id_equipe=p_id_equipe and recurso_tipo=p_recurso_tipo and recurso_id=p_recurso_id;
  else
    insert into public.gestao_acessos (id, id_equipe, usuario_email, papel, id_quadro, recurso_tipo, recurso_id, nivel, concedido_por)
      values (gen_random_uuid(), p_id_equipe, null, case when p_nivel in ('edit','full') then 'editor' else 'viewer' end,
              case when p_recurso_tipo='list' then p_recurso_id else null end, p_recurso_tipo, p_recurso_id, p_nivel, v_ator)
    on conflict (id_equipe, recurso_tipo, recurso_id) where id_equipe is not null
      do update set nivel=excluded.nivel, papel=excluded.papel, concedido_por=excluded.concedido_por;
  end if;
  insert into public.gestao_acesso_log (ator_email, alvo_email, acao, recurso_tipo, recurso_id, nivel_anterior, nivel_novo, motivo)
    values (v_ator, 'equipe:'||v_nome, (case when p_nivel is null then 'revogou' else 'concedeu' end)::public.gestao_acao, p_recurso_tipo, p_recurso_id, v_ant, p_nivel, p_motivo);
end $function$;

CREATE OR REPLACE FUNCTION public.gestao_equipe_definir_nivel(p_id_equipe uuid, p_email text, p_nivel gestao_nivel, p_motivo text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_ator text := public.gestao_email(); v_nome text; v_ant public.gestao_nivel;
begin
  if not coalesce(public.gestao_eh_gestor(v_ator), false) then raise exception 'apenas Owner/Admin gerenciam equipes'; end if;
  if p_nivel is null then raise exception 'escolha o nível'; end if;
  if length(trim(coalesce(p_motivo, ''))) < 5 then raise exception 'motivo obrigatório (mínimo 5 caracteres)'; end if;
  select nome into v_nome from public.gestao_equipes where id = p_id_equipe;
  if v_nome is null then raise exception 'equipe não encontrada'; end if;
  select nivel into v_ant from public.gestao_equipe_membros where id_equipe = p_id_equipe and lower(usuario_email) = lower(p_email) for update;
  if not found then raise exception 'a pessoa não está na equipe'; end if;
  if v_ant = p_nivel then return; end if;
  update public.gestao_equipe_membros set nivel = p_nivel where id_equipe = p_id_equipe and lower(usuario_email) = lower(p_email);
  insert into public.gestao_acesso_log (ator_email, alvo_email, acao, nivel_anterior, nivel_novo, motivo)
  values (v_ator, lower(p_email), 'alterou_nivel', v_ant, p_nivel, 'equipe "' || v_nome || '": ' || trim(p_motivo));
end $function$;

alter table public.gestao_quadros drop column if exists aberta_nivel;
alter table public.gestao_espacos drop column if exists aberta_nivel;

notify pgrst, 'reload schema';

commit;
