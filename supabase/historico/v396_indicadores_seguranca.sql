-- v396 — Indicadores de Segurança do Trabalho: uma fonte única de números, calculada no banco (05/12/2026, 0.3.377).
--
-- POR QUÊ (card "Indicadores", Prompt 2; docs/indicadores/AUDITORIA.md e PROMPT2.md):
--   O card e a tela Indicadores (Prompt 3) vão mostrar números para gerentes e diretores. Cada número sai daqui, de uma
--   função só, com a mesma regra de status dos cards (lib/indicadores/status.ts), em vez de cada tela contar do seu jeito.
--
-- O QUE CRIA:
--   1) ind_status(modulo, grupo): as listas de status por módulo. ESPELHO de lib/indicadores/status.ts; o teste
--      lib/indicadores/status-sql.test.ts lê ESTE arquivo e falha se as duas listas divergirem.
--   2) ind_empresas_escopo(empresa, unidade): as empresas que entram na conta (null = todas). Técnico com vínculos
--      fica só com as vinculadas (mesma regra dos cards; decisão F). A RLS vale por cima (security invoker).
--   3) indicadores_seguranca(p_inicio, p_fim, p_empresa_id, p_unidade_id) → jsonb:
--        periodo / periodo_anterior (mesmo nº de dias, logo antes),
--        atual / anterior   — números DO PERÍODO (pela data do documento; decisão G),
--        hoje               — situação de hoje: pendentes, atrasados, C.A., dias sem acidente (decisão H),
--        series             — 12 meses até p_fim (inspeções, NCs, acidentes),
--        atencao            — listas curtas para "Pontos de atenção".
--      Indicador sem dado nas tabelas vem como null (nunca 0 falso): tempo de tratativa de NC, Taxa de Frequência e de
--      Gravidade (sem HHT; decisão I), trocas previstas de EPI, índice de conformidade (decisão E).
--
-- SEGURANÇA: security invoker (respeita a RLS de quem chama); execute só para authenticated.
-- REAPLICAR: idempotente (create or replace). Rollback: scripts/sql/v396_indicadores_seguranca_rollback.sql.

begin;

-- ── 1) Regras de status (espelho de lib/indicadores/status.ts) ──────────────────────────────────────────────────────────
create or replace function public.ind_status(p_modulo text, p_grupo text)
returns text[]
language sql
immutable
set search_path = public
as $$
  select case p_modulo || '.' || p_grupo
    when 'inspecao.pendente'         then array['RASCUNHO','EM_ANDAMENTO']
    when 'inspecao.concluido'        then array['CONCLUIDA']
    when 'inspecao.excluido'         then array['DELETADA']
    when 'conformidade.pendente'     then array['RASCUNHO']
    when 'conformidade.concluido'    then array['FINALIZADO']
    when 'nao_conformidade.pendente' then array['RASCUNHO']
    when 'nao_conformidade.concluido' then array['FINALIZADO']
    when 'nc_tratativa.pendente'     then array['ABERTA','EM_TRATAMENTO']
    when 'nc_tratativa.concluido'    then array['ENCERRADA']
    when 'apreciacao.pendente'       then array['RASCUNHO']
    when 'apreciacao.concluido'      then array['FINALIZADO']
    when 'aep.pendente'              then array['RASCUNHO','EM_ANDAMENTO']
    when 'aep.concluido'             then array['CONCLUIDO']
    when 'aet.pendente'              then array['RASCUNHO','EM_ANDAMENTO']
    when 'aet.concluido'             then array['CONCLUIDO']
    when 'drps.pendente'             then array['RASCUNHO','EM_ANDAMENTO']
    when 'drps.concluido'            then array['CONCLUIDO','ENVIADO_CLIENTE']
    when 'drps.excluido'             then array['DELETADO']
    when 'qps.pendente'              then array['RASCUNHO','EM_ANDAMENTO']
    when 'qps.concluido'             then array['CONCLUIDO','ENVIADO_CLIENTE']
    when 'qps.excluido'              then array['DELETADO']
    when 'investigacao.pendente'     then array['RASCUNHO']
    when 'investigacao.concluido'    then array['CONCLUIDA']
    when 'investigacao.excluido'     then array['DELETADA']
    when 'acao_5w2h.pendente'        then array['Pendente','Em Andamento']
    when 'acao_5w2h.concluido'       then array['Concluida']
    when 'acao_5w2h.cancelado'       then array['Cancelada']
    else array[]::text[]
  end
