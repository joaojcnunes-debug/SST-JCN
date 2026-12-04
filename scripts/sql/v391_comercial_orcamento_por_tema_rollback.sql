-- Rollback da v391 (orçamento por tema, Fase 3). Volte o código para a 0.3.370 antes.
-- Tira o item "Treinamento psicossocial – encontro" (com a composição e as etapas) e a coluna soma_horas_encontro, e volta a
-- conta do item e a do orçamento às da v389/v390 (sem horas do encontro e sem itens no Grupo de empresas). Os orçamentos ficam
-- como estão: os itens com idPreco do encontro perdem o preço sugerido (a v390 ignora item cujo catálogo não existe).
begin;

delete from public.comercial_catalogo_precos where id_preco = 'PRC-ENCONTRO-PSICO'; -- composição e etapas saem em cascata

create or replace function public.comercial_calculo_interno(p_id_preco text, p_id_versao text, p_dir jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v public.comercial_custos_versoes;
  c public.comercial_catalogo_composicao;
  p public.comercial_catalogo_precos;
  e record;
  f public.comercial_custos_funcoes;
  trab numeric := greatest(coalesce((p_dir ->> 'trabalhadores')::numeric, 0), 0);
  setores numeric := greatest(coalesce((p_dir ->> 'setores')::numeric, 0), 0);
  unidades numeric := greatest(coalesce((p_dir ->> 'unidades')::numeric, 0), 0);
  km numeric := greatest(coalesce((p_dir ->> 'km_por_unidade')::numeric, 0), 0);
  fator numeric;
  turmas numeric;
  ch numeric;
  h numeric;
  horas numeric := 0;
  custo numeric := 0;
  divisor numeric;
  preco numeric;
  etapas jsonb := '[]'::jsonb;
begin
  select * into p from public.comercial_catalogo_precos where id_preco = p_id_preco;
  if p.id_preco is null then raise exception 'Item do catálogo não encontrado.'; end if;
  select * into v from public.comercial_custos_versoes where id_versao = p_id_versao;
  if v.id_versao is null then raise exception 'Versão de custos não encontrada.'; end if;
  select * into c from public.comercial_catalogo_composicao where id_preco = p_id_preco;

  fator := case when coalesce(c.aplica_complexidade, true) then
             case lower(coalesce(p_dir ->> 'complexidade', 'media')) when 'baixa' then 1.00 when 'alta' then 1.30 else 1.15 end
           else 1 end;
  turmas := greatest(unidades, ceil(trab / v.tamanho_max_turma));

  for e in select * from public.comercial_catalogo_etapas where id_preco = p_id_preco order by ordem, nome loop
    h := (e.horas_fixas + e.horas_por_trabalhador * trab + e.horas_por_setor * setores + e.horas_por_unidade * unidades
          + e.horas_por_turma * turmas) * fator;
    select * into f from public.comercial_custos_funcoes
     where id_versao = v.id_versao and lower(btrim(nome)) = lower(btrim(e.funcao)) limit 1;
    if f.id_funcao is null then
      raise exception 'A etapa "%" usa a função "%", que não existe na base de custos da marca.', e.nome, e.funcao;
    end if;
    if f.valor_hora_pj > 0 then
      ch := f.valor_hora_pj * (1 + v.overhead_pct);
    elsif f.horas_produtivas_mes > 0 and (f.salario > 0 or f.beneficios > 0) then
      ch := (f.salario * (1 + f.encargos_pct) + f.beneficios) * (1 + v.overhead_pct) / f.horas_produtivas_mes;
    else
      ch := 0;
    end if;
    if ch <= 0 and h > 0 then
      raise exception 'A função "%" está sem custo na base de custos: preencha o salário ou o valor/hora PJ.', f.nome;
    end if;
    horas := horas + h;
    custo := custo + h * ch;
    etapas := etapas || jsonb_build_object('nome', e.nome, 'funcao', f.nome, 'horas', round(h, 3), 'custo_hora', round(ch, 2), 'custo', round(h * ch, 2));
  end loop;

  custo := custo + unidades * km * v.custo_km
                 + coalesce(c.custo_direto_fixo, 0) + coalesce(c.custo_direto_por_trabalhador, 0) * trab
                 + case when coalesce(c.usa_material, false) then trab * v.material_por_participante else 0 end;
  divisor := 1 - v.impostos_pct - v.comissao_pct - v.margem_pct;
  if divisor <= 0.2 then
    raise exception 'Impostos + comissão + margem passam de 80%% na base de custos: o preço não fecha.';
  end if;
  preco := custo / divisor;
  return jsonb_build_object(
    'modo', 'calculado', 'id_versao', v.id_versao, 'estimado', v.status = 'estimado', 'periodicidade', p.periodicidade_meses,
    'horas', round(horas, 3), 'custo', round(custo, 2), 'preco', round(preco, 2),
    'piso', round(preco * (1 - v.desconto_max_pct), 2), 'impostos', round(preco * v.impostos_pct, 2),
    'comissao', round(preco * v.comissao_pct, 2), 'margem', round(preco * v.margem_pct, 2), 'etapas', etapas);
end $$;
revoke all on function public.comercial_calculo_interno(text, text, jsonb) from public, anon, authenticated;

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
    'idVersao', v.id_versao, 'estimado', v.status = 'estimado', 'calculadoEm', now(), 'direcionadores', dir,
    'mensal', mensal, 'itens', itens, 'sugerido', round(m_sug, 2), 'piso', round(m_piso, 2),
    'semPreco', sem_preco, 'erros', erros, 'semaforo', case when pior > 0 then ordem_sem[pior] end,
    'custo', round(custo, 2), 'margem', round(margem, 2), 'detalhamento', det);
end $$;
revoke all on function public.comercial_precificar_interno(text, text, jsonb) from public, anon, authenticated;

create or replace function public.comercial_precificacao_publica(r jsonb)
returns jsonb language sql immutable set search_path = public as $$
  select case when r is null then null
              when r ? 'erro' then jsonb_build_object('erro', r -> 'erro', 'calculadoEm', r -> 'calculadoEm')
              else (r - 'custo' - 'margem' - 'detalhamento')
                   || jsonb_build_object('mensal', case when jsonb_typeof(r -> 'mensal') = 'object' then (r -> 'mensal') - 'custo' - 'margem' else 'null'::jsonb end)
                   || jsonb_build_object('itens', coalesce((select jsonb_object_agg(k, val - 'custo' - 'margem') from jsonb_each(coalesce(r -> 'itens', '{}'::jsonb)) e (k, val)), '{}'::jsonb))
         end
$$;

alter table public.comercial_catalogo_etapas drop column if exists soma_horas_encontro;

notify pgrst, 'reload schema';
commit;
