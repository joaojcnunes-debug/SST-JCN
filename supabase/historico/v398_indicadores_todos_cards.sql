-- v398 — Indicadores: todos os cards de Segurança do Trabalho e de Psicossocial, e o filtro por responsável
-- (05/12/2026, 0.3.379). Origem: Apresentação de Indicadores (/apresentacao).
--
-- O QUE MUDA:
--   1) Os cards DRPS (drps_relatorios) e Questionários Psicossociais (qps_aplicacoes) entram no bloco `modulos` do período
--      (total / concluídos) e no `hoje.modulos` (pendentes), com a mesma régua dos contadores de /modulos (ind_status
--      'drps' / 'qps'). Pendências totais passam a somar também esses dois cards (só para quem tem o módulo, v397).
--   2) Parâmetro novo, opcional, `p_responsavel`: conta só os documentos daquela pessoa. Cada card pelo responsável do
--      próprio documento (comparação sem caixa e sem acento, como o dashboard):
--        inspeções: quem abriu, técnicos de campo ou responsável pela elaboração · ações 5W2H: "Quem" ·
--        RC, Apreciação: responsável · RNC: responsável do relatório (hoje: também o da tratativa) ·
--        AEP / AET: responsável pela elaboração · Investigação e DRPS: responsável técnico · Questionários: responsável ·
--        EPI: quem entregou.
--      Análise de químicos, catálogo de EPI (C.A.) e consolidação psicossocial não têm responsável: com colaborador
--      escolhido esses blocos vêm null ("sem dado"), nunca 0.
--   3) ind_periodo / ind_hoje / ind_series / indicadores_seguranca ganham o parâmetro: as versões antigas são apagadas
--      (com o parâmetro a mais com default, a chamada antiga ficaria ambígua).
--
-- SEGURANÇA: tudo continua security invoker (RLS e escopo por módulo da v397); execute só para authenticated.
-- REAPLICAR: idempotente. Rollback: scripts/sql/v398_indicadores_todos_cards_rollback.sql (volta as funções da v397).

begin;

-- Nome normalizado para comparar responsáveis: sem acento, sem caixa, espaços colapsados (= chaveNome do app).
create or replace function public.ind_norm(p text)
returns text
language sql
immutable
set search_path = public
as $$
  select lower(translate(regexp_replace(btrim(coalesce(p, '')), '\s+', ' ', 'g'),
    'áàâãäéèêëíìîïóòôõöúùûüçñÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑ',
    'aaaaaeeeeiiiiooooouuuucnAAAAAEEEEIIIIOOOOOUUUUCN'))
$$;

-- O documento é deste responsável? Sem responsável escolhido, sempre sim.
create or replace function public.ind_resp_ok(p_resp text, variadic p_campos text[])
returns boolean
language sql
immutable
set search_path = public
as $$
  select p_resp is null or exists (select 1 from unnest(p_campos) c where c is not null and ind_norm(c) = ind_norm(p_resp))
$$;

-- Inspeção: quem abriu, quem foi a campo (texto "A, B" da coluna tecnicos_campo) ou quem elaborou o documento.
create or replace function public.ind_resp_insp(p_resp text, p_responsavel text, p_tecnicos text, p_elaboracao text)
returns boolean
language sql
immutable
set search_path = public
as $$
  select p_resp is null
      or ind_norm(p_responsavel) = ind_norm(p_resp)
      or ind_norm(p_elaboracao) = ind_norm(p_resp)
      or exists (select 1 from regexp_split_to_table(coalesce(p_tecnicos, ''), '\s*[,;/]\s*') t where t <> '' and ind_norm(t) = ind_norm(p_resp))
$$;

create or replace function public.ind_modulo_de(p_chave text)
returns text
language sql
immutable
set search_path = public
as $$
  select case p_chave when 'inspecoes' then 'painel' when 'acoes_5w2h' then 'painel'
    when 'drps' then 'psicossocial' when 'qps' then 'questionarios_psicossociais' else p_chave end
$$;

-- As assinaturas antigas (sem o responsável) saem: com o parâmetro novo com default, a chamada antiga ficaria ambígua.
drop function if exists public.indicadores_seguranca(date, date, text, text);
drop function if exists public.ind_periodo(date, date, text[], boolean);
drop function if exists public.ind_hoje(text[], boolean);
drop function if exists public.ind_series(date, text[]);

