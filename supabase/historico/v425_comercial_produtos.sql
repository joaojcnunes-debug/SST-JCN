-- v425 (0.3.417) — Comercial › Orçamentos: produtos de revenda (Etapa 5 do plano de melhoria do orçamento).
--
-- POR QUÊ: a empresa também vende produtos (EPI, extintores e recargas, placas de sinalização, kits de primeiros socorros,
-- material de treinamento) e o orçamento não tinha cadastro nem preço sugerido para eles. A venda de mercadoria tem imposto
-- diferente do serviço (ICMS / Simples do comércio, não ISS) e margem própria.
--
-- O QUE MUDA:
--   1) comercial_produtos: o cadastro (nome, categoria, unidade, nº do CA, fornecedor, custo de compra, frete/embalagem por
--      unidade, prazo de entrega, observação, ativo). Um cadastro para as 2 marcas. Só o gestor de preços lê e grava (é custo).
--   2) comercial_custos_versoes.impostos_produtos_pct e margem_produtos_pct (por marca e versão; vazios = sem sugerido para
--      produtos). comercial_nova_versao_custos (da v421) copia os 2 campos na versão nova.
--   3) comercial_produtos_lista(marca): a lista para o orçamento (todo o Comercial) com o preço sugerido e o piso de 1 unidade,
--      SEM o custo (o custo só para o gestor).
--   4) comercial_precificar_interno (da v424): o item do orçamento com "idProduto" tem sugerido = (custo de compra + frete) ×
--      quantidade ÷ (1 − impostos de produtos − comissão − margem de revenda) e piso = sugerido × (1 − desconto máximo).
--   Sem produtos nos itens, os resultados são exatamente os de antes.
--
-- REAPLICAR: idempotente. Rollback: scripts/sql/v425_comercial_produtos_rollback.sql.

begin;

-- ── 1) Produtos ──────────────────────────────────────────────────────────────────────────────────────────────────────────
create table if not exists public.comercial_produtos (
  id_produto     text primary key default ('PRD-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8))),
  nome           text not null check (length(btrim(nome)) > 0),
  categoria      text,
  unidade        text not null default 'unidade' check (length(btrim(unidade)) > 0),
  ca_numero      text,
  fornecedor     text,
  custo_compra   numeric(12, 2) not null default 0 check (custo_compra >= 0),
  frete_unidade  numeric(12, 2) not null default 0 check (frete_unidade >= 0),
  prazo_dias     integer check (prazo_dias is null or prazo_dias >= 0),
  observacao     text,
  ativo          boolean not null default true,
  criado_por     text,
  criado_em      timestamptz not null default now(),
  atualizado_em  timestamptz not null default now(),
  atualizado_por text
);
create unique index if not exists ux_comercial_produtos_nome on public.comercial_produtos (lower(btrim(nome)));
comment on table public.comercial_produtos is 'v425: produtos de revenda (EPI, extintores, sinalização, kits…) com o custo de compra; preço pela base de custos.';

alter table public.comercial_produtos enable row level security;
grant select, insert, update, delete on public.comercial_produtos to authenticated;
drop policy if exists produtos_gestor on public.comercial_produtos;
create policy produtos_gestor on public.comercial_produtos for all to authenticated
  using (public.comercial_eh_gestor_precos()) with check (public.comercial_eh_gestor_precos());

drop trigger if exists trg_comercial_produtos_atualizado on public.comercial_produtos;
create trigger trg_comercial_produtos_atualizado before update on public.comercial_produtos
  for each row execute function public.comercial_orcamentos_atualizado_trg();

-- ── 2) Impostos e margem dos produtos na base de custos ──────────────────────────────────────────────────────────────────
alter table public.comercial_custos_versoes add column if not exists impostos_produtos_pct numeric(6, 4)
  check (impostos_produtos_pct is null or (impostos_produtos_pct >= 0 and impostos_produtos_pct < 1));
