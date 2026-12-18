-- v424 (0.3.416) — Comercial › Orçamentos: laboratórios, análises e as amostras do item do orçamento
-- (Etapa 4b do plano de melhoria do orçamento: equipamentos e laboratórios).
--
-- POR QUÊ: as avaliações quantitativas (agentes químicos, poeiras…) mandam amostras para laboratório; o custo da análise, do
-- meio de coleta e da bomba no dia da coleta não entrava no preço.
--
-- O QUE MUDA:
--   1) comercial_laboratorios: os laboratórios (nome, cidade, UF, contato, observação, ativo). Só o gestor de preços.
--   2) comercial_lab_analises: as análises de cada laboratório — agente, método, meio de coleta, custo da análise, custo do
--      meio, prazo do resultado (dias) e o equipamento de coleta (comercial_equipamentos, v423). Só o gestor (é custo).
--   3) comercial_analises_lista(): a lista para o orçamento (todo o Comercial), SEM custos: análise, laboratório, prazo.
--   4) comercial_catalogo_precos.usa_laboratorio: o serviço pede "Agentes a avaliar" no item do orçamento.
--   5) comercial_calculo_interno (da v423): quando o direcionador traz "amostras" [{idAnalise, nome, amostras}], soma por
--      análise amostras × (análise + meio) + amostras × 1 dia do equipamento de coleta; devolve "laboratorio",
--      "custo_laboratorio" e "preco_laboratorio" SÓ quando há amostras.
--   6) comercial_precificar_interno (da v422): o item do orçamento com "amostras" passa as amostras para o cálculo.
--   Sem amostras, os resultados são exatamente os de antes.
--
-- REAPLICAR: idempotente. Rollback: scripts/sql/v424_comercial_laboratorios_rollback.sql.

begin;

-- ── 1) Laboratórios ──────────────────────────────────────────────────────────────────────────────────────────────────────
create table if not exists public.comercial_laboratorios (
  id_laboratorio text primary key default ('LAB-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8))),
  nome           text not null check (length(btrim(nome)) > 0),
  cidade         text,
  uf             text check (uf is null or uf ~ '^[A-Z]{2}$'),
  contato        text,
  observacao     text,
  ativo          boolean not null default true,
  criado_por     text,
  criado_em      timestamptz not null default now(),
  atualizado_em  timestamptz not null default now(),
  atualizado_por text
);
create unique index if not exists ux_comercial_laboratorios_nome on public.comercial_laboratorios (lower(btrim(nome)));
comment on table public.comercial_laboratorios is 'v424: laboratórios das análises das avaliações quantitativas.';

alter table public.comercial_laboratorios enable row level security;
grant select, insert, update, delete on public.comercial_laboratorios to authenticated;
drop policy if exists laboratorios_gestor on public.comercial_laboratorios;
create policy laboratorios_gestor on public.comercial_laboratorios for all to authenticated
  using (public.comercial_eh_gestor_precos()) with check (public.comercial_eh_gestor_precos());

drop trigger if exists trg_comercial_laboratorios_atualizado on public.comercial_laboratorios;
create trigger trg_comercial_laboratorios_atualizado before update on public.comercial_laboratorios
  for each row execute function public.comercial_orcamentos_atualizado_trg();

-- ── 2) Análises ──────────────────────────────────────────────────────────────────────────────────────────────────────────
create table if not exists public.comercial_lab_analises (
  id_analise     text primary key default ('ANL-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8))),
  id_laboratorio text not null references public.comercial_laboratorios (id_laboratorio) on delete cascade,
  agente         text not null check (length(btrim(agente)) > 0),
  metodo         text,
  meio_coleta    text,
  custo_analise  numeric(12, 2) not null default 0 check (custo_analise >= 0),
  custo_meio     numeric(12, 2) not null default 0 check (custo_meio >= 0),
  prazo_dias     integer check (prazo_dias is null or prazo_dias >= 0),
  id_equipamento text references public.comercial_equipamentos (id_equipamento) on delete set null,
  ativo          boolean not null default true,
  atualizado_em  timestamptz not null default now(),
  atualizado_por text
);
create unique index if not exists ux_comercial_lab_analises on public.comercial_lab_analises
  (id_laboratorio, lower(btrim(agente)), lower(btrim(coalesce(metodo, ''))));
comment on table public.comercial_lab_analises is 'v424: análise de um agente num laboratório: custo da análise e do meio de coleta, prazo e o equipamento de coleta (1 dia por amostra).';

alter table public.comercial_lab_analises enable row level security;
grant select, insert, update, delete on public.comercial_lab_analises to authenticated;
drop policy if exists lab_analises_gestor on public.comercial_lab_analises;
create policy lab_analises_gestor on public.comercial_lab_analises for all to authenticated
  using (public.comercial_eh_gestor_precos()) with check (public.comercial_eh_gestor_precos());

drop trigger if exists trg_comercial_lab_analises_atualizado on public.comercial_lab_analises;
create trigger trg_comercial_lab_analises_atualizado before update on public.comercial_lab_analises
  for each row execute function public.comercial_orcamentos_atualizado_trg();

-- ── 3) A lista para o orçamento (sem custos) ─────────────────────────────────────────────────────────────────────────────
create or replace function public.comercial_analises_lista()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.comercial_pode_usar() then raise exception 'Sem acesso ao Comercial.'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('idAnalise', a.id_analise, 'agente', a.agente, 'metodo', a.metodo, 'meioColeta', a.meio_coleta,
                                        'prazoDias', a.prazo_dias, 'laboratorio', l.nome)
                     order by lower(a.agente), lower(coalesce(a.metodo, '')), lower(l.nome))
      from public.comercial_lab_analises a
      join public.comercial_laboratorios l on l.id_laboratorio = a.id_laboratorio
     where a.ativo and l.ativo), '[]'::jsonb);
