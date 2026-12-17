-- v418 (0.3.409) — Comercial › Orçamentos: deslocamento de verdade (precificação, Etapa 1 do plano de melhoria do orçamento).
--
-- Antes: cada item calculado somava "unidades × km × R$/km" (uma ida por unidade, sem o tempo de viagem, o R$/km digitado solto
-- e a mesma distância para todas as unidades).
-- Agora:
--   1) Base de custos (comercial_custos_versoes): o R$/km sai do carro (preço do litro ÷ consumo + manutenção/desgaste por km),
--      a velocidade média (o tempo de viagem vira horas de quem vai), extras por visita (alimentação, estacionamento) e a diária
--      (hospedagem + alimentação) acima de X km ida e volta. custo_km passa a ter 4 casas.
--   2) Ficha do serviço (comercial_catalogo_composicao): visitas fixas, por unidade e por turma, e quem vai (a função; vazio = a
--      função da 1ª etapa). Padrão: 1 visita por unidade, como era.
--   3) Orçamento (dados.direcionadores): `locais` = as unidades com nome, km ida e volta e pedágio ida e volta (cada uma com a sua
--      distância) e `visitas_total` = as visitas do orçamento quando a equipe junta serviços na mesma ida (Treinamentos, Avulso e a
--      seção de treinamentos do Grupo): o deslocamento dos itens é ajustado na proporção (visitas_total ÷ visitas calculadas).
--   4) comercial_calculo_interno: custo += deslocamento, que é
--        visitas por unidade × Σ ida(unidade) + (visitas fixas + visitas por turma × turmas) × média das idas
--        ida(u) = km × R$/km + pedágio + extras por visita + diária (se km > limite) + km ÷ velocidade × custo da hora de quem vai
--      e devolve `deslocamento` {visitas, km, horas_viagem, custo}. comercial_precificar_interno devolve o resumo `deslocamento`
--      (a vendedora vê visitas, km e horas; o custo só o gestor).
--
-- A conta é a mesma de lib/precificacao/calcular.ts (calcular.test.ts). REAPLICAR: idempotente.
-- Rollback: scripts/sql/v418_comercial_deslocamento_rollback.sql.

-- ── 1) Base de custos ──────────────────────────────────────────────────────────────────────────────────────────────────────
alter table public.comercial_custos_versoes alter column custo_km type numeric(12, 4);
alter table public.comercial_custos_versoes add column if not exists km_preco_litro numeric(12, 2) not null default 0 check (km_preco_litro >= 0);
alter table public.comercial_custos_versoes add column if not exists km_consumo numeric(12, 2) not null default 0 check (km_consumo >= 0);
alter table public.comercial_custos_versoes add column if not exists km_manutencao numeric(12, 4) not null default 0 check (km_manutencao >= 0);
alter table public.comercial_custos_versoes add column if not exists velocidade_media_kmh numeric(12, 2) not null default 60 check (velocidade_media_kmh >= 0);
alter table public.comercial_custos_versoes add column if not exists extra_por_visita numeric(12, 2) not null default 0 check (extra_por_visita >= 0);
alter table public.comercial_custos_versoes add column if not exists diaria_acima_km numeric(12, 2) not null default 0 check (diaria_acima_km >= 0);
alter table public.comercial_custos_versoes add column if not exists valor_diaria numeric(12, 2) not null default 0 check (valor_diaria >= 0);

comment on column public.comercial_custos_versoes.km_preco_litro is 'v418: preço do litro do combustível (R$). Com o consumo, o banco calcula o custo_km.';
comment on column public.comercial_custos_versoes.km_consumo is 'v418: consumo do carro (km por litro). 0 = custo_km digitado direto.';
comment on column public.comercial_custos_versoes.km_manutencao is 'v418: manutenção, pneus, desgaste e depreciação por km (R$).';
comment on column public.comercial_custos_versoes.velocidade_media_kmh is 'v418: velocidade média da viagem; o tempo de viagem vira horas de quem vai. 0 = não cobra o tempo.';
comment on column public.comercial_custos_versoes.extra_por_visita is 'v418: extras de cada visita (alimentação, estacionamento) em R$.';
comment on column public.comercial_custos_versoes.diaria_acima_km is 'v418: acima desta distância (km ida e volta) cada visita soma a diária. 0 = sem diária.';
comment on column public.comercial_custos_versoes.valor_diaria is 'v418: valor da diária (hospedagem + alimentação) em R$.';

