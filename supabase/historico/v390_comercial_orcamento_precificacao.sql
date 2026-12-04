-- v390 — Comercial › Orçamentos: preço sugerido, piso e semáforo no orçamento (04/12/2026, 0.3.370).
--
-- POR QUÊ (pedido do usuário, Fase 2 da precificação, docs/precificacao/FASE2.md): o orçamento passa a usar os dados do cliente
-- (trabalhadores, setores/GHE, unidades/obras, km e complexidade) para sugerir o valor a partir da base de custos (v389) e
-- avisar quando o valor digitado fica abaixo do sugerido (amarelo) ou do piso (vermelho, que bloqueia o PDF).
--
-- O QUE MUDA:
--   1) Catálogo: servico_padrao — liga o item a um serviço do Plano Essencial (PGR, PCMSO…). Só o gestor de preços muda.
--   2) comercial_precificar_interno(marca, modelo, dados): a conta do orçamento.
--        Modelos mensais (Essencial, Grupo, Valor por vida): Σ preço ÷ periodicidade dos serviços do plano que têm item
--        CALCULADO ligado; os avulsos (periodicidade 0) somam como implantação; valor por vida = mensal ÷ trabalhadores.
--        Treinamentos e Avulso: sugerido e piso de cada item que veio de um item CALCULADO do catálogo (dados.itens[].idPreco),
--        comparando com o subtotal do item.
--        Semáforo: verde ≥ sugerido; amarelo entre o piso e o sugerido; vermelho < piso. Sem valor digitado, sem cor.
--        Itens e serviços manuais não entram (não têm custo: o semáforo não pode travar o que já se vende hoje).
--   3) comercial_precificar(marca, modelo, dados): a mesma conta para a tela — a vendedora recebe sem custo e sem margem.
--   4) Gatilhos em comercial_orcamentos:
--        a) trava: fora do rascunho, o conteúdo (dados, total, marca, modelo, cliente) não muda — até aqui era só na tela;
--        b) no rascunho com dados.direcionadores, o banco recalcula e grava dados.precificacao (versão de custos, sugerido,
--           piso, semáforo; nada de custo), com a versão vigente. Orçamento sem direcionadores (todos os antigos) fica igual;
--        c) comercial_orcamento_precificacao: o retrato com custo e margem, que só o gestor lê.
--   A rota do PDF recusa gerar quando dados.precificacao.semaforo = 'vermelho' (fase 4: a aprovação de desconto libera).
--
-- REAPLICAR: idempotente. Rollback: scripts/sql/v390_comercial_orcamento_precificacao_rollback.sql.

begin;

-- ── 1) Catálogo: serviço do Plano Essencial ───────────────────────────────────────────────────────────────────────────────
alter table public.comercial_catalogo_precos add column if not exists servico_padrao text;
create unique index if not exists ux_comercial_catalogo_precos_servico_padrao
  on public.comercial_catalogo_precos (servico_padrao) where servico_padrao is not null;

create or replace function public.comercial_catalogo_precificacao_trg()
returns trigger language plpgsql set search_path = public as $$
declare livre boolean := public.comercial_sem_usuario() or public.comercial_eh_gestor_precos();
begin
  if new.servico_padrao is not null then new.servico_padrao := nullif(btrim(new.servico_padrao), ''); end if;
  if not livre then
    if tg_op = 'INSERT' and (new.modo <> 'manual' or new.periodicidade_meses <> 0 or new.servico_padrao is not null) then
      raise exception 'Só o gestor de preços cria item calculado, com periodicidade ou ligado a um serviço do plano.';
    end if;
    if tg_op = 'UPDATE' and (new.modo is distinct from old.modo or new.periodicidade_meses is distinct from old.periodicidade_meses
                             or new.servico_padrao is distinct from old.servico_padrao
                             or (old.modo = 'calculado' and new.valor is distinct from old.valor)) then
      raise exception 'Só o gestor de preços muda o modo, a periodicidade, o serviço do plano ou o valor de item calculado.';
    end if;
  end if;
  if new.modo = 'manual' and coalesce(btrim(new.motivo_valor_manual), '') = ''
     and (tg_op = 'INSERT' or new.modo is distinct from old.modo or new.valor is distinct from old.valor) then
    raise exception 'Valor manual exige o motivo.';
  end if;
  return new;
