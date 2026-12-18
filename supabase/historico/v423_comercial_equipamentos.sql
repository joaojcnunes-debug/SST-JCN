-- v423 (0.3.414) — Comercial › Orçamentos: equipamentos de medição no custo dos serviços
-- (Etapa 4a do plano de melhoria do orçamento: equipamentos e laboratórios).
--
-- POR QUÊ: os serviços de avaliação ambiental usam dosímetro, decibelímetro, bomba de amostragem, IBUTG, luxímetro… e esse
-- custo (compra, calibração, manutenção ou locação) não entrava no preço; quem quisesse cobrar digitava no "custo direto".
--
-- O QUE MUDA:
--   1) comercial_equipamentos: o cadastro dos equipamentos — próprio (valor de compra, vida útil em anos, calibração e
--      manutenção por ano, dias de uso por ano) ou alugado (diária de locação). Só o gestor de preços lê e grava (é custo).
--   2) comercial_custo_dia_equipamento(e): o custo de 1 dia de uso —
--        próprio:  (compra ÷ vida útil + calibração por ano + manutenção por ano) ÷ dias de uso por ano
--        alugado:  a diária de locação
--   3) comercial_catalogo_equipamentos: na ficha de composição do serviço, os equipamentos e os dias de uso (fixos, por
--      setor/GHE e por unidade/obra). Só o gestor.
--   4) comercial_calculo_interno (da v419): soma dias × custo do dia no custo do serviço (sem a complexidade, fora das horas)
--      e devolve "equipamentos" (nome, dias, custo do dia, custo), "custo_equipamentos" e "preco_equipamentos" SÓ quando o
--      serviço tem equipamento — os serviços sem equipamento dão exatamente o mesmo resultado de antes.
--
-- REAPLICAR: idempotente. Rollback: scripts/sql/v423_comercial_equipamentos_rollback.sql.

begin;

-- ── 1) Equipamentos ──────────────────────────────────────────────────────────────────────────────────────────────────────
create table if not exists public.comercial_equipamentos (
  id_equipamento text primary key default ('EQP-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8))),
  nome           text not null check (length(btrim(nome)) > 0),
  tipo           text,
  forma          text not null default 'proprio' check (forma in ('proprio', 'alugado')),
  valor_compra   numeric(12, 2) not null default 0 check (valor_compra >= 0),
  vida_util_anos numeric(6, 2) not null default 5 check (vida_util_anos >= 0),
  calibracao_ano numeric(12, 2) not null default 0 check (calibracao_ano >= 0),
  manutencao_ano numeric(12, 2) not null default 0 check (manutencao_ano >= 0),
  dias_uso_ano   numeric(6, 1) not null default 100 check (dias_uso_ano >= 0),
  diaria_locacao numeric(12, 2) not null default 0 check (diaria_locacao >= 0),
  observacao     text,
  ativo          boolean not null default true,
  criado_por     text,
  criado_em      timestamptz not null default now(),
  atualizado_em  timestamptz not null default now(),
  atualizado_por text
);
create unique index if not exists ux_comercial_equipamentos_nome on public.comercial_equipamentos (lower(btrim(nome)));
comment on table public.comercial_equipamentos is 'v423: equipamentos de medição (próprios ou alugados) e o custo de 1 dia de uso, para o custo dos serviços.';

alter table public.comercial_equipamentos enable row level security;
grant select, insert, update, delete on public.comercial_equipamentos to authenticated;
drop policy if exists equipamentos_gestor on public.comercial_equipamentos;
create policy equipamentos_gestor on public.comercial_equipamentos for all to authenticated
  using (public.comercial_eh_gestor_precos()) with check (public.comercial_eh_gestor_precos());

drop trigger if exists trg_comercial_equipamentos_atualizado on public.comercial_equipamentos;
create trigger trg_comercial_equipamentos_atualizado before update on public.comercial_equipamentos
  for each row execute function public.comercial_orcamentos_atualizado_trg();

-- ── 2) Custo de 1 dia de uso ─────────────────────────────────────────────────────────────────────────────────────────────
create or replace function public.comercial_custo_dia_equipamento(e public.comercial_equipamentos)
returns numeric language sql immutable set search_path = public as $$
  select case
    when e.forma = 'alugado' then coalesce(e.diaria_locacao, 0)
    when coalesce(e.dias_uso_ano, 0) <= 0 then 0
    else (case when coalesce(e.vida_util_anos, 0) > 0 then coalesce(e.valor_compra, 0) / e.vida_util_anos else 0 end
          + coalesce(e.calibracao_ano, 0) + coalesce(e.manutencao_ano, 0)) / e.dias_uso_ano
  end
$$;
revoke all on function public.comercial_custo_dia_equipamento(public.comercial_equipamentos) from public, anon;

-- ── 3) Equipamentos na ficha de composição ───────────────────────────────────────────────────────────────────────────────
create table if not exists public.comercial_catalogo_equipamentos (
  id_preco         text not null references public.comercial_catalogo_precos (id_preco) on delete cascade,
  id_equipamento   text not null references public.comercial_equipamentos (id_equipamento) on delete restrict,
  dias_fixos       numeric(8, 2) not null default 0 check (dias_fixos >= 0),
  dias_por_setor   numeric(8, 2) not null default 0 check (dias_por_setor >= 0),
  dias_por_unidade numeric(8, 2) not null default 0 check (dias_por_unidade >= 0),
  ordem            integer not null default 0,
  primary key (id_preco, id_equipamento)
);
comment on table public.comercial_catalogo_equipamentos is 'v423: os equipamentos que o serviço usa e os dias de uso (fixos + por setor/GHE + por unidade/obra).';

alter table public.comercial_catalogo_equipamentos enable row level security;
grant select, insert, update, delete on public.comercial_catalogo_equipamentos to authenticated;
drop policy if exists catalogo_equipamentos_gestor on public.comercial_catalogo_equipamentos;
create policy catalogo_equipamentos_gestor on public.comercial_catalogo_equipamentos for all to authenticated
  using (public.comercial_eh_gestor_precos()) with check (public.comercial_eh_gestor_precos());

-- ── 4) O cálculo do serviço com os equipamentos ──────────────────────────────────────────────────────────────────────────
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

  custo := custo + desloc + custo_eq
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
            else '{}'::jsonb end;
end $$;
revoke all on function public.comercial_calculo_interno(text, text, jsonb) from public, anon, authenticated;

notify pgrst, 'reload schema';
commit;
