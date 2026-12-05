-- =============================================================================
-- Conferência dos contadores de Segurança do Trabalho (/modulos?c=seguranca)
-- SOMENTE LEITURA: só SELECT. Nada aqui grava, altera ou apaga.
--
-- Onde rodar: no banco de quem mostrou os números na tela.
--   * Painel SST: banco self-host (.107), no SQL Editor do Studio ou em psql.
--   * JCN: Supabase ieesssxgjzywrtiqdvmz (hoje só tem dados de teste).
-- Rodado como admin (postgres / service role), o resultado ignora a RLS: é o
-- que um ADMIN vê. O Técnico vê só as empresas de empresas_vinculadas.
--
-- Cada bloco roda sozinho. Se uma tabela não existir num dos bancos, pule o bloco.
--
-- Como comparar com a tela (página de módulos, sem unidade ativa):
--   * "total_real" é o número certo; "selo_hoje" é o que o card mostra hoje
--     (o Início busca no máximo 200 linhas, então o selo nunca passa de 200).
--   * "pendente_real" conta TODOS os registros; "pendente_hoje" é calculado
--     só sobre as 200 linhas mais recentes (por updated_at), como o Início faz.
-- =============================================================================


-- 1) Visão geral: os 8 cards que têm contador no Início -----------------------
with
insp as (
  select status, updated_at, created_at from inspecoes where status <> 'DELETADA'
),
conf as (
  select status, updated_at, created_at from relatorios_conformidade
),
rnc as (
  select status, updated_at, created_at from relatorios_nao_conformidade
),
apr as (
  select status, updated_at, created_at from apreciacoes_maquinas
),
quim as (
  select null::text as status, updated_at, created_at from analises_quimicos
),
aet as (
  select status, updated_at, created_at from aet_relatorios
  where id_inspecao is null or enviado_modulo_em is not null
),
aep as (
  select status, updated_at, created_at from aep_relatorios
  where id_inspecao is null or enviado_modulo_em is not null
),
todos as (
  select 'Inspeções' as card, * from insp
  union all select 'Relatório de Conformidade', * from conf
  union all select 'Relatório de Não Conformidade', * from rnc
  union all select 'Apreciação de Máquinas', * from apr
  union all select 'Análise de Químicos', * from quim
  union all select 'AET', * from aet
  union all select 'AEP', * from aep
),
marcado as (
  select card,
         upper(coalesce(status, '')) in
           ('RASCUNHO','EM_ANDAMENTO','ABERTA','EM_TRATAMENTO','PENDENTE') as pendente,
         coalesce(updated_at, created_at) >= now() - interval '30 days'      as recente,
         row_number() over (partition by card
                            order by updated_at desc nulls last)             as pos
  from todos
)
select card,
       count(*)                                      as total_real,
       least(count(*), 200)                          as selo_hoje,
       count(*) filter (where pendente)              as pendente_real,
       count(*) filter (where pendente and pos <= 200) as pendente_hoje,
       count(*) filter (where recente)               as novos_30d_real,
       count(*) filter (where recente and pos <= 200)  as novos_30d_hoje
from marcado
group by card
order by card;


-- 2) Status gravados por módulo (para achar grafia diferente ou nulo) --------
select 'inspecoes' as tabela, status, count(*) from inspecoes group by status
union all select 'relatorios_conformidade', status, count(*) from relatorios_conformidade group by status
union all select 'relatorios_nao_conformidade', status, count(*) from relatorios_nao_conformidade group by status
union all select 'apreciacoes_maquinas', status, count(*) from apreciacoes_maquinas group by status
union all select 'aet_relatorios (visível)', status, count(*) from aet_relatorios
  where id_inspecao is null or enviado_modulo_em is not null group by status
union all select 'aep_relatorios (visível)', status, count(*) from aep_relatorios
  where id_inspecao is null or enviado_modulo_em is not null group by status
union all select 'investigacoes_acidente', status, count(*) from investigacoes_acidente group by status
order by 1, 2;


