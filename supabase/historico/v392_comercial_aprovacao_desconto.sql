-- v392 — Comercial › Orçamentos: aprovação de desconto e painel do comercial (04/12/2026, 0.3.372).
--
-- POR QUÊ (pedido do usuário, Fase 4 da precificação, docs/precificacao/FASE4.md): abaixo do piso o PDF fica bloqueado
-- (v390), mas não havia como liberar uma venda abaixo do piso. Agora a vendedora pede a aprovação do desconto e o gestor
-- de preços decide; o gestor também ganha um painel com conversão, desconto e margem por mês e por vendedora.
--
-- O QUE MUDA:
--   1) comercial_orcamentos.situacao ganha 'aguardando_aprovacao' (o conteúdo fica travado pela trava da v390).
--   2) comercial_orcamento_aprovacoes: os pedidos (quem pediu, justificativa, valor, sugerido, piso, a assinatura do
--      conteúdo, a decisão, quem decidiu e o comentário). Lê quem usa o Comercial; só as funções gravam.
--   3) comercial_assinatura_orcamento: o hash do conteúdo que o preço olha (marca, modelo, total e dados), sem o que é texto
--      livre (data do documento, forma de pagamento, observações) e sem a precificação. Mudou o conteúdo, a aprovação
--      deixa de valer.
--   4) comercial_pedir_aprovacao(id, justificativa), comercial_decidir_aprovacao(id_aprovacao, decisao, comentario) — só o
--      gestor de preços, que pode aprovar o próprio pedido (fica registrado) — e comercial_cancelar_aprovacao(id_aprovacao).
--      Avisos (sino e e-mail, tipo 'comercial_desconto'): o pedido vai para os gestores (menos quem pediu); a decisão,
--      para quem pediu.
--   5) Gatilho da precificação (v390): no vermelho, com um pedido aprovado da mesma assinatura, grava
--      dados.precificacao.aprovacao = {id, por, em}. A rota do PDF e o Enviar aceitam o vermelho com aprovação.
--   6) Gatilho da situação: a situação 'aguardando_aprovacao' só entra e sai pelas funções; passar do rascunho para
--      'enviado' no vermelho sem aprovação dá erro.
--   7) comercial_painel(ano, marca): só o gestor. Por mês (da criação) e por vendedora (criado_por da 1ª versão):
--      orçamentos, enviados, aprovados pelo cliente, recusados, desconto médio sobre o sugerido, margem estimada e os
--      pedidos de desconto. Conta por NÚMERO (as versões de um orçamento contam uma vez; vale a versão aprovada, senão a
--      mais nova).
--   A tabela por porte não precisa de banco: usa comercial_precificar (v390) para cada faixa.
--
-- REAPLICAR: idempotente. Rollback: scripts/sql/v392_comercial_aprovacao_desconto_rollback.sql.

begin;

-- ── 1) A situação nova ────────────────────────────────────────────────────────────────────────────────────────────────────
alter table public.comercial_orcamentos drop constraint if exists comercial_orcamentos_situacao_check;
alter table public.comercial_orcamentos add constraint comercial_orcamentos_situacao_check
  check (situacao in ('rascunho', 'aguardando_aprovacao', 'enviado', 'aprovado', 'recusado'));

-- ── 2) Os pedidos ─────────────────────────────────────────────────────────────────────────────────────────────────────────
create table if not exists public.comercial_orcamento_aprovacoes (
  id_aprovacao    uuid primary key default gen_random_uuid(),
  id_orcamento    text not null references public.comercial_orcamentos (id_orcamento) on delete cascade,
  pedido_por      text not null,
  pedido_por_nome text,
  pedido_em       timestamptz not null default now(),
  justificativa   text not null check (length(btrim(justificativa)) > 0),
  valor           numeric(12, 2) not null,
  sugerido        numeric(12, 2),
  piso            numeric(12, 2),
  precificacao    jsonb not null default '{}'::jsonb,
  assinatura      text not null,
  decisao         text check (decisao in ('aprovado', 'recusado', 'cancelado')),
  decidido_por    text,
  decidido_por_nome text,
  decidido_em     timestamptz,
  comentario      text
);
create index if not exists idx_comercial_orcamento_aprovacoes_orc on public.comercial_orcamento_aprovacoes (id_orcamento, pedido_em desc);
create unique index if not exists ux_comercial_orcamento_aprovacoes_aberto
  on public.comercial_orcamento_aprovacoes (id_orcamento) where decisao is null;