-- Números de UM período (usada para o atual e para o anterior).
create or replace function public.ind_periodo(p_inicio date, p_fim date, p_emp text[], p_sem_empresa boolean, p_resp text)
returns jsonb
language sql
stable
security invoker
set search_path = public
as $$
  with
  insp as (
    select i.* from public.inspecoes i
     where ind_tem('painel') and i.status <> all(ind_status('inspecao','excluido'))
       and (i.tipo_criacao is null or i.tipo_criacao <> 'RENOVACAO')
       and coalesce(i.data_inspecao, (i.created_at at time zone 'America/Sao_Paulo')::date) between p_inicio and p_fim
       and (p_emp is null or i.id_empresa = any(p_emp))
       and ind_resp_insp(p_resp, i.responsavel, i.tecnicos_campo, i.elaboracao_responsavel)
  ),
  acoes as (
    select a.* from public.acoes_5w2h a
     where ind_tem('painel') and (a.created_at at time zone 'America/Sao_Paulo')::date between p_inicio and p_fim
       and (p_emp is null or a.id_empresa = any(p_emp)) and ind_resp_ok(p_resp, a.who_responsavel)
  ),
  conf as (
    select r.* from public.relatorios_conformidade r
     where ind_tem('conformidade') and coalesce(r.data_inspecao, (r.created_at at time zone 'America/Sao_Paulo')::date) between p_inicio and p_fim
       and (p_emp is null or r.id_empresa = any(p_emp)) and ind_resp_ok(p_resp, r.responsavel)
  ),
  conf_itens as (
    select it.situacao from public.relatorios_conformidade_itens it join conf r using (id_relatorio)
     where not coalesce(it.oculto, false)
  ),
  rnc as (
    select r.* from public.relatorios_nao_conformidade r
     where ind_tem('nao_conformidade') and coalesce(r.data_inspecao, (r.created_at at time zone 'America/Sao_Paulo')::date) between p_inicio and p_fim
       and (p_emp is null or r.id_empresa = any(p_emp)) and ind_resp_ok(p_resp, r.responsavel)
  ),
  nc as (
    select it.*, r.id_empresa, r.nr_codigo
      from public.relatorios_nao_conformidade_itens it join rnc r using (id_relatorio)
  ),
  aep as (
    select a.* from public.aep_relatorios a
     where ind_tem('aep') and (a.id_inspecao is null or a.enviado_modulo_em is not null)
       and coalesce(a.data_elaboracao, (a.created_at at time zone 'America/Sao_Paulo')::date) between p_inicio and p_fim
       and (p_emp is null or a.id_empresa = any(p_emp)) and ind_resp_ok(p_resp, a.responsavel_elaboracao)
  ),
  aep_setores as (
    select a.id_relatorio, s.value as setor
      from aep a, jsonb_array_elements(case when jsonb_typeof(a.setores) = 'array' then a.setores else '[]'::jsonb end) s
     where not coalesce((s.value ->> 'oculto')::boolean, false)
  ),
  aet as (
    select a.* from public.aet_relatorios a
     where ind_tem('aet') and (a.id_inspecao is null or a.enviado_modulo_em is not null)
       and coalesce(a.data_elaboracao, (a.created_at at time zone 'America/Sao_Paulo')::date) between p_inicio and p_fim
       and (p_emp is null or a.id_empresa = any(p_emp)) and ind_resp_ok(p_resp, a.responsavel_elaboracao)
  ),
  apr as (
    select a.* from public.apreciacoes_maquinas a
     where ind_tem('apreciacao_maquinas') and coalesce(a.data_apreciacao, (a.created_at at time zone 'America/Sao_Paulo')::date) between p_inicio and p_fim
       and (p_emp is null or a.id_empresa = any(p_emp)) and ind_resp_ok(p_resp, a.responsavel)
  ),
  quim as (
    select q.* from public.analises_quimicos q
     -- v398: a análise de químicos não tem responsável: com colaborador escolhido não há o que contar (bloco null)
     where ind_tem('analise_quimicos') and p_resp is null and (q.created_at at time zone 'America/Sao_Paulo')::date between p_inicio and p_fim
       and ((p_emp is null) or q.id_empresa = any(p_emp) or (p_sem_empresa and q.id_empresa is null))
  ),
  inv as (
    select v.* from public.investigacoes_acidente v
     where ind_tem('investigacao_acidente') and v.status <> all(ind_status('investigacao','excluido'))
       and v.data_acidente between p_inicio and p_fim
       and (p_emp is null or v.id_empresa = any(p_emp)) and ind_resp_ok(p_resp, v.responsavel_tecnico)
  ),
  epi_ent as (
    select e.* from public.epi_entregas e
     where ind_tem('epi') and e.data_entrega between p_inicio and p_fim
       and (p_emp is null or e.empresa_id = any(p_emp)) and ind_resp_ok(p_resp, e.responsavel_entrega)
  ),
  drps as (
    select d.* from public.drps_relatorios d
     where ind_tem('psicossocial') and d.status <> all(ind_status('drps','excluido'))
       and coalesce(d.data_elaboracao, (d.created_at at time zone 'America/Sao_Paulo')::date) between p_inicio and p_fim
       and (p_emp is null or d.id_empresa = any(p_emp)) and ind_resp_ok(p_resp, d.responsavel_tecnico)
  ),
  qps as (
    select q.* from public.qps_aplicacoes q
     where ind_tem('questionarios_psicossociais') and q.status <> all(ind_status('qps','excluido'))
       and coalesce(q.data_elaboracao, (q.criado_em at time zone 'America/Sao_Paulo')::date) between p_inicio and p_fim
       and (p_emp is null or q.id_empresa = any(p_emp)) and ind_resp_ok(p_resp, q.responsavel)
  ),
  -- total / concluídos por módulo (taxa = null quando não há registro: nunca 0 % falso)
  modulos as (
    select 'inspecoes' as m, count(*) as total, count(*) filter (where status = any(ind_status('inspecao','concluido'))) as concl from insp
    union all select 'conformidade', count(*), count(*) filter (where status = any(ind_status('conformidade','concluido'))) from conf
    union all select 'nao_conformidade', count(*), count(*) filter (where status_tratativa = any(ind_status('nc_tratativa','concluido'))) from nc
    union all select 'aep', count(*), count(*) filter (where status = any(ind_status('aep','concluido'))) from aep
    union all select 'aet', count(*), count(*) filter (where status = any(ind_status('aet','concluido'))) from aet
    union all select 'apreciacao_maquinas', count(*), count(*) filter (where status = any(ind_status('apreciacao','concluido'))) from apr
    union all select 'investigacao_acidente', count(*), count(*) filter (where status = any(ind_status('investigacao','concluido'))) from inv
    union all select 'acoes_5w2h', count(*), count(*) filter (where status = any(ind_status('acao_5w2h','concluido'))) from acoes
    -- v398: os cards de Psicossocial (DRPS e Questionários), mesma régua dos contadores de /modulos
    union all select 'drps', count(*), count(*) filter (where status = any(ind_status('drps','concluido'))) from drps
    union all select 'qps', count(*), count(*) filter (where status = any(ind_status('qps','concluido'))) from qps
  )
  select jsonb_build_object(
    'modulos', (select jsonb_object_agg(m, case when ind_tem(ind_modulo_de(m)) then jsonb_build_object(
                  'total', total, 'concluidos', concl,
                  'taxa_conclusao', case when total > 0 then round(100.0 * concl / total, 1) end) end) from modulos),
    'analise_quimicos', case when ind_tem('analise_quimicos') and p_resp is null then jsonb_build_object(
        'analisados', (select count(*) from quim),
        -- texto livre da IA: aproximado (começa com "SIM")
        'pedem_medicao_aprox', (select count(*) from quim where upper(coalesce(conclusao_rapida ->> 'medicao_necessaria', '')) like 'SIM%')) end,
    'empresas_atendidas', (select count(distinct x) from (
        select id_empresa x from insp union select id_empresa from conf union select id_empresa from rnc
        union select id_empresa from aep union select id_empresa from aet union select id_empresa from apr
        union select id_empresa from inv union select empresa_id from epi_ent
        union select id_empresa from drps union select id_empresa from qps) t where x is not null),
    'empresas_atendidas_ids', (select coalesce(jsonb_agg(distinct x), '[]'::jsonb) from (
        select id_empresa x from insp union select id_empresa from conf union select id_empresa from rnc
        union select id_empresa from aep union select id_empresa from aet union select id_empresa from apr
        union select id_empresa from inv union select empresa_id from epi_ent
        union select id_empresa from drps union select id_empresa from qps) t where x is not null),
    'acoes_5w2h', case when ind_tem('painel') then jsonb_build_object(
        'criadas', (select count(*) from acoes),
        'concluidas', (select count(*) from acoes where status = any(ind_status('acao_5w2h','concluido'))),
        'pct_no_prazo', (select case when count(*) > 0 then round(100.0 * count(*) filter (where data_conclusao <= when_prazo) / count(*), 1) end
                           from acoes where status = any(ind_status('acao_5w2h','concluido')) and when_prazo is not null and data_conclusao is not null),
        'dias_medio_fechamento', (select round(avg(data_conclusao - (created_at at time zone 'America/Sao_Paulo')::date), 1)
                           from acoes where status = any(ind_status('acao_5w2h','concluido')) and data_conclusao is not null)) end,
    'top_riscos', case when ind_tem('painel') then (select coalesce(jsonb_agg(jsonb_build_object('agente', agente, 'qtd', qtd) order by qtd desc, agente), '[]'::jsonb) from (
        select btrim(r.agente) as agente, count(*) as qtd
          from public.riscos r join insp i using (id_inspecao)
         where nullif(btrim(r.agente), '') is not null
         group by btrim(r.agente) order by count(*) desc, btrim(r.agente) limit 5) t) end,
    'conformidade', case when ind_tem('conformidade') then jsonb_build_object(
        'itens', (select count(*) from conf_itens),
        'avaliados', (select count(*) from conf_itens where situacao in ('CONFORME','NAO_APLICAVEL')),
        'pct_avaliados', (select case when count(*) > 0 then round(100.0 * count(*) filter (where situacao in ('CONFORME','NAO_APLICAVEL')) / count(*), 1) end from conf_itens),
        'indice_conformidade', null) end,
    'nao_conformidade', case when ind_tem('nao_conformidade') then jsonb_build_object(
        'ncs', (select count(*) from nc),
        'tratadas', (select count(*) from nc where status_tratativa = any(ind_status('nc_tratativa','concluido'))),
        'por_criticidade', (select coalesce(jsonb_object_agg(criticidade, qtd), '{}'::jsonb) from (select criticidade, count(*) qtd from nc group by criticidade) t),
        'dias_medio_tratativa', null,
        -- NR: a do relatório; sem ela, o "NR-xx" escrito na norma violada
        'top_nrs', (select coalesce(jsonb_agg(jsonb_build_object('nr', nr, 'qtd', qtd) order by qtd desc, nr), '[]'::jsonb) from (
            select nr, count(*) qtd from (
              select coalesce(
                       case when nr_codigo ~* '^NR-?\d+' then upper(regexp_replace(substring(nr_codigo from '(?i)NR-?\s?\d+'), '(?i)NR-?\s?', 'NR-')) end,
                       upper(regexp_replace(substring(norma_violada from '(?i)NR-?\s?\d+'), '(?i)NR-?\s?', 'NR-'))) as nr
                from nc) s
             where nr is not null group by nr order by count(*) desc, nr limit 5) t)) end,
    'ergonomia', jsonb_build_object(
        'aep', case when ind_tem('aep') then (select count(*) from aep) end,
        'setores_avaliados', case when ind_tem('aep') then (select count(*) from aep_setores) end,
        'aeps_com_indicacao_aet', case when ind_tem('aep') then (select count(distinct id_relatorio) from aep_setores where coalesce((setor ->> 'necessita_aet')::boolean, false)) end,
        'aiha', case when ind_tem('aep') then (select coalesce(jsonb_object_agg(nivel, qtd), '{}'::jsonb) from (
            select f.value ->> 'nivel' as nivel, count(*) qtd
              from aep_setores s, jsonb_each(case when jsonb_typeof(s.setor -> 'aiha_organizacional') = 'object' then s.setor -> 'aiha_organizacional' else '{}'::jsonb end) f
             where f.value ->> 'nivel' is not null group by 1) t) end,
        'aet_concluidas', case when ind_tem('aet') then (select count(*) from aet where status = any(ind_status('aet','concluido'))) end,
        'aet_pendentes', case when ind_tem('aet') then (select count(*) from aet where status = any(ind_status('aet','pendente'))) end),
    'apreciacao', case when ind_tem('apreciacao_maquinas') then jsonb_build_object(
        'laudos', (select count(*) from apr),
        'maquinas', (select count(*) + (select count(*) from apr a where not exists (select 1 from public.apreciacao_fichas_maquina f where f.id_apreciacao = a.id_apreciacao))
                       from public.apreciacao_fichas_maquina f join apr a using (id_apreciacao)),
        'nao_conformes_por_categoria', (select coalesce(jsonb_object_agg(cat, qtd), '{}'::jsonb) from (
            select coalesce(nullif(btrim(it.item_categoria), ''), 'Sem categoria') cat, count(*) qtd
              from public.apreciacoes_maquinas_itens it join apr a using (id_apreciacao)
             where it.situacao = 'NAO_CONFORME' group by 1) t)) end,
    'acidentes', case when ind_tem('investigacao_acidente') then jsonb_build_object(
        'acidentes', (select count(*) from inv),
        'com_afastamento', (select count(*) from inv where houve_afastamento),
        'sem_afastamento', (select count(*) from inv where not coalesce(houve_afastamento, false)),
        'cats', (select count(*) from inv where nullif(btrim(numero_cat), '') is not null),
        'dias_perdidos', (select coalesce(sum(dias_afastamento), 0) from inv where houve_afastamento),
        'taxa_frequencia', null,
        'taxa_gravidade', null,
        'causas_ishikawa', (select coalesce(jsonb_object_agg(cat, qtd), '{}'::jsonb) from (
            select c.key cat, sum(case when jsonb_typeof(c.value) = 'array' then jsonb_array_length(c.value) else 0 end) qtd
              from inv v, jsonb_each(case when jsonb_typeof(v.ishikawa) = 'object' then v.ishikawa else '{}'::jsonb end) c
             group by c.key having sum(case when jsonb_typeof(c.value) = 'array' then jsonb_array_length(c.value) else 0 end) > 0) t)) end,
    'epi', case when ind_tem('epi') then jsonb_build_object(
        'entregas', (select count(*) from epi_ent),
        'assinadas', (select count(*) from epi_ent e where exists (select 1 from public.epi_entrega_assinaturas s where s.id_entrega = e.id)),
        'sem_assinatura', (select count(*) from epi_ent e where not exists (select 1 from public.epi_entrega_assinaturas s where s.id_entrega = e.id)),
        'trocas_previstas_vencidas', null) end,
    'psicossocial', jsonb_build_object(
        'empresas_drps_qps_aep_concluido', case when ind_tem('psicossocial') or ind_tem('questionarios_psicossociais') or ind_tem('aep') then (select count(distinct x) from (
            select id_empresa x from drps where status = any(ind_status('drps','concluido'))
            union select id_empresa from qps where status = any(ind_status('qps','concluido'))
            union select id_empresa from aep where status = any(ind_status('aep','concluido'))) t) end)
  )