$$;

-- ── 2) Empresas no escopo ───────────────────────────────────────────────────────────────────────────────────────────────
-- null = sem filtro (Admin/Visualizador sem empresa nem unidade escolhida). Array vazio = nenhuma empresa.
create or replace function public.ind_empresas_escopo(p_empresa_id text, p_unidade_id text)
returns text[]
language plpgsql
stable
security invoker
set search_path = public
as $$
declare
  v_vinc text[];
  v_ids  text[];
begin
  select u.empresas_vinculadas into v_vinc
    from public.usuarios u
   where lower(u.email) = lower(nullif(auth.jwt() ->> 'email', ''))
     and u.perfil = 'Tecnico'
     and coalesce(array_length(u.empresas_vinculadas, 1), 0) > 0
   limit 1;

  if p_empresa_id is null and p_unidade_id is null and v_vinc is null then
    return null;
  end if;

  select coalesce(array_agg(e.id_empresa), array[]::text[]) into v_ids
    from public.empresas e
   where (p_empresa_id is null or e.id_empresa = p_empresa_id)
     and (p_unidade_id is null or e.id_unidade = p_unidade_id)
     and (v_vinc is null or e.id_empresa = any(v_vinc));
  return v_ids;
end
$$;

-- ── 3) A função dos indicadores ─────────────────────────────────────────────────────────────────────────────────────────
-- Números de UM período (usada para o atual e para o anterior).
create or replace function public.ind_periodo(p_inicio date, p_fim date, p_emp text[], p_sem_empresa boolean)
returns jsonb
language sql
stable
security invoker
set search_path = public
as $$
  with
  insp as (
    select i.* from public.inspecoes i
     where i.status <> all(ind_status('inspecao','excluido'))
       and (i.tipo_criacao is null or i.tipo_criacao <> 'RENOVACAO')
       and coalesce(i.data_inspecao, (i.created_at at time zone 'America/Sao_Paulo')::date) between p_inicio and p_fim
       and (p_emp is null or i.id_empresa = any(p_emp))
  ),
  acoes as (
    select a.* from public.acoes_5w2h a
     where (a.created_at at time zone 'America/Sao_Paulo')::date between p_inicio and p_fim
       and (p_emp is null or a.id_empresa = any(p_emp))
  ),
  conf as (
    select r.* from public.relatorios_conformidade r
     where coalesce(r.data_inspecao, (r.created_at at time zone 'America/Sao_Paulo')::date) between p_inicio and p_fim
       and (p_emp is null or r.id_empresa = any(p_emp))
  ),
  conf_itens as (
    select it.situacao from public.relatorios_conformidade_itens it join conf r using (id_relatorio)
     where not coalesce(it.oculto, false)
  ),
  rnc as (
    select r.* from public.relatorios_nao_conformidade r
     where coalesce(r.data_inspecao, (r.created_at at time zone 'America/Sao_Paulo')::date) between p_inicio and p_fim
       and (p_emp is null or r.id_empresa = any(p_emp))
  ),
  nc as (
    select it.*, r.id_empresa, r.nr_codigo
      from public.relatorios_nao_conformidade_itens it join rnc r using (id_relatorio)
  ),
  aep as (
    select a.* from public.aep_relatorios a
     where (a.id_inspecao is null or a.enviado_modulo_em is not null)
       and coalesce(a.data_elaboracao, (a.created_at at time zone 'America/Sao_Paulo')::date) between p_inicio and p_fim
       and (p_emp is null or a.id_empresa = any(p_emp))
  ),
  aep_setores as (
    select a.id_relatorio, s.value as setor
      from aep a, jsonb_array_elements(case when jsonb_typeof(a.setores) = 'array' then a.setores else '[]'::jsonb end) s
     where not coalesce((s.value ->> 'oculto')::boolean, false)
  ),
  aet as (
    select a.* from public.aet_relatorios a
     where (a.id_inspecao is null or a.enviado_modulo_em is not null)
       and coalesce(a.data_elaboracao, (a.created_at at time zone 'America/Sao_Paulo')::date) between p_inicio and p_fim
       and (p_emp is null or a.id_empresa = any(p_emp))
  ),
  apr as (
    select a.* from public.apreciacoes_maquinas a
     where coalesce(a.data_apreciacao, (a.created_at at time zone 'America/Sao_Paulo')::date) between p_inicio and p_fim
       and (p_emp is null or a.id_empresa = any(p_emp))
  ),
  quim as (
    select q.* from public.analises_quimicos q
     where (q.created_at at time zone 'America/Sao_Paulo')::date between p_inicio and p_fim
       and ((p_emp is null) or q.id_empresa = any(p_emp) or (p_sem_empresa and q.id_empresa is null))
  ),
  inv as (
    select v.* from public.investigacoes_acidente v
     where v.status <> all(ind_status('investigacao','excluido'))
       and v.data_acidente between p_inicio and p_fim
       and (p_emp is null or v.id_empresa = any(p_emp))
  ),
  epi_ent as (
    select e.* from public.epi_entregas e
     where e.data_entrega between p_inicio and p_fim
       and (p_emp is null or e.empresa_id = any(p_emp))
  ),
  drps as (
    select d.* from public.drps_relatorios d
     where d.status <> all(ind_status('drps','excluido'))
       and coalesce(d.data_elaboracao, (d.created_at at time zone 'America/Sao_Paulo')::date) between p_inicio and p_fim
       and (p_emp is null or d.id_empresa = any(p_emp))
  ),
  qps as (
    select q.* from public.qps_aplicacoes q
     where q.status <> all(ind_status('qps','excluido'))
       and coalesce(q.data_elaboracao, (q.criado_em at time zone 'America/Sao_Paulo')::date) between p_inicio and p_fim
       and (p_emp is null or q.id_empresa = any(p_emp))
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
  )
  select jsonb_build_object(
    'modulos', (select jsonb_object_agg(m, jsonb_build_object(
                  'total', total, 'concluidos', concl,
                  'taxa_conclusao', case when total > 0 then round(100.0 * concl / total, 1) end)) from modulos),
    'analise_quimicos', jsonb_build_object(
        'analisados', (select count(*) from quim),
        -- texto livre da IA: aproximado (começa com "SIM")
        'pedem_medicao_aprox', (select count(*) from quim where upper(coalesce(conclusao_rapida ->> 'medicao_necessaria', '')) like 'SIM%')),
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
    'acoes_5w2h', jsonb_build_object(
        'criadas', (select count(*) from acoes),
        'concluidas', (select count(*) from acoes where status = any(ind_status('acao_5w2h','concluido'))),
        'pct_no_prazo', (select case when count(*) > 0 then round(100.0 * count(*) filter (where data_conclusao <= when_prazo) / count(*), 1) end
                           from acoes where status = any(ind_status('acao_5w2h','concluido')) and when_prazo is not null and data_conclusao is not null),
        'dias_medio_fechamento', (select round(avg(data_conclusao - (created_at at time zone 'America/Sao_Paulo')::date), 1)
                           from acoes where status = any(ind_status('acao_5w2h','concluido')) and data_conclusao is not null)),
    'top_riscos', (select coalesce(jsonb_agg(jsonb_build_object('agente', agente, 'qtd', qtd) order by qtd desc, agente), '[]'::jsonb) from (
        select btrim(r.agente) as agente, count(*) as qtd
          from public.riscos r join insp i using (id_inspecao)
         where nullif(btrim(r.agente), '') is not null
         group by btrim(r.agente) order by count(*) desc, btrim(r.agente) limit 5) t),
    'conformidade', jsonb_build_object(
        'itens', (select count(*) from conf_itens),
        'avaliados', (select count(*) from conf_itens where situacao in ('CONFORME','NAO_APLICAVEL')),
        'pct_avaliados', (select case when count(*) > 0 then round(100.0 * count(*) filter (where situacao in ('CONFORME','NAO_APLICAVEL')) / count(*), 1) end from conf_itens),
        'indice_conformidade', null),
    'nao_conformidade', jsonb_build_object(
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
             where nr is not null group by nr order by count(*) desc, nr limit 5) t)),
    'ergonomia', jsonb_build_object(
        'aep', (select count(*) from aep),
        'setores_avaliados', (select count(*) from aep_setores),
        'aeps_com_indicacao_aet', (select count(distinct id_relatorio) from aep_setores where coalesce((setor ->> 'necessita_aet')::boolean, false)),
        'aiha', (select coalesce(jsonb_object_agg(nivel, qtd), '{}'::jsonb) from (
            select f.value ->> 'nivel' as nivel, count(*) qtd
              from aep_setores s, jsonb_each(case when jsonb_typeof(s.setor -> 'aiha_organizacional') = 'object' then s.setor -> 'aiha_organizacional' else '{}'::jsonb end) f
             where f.value ->> 'nivel' is not null group by 1) t),
        'aet_concluidas', (select count(*) from aet where status = any(ind_status('aet','concluido'))),
        'aet_pendentes', (select count(*) from aet where status = any(ind_status('aet','pendente')))),
    'apreciacao', jsonb_build_object(
        'laudos', (select count(*) from apr),
        'maquinas', (select count(*) + (select count(*) from apr a where not exists (select 1 from public.apreciacao_fichas_maquina f where f.id_apreciacao = a.id_apreciacao))
                       from public.apreciacao_fichas_maquina f join apr a using (id_apreciacao)),
        'nao_conformes_por_categoria', (select coalesce(jsonb_object_agg(cat, qtd), '{}'::jsonb) from (
            select coalesce(nullif(btrim(it.item_categoria), ''), 'Sem categoria') cat, count(*) qtd
              from public.apreciacoes_maquinas_itens it join apr a using (id_apreciacao)
             where it.situacao = 'NAO_CONFORME' group by 1) t)),
    'acidentes', jsonb_build_object(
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
             group by c.key having sum(case when jsonb_typeof(c.value) = 'array' then jsonb_array_length(c.value) else 0 end) > 0) t)),
    'epi', jsonb_build_object(
        'entregas', (select count(*) from epi_ent),
        'assinadas', (select count(*) from epi_ent e where exists (select 1 from public.epi_entrega_assinaturas s where s.id_entrega = e.id)),
        'sem_assinatura', (select count(*) from epi_ent e where not exists (select 1 from public.epi_entrega_assinaturas s where s.id_entrega = e.id)),
        'trocas_previstas_vencidas', null),
    'psicossocial', jsonb_build_object(
        'empresas_drps_qps_aep_concluido', (select count(distinct x) from (
            select id_empresa x from drps where status = any(ind_status('drps','concluido'))
            union select id_empresa from qps where status = any(ind_status('qps','concluido'))
            union select id_empresa from aep where status = any(ind_status('aep','concluido'))) t))
  )
