-- Teste da função indicadores_seguranca (v396 + v397 + v398). NÃO GRAVA NADA: tudo numa transação desfeita (rollback no fim).
--
-- Cria uma empresa de teste com números CONHECIDOS e confere cada número da função duas vezes:
--   1) contra o valor esperado da semente;
--   2) contra a consulta de conferência equivalente (docs/indicadores/conferencia.sql, com filtro da empresa).
-- Depois confere o escopo: Técnico com a empresa vinculada vê só ela, e não vê empresa fora do vínculo.
-- v397: Técnico só com o módulo Inspeções vê null ("sem acesso") nos outros módulos, sem linha no rls_modulo_log;
-- sem o módulo Indicadores, a função recusa (42501).
-- v398: cards DRPS e Questionários Psicossociais no período e nas pendências; filtro p_responsavel (sem acento/caixa);
-- com responsável, os blocos sem responsável (químicos, catálogo de EPI, psicossocial) vêm null.
--
-- Rodar como postgres/chabra_admin: psql -v ON_ERROR_STOP=1 -f scripts/sql/teste_indicadores_seguranca.sql
-- (ou supabase db query -f). Resultado: um JSON com "falhas": [] quando tudo bate.
--
-- Usa um Técnico real do banco só DENTRO da transação (a alteração volta no rollback): no JCN, juliannatere@gmail.com.
-- No Painel, troque pelo e-mail de um Técnico ativo (procure "juliannatere").

begin;

create temp table t_r (k text primary key, esperado text, obtido text);
grant all on t_r to authenticated;

-- ── Semente ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
do $$
declare
  h date := (now() at time zone 'America/Sao_Paulo')::date;
  v_uni text := (select id_unidade from public.empresas where id_unidade is not null group by id_unidade order by count(*) desc limit 1);
