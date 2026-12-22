-- v432 — Comercial confidencial: só entra quem o dono liberar (0.3.425, 22/12/2026).
--
-- POR QUÊ (pedido do usuário): "essas pessoas, por mais que sejam admin, não podem ver esse módulo, pois são informações
--   confidenciais; somente eu posso dar a permissão de quem vai ver, editar e excluir". Vale para TODO o Comercial
--   (Comercial/oportunidades, Matriz AIHA e Orçamentos). Ao entrar no ar, zera todos menos o dono.
--
-- O QUE MUDA:
--   1) comercial_permissoes ganha acessar (ver o Comercial), editar (criar/alterar orçamento, modelo, plano e registrar venda)
--      e excluir (apagar orçamento/modelo/plano e desfazer venda de outra pessoa). Toda outra permissão exige acessar.
--   2) O perfil Admin e o módulo 'comercial' em modulos_permitidos deixam de dar acesso: comercial_pode_usar() = acessar.
--   3) "Gerenciar permissões" só o dono tem; a tela não dá nem tira essa permissão, e a linha do dono não muda pela tela.
--   4) Zera as permissões de todos, menos o dono (que fica com tudo). Backup em public._bkp_v432_comercial_permissoes.
--   5) comercial_dados(): entra quem tem acessar OU o módulo Consolidação (quem libera para o Comercial continua igual).
--   6) Venda: registrar exige editar; desfazer = quem registrou (com editar) ou quem tem excluir.
--   7) Aviso de oportunidade vai para quem tem acessar (antes: quem tinha o módulo 'comercial').
--   8) RLS de comercial_orcamentos, comercial_modelos_orcamento e comercial_planos_orcamento: ler = acessar;
--      gravar = editar; apagar = excluir (as travas de rascunho/padrão continuam).
--
-- RODAR (o e-mail do dono vai como parâmetro): psql -1 -v ON_ERROR_STOP=1 -v dono='email.do.dono@empresa' -f este_arquivo
-- Rollback: scripts/sql/v432_comercial_confidencial_rollback.sql (volta as permissões do backup).

begin;

select set_config('chabra.dono_comercial', lower(btrim(:'dono')), true);

do $$
declare v_dono text := current_setting('chabra.dono_comercial', true);
begin
  if coalesce(v_dono, '') !~ '@' then raise exception 'v432: informe o dono com -v dono=email'; end if;
  if not exists (select 1 from public.usuarios u where lower(u.email) = v_dono and u.ativo_sistema = true) then
    raise exception 'v432: o dono (%) não é um usuário ativo', v_dono;
  end if;
end $$;

-- ── 1) Colunas novas + backup + zerar todos menos o dono ─────────────────────────────────────────────────────────────────
alter table public.comercial_permissoes
  add column if not exists acessar boolean not null default false,
  add column if not exists editar  boolean not null default false,
  add column if not exists excluir boolean not null default false;

create table if not exists public._bkp_v432_comercial_permissoes as select * from public.comercial_permissoes;
revoke all on public._bkp_v432_comercial_permissoes from public, anon, authenticated;

update public.comercial_permissoes
   set acessar = false, editar = false, excluir = false, ver_custos = false, catalogo = false, base_custos = false,
       cadastros = false, painel = false, assistente_ia = false, aprovar_desconto = false, permissoes = false,
       atualizado_por = 'v432 (Comercial confidencial: zerado)', atualizado_em = now()
 where email <> current_setting('chabra.dono_comercial', true);

insert into public.comercial_permissoes as p (email, acessar, editar, excluir, ver_custos, catalogo, base_custos, cadastros, painel,
                                              assistente_ia, aprovar_desconto, permissoes, atualizado_por, atualizado_em)
values (current_setting('chabra.dono_comercial', true), true, true, true, true, true, true, true, true, true, true, true, 'v432 (dono)', now())
on conflict (email) do update set
  acessar = true, editar = true, excluir = true, ver_custos = true, catalogo = true, base_custos = true, cadastros = true,
  painel = true, assistente_ia = true, aprovar_desconto = true, permissoes = true,
  atualizado_por = excluded.atualizado_por, atualizado_em = excluded.atualizado_em;

