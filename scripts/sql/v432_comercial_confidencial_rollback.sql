-- Rollback da v432 — o Comercial volta à regra anterior (Admin / módulo 'comercial' entram; permissões da v427).
-- As permissões voltam do backup public._bkp_v432_comercial_permissoes (feito pela v432 antes de zerar).
-- Quem foi liberado DEPOIS da v432 e não estava no backup perde a linha (volta a valer só o módulo).
begin;

do $$ begin
  if to_regclass('public._bkp_v432_comercial_permissoes') is null then raise exception 'rollback v432: falta o backup _bkp_v432_comercial_permissoes'; end if;
end $$;

-- Funções da v427 (permissões) e da v375 (pode_usar).
create or replace function public.comercial_pode(p_chave text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((
    select case p_chave
             when 'ver_custos'       then p.ver_custos or p.catalogo or p.base_custos or p.cadastros
             when 'catalogo'         then p.catalogo
             when 'base_custos'      then p.base_custos
             when 'cadastros'        then p.cadastros
             when 'painel'           then p.painel
             when 'assistente_ia'    then p.assistente_ia
             when 'aprovar_desconto' then p.aprovar_desconto
             when 'permissoes'       then p.permissoes
             else false
           end
      from public.comercial_permissoes p
      join public.usuarios u on lower(u.email) = p.email and u.ativo_sistema = true
     where p.email = lower(nullif(auth.jwt() ->> 'email', ''))
  ), false)
$$;
revoke all on function public.comercial_pode(text) from public, anon;
grant execute on function public.comercial_pode(text) to authenticated;

create or replace function public.comercial_minhas_permissoes()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'ver_custos', public.comercial_pode('ver_custos'), 'catalogo', public.comercial_pode('catalogo'),
    'base_custos', public.comercial_pode('base_custos'), 'cadastros', public.comercial_pode('cadastros'),
    'painel', public.comercial_pode('painel'), 'assistente_ia', public.comercial_pode('assistente_ia'),
    'aprovar_desconto', public.comercial_pode('aprovar_desconto'), 'permissoes', public.comercial_pode('permissoes'))
$$;
revoke all on function public.comercial_minhas_permissoes() from public, anon;
grant execute on function public.comercial_minhas_permissoes() to authenticated;

-- Quem tem acesso ao Comercial (o mesmo critério de comercial_pode_usar) e as permissões de cada um.
drop function if exists public.comercial_permissoes_lista();
create function public.comercial_permissoes_lista()
returns table (email text, nome text, perfil text, ver_custos boolean, catalogo boolean, base_custos boolean, cadastros boolean,
               painel boolean, assistente_ia boolean, aprovar_desconto boolean, permissoes boolean, atualizado_por text, atualizado_em timestamptz)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.comercial_pode('permissoes') then raise exception 'Só quem gerencia as permissões do Comercial.' using errcode = '42501'; end if;
  return query
  select lower(u.email), u.nome, u.perfil,
         coalesce(p.ver_custos, false), coalesce(p.catalogo, false), coalesce(p.base_custos, false), coalesce(p.cadastros, false),
         coalesce(p.painel, false), coalesce(p.assistente_ia, false), coalesce(p.aprovar_desconto, false), coalesce(p.permissoes, false),
         p.atualizado_por, p.atualizado_em
    from public.usuarios u
    left join public.comercial_permissoes p on p.email = lower(u.email)
   where u.ativo_sistema = true and coalesce(u.email, '') <> ''
     and (u.perfil = 'Admin' or u.modulos_permitidos is null or 'comercial' = any(u.modulos_permitidos))
   order by u.nome;
end $$;
revoke all on function public.comercial_permissoes_lista() from public, anon;
grant execute on function public.comercial_permissoes_lista() to authenticated;