end $$;
revoke all on function public.comercial_analises_lista() from public, anon;
grant execute on function public.comercial_analises_lista() to authenticated;

-- ── 4) O serviço pede as amostras no orçamento ───────────────────────────────────────────────────────────────────────────
alter table public.comercial_catalogo_precos add column if not exists usa_laboratorio boolean not null default false;
comment on column public.comercial_catalogo_precos.usa_laboratorio is 'v424: o item do orçamento deste serviço pede os agentes a avaliar e as amostras de laboratório.';

-- ── 5) O cálculo do serviço com as amostras ──────────────────────────────────────────────────────────────────────────────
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
  q numeric;
  h numeric;
  horas numeric := 0;
  custo numeric := 0;
  divisor numeric;
  preco numeric;
  etapas jsonb := '[]'::jsonb;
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
  -- v423: os equipamentos do serviço
  eq record;
  dias_eq numeric;
  custo_eq numeric := 0;
  equipamentos jsonb := '[]'::jsonb;
  -- v424: as análises de laboratório do item (amostras)
  am jsonb;
  n_am numeric;
  an record;
  cd_col numeric;
  custo_lab numeric := 0;
  lab jsonb := '[]'::jsonb;
begin
  if p_dir ->> 'horas_encontro' is null then encontro := 2; end if;
  if p_dir ->> 'fator_visitas' is null then fator_vis := 1; end if;
  select * into p from public.comercial_catalogo_precos where id_preco = p_id_preco;
  if p.id_preco is null then raise exception 'Item do catálogo não encontrado.'; end if;
  select * into v from public.comercial_custos_versoes where id_versao = p_id_versao;
  if v.id_versao is null then raise exception 'Versão de custos não encontrada.'; end if;
  select * into c from public.comercial_catalogo_composicao where id_preco = p_id_preco;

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
    q := e.horas_fixas + e.horas_por_trabalhador * trab + e.horas_por_setor * setores + e.horas_por_unidade * unidades
         + (e.horas_por_turma + case when e.soma_horas_encontro then encontro else 0 end) * turmas;
    select * into f from public.comercial_custos_funcoes
     where id_versao = v.id_versao and lower(btrim(nome)) = lower(btrim(e.funcao)) limit 1;
    if f.id_funcao is null then
      raise exception 'A etapa "%" usa a função "%", que não existe na base de custos da marca.', e.nome, e.funcao;
    end if;
    if f.forma = 'producao' then
      -- v419: por produção — a conta é a quantidade de atendimentos (sem a complexidade), fora das horas.
      if f.valor_por_producao <= 0 and q > 0 then
        raise exception 'A função "%" é paga por produção e está sem o valor por % na base de custos.', f.nome, coalesce(nullif(btrim(f.unidade_producao), ''), 'atendimento');
      end if;
      ch := f.valor_por_producao * (1 + v.overhead_pct);
      custo := custo + q * ch;
      etapas := etapas || jsonb_build_object('nome', e.nome, 'funcao', f.nome, 'horas', 0, 'custo_hora', round(ch, 2), 'custo', round(q * ch, 2),
                                             'producao', round(q, 2), 'unidade', coalesce(nullif(btrim(f.unidade_producao), ''), 'atendimento'));
      continue;
    end if;
    h := q * fator;
    ch := public.comercial_custo_hora_funcao(f, v.overhead_pct);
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
    ch_vis := public.comercial_custo_hora_funcao(fv, v.overhead_pct);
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

  -- v423: equipamentos — dias = fixos + por setor × setores + por unidade × unidades (sem a complexidade); custo do dia do cadastro.
  for eq in select ce.dias_fixos, ce.dias_por_setor, ce.dias_por_unidade, eqp.nome, public.comercial_custo_dia_equipamento(eqp) as custo_dia
              from public.comercial_catalogo_equipamentos ce
              join public.comercial_equipamentos eqp on eqp.id_equipamento = ce.id_equipamento
             where ce.id_preco = p_id_preco order by ce.ordem, eqp.nome loop
    dias_eq := eq.dias_fixos + eq.dias_por_setor * setores + eq.dias_por_unidade * unidades;
    if eq.custo_dia <= 0 and dias_eq > 0 then
      raise exception 'O equipamento "%" está sem custo: preencha a compra, a vida útil e os dias de uso por ano (ou a diária, se for alugado).', eq.nome;
    end if;
    custo_eq := custo_eq + dias_eq * eq.custo_dia;
    equipamentos := equipamentos || jsonb_build_object('nome', eq.nome, 'dias', round(dias_eq, 2), 'custo_dia', round(eq.custo_dia, 2), 'custo', round(dias_eq * eq.custo_dia, 2));
  end loop;

  -- v424: as análises de laboratório (só quando o item do orçamento manda "amostras"): por análise, amostras × (análise +
  -- meio de coleta) + amostras × 1 dia do equipamento de coleta (1 amostra = 1 jornada de coleta).
  if jsonb_typeof(p_dir -> 'amostras') = 'array' then
    for am in select * from jsonb_array_elements(p_dir -> 'amostras') loop
      n_am := greatest(coalesce(public.comercial_num(am ->> 'amostras'), 0), 0);
      continue when n_am = 0;
      select an_a.agente, an_a.metodo, an_a.custo_analise, an_a.custo_meio, an_l.nome as laboratorio, an_q.nome as equipamento,
             case when an_q.id_equipamento is null then 0 else public.comercial_custo_dia_equipamento(an_q) end as custo_dia
        into an
        from public.comercial_lab_analises an_a
        join public.comercial_laboratorios an_l on an_l.id_laboratorio = an_a.id_laboratorio
        left join public.comercial_equipamentos an_q on an_q.id_equipamento = an_a.id_equipamento
       where an_a.id_analise = am ->> 'idAnalise';
      if not found then
        raise exception 'A análise "%" não está mais cadastrada em Laboratórios e análises.', coalesce(nullif(btrim(am ->> 'nome'), ''), am ->> 'idAnalise');
      end if;
      if an.equipamento is not null and an.custo_dia <= 0 then
        raise exception 'O equipamento "%" está sem custo: preencha a compra, a vida útil e os dias de uso por ano (ou a diária, se for alugado).', an.equipamento;
      end if;
      cd_col := n_am * an.custo_dia;
      custo_lab := custo_lab + n_am * (an.custo_analise + an.custo_meio) + cd_col;
      lab := lab || jsonb_build_object('nome', an.agente || coalesce(' (' || nullif(btrim(an.metodo), '') || ')', ''), 'laboratorio', an.laboratorio,
                                       'amostras', round(n_am, 2), 'custo_amostra', round(an.custo_analise + an.custo_meio, 2),
                                       'equipamento', an.equipamento, 'custo_coleta', round(cd_col, 2),
                                       'custo', round(n_am * (an.custo_analise + an.custo_meio) + cd_col, 2));
    end loop;
  end if;

  custo := custo + desloc + custo_eq + custo_lab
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
  ) || case when jsonb_array_length(equipamentos) > 0
            then jsonb_build_object('equipamentos', equipamentos, 'custo_equipamentos', round(custo_eq, 2), 'preco_equipamentos', round(custo_eq / divisor, 2))
            else '{}'::jsonb end
    || case when jsonb_array_length(lab) > 0
            then jsonb_build_object('laboratorio', lab, 'custo_laboratorio', round(custo_lab, 2), 'preco_laboratorio', round(custo_lab / divisor, 2))
            else '{}'::jsonb end;
end $$;
revoke all on function public.comercial_calculo_interno(text, text, jsonb) from public, anon, authenticated;

-- ── 6) O preço do orçamento passa as amostras de cada item ───────────────────────────────────────────────────────────────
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
revoke all on function public.comercial_precificar_interno(text, text, jsonb) from public, anon, authenticated;

notify pgrst, 'reload schema';
commit;