begin
  insert into public.empresas (id_empresa, nome_empresa, status, id_unidade) values ('EMP-TESTE-IND', 'TESTE indicadores', 'Ativo', v_uni);

  -- Inspeções: 3 no período (1 concluída, 1 em andamento com prazo vencido, 1 rascunho),
  -- + 1 renovação e 1 excluída (fora), + 1 concluída no período anterior.
  insert into public.inspecoes (id_inspecao, id_empresa, status, data_inspecao, prazo, tipo_criacao) values
    ('INSP-TI-1', 'EMP-TESTE-IND', 'CONCLUIDA',    h - 5,  null,   null),
    ('INSP-TI-2', 'EMP-TESTE-IND', 'EM_ANDAMENTO', h - 3,  h - 1,  null),
    ('INSP-TI-3', 'EMP-TESTE-IND', 'RASCUNHO',     h - 1,  h + 10, null),
    ('INSP-TI-4', 'EMP-TESTE-IND', 'CONCLUIDA',    h - 2,  null,   'RENOVACAO'),
    ('INSP-TI-5', 'EMP-TESTE-IND', 'DELETADA',     h - 2,  null,   null),
    ('INSP-TI-6', 'EMP-TESTE-IND', 'CONCLUIDA',    h - 40, null,   null);

  -- NC: 1 relatório (NR-12) com 3 itens: aberta vencida (ALTA), em tratamento no prazo (MEDIA), encerrada (BAIXA).
  insert into public.relatorios_nao_conformidade (id_relatorio, id_empresa, titulo, nr_codigo, data_inspecao)
    values ('RNC-TI-1', 'EMP-TESTE-IND', 'TESTE', 'NR-12', h - 4);
  insert into public.relatorios_nao_conformidade_itens (id_item, id_relatorio, descricao, criticidade, prazo, status_tratativa) values
    ('RNCI-TI-1', 'RNC-TI-1', 'vencida',      'ALTA',  h - 2,  'ABERTA'),
    ('RNCI-TI-2', 'RNC-TI-1', 'no prazo',     'MEDIA', h + 15, 'EM_TRATAMENTO'),
    ('RNCI-TI-3', 'RNC-TI-1', 'encerrada',    'BAIXA', h - 2,  'ENCERRADA');

  -- Acidentes: 2 no período (1 com afastamento de 10 dias e CAT, aberto; 1 sem afastamento, concluído) + 1 excluído.
  insert into public.investigacoes_acidente (id_investigacao, id_empresa, status, data_acidente, houve_afastamento, dias_afastamento, numero_cat, ishikawa) values
    ('INV-TI-1', 'EMP-TESTE-IND', 'RASCUNHO',  h - 6, true,  10, '123', '{"Método": ["a", "b"], "Máquina": ["c"]}'),
    ('INV-TI-2', 'EMP-TESTE-IND', 'CONCLUIDA', h - 8, false, 3,  '',    '{"Método": ["d"]}'),
    ('INV-TI-3', 'EMP-TESTE-IND', 'DELETADA',  h - 7, true,  5,  '9',   '{}');

  -- Ações 5W2H: 1 concluída no prazo (5 dias), 1 pendente vencida.
  insert into public.acoes_5w2h (id_acao, id_empresa, what_acao, status, when_prazo, data_conclusao, created_at) values
    ('ACAO-TI-1', 'EMP-TESTE-IND', 'teste', 'Concluida', h,     h - 2, ((h - 7)::timestamp at time zone 'America/Sao_Paulo')),
    ('ACAO-TI-2', 'EMP-TESTE-IND', 'teste', 'Pendente',  h - 1, null,  ((h - 5)::timestamp at time zone 'America/Sao_Paulo'));

  -- EPI: 2 itens (C.A. vencido; C.A. vence em 20 dias com mínimo 5 e saldo 0), 2 entregas (1 assinada).
  insert into public.epi_catalogo (id, empresa_id, nome, ca_numero, ca_validade, estoque_minimo, ativo) values
    ('EPI-TI-1', 'EMP-TESTE-IND', 'Luva', '111', h - 10, 0, true),
    ('EPI-TI-2', 'EMP-TESTE-IND', 'Óculos', '222', h + 20, 5, true);
  insert into public.epi_colaboradores (id, empresa_id, nome) values ('COL-TI-1', 'EMP-TESTE-IND', 'Fulano');
  insert into public.epi_entregas (id, empresa_id, id_colaborador, data_entrega) values
    ('ENT-TI-1', 'EMP-TESTE-IND', 'COL-TI-1', h - 3),
    ('ENT-TI-2', 'EMP-TESTE-IND', 'COL-TI-1', h - 2);
  insert into public.epi_entrega_assinaturas (id, id_entrega, empresa_id, id_colaborador) values ('ASS-TI-1', 'ENT-TI-1', 'EMP-TESTE-IND', 'COL-TI-1');

  -- v398: DRPS 2 no período (1 concluído de José, 1 em andamento de Maria) + 1 excluído;
  --       Questionários 2 no período (1 enviado ao cliente de José, 1 rascunho de Maria) + 1 excluído.
  insert into public.drps_relatorios (id_relatorio, id_empresa, revisao, status, data_elaboracao, responsavel_tecnico) values
    ('DRPS-TI-1', 'EMP-TESTE-IND', 0, 'CONCLUIDO',    h - 4, 'José da Silva'),
    ('DRPS-TI-2', 'EMP-TESTE-IND', 0, 'EM_ANDAMENTO', h - 2, 'Maria Souza'),
    ('DRPS-TI-3', 'EMP-TESTE-IND', 0, 'DELETADO',     h - 2, 'José da Silva');
  insert into public.qps_aplicacoes (id_tipo, id_empresa, titulo, status, data_elaboracao, responsavel) values
    ((select id_tipo from public.qps_tipos limit 1), 'EMP-TESTE-IND', 'TESTE 1', 'ENVIADO_CLIENTE', h - 6, 'JOSE DA SILVA '),
    ((select id_tipo from public.qps_tipos limit 1), 'EMP-TESTE-IND', 'TESTE 2', 'RASCUNHO',        h - 1, 'Maria Souza'),
    ((select id_tipo from public.qps_tipos limit 1), 'EMP-TESTE-IND', 'TESTE 3', 'DELETADO',        h - 1, 'Maria Souza');
  -- v398: a inspeção concluída é do José (os outros registros da semente não têm responsável).
  update public.inspecoes set responsavel = 'José da Silva' where id_inspecao = 'INSP-TI-1';