-- 3) Inspeções: renovação de documento entra ou não? -------------------------
-- O dashboard de Inspeções tira as renovações; a lista e o Início contam.
select count(*)                                                        as com_renovacao,
       count(*) filter (where upper(trim(coalesce(tipo_criacao,''))) <> 'RENOVACAO') as sem_renovacao,
       count(*) filter (where status = 'EM_ANDAMENTO')                 as em_andamento,
       count(*) filter (where status = 'RASCUNHO')                     as rascunho,
       count(*) filter (where status = 'CONCLUIDA')                    as concluida
from inspecoes
where status <> 'DELETADA';


-- 4) Não Conformidade: relatórios x itens de NC -------------------------------
-- O selo do card conta RELATÓRIOS; "pendente" hoje = relatório em RASCUNHO.
-- As tratativas (itens) nunca entram em contador nenhum.
select (select count(*) from relatorios_nao_conformidade)                         as relatorios,
       (select count(*) from relatorios_nao_conformidade where status = 'RASCUNHO') as relatorios_rascunho,
       count(i.*)                                                                  as itens_nc,
       count(*) filter (where i.status_tratativa in ('ABERTA','EM_TRATAMENTO'))    as itens_abertos,
       count(*) filter (where i.status_tratativa in ('ABERTA','EM_TRATAMENTO')
                          and i.prazo < (now() at time zone 'America/Sao_Paulo')::date) as itens_vencidos,
       count(*) filter (where i.criticidade = 'ALTA'
                          and i.status_tratativa in ('ABERTA','EM_TRATAMENTO'))    as abertos_alta
from relatorios_nao_conformidade_itens i;


-- 5) Apreciação de Máquinas: por que tudo está pendente ----------------------
-- Finalizar só libera com todos os itens avaliados; assinar o PDF não muda status.
select a.status,
       count(*)                                              as laudos,
       count(*) filter (where a.finalizado_em is not null)   as com_finalizado_em,
       count(*) filter (where exists (
         select 1 from apreciacoes_maquinas_itens it
         where it.id_apreciacao = a.id_apreciacao and it.situacao = 'PENDENTE'))
                                                             as com_item_pendente
from apreciacoes_maquinas a
group by a.status;
-- Obs.: se o nome das colunas de ligação for outro no seu banco, confira com
--   select column_name from information_schema.columns
--   where table_name = 'apreciacoes_maquinas_itens';


-- 6) Investigação de Acidente (card sem contador hoje) -----------------------
select count(*)                                                  as investigacoes,
       count(*) filter (where status = 'RASCUNHO')               as abertas,
       count(*) filter (where status = 'CONCLUIDA')              as concluidas,
       count(*) filter (where houve_afastamento)                 as com_afastamento,
       count(*) filter (where numero_cat is not null and numero_cat <> '') as com_cat,
       coalesce(sum(dias_afastamento) filter (where houve_afastamento), 0) as dias_perdidos,
       max(data_acidente) filter (where houve_afastamento)       as ultimo_com_afastamento,
       (now() at time zone 'America/Sao_Paulo')::date
         - max(data_acidente) filter (where houve_afastamento)   as dias_sem_acidente_c_afast
from investigacoes_acidente
where status <> 'DELETADA';


-- 7) Gestão de EPI (card sem contador hoje) ----------------------------------
with hoje as (select (now() at time zone 'America/Sao_Paulo')::date as d)
select (select count(*) from epi_catalogo where ativo)                                   as itens_ativos,
       (select count(*) from epi_catalogo, hoje where ativo and ca_validade < hoje.d)     as ca_vencido,
       (select count(*) from epi_catalogo, hoje
         where ativo and ca_validade >= hoje.d and ca_validade <= hoje.d + 30)           as ca_vence_30d,
       (select count(*) from epi_entregas)                                               as entregas,
       (select count(*) from epi_entregas e
         where not exists (select 1 from epi_entrega_assinaturas s where s.id_entrega = e.id)) as entregas_sem_assinatura;


-- 8) Consolidação Psicossocial (card sem contador hoje) -----------------------
-- A "situação" (sem / pendente / concluída) é calculada no navegador
-- (lib/consolidacao/dashboard.ts). Aqui vai só a base para conferência:
select tipo, count(*) as grupos from empresa_grupos group by tipo;
