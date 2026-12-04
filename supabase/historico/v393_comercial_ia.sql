-- v393 — Comercial › assistente IA: histórico dos textos gerados e registro de uso (04/12/2026, 0.3.373).
--
-- POR QUÊ (pedido do usuário, Fase 5 da precificação, docs/precificacao/FASE5.md): o Comercial ganha botões de IA (textos
-- do orçamento, e-mail de envio e follow-up nesta etapa; resumo, perguntas, dúvida do cliente e prospecção nas próximas).
-- Todo texto gerado fica guardado (o que a IA escreveu e o que a pessoa usou depois de editar) e cada chamada registra
-- quem, quando, a ação, o modelo e os tokens. Limite de 40 gerações por pessoa por dia; o gestor de preços não tem limite.
--
-- O QUE MUDA:
--   1) comercial_ia_uso: uma linha por chamada (quem, ação, orçamento ou CNPJ, modelo, tokens de entrada e saída, erro).
--      Cada pessoa lê as suas; o gestor de preços lê todas. Só as funções gravam.
--   2) comercial_ia_textos: o histórico (orçamento ou empresa, ação, o que a IA gerou e o texto final usado). Lê quem usa
--      o Comercial; só as funções gravam.
--   3) comercial_ia_reservar(acao, id_orcamento, id_empresa, cnpj): confere o acesso e o limite do dia (fuso de São Paulo)
--      e abre a linha de uso. A rota do servidor chama antes do Groq.
--   4) comercial_ia_concluir(id_uso, modelo, tokens_entrada, tokens_saida, gerado, erro): fecha a linha (uma vez só) e,
--      sem erro, grava o texto no histórico. Devolve o id do texto.
--   5) comercial_ia_usar_texto(id_texto, final): grava o texto editado que a pessoa usou ou copiou.
--   6) comercial_ia_saldo(): quantas gerações a pessoa já fez hoje e o limite. comercial_ia_uso_painel(ano): só o gestor;
--      gerações e tokens por mês e por pessoa (quadro no Painel do comercial).
--   Custo e margem nunca chegam à IA: a rota monta o prompt só com a parte pública do orçamento.
--
-- REAPLICAR: idempotente. Rollback: scripts/sql/v393_comercial_ia_rollback.sql.

begin;

-- ── 1) O registro de uso ──────────────────────────────────────────────────────────────────────────────────────────────────
create table if not exists public.comercial_ia_uso (
  id_uso          uuid primary key default gen_random_uuid(),
  usuario         text not null,
  acao            text not null check (acao in ('textos', 'email', 'followup', 'resumo', 'perguntas', 'duvida', 'prospectar')),
  id_orcamento    text references public.comercial_orcamentos (id_orcamento) on delete set null,
  id_empresa      text,
  cnpj            text,
  modelo          text,
  tokens_entrada  integer,
  tokens_saida    integer,
  erro            text,
  concluido_em    timestamptz,
  criado_em       timestamptz not null default now()
);
create index if not exists comercial_ia_uso_usuario_idx on public.comercial_ia_uso (lower(usuario), criado_em desc);
create index if not exists comercial_ia_uso_criado_idx on public.comercial_ia_uso (criado_em);

alter table public.comercial_ia_uso enable row level security;
drop policy if exists comercial_ia_uso_select on public.comercial_ia_uso;
create policy comercial_ia_uso_select on public.comercial_ia_uso for select to authenticated
  using (public.comercial_eh_gestor_precos() or lower(usuario) = lower(nullif(auth.jwt() ->> 'email', '')));
revoke insert, update, delete on public.comercial_ia_uso from anon, authenticated;
grant select on public.comercial_ia_uso to authenticated;

-- ── 2) O histórico dos textos ─────────────────────────────────────────────────────────────────────────────────────────────
create table if not exists public.comercial_ia_textos (
  id_texto        uuid primary key default gen_random_uuid(),
  id_uso          uuid references public.comercial_ia_uso (id_uso) on delete set null,
  id_orcamento    text references public.comercial_orcamentos (id_orcamento) on delete cascade,
  id_empresa      text,
  acao            text not null,
  gerado          jsonb not null,
  final           jsonb,
  usado_em        timestamptz,
  criado_por      text not null,
  criado_por_nome text,
  criado_em       timestamptz not null default now()
);
create index if not exists comercial_ia_textos_orcamento_idx on public.comercial_ia_textos (id_orcamento, criado_em desc);
create index if not exists comercial_ia_textos_empresa_idx on public.comercial_ia_textos (id_empresa, criado_em desc);

alter table public.comercial_ia_textos enable row level security;
drop policy if exists comercial_ia_textos_select on public.comercial_ia_textos;
create policy comercial_ia_textos_select on public.comercial_ia_textos for select to authenticated
  using (public.comercial_pode_usar());
revoke insert, update, delete on public.comercial_ia_textos from anon, authenticated;
grant select on public.comercial_ia_textos to authenticated;

-- ── 3) Reservar uma geração (acesso + limite do dia) ──────────────────────────────────────────────────────────────────────
create or replace function public.comercial_ia_limite_dia()
returns integer language sql immutable as $$ select 40 $$;

create or replace function public.comercial_ia_usadas_hoje(p_email text)
returns integer language sql stable security definer set search_path = public as $$
  select count(*)::int from public.comercial_ia_uso
   where lower(usuario) = lower(p_email) and erro is null
     and (criado_em at time zone 'America/Sao_Paulo')::date = (now() at time zone 'America/Sao_Paulo')::date
$$;
revoke all on function public.comercial_ia_usadas_hoje(text) from public, anon, authenticated;