create or replace function public.comercial_salvar_permissoes(p_email text, p_perm jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  eu text := lower(nullif(auth.jwt() ->> 'email', ''));
  alvo text := lower(btrim(coalesce(p_email, '')));
  b jsonb := coalesce(p_perm, '{}'::jsonb);
begin
  if eu is null or not public.comercial_pode('permissoes') then raise exception 'Só quem gerencia as permissões do Comercial.' using errcode = '42501'; end if;
  if not exists (select 1 from public.usuarios u where lower(u.email) = alvo and u.ativo_sistema = true
                    and (u.perfil = 'Admin' or u.modulos_permitidos is null or 'comercial' = any(u.modulos_permitidos))) then
    raise exception 'Essa pessoa não tem acesso ao Comercial.';
  end if;
  insert into public.comercial_permissoes as p (email, ver_custos, catalogo, base_custos, cadastros, painel, assistente_ia, aprovar_desconto, permissoes, atualizado_por, atualizado_em)
  values (alvo, coalesce((b ->> 'ver_custos')::boolean, false), coalesce((b ->> 'catalogo')::boolean, false),
          coalesce((b ->> 'base_custos')::boolean, false), coalesce((b ->> 'cadastros')::boolean, false),
          coalesce((b ->> 'painel')::boolean, false), coalesce((b ->> 'assistente_ia')::boolean, false),
          coalesce((b ->> 'aprovar_desconto')::boolean, false), coalesce((b ->> 'permissoes')::boolean, false), eu, now())
  on conflict (email) do update set
    ver_custos = excluded.ver_custos, catalogo = excluded.catalogo, base_custos = excluded.base_custos, cadastros = excluded.cadastros,
    painel = excluded.painel, assistente_ia = excluded.assistente_ia, aprovar_desconto = excluded.aprovar_desconto,
    permissoes = excluded.permissoes, atualizado_por = excluded.atualizado_por, atualizado_em = excluded.atualizado_em;
  -- Sempre sobra alguém que gerencia (senão ninguém mais muda a lista pela tela).
  if not exists (select 1 from public.comercial_permissoes p join public.usuarios u on lower(u.email) = p.email and u.ativo_sistema = true
                  where p.permissoes) then
    raise exception 'Precisa sobrar pelo menos uma pessoa com "Gerenciar permissões".';
  end if;
end $$;
revoke all on function public.comercial_salvar_permissoes(text, jsonb) from public, anon;
grant execute on function public.comercial_salvar_permissoes(text, jsonb) to authenticated;

create or replace function public.comercial_pode_usar()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((
    select u.perfil = 'Admin' or u.modulos_permitidos is null or 'comercial' = any(u.modulos_permitidos)
      from public.usuarios u
     where lower(u.email) = lower(nullif(auth.jwt() ->> 'email', '')) and u.ativo_sistema = true
     limit 1
  ), false)
$$;
revoke all on function public.comercial_pode_usar() from public, anon;
grant execute on function public.comercial_pode_usar() to authenticated;

-- Funções com a regra antiga por dentro.
do $$
declare v_def text; v_novo text;
begin
  v_def := pg_get_functiondef('public.comercial_dados()'::regprocedure);
  v_novo := replace(v_def, 'public.comercial_pode(''acessar'')',
    'u.perfil = ''Admin'' or u.modulos_permitidos is null or ''comercial'' = any(u.modulos_permitidos)');
  if v_novo <> v_def then execute v_novo; end if;
  v_def := pg_get_functiondef('public.comercial_venda_registrar(text, text, text, text)'::regprocedure);
  v_novo := replace(v_def, 'public.comercial_pode(''editar'')',
    '(x.perfil = ''Admin'' or x.modulos_permitidos is null or ''comercial'' = any(x.modulos_permitidos))');
  if v_novo <> v_def then execute v_novo; end if;
end $$;

create or replace function public.comercial_venda_desfazer(p_id_empresa text, p_produto text, p_id_item text default null)
  returns void language plpgsql security definer set search_path = public as $$
declare
  v_email text := lower(auth.jwt() ->> 'email');
  v_admin boolean;
begin
  select exists (select 1 from public.usuarios x where lower(x.email) = v_email and x.ativo_sistema = true and x.perfil = 'Admin') into v_admin;
  delete from public.comercial_vendas
   where id_empresa = p_id_empresa and produto = p_produto and id_item = coalesce(btrim(p_id_item), '')
     and (v_admin or vendido_por_email = v_email);
  if not found then
    raise exception 'Só quem registrou a venda, ou um Admin, pode desfazer' using errcode = '42501';
  end if;
end $$;

create or replace function public.comercial_avisar(p_titulo text, p_mensagem text)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_eu text := lower(coalesce(auth.jwt() ->> 'email', ''));
  v_n integer := 0;
  r record;
begin
  for r in
    select distinct lower(btrim(u.email)) as email
      from public.usuarios u
     where 'comercial' = any(coalesce(u.modulos_permitidos, '{}'::text[]))
       and coalesce(u.ativo_sistema, true)
       and u.email like '%@%'
       and lower(btrim(u.email)) <> v_eu
  loop
    insert into public.gestao_notificacoes (id, destinatario, tipo, titulo, mensagem)
    values (gen_random_uuid(), r.email, 'comercial', left(p_titulo, 300), p_mensagem);
    v_n := v_n + 1;
  end loop;
  return v_n;
end $$;
revoke all on function public.comercial_avisar(text, text) from public, anon, authenticated;

-- Regras de acesso de volta a comercial_pode_usar().
drop policy if exists orcamentos_ins on public.comercial_orcamentos;
create policy orcamentos_ins on public.comercial_orcamentos for insert to authenticated with check (public.comercial_pode_usar());
drop policy if exists orcamentos_upd on public.comercial_orcamentos;
create policy orcamentos_upd on public.comercial_orcamentos for update to authenticated using (public.comercial_pode_usar()) with check (public.comercial_pode_usar());
drop policy if exists orcamentos_del on public.comercial_orcamentos;
create policy orcamentos_del on public.comercial_orcamentos for delete to authenticated using (public.comercial_pode_usar() and situacao = 'rascunho');
drop policy if exists modelos_orcamento_ins on public.comercial_modelos_orcamento;
create policy modelos_orcamento_ins on public.comercial_modelos_orcamento for insert to authenticated with check (public.comercial_pode_usar());
drop policy if exists modelos_orcamento_upd on public.comercial_modelos_orcamento;
create policy modelos_orcamento_upd on public.comercial_modelos_orcamento for update to authenticated using (public.comercial_pode_usar()) with check (public.comercial_pode_usar());
drop policy if exists modelos_orcamento_del on public.comercial_modelos_orcamento;
create policy modelos_orcamento_del on public.comercial_modelos_orcamento for delete to authenticated using (public.comercial_pode_usar());
drop policy if exists planos_orcamento_ins on public.comercial_planos_orcamento;
create policy planos_orcamento_ins on public.comercial_planos_orcamento for insert to authenticated with check (public.comercial_pode_usar());
drop policy if exists planos_orcamento_upd on public.comercial_planos_orcamento;
create policy planos_orcamento_upd on public.comercial_planos_orcamento for update to authenticated using (public.comercial_pode_usar()) with check (public.comercial_pode_usar());
drop policy if exists planos_orcamento_del on public.comercial_planos_orcamento;
create policy planos_orcamento_del on public.comercial_planos_orcamento for delete to authenticated using (public.comercial_pode_usar() and not padrao);

-- Permissões de volta do backup.
delete from public.comercial_permissoes p where not exists (select 1 from public._bkp_v432_comercial_permissoes b where b.email = p.email);
update public.comercial_permissoes p
   set ver_custos = b.ver_custos, catalogo = b.catalogo, base_custos = b.base_custos, cadastros = b.cadastros, painel = b.painel,
       assistente_ia = b.assistente_ia, aprovar_desconto = b.aprovar_desconto, permissoes = b.permissoes,
       atualizado_por = b.atualizado_por, atualizado_em = b.atualizado_em
  from public._bkp_v432_comercial_permissoes b
 where b.email = p.email;
alter table public.comercial_permissoes drop column if exists acessar, drop column if exists editar, drop column if exists excluir;

notify pgrst, 'reload schema';
commit;