-- O R$/km sai do carro quando há consumo: preço do litro ÷ consumo + manutenção.
create or replace function public.comercial_custos_versoes_km()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.km_consumo > 0 then
    new.custo_km := round(new.km_preco_litro / new.km_consumo + new.km_manutencao, 4);
  end if;
  return new;
end $$;
drop trigger if exists trg_comercial_custos_versoes_km on public.comercial_custos_versoes;
create trigger trg_comercial_custos_versoes_km before insert or update on public.comercial_custos_versoes
  for each row execute function public.comercial_custos_versoes_km();

-- "Criar versão nova" copia também os campos novos.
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
         km_preco_litro, km_consumo, km_manutencao, velocidade_media_kmh, extra_por_visita, diaria_acima_km, valor_diaria, criado_por)
  values (v.marca, current_date, v.status, coalesce(nullif(btrim(p_observacao), ''), 'Cópia da versão de ' || to_char(v.vigente_desde, 'DD/MM/YYYY')),
          true, v.impostos_pct, v.comissao_pct, v.margem_pct, v.desconto_max_pct, v.overhead_pct, v.custo_km,
          v.material_por_participante, v.tamanho_max_turma,
          v.km_preco_litro, v.km_consumo, v.km_manutencao, v.velocidade_media_kmh, v.extra_por_visita, v.diaria_acima_km, v.valor_diaria,
          auth.jwt() ->> 'email')
  returning id_versao into v_novo;
  insert into public.comercial_custos_funcoes (id_versao, nome, salario, encargos_pct, beneficios, horas_produtivas_mes, valor_hora_pj, ordem)
  select v_novo, nome, salario, encargos_pct, beneficios, horas_produtivas_mes, valor_hora_pj, ordem
    from public.comercial_custos_funcoes where id_versao = v.id_versao;
  return v_novo;
end $$;
grant execute on function public.comercial_nova_versao_custos(text, text) to authenticated;

-- ── 2) Ficha do serviço: as visitas ────────────────────────────────────────────────────────────────────────────────────────
alter table public.comercial_catalogo_composicao add column if not exists visitas_fixas numeric(12, 2) not null default 0 check (visitas_fixas >= 0);
alter table public.comercial_catalogo_composicao add column if not exists visitas_por_unidade numeric(12, 2) not null default 1 check (visitas_por_unidade >= 0);
alter table public.comercial_catalogo_composicao add column if not exists visitas_por_turma numeric(12, 2) not null default 0 check (visitas_por_turma >= 0);
alter table public.comercial_catalogo_composicao add column if not exists funcao_visita text;

comment on column public.comercial_catalogo_composicao.visitas_fixas is 'v418: visitas ao cliente que não dependem do tamanho (ex.: reunião de entrega).';
comment on column public.comercial_catalogo_composicao.visitas_por_unidade is 'v418: visitas em cada unidade/obra (padrão 1, como era).';
comment on column public.comercial_catalogo_composicao.visitas_por_turma is 'v418: visitas por turma (treinamentos, encontros).';
comment on column public.comercial_catalogo_composicao.funcao_visita is 'v418: quem vai (nome da função da base de custos); vazio = a função da 1ª etapa. O tempo de viagem usa o custo da hora dela.';