end $$;

-- ── 2) A conta do orçamento ───────────────────────────────────────────────────────────────────────────────────────────────

-- Os serviços padrão do Plano Essencial: espelho de SERVICOS_ESSENCIAL (lib/orcamentos/modelo.ts). Mudou lá, muda aqui.
create or replace function public.comercial_servicos_essencial_padrao()
returns text[] language sql immutable set search_path = public as $$
  select array['PGR', 'Riscos Psicossociais – NR-1', 'PCMSO', 'Relatório Analítico do PCMSO', 'LTCAT', 'PPP',
               'Laudo de Insalubridade', 'Laudo de Periculosidade', 'AEP', 'PAE', 'Avaliações de Ruído e Calor',
               'Exames Clínicos Ocupacionais', 'Gestão de Exames', 'Exames Toxicológicos', 'Designado CIPA – NR-5', 'CAT',
               'eSocial', 'Portal do Cliente', 'Credenciamento', 'Suporte Multidisciplinar']
$$;

-- Os serviços que o plano do orçamento tem (= servicosDoEssencial): os padrão menos os removidos (o Designado CIPA só quando
-- "incluído no plano") e os extras.
create or replace function public.comercial_servicos_do_plano(p_dados jsonb)
returns text[] language plpgsql immutable set search_path = public as $$
declare
  e jsonb := coalesce(p_dados -> 'essencial', '{}'::jsonb);
  rem text[];
  t text;
  x jsonb;
  out text[] := '{}';
begin
  select coalesce(array_agg(v), '{}') into rem
    from jsonb_array_elements_text(case when jsonb_typeof(e -> 'servicosRemovidos') = 'array' then e -> 'servicosRemovidos' else '[]'::jsonb end) v;
  foreach t in array public.comercial_servicos_essencial_padrao() loop
    continue when t = any(rem);
    continue when t = 'Designado CIPA – NR-5' and coalesce(e ->> 'cipa', 'quando') <> 'incluido';
    out := out || t;
  end loop;
  for x in select * from jsonb_array_elements(case when jsonb_typeof(e -> 'servicosExtras') = 'array' then e -> 'servicosExtras' else '[]'::jsonb end) loop
    if btrim(coalesce(x ->> 'titulo', '')) <> '' then out := out || btrim(x ->> 'titulo'); end if;
  end loop;
  return out;
end $$;

create or replace function public.comercial_num(p text)
returns numeric language sql immutable set search_path = public as $$
  select case when p ~ '^\s*-?[0-9]+(\.[0-9]+)?\s*$' then p::numeric else 0 end
$$;

create or replace function public.comercial_semaforo(p_valor numeric, p_sugerido numeric, p_piso numeric)
returns text language sql immutable set search_path = public as $$
  select case when coalesce(p_valor, 0) <= 0 or coalesce(p_sugerido, 0) <= 0 then null
              when round(p_valor, 2) >= round(p_sugerido, 2) then 'verde'
              when round(p_valor, 2) >= round(coalesce(p_piso, 0), 2) then 'amarelo'
              else 'vermelho' end
$$;

