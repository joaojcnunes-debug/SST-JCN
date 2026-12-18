-- Rollback da v423 (0.3.414): volta comercial_calculo_interno da v419 e tira os equipamentos (cadastro e ficha).
-- ATENÇÃO: apaga os equipamentos cadastrados e os da ficha de composição dos serviços.

begin;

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

drop table if exists public.comercial_catalogo_equipamentos;
drop function if exists public.comercial_custo_dia_equipamento(public.comercial_equipamentos);
drop table if exists public.comercial_equipamentos;

notify pgrst, 'reload schema';
commit;