$$;

-- Situação de HOJE (não depende do período): pendentes, atrasados, C.A., dias sem acidente, listas de atenção.
create or replace function public.ind_hoje(p_emp text[], p_sem_empresa boolean)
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
     where i.status <> all(ind_status('inspecao','excluido'))
       and (i.tipo_criacao is null or i.tipo_criacao <> 'RENOVACAO')
       and (p_emp is null or i.id_empresa = any(p_emp))
  ),
  nc as (
    select it.*, r.id_empresa
      from public.relatorios_nao_conformidade_itens it
      join public.relatorios_nao_conformidade r using (id_relatorio)
     where (p_emp is null or r.id_empresa = any(p_emp))
  ),
  acoes as (select a.* from public.acoes_5w2h a where (p_emp is null or a.id_empresa = any(p_emp))),
  conf as (select r.* from public.relatorios_conformidade r where (p_emp is null or r.id_empresa = any(p_emp))),
  aep as (select a.* from public.aep_relatorios a where (a.id_inspecao is null or a.enviado_modulo_em is not null) and (p_emp is null or a.id_empresa = any(p_emp))),
  aet as (select a.* from public.aet_relatorios a where (a.id_inspecao is null or a.enviado_modulo_em is not null) and (p_emp is null or a.id_empresa = any(p_emp))),
  apr as (select a.* from public.apreciacoes_maquinas a where (p_emp is null or a.id_empresa = any(p_emp))),
  inv as (select v.* from public.investigacoes_acidente v where v.status <> all(ind_status('investigacao','excluido')) and (p_emp is null or v.id_empresa = any(p_emp))),
  epi as (select c.* from public.epi_catalogo c where c.ativo and (p_emp is null or c.empresa_id = any(p_emp))),
  pend as (
    select 'inspecoes' m, id_empresa, (prazo is not null and prazo < (select d from hoje)) atrasado from insp where status = any(ind_status('inspecao','pendente'))
    union all select 'conformidade', id_empresa, false from conf where status = any(ind_status('conformidade','pendente'))
    union all select 'nao_conformidade', id_empresa, (prazo is not null and prazo < (select d from hoje)) from nc where status_tratativa = any(ind_status('nc_tratativa','pendente'))
    union all select 'aep', id_empresa, false from aep where status = any(ind_status('aep','pendente'))
    union all select 'aet', id_empresa, false from aet where status = any(ind_status('aet','pendente'))
    union all select 'apreciacao_maquinas', id_empresa, false from apr where status = any(ind_status('apreciacao','pendente'))
    union all select 'investigacao_acidente', id_empresa, false from inv where status = any(ind_status('investigacao','pendente'))
    union all select 'acoes_5w2h', id_empresa, (when_prazo is not null and when_prazo < (select d from hoje)) from acoes where status = any(ind_status('acao_5w2h','pendente'))
  ),
  saldo as (
    select c.id, c.nome, c.empresa_id, c.estoque_minimo, coalesce(s.saldo, 0) saldo
      from epi c left join public.v_epi_saldo s on s.id_catalogo = c.id
  )
  select jsonb_build_object(
    'data', (select d from hoje),
    -- atrasados só existem onde há prazo: nos outros módulos vem null ("sem dado"), não 0
    'modulos', (select jsonb_object_agg(m, jsonb_build_object(
                  'pendentes', n,
                  'atrasados', case when m in ('inspecoes','nao_conformidade','acoes_5w2h') then a end))
                  from (select m, count(*) n, count(*) filter (where atrasado) a from pend group by m) t),
    'pendencias_total', (select count(*) from pend),
    'atrasados_total', (select count(*) from pend where atrasado),
    'nc_abertas', (select count(*) from pend where m = 'nao_conformidade'),
    'nc_vencidas', (select count(*) from pend where m = 'nao_conformidade' and atrasado),
    'acoes_abertas', (select count(*) from pend where m = 'acoes_5w2h'),
    'acoes_vencidas', (select count(*) from pend where m = 'acoes_5w2h' and atrasado),
    'investigacoes_abertas', (select count(*) from pend where m = 'investigacao_acidente'),
    'ultimo_acidente_com_afastamento', (select max(data_acidente) from inv where houve_afastamento),
    'dias_sem_acidente_com_afastamento', (select (select d from hoje) - max(data_acidente) from inv where houve_afastamento),
    'epi', jsonb_build_object(
        'ca_vencidos', (select count(*) from epi where ca_validade < (select d from hoje)),
        'ca_vence_30', (select count(*) from epi where ca_validade between (select d from hoje) and (select d from hoje) + 30),
        'ca_vence_60', (select count(*) from epi where ca_validade between (select d from hoje) and (select d from hoje) + 60),
        'ca_vence_90', (select count(*) from epi where ca_validade between (select d from hoje) and (select d from hoje) + 90),
        'abaixo_minimo', (select count(*) from saldo where estoque_minimo is not null and estoque_minimo > 0 and saldo < estoque_minimo)),
    'psicossocial', jsonb_build_object(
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
             group by 1 order by count(*) desc, 1 limit 5) t)),
    'atencao', jsonb_build_object(
        'empresas_mais_pendencias', (select coalesce(jsonb_agg(jsonb_build_object('id_empresa', p.id_empresa, 'nome', coalesce(e.nome_fantasia, e.nome_empresa), 'pendencias', p.n, 'atrasados', p.a) order by p.n desc, p.id_empresa), '[]'::jsonb)
            from (select id_empresa, count(*) n, count(*) filter (where atrasado) a from pend where id_empresa is not null group by id_empresa order by count(*) desc, id_empresa limit 5) p
            left join public.empresas e using (id_empresa)),
        'empresas_mais_nc_abertas', (select coalesce(jsonb_agg(jsonb_build_object('id_empresa', p.id_empresa, 'nome', coalesce(e.nome_fantasia, e.nome_empresa), 'qtd', p.n) order by p.n desc, p.id_empresa), '[]'::jsonb)
            from (select id_empresa, count(*) n from pend where m = 'nao_conformidade' group by id_empresa order by count(*) desc, id_empresa limit 5) p
            left join public.empresas e using (id_empresa)),
        'nc_vencidas_mais_antigas', (select coalesce(jsonb_agg(jsonb_build_object('id_item', n.id_item, 'id_relatorio', n.id_relatorio, 'id_empresa', n.id_empresa,
                  'nome', coalesce(e.nome_fantasia, e.nome_empresa), 'descricao', left(n.descricao, 140), 'criticidade', n.criticidade, 'prazo', n.prazo,
                  'dias_vencida', (select d from hoje) - n.prazo) order by n.prazo, n.id_item), '[]'::jsonb)
            from (select * from nc where status_tratativa = any(ind_status('nc_tratativa','pendente')) and prazo < (select d from hoje) order by prazo, id_item limit 10) n
            left join public.empresas e using (id_empresa)),
        'ca_vencidos', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'nome', c.nome, 'ca', c.ca_numero, 'validade', c.ca_validade,
                  'id_empresa', c.empresa_id, 'empresa', coalesce(e.nome_fantasia, e.nome_empresa)) order by c.ca_validade, c.id), '[]'::jsonb)
            from (select * from epi where ca_validade < (select d from hoje) order by ca_validade, id limit 10) c
            left join public.empresas e on e.id_empresa = c.empresa_id))
  )