$$;

-- Situação de HOJE (não depende do período).
create or replace function public.ind_hoje(p_emp text[], p_sem_empresa boolean, p_resp text)
returns jsonb
language sql
stable
security invoker
set search_path = public
as $$
  with
  hoje as (select (now() at time zone 'America/Sao_Paulo')::date as d),
  insp as (
    select i.* from public.inspecoes i
     where ind_tem('painel') and i.status <> all(ind_status('inspecao','excluido'))
       and (i.tipo_criacao is null or i.tipo_criacao <> 'RENOVACAO')
       and (p_emp is null or i.id_empresa = any(p_emp))
       and ind_resp_insp(p_resp, i.responsavel, i.tecnicos_campo, i.elaboracao_responsavel)
  ),
  nc as (
    select it.*, r.id_empresa
      from public.relatorios_nao_conformidade_itens it
      join public.relatorios_nao_conformidade r using (id_relatorio)
     where ind_tem('nao_conformidade') and (p_emp is null or r.id_empresa = any(p_emp)) and ind_resp_ok(p_resp, r.responsavel, it.responsavel_tratativa)
  ),
  acoes as (select a.* from public.acoes_5w2h a where ind_tem('painel') and (p_emp is null or a.id_empresa = any(p_emp)) and ind_resp_ok(p_resp, a.who_responsavel)),
  conf as (select r.* from public.relatorios_conformidade r where ind_tem('conformidade') and (p_emp is null or r.id_empresa = any(p_emp)) and ind_resp_ok(p_resp, r.responsavel)),
  aep as (select a.* from public.aep_relatorios a where ind_tem('aep') and (a.id_inspecao is null or a.enviado_modulo_em is not null) and (p_emp is null or a.id_empresa = any(p_emp)) and ind_resp_ok(p_resp, a.responsavel_elaboracao)),
  aet as (select a.* from public.aet_relatorios a where ind_tem('aet') and (a.id_inspecao is null or a.enviado_modulo_em is not null) and (p_emp is null or a.id_empresa = any(p_emp)) and ind_resp_ok(p_resp, a.responsavel_elaboracao)),
  apr as (select a.* from public.apreciacoes_maquinas a where ind_tem('apreciacao_maquinas') and (p_emp is null or a.id_empresa = any(p_emp)) and ind_resp_ok(p_resp, a.responsavel)),
  inv as (select v.* from public.investigacoes_acidente v where ind_tem('investigacao_acidente') and v.status <> all(ind_status('investigacao','excluido')) and (p_emp is null or v.id_empresa = any(p_emp)) and ind_resp_ok(p_resp, v.responsavel_tecnico)),
  -- v398: os cards de Psicossocial
  drps as (select d.* from public.drps_relatorios d where ind_tem('psicossocial') and d.status <> all(ind_status('drps','excluido')) and (p_emp is null or d.id_empresa = any(p_emp)) and ind_resp_ok(p_resp, d.responsavel_tecnico)),
  qps as (select q.* from public.qps_aplicacoes q where ind_tem('questionarios_psicossociais') and q.status <> all(ind_status('qps','excluido')) and (p_emp is null or q.id_empresa = any(p_emp)) and ind_resp_ok(p_resp, q.responsavel)),
  -- v398: o catálogo de EPI (C.A.) não tem responsável: com colaborador escolhido o bloco vem null
  epi as (select c.* from public.epi_catalogo c where ind_tem('epi') and p_resp is null and c.ativo and (p_emp is null or c.empresa_id = any(p_emp))),
  pend as (
    select 'inspecoes' m, id_empresa, (prazo is not null and prazo < (select d from hoje)) atrasado from insp where status = any(ind_status('inspecao','pendente'))
    union all select 'conformidade', id_empresa, false from conf where status = any(ind_status('conformidade','pendente'))
    union all select 'nao_conformidade', id_empresa, (prazo is not null and prazo < (select d from hoje)) from nc where status_tratativa = any(ind_status('nc_tratativa','pendente'))
    union all select 'aep', id_empresa, false from aep where status = any(ind_status('aep','pendente'))
    union all select 'aet', id_empresa, false from aet where status = any(ind_status('aet','pendente'))
    union all select 'apreciacao_maquinas', id_empresa, false from apr where status = any(ind_status('apreciacao','pendente'))
    union all select 'investigacao_acidente', id_empresa, false from inv where status = any(ind_status('investigacao','pendente'))
    union all select 'acoes_5w2h', id_empresa, (when_prazo is not null and when_prazo < (select d from hoje)) from acoes where status = any(ind_status('acao_5w2h','pendente'))
    union all select 'drps', id_empresa, false from drps where status = any(ind_status('drps','pendente'))
    union all select 'qps', id_empresa, false from qps where status = any(ind_status('qps','pendente'))
  ),
  saldo as (
    select c.id, c.nome, c.empresa_id, c.estoque_minimo, coalesce(s.saldo, 0) saldo
      from epi c left join public.v_epi_saldo s on s.id_catalogo = c.id
  )
  select jsonb_build_object(
    'data', (select d from hoje),
    -- atrasados só existem onde há prazo: nos outros módulos vem null ("sem dado"), não 0
    -- v397: só os módulos que a pessoa tem; módulo sem pendência vem com 0 (antes não vinha a chave)
    'modulos', (select jsonb_object_agg(m, case when ind_tem(ind_modulo_de(m)) then jsonb_build_object(
                  'pendentes', coalesce(t.n, 0),
                  'atrasados', case when m in ('inspecoes','nao_conformidade','acoes_5w2h') then coalesce(t.a, 0) end) end)
                  from unnest(array['inspecoes','conformidade','nao_conformidade','aep','aet','apreciacao_maquinas','investigacao_acidente','acoes_5w2h','drps','qps']) m
                  left join (select pend.m pm, count(*) n, count(*) filter (where atrasado) a from pend group by pend.m) t on t.pm = m),
    'pendencias_total', (select count(*) from pend),
    'atrasados_total', (select count(*) from pend where atrasado),
    'nc_abertas', case when ind_tem('nao_conformidade') then (select count(*) from pend where m = 'nao_conformidade') end,
    'nc_vencidas', case when ind_tem('nao_conformidade') then (select count(*) from pend where m = 'nao_conformidade' and atrasado) end,
    'acoes_abertas', case when ind_tem('painel') then (select count(*) from pend where m = 'acoes_5w2h') end,
    'acoes_vencidas', case when ind_tem('painel') then (select count(*) from pend where m = 'acoes_5w2h' and atrasado) end,
    'investigacoes_abertas', case when ind_tem('investigacao_acidente') then (select count(*) from pend where m = 'investigacao_acidente') end,
    'ultimo_acidente_com_afastamento', case when ind_tem('investigacao_acidente') then (select max(data_acidente) from inv where houve_afastamento) end,
    'dias_sem_acidente_com_afastamento', case when ind_tem('investigacao_acidente') then (select (select d from hoje) - max(data_acidente) from inv where houve_afastamento) end,
    'epi', case when ind_tem('epi') and p_resp is null then jsonb_build_object(
        'ca_vencidos', (select count(*) from epi where ca_validade < (select d from hoje)),
        'ca_vence_30', (select count(*) from epi where ca_validade between (select d from hoje) and (select d from hoje) + 30),
        'ca_vence_60', (select count(*) from epi where ca_validade between (select d from hoje) and (select d from hoje) + 60),
        'ca_vence_90', (select count(*) from epi where ca_validade between (select d from hoje) and (select d from hoje) + 90),
        'abaixo_minimo', (select count(*) from saldo where estoque_minimo is not null and estoque_minimo > 0 and saldo < estoque_minimo)) end,
    'psicossocial', case when ind_tem('consolidacao_psicossocial') and p_resp is null then jsonb_build_object(
        'grupos', (select count(*) from public.empresa_grupos g
                    where p_emp is null
                       or exists (select 1 from public.empresas e where e.id_grupo = g.id_grupo and e.id_empresa = any(p_emp))
                       or coalesce(g.empresas_consolidacao, array[]::text[]) && p_emp),
        -- último fechamento de cada empresa que NÃO foi reaberto: itens CONFIRMAR = enviados ao PGR
        'itens_enviados_pgr', (select coalesce(sum((select count(*) from jsonb_array_elements(case when jsonb_typeof(f.itens) = 'array' then f.itens else '[]'::jsonb end) it where it ->> 'decisao' = 'CONFIRMAR')), 0)
            from (select distinct on (id_empresa) * from public.psico_conciliacao_fechamentos
                   where (p_emp is null or id_empresa = any(p_emp)) order by id_empresa, fechado_em desc) f
           where not exists (select 1 from public.psico_conciliacao_reaberturas r where r.id_fechamento = f.id_fechamento)),
        'fatores_mais_confirmados', (select coalesce(jsonb_agg(jsonb_build_object('fator', fator, 'qtd', qtd) order by qtd desc, fator), '[]'::jsonb) from (
            select coalesce(it ->> 'fator', it ->> 'id_fator') fator, count(*) qtd
              from (select distinct on (id_empresa) * from public.psico_conciliacao_fechamentos
                     where (p_emp is null or id_empresa = any(p_emp)) order by id_empresa, fechado_em desc) f,
                   jsonb_array_elements(case when jsonb_typeof(f.itens) = 'array' then f.itens else '[]'::jsonb end) it
             where it ->> 'decisao' = 'CONFIRMAR'
               and not exists (select 1 from public.psico_conciliacao_reaberturas r where r.id_fechamento = f.id_fechamento)
             group by 1 order by count(*) desc, 1 limit 5) t)) end,
    'atencao', jsonb_build_object(
        'empresas_mais_pendencias', (select coalesce(jsonb_agg(jsonb_build_object('id_empresa', p.id_empresa, 'nome', coalesce(e.nome_fantasia, e.nome_empresa), 'pendencias', p.n, 'atrasados', p.a) order by p.n desc, p.id_empresa), '[]'::jsonb)
            from (select id_empresa, count(*) n, count(*) filter (where atrasado) a from pend where id_empresa is not null group by id_empresa order by count(*) desc, id_empresa limit 5) p
            left join public.empresas e using (id_empresa)),
        'empresas_mais_nc_abertas', case when ind_tem('nao_conformidade') then (select coalesce(jsonb_agg(jsonb_build_object('id_empresa', p.id_empresa, 'nome', coalesce(e.nome_fantasia, e.nome_empresa), 'qtd', p.n) order by p.n desc, p.id_empresa), '[]'::jsonb)
            from (select id_empresa, count(*) n from pend where m = 'nao_conformidade' group by id_empresa order by count(*) desc, id_empresa limit 5) p
            left join public.empresas e using (id_empresa)) end,
        'nc_vencidas_mais_antigas', case when ind_tem('nao_conformidade') then (select coalesce(jsonb_agg(jsonb_build_object('id_item', n.id_item, 'id_relatorio', n.id_relatorio, 'id_empresa', n.id_empresa,
                  'nome', coalesce(e.nome_fantasia, e.nome_empresa), 'descricao', left(n.descricao, 140), 'criticidade', n.criticidade, 'prazo', n.prazo,
                  'dias_vencida', (select d from hoje) - n.prazo) order by n.prazo, n.id_item), '[]'::jsonb)
            from (select * from nc where status_tratativa = any(ind_status('nc_tratativa','pendente')) and prazo < (select d from hoje) order by prazo, id_item limit 10) n
            left join public.empresas e using (id_empresa)) end,
        'ca_vencidos', case when ind_tem('epi') and p_resp is null then (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'nome', c.nome, 'ca', c.ca_numero, 'validade', c.ca_validade,
                  'id_empresa', c.empresa_id, 'empresa', coalesce(e.nome_fantasia, e.nome_empresa)) order by c.ca_validade, c.id), '[]'::jsonb)
            from (select * from epi where ca_validade < (select d from hoje) order by ca_validade, id limit 10) c
            left join public.empresas e on e.id_empresa = c.empresa_id) end)
  )