alter table public.comercial_orcamento_aprovacoes enable row level security;
revoke all on public.comercial_orcamento_aprovacoes from public, anon, authenticated;
grant select on public.comercial_orcamento_aprovacoes to authenticated;
drop policy if exists orcamento_aprovacoes_sel on public.comercial_orcamento_aprovacoes;
create policy orcamento_aprovacoes_sel on public.comercial_orcamento_aprovacoes for select to authenticated
  using (public.comercial_pode_usar());

-- ── 3) A assinatura do conteúdo ───────────────────────────────────────────────────────────────────────────────────────────
create or replace function public.comercial_assinatura_orcamento(p_marca text, p_modelo text, p_total numeric, p_dados jsonb)
returns text language sql immutable set search_path = public as $$
  select md5(jsonb_build_object(
    'marca', p_marca, 'modelo', p_modelo, 'total', round(coalesce(p_total, 0), 2)::text,
    'dados', coalesce(p_dados, '{}'::jsonb) - 'precificacao' - 'data' - 'pagamento' - 'observacoes')::text)
$$;

-- O nome de quem está logado (para o histórico).
create or replace function public.comercial_nome_usuario(p_email text)
returns text language sql stable security definer set search_path = public as $$
  select coalesce((select nullif(btrim(u.nome), '') from public.usuarios u where lower(u.email) = lower(p_email) limit 1), p_email)
$$;
revoke all on function public.comercial_nome_usuario(text) from public, anon, authenticated;