$$;

-- Séries de 12 meses terminando no mês de p_fim.
create or replace function public.ind_series(p_fim date, p_emp text[])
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
     where i.status <> all(ind_status('inspecao','excluido'))
       and (i.tipo_criacao is null or i.tipo_criacao <> 'RENOVACAO')
       and (p_emp is null or i.id_empresa = any(p_emp))
  ),
  nc as (
    select coalesce(r.data_inspecao, (it.created_at at time zone 'America/Sao_Paulo')::date) d, it.status_tratativa
      from public.relatorios_nao_conformidade_itens it join public.relatorios_nao_conformidade r using (id_relatorio)
     where (p_emp is null or r.id_empresa = any(p_emp))
  ),
  inv as (
    select v.data_acidente d, v.houve_afastamento from public.investigacoes_acidente v
     where v.status <> all(ind_status('investigacao','excluido')) and (p_emp is null or v.id_empresa = any(p_emp))
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'mes', m.mes,
    'inspecoes', (select count(*) from insp where d between m.ini and m.fim),
    -- NCs registradas no mês (pela data da inspeção do relatório) e quantas delas já estão encerradas.
    -- Não existe data de encerramento da NC: "tratadas por mês de encerramento" fica sem dado.
    'ncs', (select count(*) from nc where d between m.ini and m.fim),
    'ncs_tratadas', (select count(*) from nc where d between m.ini and m.fim and status_tratativa = any(ind_status('nc_tratativa','concluido'))),
    'acidentes', (select count(*) from inv where d between m.ini and m.fim),
    'acidentes_com_afastamento', (select count(*) from inv where d between m.ini and m.fim and houve_afastamento)
  ) order by m.mes), '[]'::jsonb)
  from meses m
