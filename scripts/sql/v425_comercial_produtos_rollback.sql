-- Rollback da v425 (0.3.417): volta comercial_precificar_interno da v424 e comercial_nova_versao_custos da v421; apaga a
-- lista, as colunas de produtos da base de custos e o cadastro de produtos. ATENÇÃO: apaga os produtos cadastrados.
begin;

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
         hora_tecnica_funcao, horas_visita_extra, margem_exames_pct, criado_por)
  values (v.marca, current_date, v.status, coalesce(nullif(btrim(p_observacao), ''), 'Cópia da versão de ' || to_char(v.vigente_desde, 'DD/MM/YYYY')),
          true, v.impostos_pct, v.comissao_pct, v.margem_pct, v.desconto_max_pct, v.overhead_pct, v.custo_km,
          v.material_por_participante, v.tamanho_max_turma,
          v.km_preco_litro, v.km_consumo, v.km_manutencao, v.velocidade_media_kmh, v.extra_por_visita, v.diaria_acima_km, v.valor_diaria,
          v.hora_tecnica_funcao, v.horas_visita_extra, v.margem_exames_pct, auth.jwt() ->> 'email')
  returning id_versao into v_novo;
  insert into public.comercial_custos_funcoes (id_versao, nome, salario, encargos_pct, beneficios, horas_produtivas_mes, valor_hora_pj, ordem,
         forma, valor_por_producao, unidade_producao)
  select v_novo, nome, salario, encargos_pct, beneficios, horas_produtivas_mes, valor_hora_pj, ordem, forma, valor_por_producao, unidade_producao
    from public.comercial_custos_funcoes where id_versao = v.id_versao;
  return v_novo;
end $$;

drop function if exists public.comercial_produtos_lista(text);
alter table public.comercial_custos_versoes drop column if exists impostos_produtos_pct;
alter table public.comercial_custos_versoes drop column if exists margem_produtos_pct;
drop table if exists public.comercial_produtos;

notify pgrst, 'reload schema';
commit;