alter table public.comercial_custos_versoes add column if not exists margem_produtos_pct numeric(6, 4)
  check (margem_produtos_pct is null or (margem_produtos_pct >= 0 and margem_produtos_pct < 1));
comment on column public.comercial_custos_versoes.impostos_produtos_pct is 'v425: impostos na venda de mercadoria (ICMS / Simples do comércio); vazio = produtos sem sugerido.';
comment on column public.comercial_custos_versoes.margem_produtos_pct is 'v425: margem de revenda dos produtos; vazio = produtos sem sugerido.';

create or replace function public.comercial_nova_versao_custos(p_marca text, p_observacao text default null)
returns text language plpgsql security definer set search_path = public as $$
declare v public.comercial_custos_versoes; v_novo text;
begin
  if not public.comercial_eh_gestor_precos() then raise exception 'Só o gestor de preços.'; end if;
  select * into v from public.comercial_custos_versoes where marca = p_marca and vigente for update;
  if v.id_versao is null then raise exception 'Não há versão vigente para a marca %.', p_marca; end if;
  perform set_config('comercial.nova_versao', 'on', true);
  update public.comercial_custos_versoes set vigente = false where id_versao = v.id_versao;
  perform set_config('comercial.nova_versao', '', true);
  insert into public.comercial_custos_versoes (marca, vigente_desde, status, observacao, vigente, impostos_pct, comissao_pct,
         margem_pct, desconto_max_pct, overhead_pct, custo_km, material_por_participante, tamanho_max_turma,
         km_preco_litro, km_consumo, km_manutencao, velocidade_media_kmh, extra_por_visita, diaria_acima_km, valor_diaria,
         hora_tecnica_funcao, horas_visita_extra, margem_exames_pct, impostos_produtos_pct, margem_produtos_pct, criado_por)
  values (v.marca, current_date, v.status, coalesce(nullif(btrim(p_observacao), ''), 'Cópia da versão de ' || to_char(v.vigente_desde, 'DD/MM/YYYY')),
          true, v.impostos_pct, v.comissao_pct, v.margem_pct, v.desconto_max_pct, v.overhead_pct, v.custo_km,
          v.material_por_participante, v.tamanho_max_turma,
          v.km_preco_litro, v.km_consumo, v.km_manutencao, v.velocidade_media_kmh, v.extra_por_visita, v.diaria_acima_km, v.valor_diaria,
          v.hora_tecnica_funcao, v.horas_visita_extra, v.margem_exames_pct, v.impostos_produtos_pct, v.margem_produtos_pct, auth.jwt() ->> 'email')
  returning id_versao into v_novo;
  insert into public.comercial_custos_funcoes (id_versao, nome, salario, encargos_pct, beneficios, horas_produtivas_mes, valor_hora_pj, ordem,
         forma, valor_por_producao, unidade_producao)
  select v_novo, nome, salario, encargos_pct, beneficios, horas_produtivas_mes, valor_hora_pj, ordem, forma, valor_por_producao, unidade_producao
    from public.comercial_custos_funcoes where id_versao = v.id_versao;
  return v_novo;
end $$;