end $$;

-- ── Chamada como admin do banco (sem JWT: sem filtro de Técnico), filtrando a empresa de teste ─────────────────────────
create temp table t_ind as
select public.indicadores_seguranca(
  ((now() at time zone 'America/Sao_Paulo')::date - 29),
  (now() at time zone 'America/Sao_Paulo')::date,
  'EMP-TESTE-IND', null) as j;

-- 1) Contra o esperado da semente
insert into t_r
select k, esperado, obtido from (values
  ('insp_total',            '3',    (select j #>> '{atual,modulos,inspecoes,total}' from t_ind)),
  ('insp_concluidos',       '1',    (select j #>> '{atual,modulos,inspecoes,concluidos}' from t_ind)),
  ('insp_taxa',             '33.3', (select j #>> '{atual,modulos,inspecoes,taxa_conclusao}' from t_ind)),
  ('insp_anterior_total',   '1',    (select j #>> '{anterior,modulos,inspecoes,total}' from t_ind)),
  ('insp_pendentes_hoje',   '2',    (select j #>> '{hoje,modulos,inspecoes,pendentes}' from t_ind)),
  ('insp_atrasados_hoje',   '1',    (select j #>> '{hoje,modulos,inspecoes,atrasados}' from t_ind)),
  ('nc_total',              '3',    (select j #>> '{atual,nao_conformidade,ncs}' from t_ind)),
  ('nc_tratadas',           '1',    (select j #>> '{atual,nao_conformidade,tratadas}' from t_ind)),
  ('nc_abertas_hoje',       '2',    (select j #>> '{hoje,nc_abertas}' from t_ind)),
  ('nc_vencidas_hoje',      '1',    (select j #>> '{hoje,nc_vencidas}' from t_ind)),
  ('nc_top_nr',             'NR-12',(select j #>> '{atual,nao_conformidade,top_nrs,0,nr}' from t_ind)),
  ('nc_alta',               '1',    (select j #>> '{atual,nao_conformidade,por_criticidade,ALTA}' from t_ind)),
  ('nc_tratativa_sem_dado', null,   (select j #>> '{atual,nao_conformidade,dias_medio_tratativa}' from t_ind)),
  ('acid_total',            '2',    (select j #>> '{atual,acidentes,acidentes}' from t_ind)),
  ('acid_com_afast',        '1',    (select j #>> '{atual,acidentes,com_afastamento}' from t_ind)),
  ('acid_cats',             '1',    (select j #>> '{atual,acidentes,cats}' from t_ind)),
  ('acid_dias_perdidos',    '10',   (select j #>> '{atual,acidentes,dias_perdidos}' from t_ind)),
  ('acid_ishikawa_metodo',  '3',    (select j #>> '{atual,acidentes,causas_ishikawa,Método}' from t_ind)),
  ('acid_tf_sem_dado',      null,   (select j #>> '{atual,acidentes,taxa_frequencia}' from t_ind)),
  ('dias_sem_acidente',     '6',    (select j #>> '{hoje,dias_sem_acidente_com_afastamento}' from t_ind)),
  ('inv_abertas_hoje',      '1',    (select j #>> '{hoje,investigacoes_abertas}' from t_ind)),
  ('acoes_criadas',         '2',    (select j #>> '{atual,acoes_5w2h,criadas}' from t_ind)),
  ('acoes_pct_no_prazo',    '100.0',(select j #>> '{atual,acoes_5w2h,pct_no_prazo}' from t_ind)),
  ('acoes_dias_fechamento', '5.0',  (select j #>> '{atual,acoes_5w2h,dias_medio_fechamento}' from t_ind)),
  ('acoes_vencidas_hoje',   '1',    (select j #>> '{hoje,acoes_vencidas}' from t_ind)),
  ('epi_entregas',          '2',    (select j #>> '{atual,epi,entregas}' from t_ind)),
  ('epi_sem_assinatura',    '1',    (select j #>> '{atual,epi,sem_assinatura}' from t_ind)),
  ('epi_ca_vencidos',       '1',    (select j #>> '{hoje,epi,ca_vencidos}' from t_ind)),
  ('epi_ca_30',             '1',    (select j #>> '{hoje,epi,ca_vence_30}' from t_ind)),
  ('epi_abaixo_minimo',     '1',    (select j #>> '{hoje,epi,abaixo_minimo}' from t_ind)),
  ('empresas_atendidas',    '1',    (select j #>> '{atual,empresas_atendidas}' from t_ind)),
  ('empresas_sem_atividade','0',    (select j #>> '{atual,empresas_sem_atividade}' from t_ind)),
  ('serie_12_meses',        '12',   (select jsonb_array_length(j -> 'series')::text from t_ind)),
  ('periodo_anterior_dias', '30',   (select j #>> '{periodo_anterior,dias}' from t_ind)),
  -- v398
  ('v398_drps_total',       '2',    (select j #>> '{atual,modulos,drps,total}' from t_ind)),
  ('v398_drps_concluidos',  '1',    (select j #>> '{atual,modulos,drps,concluidos}' from t_ind)),
  ('v398_qps_total',        '2',    (select j #>> '{atual,modulos,qps,total}' from t_ind)),
  ('v398_qps_concluidos',   '1',    (select j #>> '{atual,modulos,qps,concluidos}' from t_ind)),
  ('v398_drps_pend_hoje',   '1',    (select j #>> '{hoje,modulos,drps,pendentes}' from t_ind)),
  ('v398_qps_pend_hoje',    '1',    (select j #>> '{hoje,modulos,qps,pendentes}' from t_ind)),
  ('v398_drps_sem_atraso',  null,   (select j #>> '{hoje,modulos,drps,atrasados}' from t_ind)),
  -- 2 inspeções + 2 NCs + 1 ação + 1 investigação + 1 DRPS + 1 Questionário
  ('v398_pendencias_total', '8',    (select j #>> '{hoje,pendencias_total}' from t_ind)),
  ('v398_filtro_resp_vazio', null,  (select j #>> '{filtros,responsavel}' from t_ind))
) v(k, esperado, obtido);

-- v398: filtro por responsável (sem acento, sem caixa, espaços a mais)
create temp table t_resp as
select public.indicadores_seguranca(
  ((now() at time zone 'America/Sao_Paulo')::date - 29),
  (now() at time zone 'America/Sao_Paulo')::date,
  'EMP-TESTE-IND', null, '  jose   DA silva ') as j;
insert into t_r select k, esperado, obtido from (values
  ('v398_resp_insp_total',      '1',    (select j #>> '{atual,modulos,inspecoes,total}' from t_resp)),
  ('v398_resp_drps_total',      '1',    (select j #>> '{atual,modulos,drps,total}' from t_resp)),
  ('v398_resp_qps_total',       '1',    (select j #>> '{atual,modulos,qps,total}' from t_resp)),
  ('v398_resp_nc_total',        '0',    (select j #>> '{atual,modulos,nao_conformidade,total}' from t_resp)),
  ('v398_resp_pendencias',      '0',    (select j #>> '{hoje,pendencias_total}' from t_resp)),
  ('v398_resp_quimicos_null',   'null', (select coalesce(jsonb_typeof(j #> '{atual,analise_quimicos}'), 'null') from t_resp)),
  ('v398_resp_epi_hoje_null',   'null', (select coalesce(jsonb_typeof(j #> '{hoje,epi}'), 'null') from t_resp)),
  ('v398_resp_psico_null',      'null', (select coalesce(jsonb_typeof(j #> '{hoje,psicossocial}'), 'null') from t_resp)),
  ('v398_resp_filtro_eco',      'jose   DA silva', (select j #>> '{filtros,responsavel}' from t_resp)),
  ('v398_resp_maria_drps',      '1',    (select public.indicadores_seguranca((now() at time zone 'America/Sao_Paulo')::date - 29, (now() at time zone 'America/Sao_Paulo')::date,
                                            'EMP-TESTE-IND', null, 'maria souza') #>> '{hoje,modulos,drps,pendentes}'))
) v(k, esperado, obtido);

-- 2) Contra a consulta de conferência (mesmas regras do conferencia.sql, filtrando a empresa)
insert into t_r
select k, esperado, obtido from (values
  ('conf_insp_total',
     (select count(*)::text from public.inspecoes where id_empresa = 'EMP-TESTE-IND' and status <> 'DELETADA'
         and upper(trim(coalesce(tipo_criacao, ''))) <> 'RENOVACAO'
         and data_inspecao between (now() at time zone 'America/Sao_Paulo')::date - 29 and (now() at time zone 'America/Sao_Paulo')::date),
     (select j #>> '{atual,modulos,inspecoes,total}' from t_ind)),
  ('conf_nc_abertas',
     (select count(*)::text from public.relatorios_nao_conformidade_itens i join public.relatorios_nao_conformidade r using (id_relatorio)
       where r.id_empresa = 'EMP-TESTE-IND' and i.status_tratativa in ('ABERTA','EM_TRATAMENTO')),
     (select j #>> '{hoje,nc_abertas}' from t_ind)),
  ('conf_nc_vencidas',
     (select count(*)::text from public.relatorios_nao_conformidade_itens i join public.relatorios_nao_conformidade r using (id_relatorio)
       where r.id_empresa = 'EMP-TESTE-IND' and i.status_tratativa in ('ABERTA','EM_TRATAMENTO')
         and i.prazo < (now() at time zone 'America/Sao_Paulo')::date),
     (select j #>> '{hoje,nc_vencidas}' from t_ind)),
  ('conf_acid_afast',
     (select count(*)::text from public.investigacoes_acidente where id_empresa = 'EMP-TESTE-IND' and status <> 'DELETADA' and houve_afastamento
         and data_acidente between (now() at time zone 'America/Sao_Paulo')::date - 29 and (now() at time zone 'America/Sao_Paulo')::date),
     (select j #>> '{atual,acidentes,com_afastamento}' from t_ind)),
  ('conf_epi_ca_vencido',
     (select count(*)::text from public.epi_catalogo where empresa_id = 'EMP-TESTE-IND' and ativo and ca_validade < (now() at time zone 'America/Sao_Paulo')::date),
     (select j #>> '{hoje,epi,ca_vencidos}' from t_ind)),
  ('conf_epi_sem_assin',
     (select count(*)::text from public.epi_entregas e where e.empresa_id = 'EMP-TESTE-IND'
         and not exists (select 1 from public.epi_entrega_assinaturas s where s.id_entrega = e.id)),
     (select j #>> '{atual,epi,sem_assinatura}' from t_ind))
) v(k, esperado, obtido);

-- ── Escopo (decisão F + RLS) ─────────────────────────────────────────────────────────────────────────────────────────────
-- v397: o Técnico fica só com Inspeções (painel) + Indicadores, dentro da transação.
update public.usuarios set empresas_vinculadas = '{EMP-TESTE-IND}', modulos_permitidos = '{painel,indicadores_seguranca}'
 where email = 'juliannatere@gmail.com';
create temp table t_log as select count(*) n from public.rls_modulo_log;
grant all on t_log to authenticated;

set local role authenticated;
-- Técnico com a empresa vinculada, SEM filtro de empresa: deve ver só ela (3 inspeções no período).
select set_config('request.jwt.claims', '{"email":"juliannatere@gmail.com","role":"authenticated"}', true);
insert into t_r values ('tecnico_vinculado_insp', '3',
  (select public.indicadores_seguranca((now() at time zone 'America/Sao_Paulo')::date - 29, (now() at time zone 'America/Sao_Paulo')::date) #>> '{atual,modulos,inspecoes,total}'));
-- O mesmo Técnico pedindo uma empresa FORA do vínculo: a função não mostra nada (decisão F).
-- (Isolamento por unidade é da RLS das tabelas; no JCN a leitura das tabelas principais é aberta a quem tem o módulo,
--  igual às listas dos módulos. Ver docs/indicadores/PROMPT2.md.)
insert into t_r values ('tecnico_fora_do_vinculo_insp', '0',
  (select public.indicadores_seguranca((now() at time zone 'America/Sao_Paulo')::date - 29, (now() at time zone 'America/Sao_Paulo')::date,
          (select id_empresa from public.empresas where id_empresa <> 'EMP-TESTE-IND' order by id_empresa limit 1)) #>> '{atual,modulos,inspecoes,total}'));
insert into t_r values ('tecnico_fora_do_vinculo_pendentes_hoje', '0',
  (select public.indicadores_seguranca((now() at time zone 'America/Sao_Paulo')::date - 29, (now() at time zone 'America/Sao_Paulo')::date,
          (select id_empresa from public.empresas where id_empresa <> 'EMP-TESTE-IND' order by id_empresa limit 1)) #>> '{hoje,modulos,inspecoes,pendentes}'));
-- v397: módulos que o Técnico não tem vêm null ("sem acesso"), nunca 0.
create temp table t_tec as
select public.indicadores_seguranca((now() at time zone 'America/Sao_Paulo')::date - 29, (now() at time zone 'America/Sao_Paulo')::date) as j;
insert into t_r select k, esperado, obtido from (values
  ('v397_acesso_painel',          'true',   (select j #>> '{acesso,painel}' from t_tec)),
  ('v397_acesso_nc',              'false',  (select j #>> '{acesso,nao_conformidade}' from t_tec)),
  ('v397_nc_periodo_sem_acesso',  'null',   (select jsonb_typeof(j #> '{atual,modulos,nao_conformidade}') from t_tec)),
  ('v397_nc_bloco_sem_acesso',    'null',   (select jsonb_typeof(j #> '{atual,nao_conformidade}') from t_tec)),
  ('v397_nc_abertas_sem_acesso',  'null',   (select jsonb_typeof(j #> '{hoje,nc_abertas}') from t_tec)),
  ('v397_acid_sem_acesso',        'null',   (select jsonb_typeof(j #> '{atual,acidentes}') from t_tec)),
  ('v397_epi_hoje_sem_acesso',    'null',   (select jsonb_typeof(j #> '{hoje,epi}') from t_tec)),
  ('v397_serie_nc_sem_acesso',    'null',   (select jsonb_typeof(j #> '{series,0,ncs}') from t_tec)),
  ('v397_insp_continua',          '3',      (select j #>> '{atual,modulos,inspecoes,total}' from t_tec)),
  ('v397_insp_pendentes_hoje',    '2',      (select j #>> '{hoje,modulos,inspecoes,pendentes}' from t_tec)),
  ('v397_conformidade_hoje_null', 'null',   (select jsonb_typeof(j #> '{hoje,modulos,conformidade}') from t_tec)),
  -- pendências só dos módulos que tem: 2 inspeções + 1 ação 5W2H (as NCs da semente ficam fora)
  ('v397_pendencias_total',       '3',      (select j #>> '{hoje,pendencias_total}' from t_tec))
) v(k, esperado, obtido);
reset role;
insert into t_r values ('v397_sem_linha_no_log', (select n::text from t_log), (select count(*)::text from public.rls_modulo_log));
-- v397: sem o módulo Indicadores, a função recusa.
update public.usuarios set modulos_permitidos = '{painel}' where email = 'juliannatere@gmail.com';
set local role authenticated;
do $$ begin
  perform public.indicadores_seguranca((now() at time zone 'America/Sao_Paulo')::date - 29, (now() at time zone 'America/Sao_Paulo')::date);
  insert into t_r values ('v397_sem_modulo_recusado', 'erro 42501', 'aceitou');
exception when sqlstate '42501' then insert into t_r values ('v397_sem_modulo_recusado', 'erro 42501', 'erro 42501'); end $$;
reset role;

-- Período inválido é recusado.
do $$ begin
  perform public.indicadores_seguranca('2026-12-31', '2026-01-01');
  insert into t_r values ('periodo_invertido_recusado', 'erro 22023', 'aceitou');
exception when sqlstate '22023' then insert into t_r values ('periodo_invertido_recusado', 'erro 22023', 'erro 22023'); end $$;

select jsonb_build_object(
  'conferidos', (select count(*) from t_r),
  'falhas', (select coalesce(jsonb_agg(jsonb_build_object('k', k, 'esperado', esperado, 'obtido', obtido) order by k), '[]'::jsonb)
               from t_r where esperado is distinct from obtido)
) as resultado;

rollback;