-- A conta completa (com custo e margem). Interna: a API usa comercial_precificar; o gatilho grava a parte pública.
create or replace function public.comercial_precificar_interno(p_marca text, p_modelo text, p_dados jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  dir jsonb := p_dados -> 'direcionadores';
  v public.comercial_custos_versoes;
  p public.comercial_catalogo_precos;
  trab numeric;
  t text;
  it jsonb;
  r jsonb;
  per numeric;
  sub numeric;
  sem text;
  ordem_sem constant text[] := array['verde', 'amarelo', 'vermelho'];
  pior integer := 0;
  m_sug numeric := 0; m_piso numeric := 0; impl numeric := 0; impl_piso numeric := 0;
  custo numeric := 0; margem numeric := 0;
  sem_preco jsonb := '[]'::jsonb; erros jsonb := '[]'::jsonb; det jsonb := '[]'::jsonb; itens jsonb := '{}'::jsonb;
  mensal jsonb := 'null'::jsonb;
  digitado numeric; sug_cmp numeric; piso_cmp numeric;
begin
  if dir is null or jsonb_typeof(dir) <> 'object' or p_modelo not in ('essencial', 'grupo', 'vida', 'treinamentos', 'avulso') then
    return null;
  end if;
  select * into v from public.comercial_custos_versoes where marca = p_marca and vigente limit 1;
  if v.id_versao is null then
    return jsonb_build_object('erro', format('Não há base de custos vigente para a marca %s.', p_marca), 'calculadoEm', now());
  end if;
  trab := greatest(public.comercial_num(dir ->> 'trabalhadores'), 0);

  if p_modelo in ('essencial', 'grupo', 'vida') then
    foreach t in array public.comercial_servicos_do_plano(p_dados) loop
      select * into p from public.comercial_catalogo_precos where servico_padrao = t and ativo and modo = 'calculado' limit 1;
      if p.id_preco is null then
        sem_preco := sem_preco || to_jsonb(t);
        continue;
      end if;
      begin
        r := public.comercial_calculo_interno(p.id_preco, v.id_versao, dir);
      exception when others then
        erros := erros || to_jsonb(t || ': ' || sqlerrm);
        continue;
      end;
      per := p.periodicidade_meses;
      if per > 0 then
        m_sug := m_sug + (r ->> 'preco')::numeric / per;
        m_piso := m_piso + (r ->> 'piso')::numeric / per;
        custo := custo + (r ->> 'custo')::numeric / per;
        margem := margem + (r ->> 'margem')::numeric / per;
      else
        impl := impl + (r ->> 'preco')::numeric;
        impl_piso := impl_piso + (r ->> 'piso')::numeric;
      end if;
      det := det || (jsonb_build_object('servico', t, 'id_preco', p.id_preco) || r);
    end loop;

    if p_modelo = 'vida' then
      digitado := public.comercial_num(p_dados #>> '{vida,valorPorVida}');
      sug_cmp := case when trab > 0 then m_sug / trab end;
      piso_cmp := case when trab > 0 then m_piso / trab end;
    else
      digitado := public.comercial_num(case when p_modelo = 'grupo' then p_dados #>> '{grupo,valorGrupo}' else p_dados #>> '{essencial,valorMensal}' end);
      sug_cmp := m_sug;
      piso_cmp := m_piso;
    end if;
    sem := public.comercial_semaforo(digitado, sug_cmp, piso_cmp);
    if sem is not null then pior := greatest(pior, array_position(ordem_sem, sem)); end if;
    mensal := jsonb_build_object(
      'sugerido', round(m_sug, 2), 'piso', round(m_piso, 2),
      'implantacao', round(impl, 2), 'pisoImplantacao', round(impl_piso, 2),
      'porVida', case when trab > 0 then round(m_sug / trab, 2) end,
      'pisoPorVida', case when trab > 0 then round(m_piso / trab, 2) end,
      'digitado', round(digitado, 2), 'semaforo', sem,
      'custo', round(custo, 2), 'margem', round(margem, 2));
  else
    for it in select * from jsonb_array_elements(case when jsonb_typeof(p_dados -> 'itens') = 'array' then p_dados -> 'itens' else '[]'::jsonb end) loop
      continue when coalesce(it ->> 'idPreco', '') = '' or coalesce(it ->> 'id', '') = '';
      select * into p from public.comercial_catalogo_precos where id_preco = it ->> 'idPreco';
      continue when p.id_preco is null or p.modo <> 'calculado';
      begin
        r := public.comercial_calculo_interno(p.id_preco, v.id_versao, dir);
      exception when others then
        erros := erros || to_jsonb(coalesce(nullif(btrim(it ->> 'descricao'), ''), p.nome) || ': ' || sqlerrm);
        continue;
      end;
      sub := public.comercial_num(it ->> 'quantidade') * public.comercial_num(it ->> 'valor');
      sem := public.comercial_semaforo(sub, (r ->> 'preco')::numeric, (r ->> 'piso')::numeric);
      if sem is not null then pior := greatest(pior, array_position(ordem_sem, sem)); end if;
      m_sug := m_sug + (r ->> 'preco')::numeric;
      m_piso := m_piso + (r ->> 'piso')::numeric;
      custo := custo + (r ->> 'custo')::numeric;
      margem := margem + (r ->> 'margem')::numeric;
      itens := itens || jsonb_build_object(it ->> 'id', jsonb_build_object(
        'preco', r -> 'preco', 'piso', r -> 'piso', 'subtotal', round(sub, 2), 'semaforo', sem,
        'custo', r -> 'custo', 'margem', r -> 'margem'));
      det := det || (jsonb_build_object('item', it ->> 'id', 'id_preco', p.id_preco) || r);
    end loop;
  end if;

  return jsonb_build_object(
    'idVersao', v.id_versao,
    'estimado', v.status = 'estimado',
    'calculadoEm', now(),
    'direcionadores', dir,
    'mensal', mensal,
    'itens', itens,
    'sugerido', round(m_sug, 2),
    'piso', round(m_piso, 2),
    'semPreco', sem_preco,
    'erros', erros,
    'semaforo', case when pior > 0 then ordem_sem[pior] end,
    'custo', round(custo, 2),
    'margem', round(margem, 2),
    'detalhamento', det);
end $$;
revoke all on function public.comercial_precificar_interno(text, text, jsonb) from public, anon, authenticated;

-- O que a vendedora pode ver (e o que fica gravado em dados.precificacao): sem custo, margem nem detalhamento.
create or replace function public.comercial_precificacao_publica(r jsonb)
returns jsonb language sql immutable set search_path = public as $$
  select case when r is null then null
              when r ? 'erro' then jsonb_build_object('erro', r -> 'erro', 'calculadoEm', r -> 'calculadoEm')
              else (r - 'custo' - 'margem' - 'detalhamento')
                   || jsonb_build_object('mensal', case when jsonb_typeof(r -> 'mensal') = 'object' then (r -> 'mensal') - 'custo' - 'margem' else 'null'::jsonb end)
                   || jsonb_build_object('itens', coalesce((select jsonb_object_agg(k, val - 'custo' - 'margem') from jsonb_each(coalesce(r -> 'itens', '{}'::jsonb)) e (k, val)), '{}'::jsonb))
         end
$$;

-- Para a tela do orçamento (prévia enquanto digita).
create or replace function public.comercial_precificar(p_marca text, p_modelo text, p_dados jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare r jsonb;
begin
  if not public.comercial_pode_usar() then raise exception 'Sem acesso ao Comercial'; end if;
  r := public.comercial_precificar_interno(p_marca, p_modelo, coalesce(p_dados, '{}'::jsonb));
  return case when public.comercial_eh_gestor_precos() then r else public.comercial_precificacao_publica(r) end;
end $$;
revoke all on function public.comercial_precificar(text, text, jsonb) from public, anon;
grant execute on function public.comercial_precificar(text, text, jsonb) to authenticated;

-- ── 3) O retrato com custo e margem (só o gestor lê) ──────────────────────────────────────────────────────────────────────
create table if not exists public.comercial_orcamento_precificacao (
  id_orcamento     text primary key references public.comercial_orcamentos (id_orcamento) on delete cascade,
  id_versao_custos text references public.comercial_custos_versoes (id_versao),
  direcionadores   jsonb not null default '{}'::jsonb,
  sugerido         numeric(12, 2),
  piso             numeric(12, 2),
  custo            numeric(12, 2),
  margem           numeric(12, 2),
  detalhamento     jsonb not null default '[]'::jsonb,
  calculado_em     timestamptz not null default now(),
  calculado_por    text
);
alter table public.comercial_orcamento_precificacao enable row level security;
grant select on public.comercial_orcamento_precificacao to authenticated;
drop policy if exists orcamento_precificacao_gestor on public.comercial_orcamento_precificacao;
create policy orcamento_precificacao_gestor on public.comercial_orcamento_precificacao for select to authenticated
  using (public.comercial_eh_gestor_precos());

-- ── 4) Gatilhos do orçamento ──────────────────────────────────────────────────────────────────────────────────────────────

-- a) O que saiu do rascunho não muda (a situação continua mudando; alterar = versão nova).
create or replace function public.comercial_orcamentos_trava_trg()
returns trigger language plpgsql set search_path = public as $$
begin
  if old.situacao <> 'rascunho' and not public.comercial_sem_usuario()
     and (new.dados is distinct from old.dados or new.total is distinct from old.total or new.marca is distinct from old.marca
          or new.modelo is distinct from old.modelo or new.cliente_nome is distinct from old.cliente_nome
          or new.cliente_cnpj is distinct from old.cliente_cnpj or new.id_empresa is distinct from old.id_empresa
          or new.cidade is distinct from old.cidade) then
    raise exception 'Este orçamento não está em rascunho: o conteúdo não muda. Crie uma versão nova.';
  end if;
  return new;
end $$;
drop trigger if exists trg_comercial_orcamentos_a_trava on public.comercial_orcamentos;
create trigger trg_comercial_orcamentos_a_trava before update on public.comercial_orcamentos
  for each row execute function public.comercial_orcamentos_trava_trg();

-- b) No rascunho, o banco recalcula a parte pública (a tela não decide o semáforo que o PDF confere).
create or replace function public.comercial_orcamentos_precificar_trg()
returns trigger language plpgsql security definer set search_path = public as $$
declare r jsonb;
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
    new.dados := jsonb_set(new.dados, '{precificacao}', public.comercial_precificacao_publica(r));
  end if;
  return new;