-- ── 3) A lista dos produtos para o orçamento ─────────────────────────────────────────────────────────────────────────────
create or replace function public.comercial_produtos_lista(p_marca text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v public.comercial_custos_versoes;
  gestor boolean := public.comercial_eh_gestor_precos();
  divisor numeric;
  aviso text;
  x record;
  unit numeric;
  preco numeric;
  out jsonb := '[]'::jsonb;
begin
  if not public.comercial_pode_usar() then raise exception 'Sem acesso ao Comercial.'; end if;
  select * into v from public.comercial_custos_versoes where marca = p_marca and vigente limit 1;
  if v.id_versao is null then
    aviso := format('Não há base de custos vigente para a marca %s.', p_marca);
  elsif v.impostos_produtos_pct is null or v.margem_produtos_pct is null then
    aviso := 'Sem preço sugerido: preencha os impostos e a margem de produtos na Base de custos.';
  else
    divisor := 1 - v.impostos_produtos_pct - v.comissao_pct - v.margem_produtos_pct;
    if divisor <= 0 then aviso := 'Impostos de produtos + comissão + margem de revenda passam de 100%: confira a Base de custos.'; end if;
  end if;
  for x in select * from public.comercial_produtos where ativo order by coalesce(categoria, ''), nome loop
    unit := coalesce(x.custo_compra, 0) + coalesce(x.frete_unidade, 0);
    preco := case when aviso is null and unit > 0 then round(unit / divisor, 2) end;
    out := out || (jsonb_build_object(
      'idProduto', x.id_produto, 'nome', x.nome, 'categoria', x.categoria, 'unidade', x.unidade, 'ca', x.ca_numero,
      'prazoDias', x.prazo_dias, 'preco', preco, 'piso', case when preco is not null then round(preco * (1 - v.desconto_max_pct), 2) end)
      || case when gestor then jsonb_build_object('custo', round(unit, 2)) else '{}'::jsonb end);
  end loop;
  return jsonb_build_object('idVersao', v.id_versao, 'aviso', aviso, 'produtos', out);
end $$;
revoke all on function public.comercial_produtos_lista(text) from public, anon;
grant execute on function public.comercial_produtos_lista(text) to authenticated;

-- ── 4) O preço sugerido do orçamento com os produtos ─────────────────────────────────────────────────────────────────────
create or replace function public.comercial_precificar_interno(p_marca text, p_modelo text, p_dados jsonb)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  dir jsonb := p_dados -> 'direcionadores';
  dir_item jsonb;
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
  i_sug numeric := 0; i_piso numeric := 0; i_custo numeric := 0; i_margem numeric := 0;
  custo numeric := 0; margem numeric := 0;
  sem_preco jsonb := '[]'::jsonb; erros jsonb := '[]'::jsonb; det jsonb := '[]'::jsonb; itens jsonb := '{}'::jsonb;
  mensal jsonb := 'null'::jsonb;
  digitado numeric; sug_cmp numeric; piso_cmp numeric;
  mensal_modelo boolean := p_modelo in ('essencial', 'grupo', 'vida');
  vis_total numeric;
  vis_calc numeric := 0;
  fator_vis numeric := 1;
  d jsonb;
  dv numeric := 0; dkm numeric := 0; dh numeric := 0; dc numeric := 0; dp numeric := 0;
  dv_calc numeric := 0;
  -- v422: os exames inclusos no plano
  inc jsonb;
  pj record;
  div_ex numeric;
  c_ex numeric;
  ex_q numeric := 0; ex_preco numeric := 0; ex_custo numeric := 0;
  ex_sem jsonb := '[]'::jsonb;
  ex_info jsonb := 'null'::jsonb;
  -- v425: os produtos de revenda
  pr public.comercial_produtos;
  pr_div numeric; pr_unit numeric; pr_q numeric; pr_preco numeric; pr_piso numeric; pr_custo numeric; pr_margem numeric;
  pr_nome text;