-- A etapa "Deslocamento" das fichas (horas fixas por unidade) vira o tempo de viagem automático: a função dela passa a ser
-- "quem vai" e a etapa sai (senão a viagem seria cobrada duas vezes). Só as etapas com o nome "Deslocamento"/"Viagem".
insert into public.comercial_catalogo_composicao (id_preco, funcao_visita)
select distinct on (e.id_preco) e.id_preco, e.funcao
  from public.comercial_catalogo_etapas e
 where lower(btrim(e.nome)) in ('deslocamento', 'viagem', 'tempo de viagem')
 order by e.id_preco, e.ordem
on conflict (id_preco) do update set funcao_visita = coalesce(public.comercial_catalogo_composicao.funcao_visita, excluded.funcao_visita);
delete from public.comercial_catalogo_etapas where lower(btrim(nome)) in ('deslocamento', 'viagem', 'tempo de viagem');

-- ── 3) A conta do item ─────────────────────────────────────────────────────────────────────────────────────────────────────
create or replace function public.comercial_calculo_interno(p_id_preco text, p_id_versao text, p_dir jsonb)
returns jsonb language plpgsql stable security definer set search_path = public as $$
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
  -- 0.3.371: a duração do encontro (padrão 2 h, igual a HORAS_ENCONTRO_PADRAO do TS).
  encontro numeric := greatest(coalesce(public.comercial_num(p_dir ->> 'horas_encontro'), 2), 0);
  -- v418: o ajuste das visitas do orçamento (visitas_total ÷ visitas calculadas), posto por comercial_precificar_interno.
  fator_vis numeric := greatest(coalesce(public.comercial_num(p_dir ->> 'fator_visitas'), 1), 0);
  fator numeric;
  turmas numeric;
  ch numeric;
  h numeric;
  horas numeric := 0;
  custo numeric := 0;
  divisor numeric;
  preco numeric;
  etapas jsonb := '[]'::jsonb;
  -- v418: deslocamento
  funcao_vis text;
  fv public.comercial_custos_funcoes;
  ch_vis numeric := 0;
  locais jsonb;
  l jsonb;
  n_locais numeric := 0;
  l_km numeric;
  ida numeric;
  soma_ida numeric := 0;
  soma_km numeric := 0;
  soma_h numeric := 0;
  vpu numeric;
  outras numeric;
  vis numeric;
  desloc numeric := 0;
  km_vis numeric := 0;
  h_vis numeric := 0;