end $$;
drop trigger if exists trg_comercial_orcamentos_b_precificar on public.comercial_orcamentos;
create trigger trg_comercial_orcamentos_b_precificar before insert or update on public.comercial_orcamentos
  for each row execute function public.comercial_orcamentos_precificar_trg();

-- c) O retrato com custo e margem, depois de gravar (precisa da linha para a chave estrangeira).
create or replace function public.comercial_orcamentos_retrato_trg()
returns trigger language plpgsql security definer set search_path = public as $$
declare r jsonb;
begin
  if new.situacao <> 'rascunho' then return null; end if;
  if not (coalesce(new.dados, '{}'::jsonb) ? 'precificacao') then
    delete from public.comercial_orcamento_precificacao where id_orcamento = new.id_orcamento;
    return null;
  end if;
  begin
    r := public.comercial_precificar_interno(new.marca, new.modelo, new.dados);
  exception when others then
    r := null;
  end;
  if r is null or r ? 'erro' then
    delete from public.comercial_orcamento_precificacao where id_orcamento = new.id_orcamento;
    return null;
  end if;
  insert into public.comercial_orcamento_precificacao as x
         (id_orcamento, id_versao_custos, direcionadores, sugerido, piso, custo, margem, detalhamento, calculado_em, calculado_por)
  values (new.id_orcamento, r ->> 'idVersao', coalesce(r -> 'direcionadores', '{}'::jsonb),
          coalesce((r #>> '{mensal,sugerido}')::numeric, (r ->> 'sugerido')::numeric),
          coalesce((r #>> '{mensal,piso}')::numeric, (r ->> 'piso')::numeric),
          (r ->> 'custo')::numeric, (r ->> 'margem')::numeric, coalesce(r -> 'detalhamento', '[]'::jsonb), now(),
          nullif(auth.jwt() ->> 'email', ''))
  on conflict (id_orcamento) do update set
    id_versao_custos = excluded.id_versao_custos, direcionadores = excluded.direcionadores, sugerido = excluded.sugerido,
    piso = excluded.piso, custo = excluded.custo, margem = excluded.margem, detalhamento = excluded.detalhamento,
    calculado_em = excluded.calculado_em, calculado_por = excluded.calculado_por;
  return null;
end $$;
drop trigger if exists trg_comercial_orcamentos_c_retrato on public.comercial_orcamentos;
create trigger trg_comercial_orcamentos_c_retrato after insert or update on public.comercial_orcamentos
  for each row execute function public.comercial_orcamentos_retrato_trg();

notify pgrst, 'reload schema';

commit;