begin
  if dir is null or jsonb_typeof(dir) <> 'object' or p_modelo not in ('essencial', 'grupo', 'vida', 'treinamentos', 'avulso') then
    return null;
  end if;
  select * into v from public.comercial_custos_versoes where marca = p_marca and vigente limit 1;
  if v.id_versao is null then
    return jsonb_build_object('erro', format('Não há base de custos vigente para a marca %s.', p_marca), 'calculadoEm', now());
  end if;
  trab := greatest(public.comercial_num(dir ->> 'trabalhadores'), 0);
  dir := dir - 'fator_visitas';

  if mensal_modelo then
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
      d := r -> 'deslocamento';
      if per > 0 then
        m_sug := m_sug + (r ->> 'preco')::numeric / per;
        m_piso := m_piso + (r ->> 'piso')::numeric / per;
        custo := custo + (r ->> 'custo')::numeric / per;
        margem := margem + (r ->> 'margem')::numeric / per;
        dv := dv + coalesce((d ->> 'visitas')::numeric, 0) / per;
        dkm := dkm + coalesce((d ->> 'km')::numeric, 0) / per;
        dh := dh + coalesce((d ->> 'horas_viagem')::numeric, 0) / per;
        dc := dc + coalesce((d ->> 'custo')::numeric, 0) / per;
        dp := dp + coalesce((d ->> 'preco')::numeric, 0) / per;
      else
        impl := impl + (r ->> 'preco')::numeric;
        impl_piso := impl_piso + (r ->> 'piso')::numeric;
      end if;
      det := det || (jsonb_build_object('servico', t, 'id_preco', p.id_preco) || r);
    end loop;
    dv_calc := dv;

    -- v422: os exames inclusos no plano (isentos na tabela de exames anexada), pela projeção do ano do PCMSO: custo do
    -- prestador (o escolhido na tabela ou o mais barato) ÷ divisor dos exames, por mês.
    inc := case when jsonb_typeof(p_dados #> '{essencial,plano,examesInclusos}') = 'array' then p_dados #> '{essencial,plano,examesInclusos}' else '[]'::jsonb end;
    if jsonb_array_length(inc) > 0 then
      if coalesce(p_dados ->> 'anexarExames', '') = 'true' and jsonb_typeof(p_dados -> 'tabelaExames') = 'object' then
        div_ex := 1 - v.impostos_pct - v.comissao_pct - coalesce(v.margem_exames_pct, v.margem_pct);
        for pj in select * from public.comercial_exames_projecao(p_dados -> 'tabelaExames') loop
          continue when not pj.isento or pj.quantidade <= 0 or pj.id_preco is null
            or not exists (select 1 from jsonb_array_elements(inc) x where x ->> 'idPreco' = pj.id_preco);
          c_ex := public.comercial_exame_menor_custo(v, pj.id_preco, nullif(p_dados #>> '{tabelaExames,idPrestador}', ''));
          if c_ex is null or div_ex <= 0 then
            ex_sem := ex_sem || to_jsonb(pj.nome);
            continue;
          end if;
          ex_q := ex_q + pj.quantidade;
          ex_custo := ex_custo + pj.quantidade * c_ex / 12;
          ex_preco := ex_preco + pj.quantidade * c_ex / div_ex / 12;
        end loop;
        m_sug := m_sug + ex_preco;
        m_piso := m_piso + ex_preco * (1 - v.desconto_max_pct);
        custo := custo + ex_custo;
        margem := margem + ex_preco * coalesce(v.margem_exames_pct, v.margem_pct);
      end if;
      ex_info := jsonb_build_object('anexada', coalesce(p_dados ->> 'anexarExames', '') = 'true' and jsonb_typeof(p_dados -> 'tabelaExames') = 'object',
        'quantidadeAno', round(ex_q, 1), 'porMes', round(ex_preco, 2), 'custoPorMes', round(ex_custo, 2), 'semCusto', ex_sem);
    end if;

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
    -- v422: só quando o plano tem exames inclusos (sem eles, o resultado é o de antes)
    if ex_info <> 'null'::jsonb then mensal := mensal || jsonb_build_object('examesInclusos', ex_info); end if;
  end if;

  if p_modelo in ('treinamentos', 'avulso', 'grupo') then
    vis_total := public.comercial_num(dir ->> 'visitas_total');
    if vis_total is not null and vis_total > 0 then
      for it in select * from jsonb_array_elements(case when jsonb_typeof(p_dados -> 'itens') = 'array' then p_dados -> 'itens' else '[]'::jsonb end) loop
        continue when coalesce(it ->> 'idPreco', '') = '' or coalesce(it ->> 'id', '') = '';
        select * into p from public.comercial_catalogo_precos where id_preco = it ->> 'idPreco';
        continue when p.id_preco is null or p.modo <> 'calculado';
        dir_item := case when public.comercial_num(it ->> 'horasEncontro') > 0
                         then dir || jsonb_build_object('horas_encontro', public.comercial_num(it ->> 'horasEncontro')) else dir end;
        begin
          r := public.comercial_calculo_interno(p.id_preco, v.id_versao, dir_item);
          vis_calc := vis_calc + coalesce((r #>> '{deslocamento,visitas}')::numeric, 0);
        exception when others then
          null;
        end;
      end loop;
      if vis_calc > 0 then fator_vis := vis_total / vis_calc; end if;
    end if;

    for it in select * from jsonb_array_elements(case when jsonb_typeof(p_dados -> 'itens') = 'array' then p_dados -> 'itens' else '[]'::jsonb end) loop
      -- v425: o produto de revenda — (custo de compra + frete) × quantidade ÷ (1 − impostos de produtos − comissão − margem
      -- de revenda); piso = preço × (1 − desconto máximo). Sem os campos de produtos na base de custos, não há sugerido.
      if coalesce(it ->> 'idProduto', '') <> '' and coalesce(it ->> 'id', '') <> '' then
        pr_nome := coalesce(nullif(btrim(it ->> 'descricao'), ''), 'Produto');
        select * into pr from public.comercial_produtos where id_produto = it ->> 'idProduto';
        if pr.id_produto is null then
          erros := erros || to_jsonb(pr_nome || ': o produto não está mais cadastrado. Escolha de novo ou use um item livre.');
          continue;
        end if;
        if v.impostos_produtos_pct is null or v.margem_produtos_pct is null then
          erros := erros || to_jsonb(pr_nome || ': preencha os impostos e a margem de produtos na Base de custos.');
          continue;
        end if;
        pr_div := 1 - v.impostos_produtos_pct - v.comissao_pct - v.margem_produtos_pct;
        pr_unit := coalesce(pr.custo_compra, 0) + coalesce(pr.frete_unidade, 0);
        if pr_div <= 0 then
          erros := erros || to_jsonb(pr_nome || ': impostos de produtos + comissão + margem de revenda passam de 100%. Confira a Base de custos.');
          continue;
        end if;
        if pr_unit <= 0 then
          erros := erros || to_jsonb(pr_nome || ': o produto está sem custo de compra no cadastro.');
          continue;
        end if;
        pr_q := greatest(coalesce(public.comercial_num(it ->> 'quantidade'), 0), 0);
        pr_preco := round(pr_unit * pr_q / pr_div, 2);
        pr_piso := round(pr_preco * (1 - v.desconto_max_pct), 2);
        pr_custo := round(pr_unit * pr_q, 2);
        pr_margem := round(pr_preco * v.margem_produtos_pct, 2);
        sub := public.comercial_num(it ->> 'quantidade') * public.comercial_num(it ->> 'valor');
        sem := public.comercial_semaforo(sub, pr_preco, pr_piso);
        if sem is not null then pior := greatest(pior, array_position(ordem_sem, sem)); end if;
        i_sug := i_sug + pr_preco;
        i_piso := i_piso + pr_piso;
        i_custo := i_custo + pr_custo;
        i_margem := i_margem + pr_margem;
        itens := itens || jsonb_build_object(it ->> 'id', jsonb_build_object(
          'preco', pr_preco, 'piso', pr_piso, 'subtotal', round(sub, 2), 'semaforo', sem, 'custo', pr_custo, 'margem', pr_margem));
        det := det || jsonb_build_object('item', it ->> 'id', 'id_produto', pr.id_produto, 'produto', pr.nome, 'modo', 'produto',
          'quantidade', pr_q, 'custo_unitario', round(pr_unit, 2), 'preco', pr_preco, 'piso', pr_piso, 'custo', pr_custo,
          'margem', pr_margem, 'impostos', round(pr_preco * v.impostos_produtos_pct, 2), 'comissao', round(pr_preco * v.comissao_pct, 2));
        continue;
      end if;
      continue when coalesce(it ->> 'idPreco', '') = '' or coalesce(it ->> 'id', '') = '';
      select * into p from public.comercial_catalogo_precos where id_preco = it ->> 'idPreco';
      continue when p.id_preco is null or p.modo <> 'calculado';
      dir_item := case when public.comercial_num(it ->> 'horasEncontro') > 0
                       then dir || jsonb_build_object('horas_encontro', public.comercial_num(it ->> 'horasEncontro')) else dir end;
      if fator_vis <> 1 then dir_item := dir_item || jsonb_build_object('fator_visitas', fator_vis); end if;
      -- v424: as amostras de laboratório do item (o cálculo soma só quando há)
      if jsonb_typeof(it -> 'amostras') = 'array' and jsonb_array_length(it -> 'amostras') > 0 then
        dir_item := dir_item || jsonb_build_object('amostras', it -> 'amostras');
      end if;
      begin
        r := public.comercial_calculo_interno(p.id_preco, v.id_versao, dir_item);
      exception when others then
        erros := erros || to_jsonb(coalesce(nullif(btrim(it ->> 'descricao'), ''), p.nome) || ': ' || sqlerrm);
        continue;
      end;
      sub := public.comercial_num(it ->> 'quantidade') * public.comercial_num(it ->> 'valor');
      sem := public.comercial_semaforo(sub, (r ->> 'preco')::numeric, (r ->> 'piso')::numeric);
      if sem is not null then pior := greatest(pior, array_position(ordem_sem, sem)); end if;
      i_sug := i_sug + (r ->> 'preco')::numeric;
      i_piso := i_piso + (r ->> 'piso')::numeric;
      i_custo := i_custo + (r ->> 'custo')::numeric;
      i_margem := i_margem + (r ->> 'margem')::numeric;
      itens := itens || jsonb_build_object(it ->> 'id', jsonb_build_object(
        'preco', r -> 'preco', 'piso', r -> 'piso', 'subtotal', round(sub, 2), 'semaforo', sem,
        'custo', r -> 'custo', 'margem', r -> 'margem'));
      det := det || (jsonb_build_object('item', it ->> 'id', 'id_preco', p.id_preco) || r);
      if not mensal_modelo then
        d := r -> 'deslocamento';
        dv := dv + coalesce((d ->> 'visitas')::numeric, 0);
        dkm := dkm + coalesce((d ->> 'km')::numeric, 0);
        dh := dh + coalesce((d ->> 'horas_viagem')::numeric, 0);
        dc := dc + coalesce((d ->> 'custo')::numeric, 0);
        dp := dp + coalesce((d ->> 'preco')::numeric, 0);
      end if;
    end loop;
    if not mensal_modelo then
      dv_calc := case when vis_calc > 0 then vis_calc else dv end;
    end if;
  end if;

  return jsonb_build_object(
    'idVersao', v.id_versao,
    'estimado', v.status = 'estimado',
    'calculadoEm', now(),
    'direcionadores', dir,
    'mensal', mensal,
    'itens', itens,
    'sugerido', round(case when mensal_modelo then m_sug else i_sug end, 2),
    'piso', round(case when mensal_modelo then m_piso else i_piso end, 2),
    'sugeridoItens', round(i_sug, 2),
    'pisoItens', round(i_piso, 2),
    'semPreco', sem_preco,
    'erros', erros,
    'semaforo', case when pior > 0 then ordem_sem[pior] end,
    'custo', round(case when mensal_modelo then custo else i_custo end, 2),
    'margem', round(case when mensal_modelo then margem else i_margem end, 2),
    'custoItens', round(i_custo, 2),
    'margemItens', round(i_margem, 2),
    'deslocamento', jsonb_build_object('porMes', mensal_modelo, 'visitas', round(dv, 2), 'visitasCalculadas', round(dv_calc, 2),
                                       'km', round(dkm, 1), 'horasViagem', round(dh, 2), 'custo', round(dc, 2), 'preco', round(dp, 2)),
    -- v419: o que o quadro "Fora do escopo" sugere (hora técnica e visita extra, em preço).
    'foraDoEscopo', public.comercial_fora_do_escopo(v, dir),
    'detalhamento', det);
end $$;

notify pgrst, 'reload schema';
commit;