-- Um aviso (sino e e-mail) para uma pessoa; a preferência dela vale (gatilho da v336).
create or replace function public.comercial_avisar_pessoa(p_email text, p_titulo text, p_mensagem text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if coalesce(p_email, '') not like '%@%' then return; end if;
  insert into public.gestao_notificacoes (id, destinatario, tipo, titulo, mensagem)
  values (gen_random_uuid(), lower(btrim(p_email)), 'comercial_desconto', left(p_titulo, 300), p_mensagem);
end $$;
revoke all on function public.comercial_avisar_pessoa(text, text, text) from public, anon, authenticated;

-- ── 4) Pedir, decidir, cancelar ───────────────────────────────────────────────────────────────────────────────────────────
create or replace function public.comercial_pedir_aprovacao(p_id text, p_justificativa text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  eu text := lower(nullif(auth.jwt() ->> 'email', ''));
  o public.comercial_orcamentos;
  p jsonb;
  novo uuid;
  g record;
  rotulo text;
begin
  if eu is null or not public.comercial_pode_usar() then raise exception 'Sem acesso ao Comercial'; end if;
  if length(btrim(coalesce(p_justificativa, ''))) = 0 then raise exception 'Escreva a justificativa do desconto.'; end if;
  select * into o from public.comercial_orcamentos where id_orcamento = p_id for update;
  if o.id_orcamento is null then raise exception 'Orçamento não encontrado.'; end if;
  if o.situacao <> 'rascunho' then raise exception 'Só um rascunho pede aprovação do desconto.'; end if;
  p := o.dados -> 'precificacao';
  if coalesce(p ->> 'semaforo', '') <> 'vermelho' then raise exception 'O valor não está abaixo do piso: não precisa de aprovação.'; end if;
  if p ? 'aprovacao' then raise exception 'O desconto deste orçamento já está aprovado.'; end if;
  if exists (select 1 from public.comercial_orcamento_aprovacoes where id_orcamento = p_id and decisao is null) then
    raise exception 'Já existe um pedido aberto para este orçamento.';
  end if;

  insert into public.comercial_orcamento_aprovacoes
         (id_orcamento, pedido_por, pedido_por_nome, justificativa, valor, sugerido, piso, precificacao, assinatura)
  values (p_id, eu, public.comercial_nome_usuario(eu), btrim(p_justificativa), o.total,
          coalesce((p #>> '{mensal,sugerido}')::numeric, (p ->> 'sugeridoItens')::numeric, (p ->> 'sugerido')::numeric),
          coalesce((p #>> '{mensal,piso}')::numeric, (p ->> 'pisoItens')::numeric, (p ->> 'piso')::numeric),
          p, public.comercial_assinatura_orcamento(o.marca, o.modelo, o.total, o.dados))
  returning id_aprovacao into novo;

  perform set_config('comercial.aprovacao', '1', true);
  update public.comercial_orcamentos set situacao = 'aguardando_aprovacao' where id_orcamento = p_id;
  perform set_config('comercial.aprovacao', '', true);

  rotulo := format('Nº %s%s — %s', lpad(o.numero::text, 4, '0'), case when o.versao > 1 then ' v' || o.versao else '' end, o.cliente_nome);
  for g in
    select gp.email from public.comercial_gestores_preco gp
      join public.usuarios u on lower(u.email) = gp.email and u.ativo_sistema = true
     where gp.email <> eu
  loop
    perform public.comercial_avisar_pessoa(g.email, 'Pedido de aprovação de desconto: ' || o.cliente_nome,
      format('%s pediu a aprovação do desconto do orçamento %s (R$ %s, abaixo do piso). Justificativa: %s',
             public.comercial_nome_usuario(eu), rotulo, to_char(o.total, 'FM999G999G990D00'), btrim(p_justificativa)));
  end loop;
  return novo;
end $$;
revoke all on function public.comercial_pedir_aprovacao(text, text) from public, anon;
grant execute on function public.comercial_pedir_aprovacao(text, text) to authenticated;

create or replace function public.comercial_decidir_aprovacao(p_id_aprovacao uuid, p_decisao text, p_comentario text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  eu text := lower(nullif(auth.jwt() ->> 'email', ''));
  a public.comercial_orcamento_aprovacoes;
  o public.comercial_orcamentos;
begin
  if eu is null or not public.comercial_eh_gestor_precos() then raise exception 'Só o gestor de preços decide o desconto.'; end if;
  if p_decisao not in ('aprovado', 'recusado') then raise exception 'Decisão inválida.'; end if;
  if p_decisao = 'recusado' and length(btrim(coalesce(p_comentario, ''))) = 0 then raise exception 'Escreva o motivo da recusa.'; end if;
  select * into a from public.comercial_orcamento_aprovacoes where id_aprovacao = p_id_aprovacao for update;
  if a.id_aprovacao is null then raise exception 'Pedido não encontrado.'; end if;
  if a.decisao is not null then raise exception 'Este pedido já foi decidido.'; end if;
  select * into o from public.comercial_orcamentos where id_orcamento = a.id_orcamento for update;

  update public.comercial_orcamento_aprovacoes
     set decisao = p_decisao, decidido_por = eu, decidido_por_nome = public.comercial_nome_usuario(eu), decidido_em = now(),
         comentario = nullif(btrim(coalesce(p_comentario, '')), '')
   where id_aprovacao = p_id_aprovacao;

  -- Volta ao rascunho: o gatilho da precificação recalcula e, se aprovado, grava a aprovação.
  if o.situacao = 'aguardando_aprovacao' then
    perform set_config('comercial.aprovacao', '1', true);
    update public.comercial_orcamentos set situacao = 'rascunho' where id_orcamento = a.id_orcamento;
    perform set_config('comercial.aprovacao', '', true);
  end if;

  if a.pedido_por <> eu then
    perform public.comercial_avisar_pessoa(a.pedido_por,
      case when p_decisao = 'aprovado' then 'Desconto aprovado: ' else 'Desconto recusado: ' end || o.cliente_nome,
      format('%s %s o desconto do orçamento Nº %s (%s).%s', public.comercial_nome_usuario(eu),
             case when p_decisao = 'aprovado' then 'aprovou' else 'recusou' end, lpad(o.numero::text, 4, '0'), o.cliente_nome,
             case when nullif(btrim(coalesce(p_comentario, '')), '') is not null then ' Comentário: ' || btrim(p_comentario) else '' end));
  end if;
end $$;
revoke all on function public.comercial_decidir_aprovacao(uuid, text, text) from public, anon;
grant execute on function public.comercial_decidir_aprovacao(uuid, text, text) to authenticated;

create or replace function public.comercial_cancelar_aprovacao(p_id_aprovacao uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  eu text := lower(nullif(auth.jwt() ->> 'email', ''));
  a public.comercial_orcamento_aprovacoes;
begin
  if eu is null or not public.comercial_pode_usar() then raise exception 'Sem acesso ao Comercial'; end if;
  select * into a from public.comercial_orcamento_aprovacoes where id_aprovacao = p_id_aprovacao for update;
  if a.id_aprovacao is null then raise exception 'Pedido não encontrado.'; end if;
  if a.decisao is not null then raise exception 'Este pedido já foi decidido.'; end if;
  if a.pedido_por <> eu and not public.comercial_eh_gestor_precos() then raise exception 'Só quem pediu (ou o gestor) cancela o pedido.'; end if;
  update public.comercial_orcamento_aprovacoes
     set decisao = 'cancelado', decidido_por = eu, decidido_por_nome = public.comercial_nome_usuario(eu), decidido_em = now()
   where id_aprovacao = p_id_aprovacao;
  perform set_config('comercial.aprovacao', '1', true);
  update public.comercial_orcamentos set situacao = 'rascunho'
   where id_orcamento = a.id_orcamento and situacao = 'aguardando_aprovacao';
  perform set_config('comercial.aprovacao', '', true);
end $$;
revoke all on function public.comercial_cancelar_aprovacao(uuid) from public, anon;
grant execute on function public.comercial_cancelar_aprovacao(uuid) to authenticated;

-- ── 5) Gatilho da precificação (o da v390 + a aprovação) ──────────────────────────────────────────────────────────────────
create or replace function public.comercial_orcamentos_precificar_trg()
returns trigger language plpgsql security definer set search_path = public as $$
declare r jsonb; pub jsonb; a public.comercial_orcamento_aprovacoes;
begin
  if new.situacao <> 'rascunho' or new.dados is null then return new; end if;
  begin
    r := public.comercial_precificar_interno(new.marca, new.modelo, new.dados);
  exception when others then
    r := jsonb_build_object('erro', sqlerrm, 'calculadoEm', now());
  end;
  if r is null then
    new.dados := new.dados - 'precificacao';
  else
    pub := public.comercial_precificacao_publica(r);
    -- v392: no vermelho, o desconto aprovado para este mesmo conteúdo libera o PDF e o envio.
    if pub ->> 'semaforo' = 'vermelho' and tg_op = 'UPDATE' then
      select * into a from public.comercial_orcamento_aprovacoes
       where id_orcamento = new.id_orcamento and decisao = 'aprovado'
         and assinatura = public.comercial_assinatura_orcamento(new.marca, new.modelo, new.total, new.dados)
       order by decidido_em desc limit 1;
      if a.id_aprovacao is not null then
        pub := pub || jsonb_build_object('aprovacao', jsonb_build_object(
          'id', a.id_aprovacao, 'por', coalesce(a.decidido_por_nome, a.decidido_por), 'em', a.decidido_em));
      end if;
    end if;
    new.dados := jsonb_set(new.dados, '{precificacao}', pub);
  end if;
  return new;
end $$;

-- ── 6) Gatilho da situação ────────────────────────────────────────────────────────────────────────────────────────────────
create or replace function public.comercial_orcamentos_situacao_trg()
returns trigger language plpgsql set search_path = public as $$
begin
  if public.comercial_sem_usuario() then return new; end if;
  if tg_op = 'INSERT' then
    if new.situacao = 'aguardando_aprovacao' then raise exception 'O pedido de aprovação sai pela tela do orçamento.'; end if;
    return new;
  end if;
  if new.situacao is not distinct from old.situacao then return new; end if;
  if (old.situacao = 'aguardando_aprovacao' or new.situacao = 'aguardando_aprovacao')
     and coalesce(current_setting('comercial.aprovacao', true), '') <> '1' then
    raise exception 'Este orçamento está aguardando a aprovação do desconto: o gestor decide, ou quem pediu cancela o pedido.';
  end if;
  if old.situacao = 'rascunho' and new.situacao = 'enviado'
     and coalesce(new.dados #>> '{precificacao,semaforo}', '') = 'vermelho'
     and not coalesce(new.dados -> 'precificacao' ? 'aprovacao', false) then
    raise exception 'O valor está abaixo do piso: peça a aprovação do desconto antes de enviar.';
  end if;
  return new;
end $$;
drop trigger if exists trg_comercial_orcamentos_a0_situacao on public.comercial_orcamentos;
create trigger trg_comercial_orcamentos_a0_situacao before insert or update on public.comercial_orcamentos
  for each row execute function public.comercial_orcamentos_situacao_trg();

-- ── 7) Painel do comercial ────────────────────────────────────────────────────────────────────────────────────────────────
create or replace function public.comercial_painel(p_ano integer, p_marca text default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare out jsonb;
begin
  if not public.comercial_eh_gestor_precos() then raise exception 'Só o gestor de preços vê o painel do comercial.'; end if;
  with versoes as (
    select o.*, (o.criado_em at time zone 'America/Sao_Paulo') as criado_local
      from public.comercial_orcamentos o
     where p_marca is null or o.marca = p_marca
  ), por_numero as (
    select v.numero,
           min(v.criado_local) as criado_local,
           (array_agg(v.criado_por order by v.versao))[1] as vendedora,
           bool_or(v.situacao in ('enviado', 'aprovado', 'recusado')) as enviado,
           bool_or(v.situacao = 'aprovado') as aprovado,
           (array_agg(v.situacao order by v.versao desc))[1] = 'recusado' and not bool_or(v.situacao = 'aprovado') as recusado,
           (array_agg(v.id_orcamento order by (v.situacao = 'aprovado') desc, v.versao desc))[1] as id_ref,
           array_agg(v.id_orcamento) as ids
      from versoes v
     group by v.numero
  ), linhas as (
    select n.*, o.total, p.sugerido, p.custo, cv.impostos_pct, cv.comissao_pct,
           (select count(*) from public.comercial_orcamento_aprovacoes a where a.id_orcamento = any(n.ids) and a.decisao = 'aprovado') as ped_aprov,
           (select count(*) from public.comercial_orcamento_aprovacoes a where a.id_orcamento = any(n.ids) and a.decisao = 'recusado') as ped_recus
      from por_numero n
      join public.comercial_orcamentos o on o.id_orcamento = n.id_ref
      left join public.comercial_orcamento_precificacao p on p.id_orcamento = n.id_ref
      left join public.comercial_custos_versoes cv on cv.id_versao = p.id_versao_custos
     where extract(year from n.criado_local) = p_ano
  )
  select coalesce(jsonb_agg(to_jsonb(g) order by g.mes, g.vendedora), '[]'::jsonb) into out
    from (
      select extract(month from l.criado_local)::int as mes,
             coalesce(nullif(btrim(l.vendedora), ''), '(sem nome)') as vendedora,
             count(*) as orcamentos,
             count(*) filter (where l.enviado) as enviados,
             count(*) filter (where l.aprovado) as aprovados,
             count(*) filter (where l.recusado) as recusados,
             coalesce(sum(l.total) filter (where l.aprovado), 0) as total_aprovado,
             count(*) filter (where l.sugerido > 0 and l.total > 0) as com_preco,
             round(avg(1 - l.total / l.sugerido) filter (where l.sugerido > 0 and l.total > 0), 4) as desconto_medio,
             round(sum(l.total - l.custo - l.total * (coalesce(l.impostos_pct, 0) + coalesce(l.comissao_pct, 0)))
                   filter (where l.custo is not null and l.total > 0), 2) as margem,
             coalesce(sum(l.total) filter (where l.custo is not null and l.total > 0), 0) as total_com_custo,
             sum(l.ped_aprov)::int as pedidos_aprovados,
             sum(l.ped_recus)::int as pedidos_recusados
        from linhas l
       group by 1, 2
    ) g;
  return out;
end $$;
revoke all on function public.comercial_painel(integer, text) from public, anon;
grant execute on function public.comercial_painel(integer, text) to authenticated;

notify pgrst, 'reload schema';

commit;