-- ── 2) Regras de permissão ───────────────────────────────────────────────────────────────────────────────────────────────
create or replace function public.comercial_pode(p_chave text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((
    select p.acessar and case p_chave
             when 'acessar'          then true
             when 'editar'           then p.editar
             when 'excluir'          then p.excluir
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

-- v432: o Admin e o módulo 'comercial' não dão mais acesso; vale só a permissão "Acessar".
create or replace function public.comercial_pode_usar()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.comercial_pode('acessar')
$$;

create or replace function public.comercial_minhas_permissoes()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'acessar', public.comercial_pode('acessar'), 'editar', public.comercial_pode('editar'), 'excluir', public.comercial_pode('excluir'),
    'ver_custos', public.comercial_pode('ver_custos'), 'catalogo', public.comercial_pode('catalogo'),
    'base_custos', public.comercial_pode('base_custos'), 'cadastros', public.comercial_pode('cadastros'),
    'painel', public.comercial_pode('painel'), 'assistente_ia', public.comercial_pode('assistente_ia'),
    'aprovar_desconto', public.comercial_pode('aprovar_desconto'), 'permissoes', public.comercial_pode('permissoes'))
$$;

-- Todos os usuários ativos (o dono escolhe quem entra), com as permissões de cada um.
drop function if exists public.comercial_permissoes_lista();
create function public.comercial_permissoes_lista()
returns table (email text, nome text, perfil text, acessar boolean, editar boolean, excluir boolean, ver_custos boolean, catalogo boolean,
               base_custos boolean, cadastros boolean, painel boolean, assistente_ia boolean, aprovar_desconto boolean,
               permissoes boolean, atualizado_por text, atualizado_em timestamptz)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.comercial_pode('permissoes') then raise exception 'Só o dono do Comercial gerencia as permissões.' using errcode = '42501'; end if;
  return query
  select lower(u.email), u.nome, u.perfil,
         coalesce(p.acessar, false), coalesce(p.editar, false), coalesce(p.excluir, false),
         coalesce(p.ver_custos, false), coalesce(p.catalogo, false), coalesce(p.base_custos, false), coalesce(p.cadastros, false),
         coalesce(p.painel, false), coalesce(p.assistente_ia, false), coalesce(p.aprovar_desconto, false), coalesce(p.permissoes, false),
         p.atualizado_por, p.atualizado_em
    from public.usuarios u
    left join public.comercial_permissoes p on p.email = lower(u.email)
   where u.ativo_sistema = true and coalesce(u.email, '') like '%@%'
   order by coalesce(p.acessar, false) desc, u.nome;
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
  v bool[];
  v_acessar boolean;
begin
  if eu is null or not public.comercial_pode('permissoes') then raise exception 'Só o dono do Comercial gerencia as permissões.' using errcode = '42501'; end if;
  if not exists (select 1 from public.usuarios u where lower(u.email) = alvo and u.ativo_sistema = true) then
    raise exception 'Usuário não encontrado ou inativo.';
  end if;
  if exists (select 1 from public.comercial_permissoes p where p.email = alvo and p.permissoes) then
    raise exception 'As permissões do dono do Comercial não mudam pela tela.';
  end if;
  v := array[coalesce((b ->> 'editar')::boolean, false), coalesce((b ->> 'excluir')::boolean, false),
             coalesce((b ->> 'ver_custos')::boolean, false), coalesce((b ->> 'catalogo')::boolean, false),
             coalesce((b ->> 'base_custos')::boolean, false), coalesce((b ->> 'cadastros')::boolean, false),
             coalesce((b ->> 'painel')::boolean, false), coalesce((b ->> 'assistente_ia')::boolean, false),
             coalesce((b ->> 'aprovar_desconto')::boolean, false)];
  -- Sem "Acessar", nada vale: sem ele, a pessoa fica sem nenhuma permissão (a tela liga o Acessar ao marcar outra).
  v_acessar := coalesce((b ->> 'acessar')::boolean, false);
  if not v_acessar then
    v := array[false, false, false, false, false, false, false, false, false];
  end if;
  insert into public.comercial_permissoes as p (email, acessar, editar, excluir, ver_custos, catalogo, base_custos, cadastros, painel,
                                                assistente_ia, aprovar_desconto, permissoes, atualizado_por, atualizado_em)
  values (alvo, v_acessar, v[1], v[2], v[3], v[4], v[5], v[6], v[7], v[8], v[9], false, eu, now())
  on conflict (email) do update set
    acessar = excluded.acessar, editar = excluded.editar, excluir = excluded.excluir, ver_custos = excluded.ver_custos,
    catalogo = excluded.catalogo, base_custos = excluded.base_custos, cadastros = excluded.cadastros, painel = excluded.painel,
    assistente_ia = excluded.assistente_ia, aprovar_desconto = excluded.aprovar_desconto,
    atualizado_por = excluded.atualizado_por, atualizado_em = excluded.atualizado_em;
end $$;
revoke all on function public.comercial_salvar_permissoes(text, jsonb) from public, anon;
grant execute on function public.comercial_salvar_permissoes(text, jsonb) to authenticated;

-- ── 3) Funções com a regra antiga escrita por dentro (troca no texto atual) ───────────────────────────────────────────────
do $$
declare v_def text; v_novo text;
begin
  -- comercial_dados(): acessar OU Consolidação (Admin, "todos os módulos" e o módulo 'comercial' saem).
  v_def := pg_get_functiondef('public.comercial_dados()'::regprocedure);
  if v_def !~ 'comercial_pode\(''acessar''\)' then
    v_novo := replace(v_def,
      'u.perfil = ''Admin'' or u.modulos_permitidos is null or ''comercial'' = any(u.modulos_permitidos)',
      'public.comercial_pode(''acessar'')');
    if v_novo = v_def then raise exception 'v432: comercial_dados sem o trecho esperado'; end if;
    execute v_novo;
  end if;

  -- comercial_venda_registrar: exige "Editar".
  v_def := pg_get_functiondef('public.comercial_venda_registrar(text, text, text, text)'::regprocedure);
  if v_def !~ 'comercial_pode\(''editar''\)' then
    v_novo := replace(v_def,
      '(x.perfil = ''Admin'' or x.modulos_permitidos is null or ''comercial'' = any(x.modulos_permitidos))',
      'public.comercial_pode(''editar'')');
    if v_novo = v_def then raise exception 'v432: comercial_venda_registrar sem o trecho esperado'; end if;
    execute v_novo;
  end if;
end $$;

-- Desfazer venda: quem registrou (com "Editar") ou quem tem "Excluir".
create or replace function public.comercial_venda_desfazer(p_id_empresa text, p_produto text, p_id_item text default null)
  returns void language plpgsql security definer set search_path = public as $$
declare
  v_email text := lower(auth.jwt() ->> 'email');
  v_exclui boolean := public.comercial_pode('excluir');
  v_edita boolean := public.comercial_pode('editar');
begin
  delete from public.comercial_vendas
   where id_empresa = p_id_empresa and produto = p_produto and id_item = coalesce(btrim(p_id_item), '')
     and (v_exclui or (v_edita and vendido_por_email = v_email));
  if not found then
    raise exception 'Só quem registrou a venda, ou quem tem "Excluir" no Comercial, pode desfazer' using errcode = '42501';
  end if;
end $$;

-- Aviso de oportunidade: para quem tem "Acessar".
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
    select distinct p.email
      from public.comercial_permissoes p
      join public.usuarios u on lower(btrim(u.email)) = p.email and coalesce(u.ativo_sistema, true)
     where p.acessar and p.email like '%@%' and p.email <> v_eu
  loop
    insert into public.gestao_notificacoes (id, destinatario, tipo, titulo, mensagem)
    values (gen_random_uuid(), r.email, 'comercial', left(p_titulo, 300), p_mensagem);
    v_n := v_n + 1;
  end loop;
  return v_n;
end $$;
revoke all on function public.comercial_avisar(text, text) from public, anon, authenticated;

-- ── 4) Regras de acesso: ler = acessar; gravar = editar; apagar = excluir ───────────────────────────────────────────────
drop policy if exists orcamentos_ins on public.comercial_orcamentos;
create policy orcamentos_ins on public.comercial_orcamentos for insert to authenticated with check (public.comercial_pode('editar'));
drop policy if exists orcamentos_upd on public.comercial_orcamentos;
create policy orcamentos_upd on public.comercial_orcamentos for update to authenticated using (public.comercial_pode('editar')) with check (public.comercial_pode('editar'));
drop policy if exists orcamentos_del on public.comercial_orcamentos;
create policy orcamentos_del on public.comercial_orcamentos for delete to authenticated using (public.comercial_pode('excluir') and situacao = 'rascunho');