begin
  if p_dir ->> 'horas_encontro' is null then encontro := 2; end if;
  if p_dir ->> 'fator_visitas' is null then fator_vis := 1; end if;
  select * into p from public.comercial_catalogo_precos where id_preco = p_id_preco;
  if p.id_preco is null then raise exception 'Item do catálogo não encontrado.'; end if;
  select * into v from public.comercial_custos_versoes where id_versao = p_id_versao;
  if v.id_versao is null then raise exception 'Versão de custos não encontrada.'; end if;
  select * into c from public.comercial_catalogo_composicao where id_preco = p_id_preco;

  -- v418: as unidades com a distância de cada uma; sem a lista, "unidades" iguais com o km por unidade (como era).
  locais := case when jsonb_typeof(p_dir -> 'locais') = 'array' and jsonb_array_length(p_dir -> 'locais') > 0 then p_dir -> 'locais' end;
  if locais is not null then
    unidades := jsonb_array_length(locais);
  end if;

  fator := case when coalesce(c.aplica_complexidade, true) then
             case lower(coalesce(p_dir ->> 'complexidade', 'media')) when 'baixa' then 1.00 when 'alta' then 1.30 else 1.15 end
           else 1 end;
  turmas := greatest(unidades, ceil(trab / v.tamanho_max_turma));

  for e in select * from public.comercial_catalogo_etapas where id_preco = p_id_preco order by ordem, nome loop
    if funcao_vis is null then funcao_vis := e.funcao; end if;
    h := (e.horas_fixas + e.horas_por_trabalhador * trab + e.horas_por_setor * setores + e.horas_por_unidade * unidades
          + (e.horas_por_turma + case when e.soma_horas_encontro then encontro else 0 end) * turmas) * fator;
    select * into f from public.comercial_custos_funcoes
     where id_versao = v.id_versao and lower(btrim(nome)) = lower(btrim(e.funcao)) limit 1;
    if f.id_funcao is null then
      raise exception 'A etapa "%" usa a função "%", que não existe na base de custos da marca.', e.nome, e.funcao;
    end if;
    if f.valor_hora_pj > 0 then
      ch := f.valor_hora_pj * (1 + v.overhead_pct);
    elsif f.horas_produtivas_mes > 0 and (f.salario > 0 or f.beneficios > 0) then
      ch := (f.salario * (1 + f.encargos_pct) + f.beneficios) * (1 + v.overhead_pct) / f.horas_produtivas_mes; -- multiplica antes de dividir (igual ao TS)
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

  -- v418: o deslocamento.
  funcao_vis := coalesce(nullif(btrim(c.funcao_visita), ''), funcao_vis);
  if funcao_vis is not null and v.velocidade_media_kmh > 0 then
    select * into fv from public.comercial_custos_funcoes
     where id_versao = v.id_versao and lower(btrim(nome)) = lower(btrim(funcao_vis)) limit 1;
    if fv.id_funcao is null then
      raise exception 'Quem vai às visitas é "%", que não existe na base de custos da marca.', funcao_vis;
    end if;
    if fv.valor_hora_pj > 0 then
      ch_vis := fv.valor_hora_pj * (1 + v.overhead_pct);
    elsif fv.horas_produtivas_mes > 0 and (fv.salario > 0 or fv.beneficios > 0) then
      ch_vis := (fv.salario * (1 + fv.encargos_pct) + fv.beneficios) * (1 + v.overhead_pct) / fv.horas_produtivas_mes;
    else
      ch_vis := 0;
    end if;
  end if;

  if locais is not null then
    for l in select * from jsonb_array_elements(locais) loop
      l_km := greatest(coalesce(public.comercial_num(l ->> 'km'), 0), 0);
      ida := l_km * v.custo_km + greatest(coalesce(public.comercial_num(l ->> 'pedagio'), 0), 0) + v.extra_por_visita
             + case when v.diaria_acima_km > 0 and l_km > v.diaria_acima_km then v.valor_diaria else 0 end
             + case when v.velocidade_media_kmh > 0 then l_km / v.velocidade_media_kmh * ch_vis else 0 end;
      soma_ida := soma_ida + ida;
      soma_km := soma_km + l_km;
      soma_h := soma_h + case when v.velocidade_media_kmh > 0 then l_km / v.velocidade_media_kmh else 0 end;
    end loop;
    n_locais := jsonb_array_length(locais);
  elsif unidades > 0 then
    ida := km * v.custo_km + v.extra_por_visita
           + case when v.diaria_acima_km > 0 and km > v.diaria_acima_km then v.valor_diaria else 0 end
           + case when v.velocidade_media_kmh > 0 then km / v.velocidade_media_kmh * ch_vis else 0 end;
    soma_ida := unidades * ida;
    soma_km := unidades * km;
    soma_h := unidades * case when v.velocidade_media_kmh > 0 then km / v.velocidade_media_kmh else 0 end;
    n_locais := unidades;
  end if;

  if n_locais > 0 then
    vpu := coalesce(c.visitas_por_unidade, 1);
    outras := coalesce(c.visitas_fixas, 0) + coalesce(c.visitas_por_turma, 0) * turmas;
    vis := (vpu * n_locais + outras) * fator_vis;
    desloc := (vpu * soma_ida + outras * soma_ida / n_locais) * fator_vis;
    km_vis := (vpu * soma_km + outras * soma_km / n_locais) * fator_vis;
    h_vis := (vpu * soma_h + outras * soma_h / n_locais) * fator_vis;
  else
    vis := 0;
  end if;

  custo := custo + desloc
                 + coalesce(c.custo_direto_fixo, 0) + coalesce(c.custo_direto_por_trabalhador, 0) * trab
                 + case when coalesce(c.usa_material, false) then trab * v.material_por_participante else 0 end;
  divisor := 1 - v.impostos_pct - v.comissao_pct - v.margem_pct;
  if divisor <= 0.2 then
    raise exception 'Impostos + comissão + margem passam de 80%% na base de custos: o preço não fecha.';
  end if;
  preco := custo / divisor;
  return jsonb_build_object(
    'modo', 'calculado',
    'id_versao', v.id_versao,
    'estimado', v.status = 'estimado',
    'periodicidade', p.periodicidade_meses,
    'horas', round(horas, 3),
    'custo', round(custo, 2),
    'preco', round(preco, 2),
    'piso', round(preco * (1 - v.desconto_max_pct), 2),
    'impostos', round(preco * v.impostos_pct, 2),
    'comissao', round(preco * v.comissao_pct, 2),
    'margem', round(preco * v.margem_pct, 2),
    'etapas', etapas,
    'deslocamento', jsonb_build_object('visitas', round(vis, 2), 'km', round(km_vis, 1), 'horas_viagem', round(h_vis, 2),
                                       'custo', round(desloc, 2), 'preco', round(desloc / divisor, 2))
  );