create or replace function public.comercial_ia_reservar(p_acao text, p_id_orcamento text default null, p_id_empresa text default null, p_cnpj text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_email text := lower(nullif(auth.jwt() ->> 'email', ''));
  v_id uuid;
begin
  if v_email is null or not public.comercial_pode_usar() then
    raise exception 'Sem acesso ao Comercial.' using errcode = '42501';
  end if;
  if p_id_orcamento is not null and not exists (select 1 from public.comercial_orcamentos where id_orcamento = p_id_orcamento) then
    raise exception 'Orçamento não encontrado.';
  end if;
  if not public.comercial_eh_gestor_precos() and public.comercial_ia_usadas_hoje(v_email) >= public.comercial_ia_limite_dia() then
    raise exception 'Você já usou as % gerações de IA de hoje. O limite volta amanhã.', public.comercial_ia_limite_dia();
  end if;
  insert into public.comercial_ia_uso (usuario, acao, id_orcamento, id_empresa, cnpj)
  values (v_email, p_acao, p_id_orcamento, nullif(btrim(p_id_empresa), ''), nullif(regexp_replace(coalesce(p_cnpj, ''), '\D', '', 'g'), ''))
  returning id_uso into v_id;
  return v_id;
end $$;
revoke all on function public.comercial_ia_reservar(text, text, text, text) from public, anon;
grant execute on function public.comercial_ia_reservar(text, text, text, text) to authenticated;

-- ── 4) Concluir: fecha a linha de uso e grava o texto ─────────────────────────────────────────────────────────────────────
create or replace function public.comercial_ia_concluir(p_id_uso uuid, p_modelo text, p_tokens_entrada integer, p_tokens_saida integer,
                                                        p_gerado jsonb, p_erro text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_email text := lower(nullif(auth.jwt() ->> 'email', ''));
  u public.comercial_ia_uso;
  v_id uuid;
begin
  select * into u from public.comercial_ia_uso where id_uso = p_id_uso for update;
  if not found or lower(u.usuario) <> coalesce(v_email, '') then
    raise exception 'Geração não encontrada.';
  end if;
  if u.concluido_em is not null then
    raise exception 'Esta geração já foi concluída.';
  end if;
  update public.comercial_ia_uso
     set modelo = left(p_modelo, 100), tokens_entrada = greatest(0, p_tokens_entrada), tokens_saida = greatest(0, p_tokens_saida),
         erro = left(nullif(btrim(p_erro), ''), 500), concluido_em = now()
   where id_uso = p_id_uso;
  if nullif(btrim(p_erro), '') is not null or p_gerado is null then
    return null;
  end if;
  insert into public.comercial_ia_textos (id_uso, id_orcamento, id_empresa, acao, gerado, criado_por, criado_por_nome)
  values (p_id_uso, u.id_orcamento, u.id_empresa, u.acao, p_gerado, v_email, public.comercial_nome_usuario(v_email))
  returning id_texto into v_id;
  return v_id;
end $$;
revoke all on function public.comercial_ia_concluir(uuid, text, integer, integer, jsonb, text) from public, anon;
grant execute on function public.comercial_ia_concluir(uuid, text, integer, integer, jsonb, text) to authenticated;

-- ── 5) O texto que a pessoa usou (depois de editar) ───────────────────────────────────────────────────────────────────────
create or replace function public.comercial_ia_usar_texto(p_id_texto uuid, p_final jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare v_email text := lower(nullif(auth.jwt() ->> 'email', ''));
begin
  if not public.comercial_pode_usar() then
    raise exception 'Sem acesso ao Comercial.' using errcode = '42501';
  end if;
  update public.comercial_ia_textos set final = p_final, usado_em = now()
   where id_texto = p_id_texto and (lower(criado_por) = coalesce(v_email, '') or public.comercial_eh_gestor_precos());
  if not found then
    raise exception 'Texto não encontrado.';
  end if;
end $$;
revoke all on function public.comercial_ia_usar_texto(uuid, jsonb) from public, anon;
grant execute on function public.comercial_ia_usar_texto(uuid, jsonb) to authenticated;

-- ── 6) Saldo do dia e quadro de uso ───────────────────────────────────────────────────────────────────────────────────────
create or replace function public.comercial_ia_saldo()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'usadas', public.comercial_ia_usadas_hoje(lower(coalesce(nullif(auth.jwt() ->> 'email', ''), ''))),
    'limite', public.comercial_ia_limite_dia(),
    'ilimitado', public.comercial_eh_gestor_precos())
$$;
revoke all on function public.comercial_ia_saldo() from public, anon;
grant execute on function public.comercial_ia_saldo() to authenticated;

create or replace function public.comercial_ia_uso_painel(p_ano integer)
returns table (mes integer, usuario text, nome text, geracoes integer, erros integer, tokens_entrada bigint, tokens_saida bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.comercial_eh_gestor_precos() then
    raise exception 'Só o gestor de preços vê o uso da IA.' using errcode = '42501';
  end if;
  return query
    select extract(month from u.criado_em at time zone 'America/Sao_Paulo')::int,
           lower(u.usuario), public.comercial_nome_usuario(lower(u.usuario)),
           count(*) filter (where u.erro is null)::int, count(*) filter (where u.erro is not null)::int,
           coalesce(sum(u.tokens_entrada), 0)::bigint, coalesce(sum(u.tokens_saida), 0)::bigint
      from public.comercial_ia_uso u
     where extract(year from u.criado_em at time zone 'America/Sao_Paulo')::int = p_ano
     group by 1, 2
     order by 1, 3;
end $$;
revoke all on function public.comercial_ia_uso_painel(integer) from public, anon;
grant execute on function public.comercial_ia_uso_painel(integer) to authenticated;

notify pgrst, 'reload schema';

commit;