$$;

-- Séries de 12 meses terminando no mês de p_fim.
create or replace function public.ind_series(p_fim date, p_emp text[], p_resp text)
returns jsonb
language sql
stable
security invoker
set search_path = public
as $$
  with meses as (
    select to_char(m, 'YYYY-MM') mes, m::date ini, (m + interval '1 month' - interval '1 day')::date fim
      from generate_series(date_trunc('month', p_fim) - interval '11 months', date_trunc('month', p_fim), interval '1 month') m
  ),
  insp as (
    select coalesce(i.data_inspecao, (i.created_at at time zone 'America/Sao_Paulo')::date) d from public.inspecoes i
     where ind_tem('painel') and i.status <> all(ind_status('inspecao','excluido'))
       and (i.tipo_criacao is null or i.tipo_criacao <> 'RENOVACAO')
       and (p_emp is null or i.id_empresa = any(p_emp))
       and ind_resp_insp(p_resp, i.responsavel, i.tecnicos_campo, i.elaboracao_responsavel)
  ),
  nc as (
    select coalesce(r.data_inspecao, (it.created_at at time zone 'America/Sao_Paulo')::date) d, it.status_tratativa
      from public.relatorios_nao_conformidade_itens it join public.relatorios_nao_conformidade r using (id_relatorio)
     where ind_tem('nao_conformidade') and (p_emp is null or r.id_empresa = any(p_emp)) and ind_resp_ok(p_resp, r.responsavel)
  ),
  inv as (
    select v.data_acidente d, v.houve_afastamento from public.investigacoes_acidente v
     where ind_tem('investigacao_acidente') and v.status <> all(ind_status('investigacao','excluido')) and (p_emp is null or v.id_empresa = any(p_emp)) and ind_resp_ok(p_resp, v.responsavel_tecnico)
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'mes', m.mes,
    'inspecoes', case when ind_tem('painel') then (select count(*) from insp where d between m.ini and m.fim) end,
    -- NCs registradas no mês (pela data da inspeção do relatório) e quantas delas já estão encerradas.
    -- Não existe data de encerramento da NC: "tratadas por mês de encerramento" fica sem dado.
    'ncs', case when ind_tem('nao_conformidade') then (select count(*) from nc where d between m.ini and m.fim) end,
    'ncs_tratadas', case when ind_tem('nao_conformidade') then (select count(*) from nc where d between m.ini and m.fim and status_tratativa = any(ind_status('nc_tratativa','concluido'))) end,
    'acidentes', case when ind_tem('investigacao_acidente') then (select count(*) from inv where d between m.ini and m.fim) end,
    'acidentes_com_afastamento', case when ind_tem('investigacao_acidente') then (select count(*) from inv where d between m.ini and m.fim and houve_afastamento) end
  ) order by m.mes), '[]'::jsonb)
  from meses m