drop policy if exists modelos_orcamento_ins on public.comercial_modelos_orcamento;
create policy modelos_orcamento_ins on public.comercial_modelos_orcamento for insert to authenticated with check (public.comercial_pode('editar'));
drop policy if exists modelos_orcamento_upd on public.comercial_modelos_orcamento;
create policy modelos_orcamento_upd on public.comercial_modelos_orcamento for update to authenticated using (public.comercial_pode('editar')) with check (public.comercial_pode('editar'));
drop policy if exists modelos_orcamento_del on public.comercial_modelos_orcamento;
create policy modelos_orcamento_del on public.comercial_modelos_orcamento for delete to authenticated using (public.comercial_pode('excluir'));

drop policy if exists planos_orcamento_ins on public.comercial_planos_orcamento;
create policy planos_orcamento_ins on public.comercial_planos_orcamento for insert to authenticated with check (public.comercial_pode('editar'));
drop policy if exists planos_orcamento_upd on public.comercial_planos_orcamento;
create policy planos_orcamento_upd on public.comercial_planos_orcamento for update to authenticated using (public.comercial_pode('editar')) with check (public.comercial_pode('editar'));
drop policy if exists planos_orcamento_del on public.comercial_planos_orcamento;
create policy planos_orcamento_del on public.comercial_planos_orcamento for delete to authenticated using (public.comercial_pode('excluir') and not padrao);

-- ── Conferência ──────────────────────────────────────────────────────────────────────────────────────────────────────────
do $$
begin
  if (select count(*) from public.comercial_permissoes where permissoes) <> 1 then raise exception 'v432: deveria sobrar só o dono com "Gerenciar"'; end if;
  if pg_get_functiondef('public.comercial_dados()'::regprocedure) ~ '''comercial'' = any' then raise exception 'v432: comercial_dados ainda com a regra antiga'; end if;
  if pg_get_functiondef('public.comercial_venda_registrar(text, text, text, text)'::regprocedure) ~ 'perfil = ''Admin''' then
    raise exception 'v432: comercial_venda_registrar ainda com a regra antiga';
  end if;
end $$;

notify pgrst, 'reload schema';

commit;
