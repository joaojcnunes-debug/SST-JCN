-- v435 — Comercial: o dono pode passar "Gerenciar permissões" a pessoas de confiança (0.3.429, 22/12/2026).
--
-- POR QUÊ (pedido do usuário): na v432 só o dono gerenciava e a caixa "Gerenciar permissões" ficava travada.
-- Agora:
--   * o dono fica marcado na coluna nova "dono" (uma linha só; é quem já tinha "permissoes" antes desta versão);
--   * só o dono liga ou desliga "Gerenciar permissões" de outra pessoa;
--   * quem recebe gerencia as outras permissões de quem NÃO gerencia; nunca mexe na linha do dono, nem na de outro
--     gestor, nem na própria, e não passa a gestão adiante;
--   * a linha do dono nunca muda pela tela.
-- Rollback: scripts/sql/v435_comercial_delegar_permissoes_rollback.sql

begin;

alter table public.comercial_permissoes add column if not exists dono boolean not null default false;
update public.comercial_permissoes set dono = true where permissoes and not dono;
do $$
begin
  if (select count(*) from public.comercial_permissoes where dono) > 1 then
    raise exception 'Mais de uma linha com "Gerenciar permissões": confira quem é o dono antes de aplicar a v435.';
  end if;
end $$;
create unique index if not exists comercial_permissoes_um_dono on public.comercial_permissoes (dono) where dono;

create or replace function public.comercial_eh_dono()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.comercial_permissoes p
      join public.usuarios u on lower(u.email) = p.email and u.ativo_sistema = true
     where p.dono and p.email = lower(nullif(auth.jwt() ->> 'email', '')))
$$;
revoke all on function public.comercial_eh_dono() from public, anon;
grant execute on function public.comercial_eh_dono() to authenticated;

create or replace function public.comercial_salvar_permissoes(p_email text, p_perm jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare
  eu text := lower(nullif(auth.jwt() ->> 'email', ''));
  alvo text := lower(btrim(coalesce(p_email, '')));
  b jsonb := coalesce(p_perm, '{}'::jsonb);
  v bool[];
  v_acessar boolean;
  v_gerencia boolean;
  eu_dono boolean := public.comercial_eh_dono();
  atual public.comercial_permissoes%rowtype;
begin
  if eu is null or not public.comercial_pode('permissoes') then raise exception 'Só quem gerencia as permissões do Comercial mexe aqui.' using errcode = '42501'; end if;
  if not exists (select 1 from public.usuarios u where lower(u.email) = alvo and u.ativo_sistema = true) then
    raise exception 'Usuário não encontrado ou inativo.';
  end if;
  select * into atual from public.comercial_permissoes p where p.email = alvo;
  if found and atual.dono then
    raise exception 'As permissões do dono do Comercial não mudam pela tela.';
  end if;
  if found and atual.permissoes and not eu_dono then
    raise exception 'Só o dono do Comercial mexe nas permissões de quem também gerencia.' using errcode = '42501';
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
  -- "Gerenciar permissões": só o dono passa ou tira; para os outros fica como está (e quem não é dono só chega aqui
  -- em linha sem a gestão).
  v_gerencia := case when eu_dono then v_acessar and coalesce((b ->> 'permissoes')::boolean, false)
                     else coalesce(atual.permissoes, false) end;
  insert into public.comercial_permissoes as p (email, acessar, editar, excluir, ver_custos, catalogo, base_custos, cadastros, painel,
                                                assistente_ia, aprovar_desconto, permissoes, atualizado_por, atualizado_em)
  values (alvo, v_acessar, v[1], v[2], v[3], v[4], v[5], v[6], v[7], v[8], v[9], v_gerencia, eu, now())
  on conflict (email) do update set
    acessar = excluded.acessar, editar = excluded.editar, excluir = excluded.excluir, ver_custos = excluded.ver_custos,
    catalogo = excluded.catalogo, base_custos = excluded.base_custos, cadastros = excluded.cadastros, painel = excluded.painel,
    assistente_ia = excluded.assistente_ia, aprovar_desconto = excluded.aprovar_desconto, permissoes = excluded.permissoes,
    atualizado_por = excluded.atualizado_por, atualizado_em = excluded.atualizado_em;
end $$;

drop function if exists public.comercial_permissoes_lista();
create function public.comercial_permissoes_lista()
returns table(email text, nome text, perfil text, acessar boolean, editar boolean, excluir boolean, ver_custos boolean,
              catalogo boolean, base_custos boolean, cadastros boolean, painel boolean, assistente_ia boolean,
              aprovar_desconto boolean, permissoes boolean, dono boolean, atualizado_por text, atualizado_em timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.comercial_pode('permissoes') then raise exception 'Só quem gerencia as permissões do Comercial mexe aqui.' using errcode = '42501'; end if;
  return query
  select lower(u.email), u.nome, u.perfil,
         coalesce(p.acessar, false), coalesce(p.editar, false), coalesce(p.excluir, false),
         coalesce(p.ver_custos, false), coalesce(p.catalogo, false), coalesce(p.base_custos, false), coalesce(p.cadastros, false),
         coalesce(p.painel, false), coalesce(p.assistente_ia, false), coalesce(p.aprovar_desconto, false), coalesce(p.permissoes, false),
         coalesce(p.dono, false), p.atualizado_por, p.atualizado_em
    from public.usuarios u
    left join public.comercial_permissoes p on p.email = lower(u.email)
   where u.ativo_sistema = true and coalesce(u.email, '') like '%@%'
   order by coalesce(p.dono, false) desc, coalesce(p.acessar, false) desc, u.nome;
end $$;
revoke all on function public.comercial_permissoes_lista() from public, anon;
grant execute on function public.comercial_permissoes_lista() to authenticated;

create or replace function public.comercial_minhas_permissoes()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'acessar', public.comercial_pode('acessar'), 'editar', public.comercial_pode('editar'), 'excluir', public.comercial_pode('excluir'),
    'ver_custos', public.comercial_pode('ver_custos'), 'catalogo', public.comercial_pode('catalogo'),
    'base_custos', public.comercial_pode('base_custos'), 'cadastros', public.comercial_pode('cadastros'),
    'painel', public.comercial_pode('painel'), 'assistente_ia', public.comercial_pode('assistente_ia'),
    'aprovar_desconto', public.comercial_pode('aprovar_desconto'), 'permissoes', public.comercial_pode('permissoes'),
    'dono', public.comercial_eh_dono())
$$;

commit;