$$;

create or replace function public.indicadores_seguranca(
  p_inicio date,
  p_fim date,
  p_empresa_id text default null,
  p_unidade_id text default null,
  -- v398: só os documentos deste responsável (cada card pelo responsável do próprio documento; sem caixa e sem acento)
  p_responsavel text default null
)
returns jsonb
language plpgsql
stable
security invoker
set search_path = public
as $$
declare
  v_emp      text[];
  v_sem_emp  boolean := p_empresa_id is null and p_unidade_id is null;
  v_dias     integer;
  v_ant_ini  date;
  v_ant_fim  date;
  v_atual    jsonb;
  v_ativas   integer;
  v_resp     text := nullif(btrim(p_responsavel), '');
begin
  if p_inicio is null or p_fim is null or p_fim < p_inicio then
    raise exception 'indicadores_seguranca: período inválido (% a %)', p_inicio, p_fim using errcode = '22023';
  end if;
  if p_fim - p_inicio > 366 * 3 then
    raise exception 'indicadores_seguranca: período maior que 3 anos' using errcode = '22023';
  end if;
  -- v397: a tela Indicadores é um módulo (Admin sempre tem; conta antiga sem lista também, como na RLS por módulo)
  if not ind_tem('indicadores_seguranca') then
    raise exception 'indicadores_seguranca: sem acesso ao módulo Indicadores' using errcode = '42501';
  end if;

  v_emp     := ind_empresas_escopo(p_empresa_id, p_unidade_id);
  v_dias    := p_fim - p_inicio + 1;
  v_ant_fim := p_inicio - 1;
  v_ant_ini := p_inicio - v_dias;
  v_atual   := ind_periodo(p_inicio, p_fim, v_emp, v_sem_emp, v_resp);

  select count(*) into v_ativas from public.empresas e
   where e.status = 'Ativo' and (v_emp is null or e.id_empresa = any(v_emp));

  return jsonb_build_object(
    'periodo',          jsonb_build_object('inicio', p_inicio, 'fim', p_fim, 'dias', v_dias),
    'periodo_anterior', jsonb_build_object('inicio', v_ant_ini, 'fim', v_ant_fim, 'dias', v_dias),
    'filtros',          jsonb_build_object('empresa', p_empresa_id, 'unidade', p_unidade_id, 'responsavel', v_resp),
    -- v397: true = a pessoa tem o módulo; false = os números dele vêm null ("sem acesso", nunca 0)
    'acesso',           (select jsonb_object_agg(m, ind_tem(m)) from unnest(array['painel','conformidade','nao_conformidade','aep','aet',
                          'apreciacao_maquinas','analise_quimicos','investigacao_acidente','epi','psicossocial',
                          'questionarios_psicossociais','consolidacao_psicossocial']) m),
    'atual',            (v_atual - 'empresas_atendidas_ids') || jsonb_build_object(
                          'empresas_ativas', v_ativas,
                          'empresas_sem_atividade', (select count(*) from public.empresas e
                             where e.status = 'Ativo' and (v_emp is null or e.id_empresa = any(v_emp))
                               and not (v_atual -> 'empresas_atendidas_ids') ? e.id_empresa)),
    'anterior',         ind_periodo(v_ant_ini, v_ant_fim, v_emp, v_sem_emp, v_resp) - 'empresas_atendidas_ids',
    'hoje',             ind_hoje(v_emp, v_sem_emp, v_resp),
    'series',           ind_series(p_fim, v_emp, v_resp),
    'gerado_em',        now()
  );
end
$$;

revoke all on function public.ind_norm(text) from public, anon;
revoke all on function public.ind_resp_ok(text, text[]) from public, anon;
revoke all on function public.ind_resp_insp(text, text, text, text) from public, anon;
revoke all on function public.ind_periodo(date, date, text[], boolean, text) from public, anon;
revoke all on function public.ind_hoje(text[], boolean, text) from public, anon;
revoke all on function public.ind_series(date, text[], text) from public, anon;
revoke all on function public.indicadores_seguranca(date, date, text, text, text) from public, anon;
grant execute on function public.ind_norm(text) to authenticated;
grant execute on function public.ind_resp_ok(text, text[]) to authenticated;
grant execute on function public.ind_resp_insp(text, text, text, text) to authenticated;
grant execute on function public.ind_periodo(date, date, text[], boolean, text) to authenticated;
grant execute on function public.ind_hoje(text[], boolean, text) to authenticated;
grant execute on function public.ind_series(date, text[], text) to authenticated;
grant execute on function public.indicadores_seguranca(date, date, text, text, text) to authenticated;

commit;