$$;

create or replace function public.indicadores_seguranca(
  p_inicio date,
  p_fim date,
  p_empresa_id text default null,
  p_unidade_id text default null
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
begin
  if p_inicio is null or p_fim is null or p_fim < p_inicio then
    raise exception 'indicadores_seguranca: período inválido (% a %)', p_inicio, p_fim using errcode = '22023';
  end if;
  if p_fim - p_inicio > 366 * 3 then
    raise exception 'indicadores_seguranca: período maior que 3 anos' using errcode = '22023';
  end if;

  v_emp     := ind_empresas_escopo(p_empresa_id, p_unidade_id);
  v_dias    := p_fim - p_inicio + 1;
  v_ant_fim := p_inicio - 1;
  v_ant_ini := p_inicio - v_dias;
  v_atual   := ind_periodo(p_inicio, p_fim, v_emp, v_sem_emp);

  select count(*) into v_ativas from public.empresas e
   where e.status = 'Ativo' and (v_emp is null or e.id_empresa = any(v_emp));

  return jsonb_build_object(
    'periodo',          jsonb_build_object('inicio', p_inicio, 'fim', p_fim, 'dias', v_dias),
    'periodo_anterior', jsonb_build_object('inicio', v_ant_ini, 'fim', v_ant_fim, 'dias', v_dias),
    'filtros',          jsonb_build_object('empresa', p_empresa_id, 'unidade', p_unidade_id),
    'atual',            (v_atual - 'empresas_atendidas_ids') || jsonb_build_object(
                          'empresas_ativas', v_ativas,
                          'empresas_sem_atividade', (select count(*) from public.empresas e
                             where e.status = 'Ativo' and (v_emp is null or e.id_empresa = any(v_emp))
                               and not (v_atual -> 'empresas_atendidas_ids') ? e.id_empresa)),
    'anterior',         ind_periodo(v_ant_ini, v_ant_fim, v_emp, v_sem_emp) - 'empresas_atendidas_ids',
    'hoje',             ind_hoje(v_emp, v_sem_emp),
    'series',           ind_series(p_fim, v_emp),
    'gerado_em',        now()
  );
end
$$;

revoke all on function public.ind_status(text, text) from public, anon;
revoke all on function public.ind_empresas_escopo(text, text) from public, anon;
revoke all on function public.ind_periodo(date, date, text[], boolean) from public, anon;
revoke all on function public.ind_hoje(text[], boolean) from public, anon;
revoke all on function public.ind_series(date, text[]) from public, anon;
revoke all on function public.indicadores_seguranca(date, date, text, text) from public, anon;
grant execute on function public.ind_status(text, text) to authenticated;
grant execute on function public.ind_empresas_escopo(text, text) to authenticated;
grant execute on function public.ind_periodo(date, date, text[], boolean) to authenticated;
grant execute on function public.ind_hoje(text[], boolean) to authenticated;
grant execute on function public.ind_series(date, text[]) to authenticated;
grant execute on function public.indicadores_seguranca(date, date, text, text) to authenticated;

commit;