end $$;
revoke all on function public.comercial_calculo_interno(text, text, jsonb) from public, anon, authenticated;

-- ── 4) A conta do orçamento ────────────────────────────────────────────────────────────────────────────────────────────────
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
  -- v418: o deslocamento
  vis_total numeric;
  vis_calc numeric := 0;
  fator_vis numeric := 1;
  d jsonb;
  dv numeric := 0; dkm numeric := 0; dh numeric := 0; dc numeric := 0; dp numeric := 0;
  dv_calc numeric := 0;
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
        -- v418: no mensal, o deslocamento por mês dos serviços periódicos.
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
  end if;

  -- Os itens: Treinamentos e Avulso e, desde a 0.3.371, a seção de treinamentos do Grupo de empresas.
  if p_modelo in ('treinamentos', 'avulso', 'grupo') then
    -- v418: com "visitas no orçamento", o deslocamento dos itens é ajustado na proporção das visitas calculadas.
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
    -- Mensais: o sugerido do mês (os itens do grupo ficam em 'itens' e no total dos itens). Treinamentos e Avulso: a soma dos itens.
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
    -- v418: o resumo do deslocamento (no mensal, por mês dos serviços periódicos; nos itens, o total). O custo só o gestor vê.
    'deslocamento', jsonb_build_object('porMes', mensal_modelo, 'visitas', round(dv, 2), 'visitasCalculadas', round(dv_calc, 2),
                                       'km', round(dkm, 1), 'horasViagem', round(dh, 2), 'custo', round(dc, 2), 'preco', round(dp, 2)),
    'detalhamento', det);
end $$;
revoke all on function public.comercial_precificar_interno(text, text, jsonb) from public, anon, authenticated;

-- O que a vendedora vê: tira também o custo do deslocamento.
create or replace function public.comercial_precificacao_publica(r jsonb)
returns jsonb language sql immutable set search_path = public as $$
  select case when r is null then null
              when r ? 'erro' then jsonb_build_object('erro', r -> 'erro', 'calculadoEm', r -> 'calculadoEm')
              else (r - 'custo' - 'margem' - 'custoItens' - 'margemItens' - 'detalhamento')
                   || jsonb_build_object('mensal', case when jsonb_typeof(r -> 'mensal') = 'object' then (r -> 'mensal') - 'custo' - 'margem' else 'null'::jsonb end)
                   || jsonb_build_object('itens', coalesce((select jsonb_object_agg(k, val - 'custo' - 'margem') from jsonb_each(coalesce(r -> 'itens', '{}'::jsonb)) e (k, val)), '{}'::jsonb))
                   || case when jsonb_typeof(r -> 'deslocamento') = 'object' then jsonb_build_object('deslocamento', (r -> 'deslocamento') - 'custo') else '{}'::jsonb end
         end
$$;
