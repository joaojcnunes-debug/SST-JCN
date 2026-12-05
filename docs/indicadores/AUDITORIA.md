# Auditoria dos contadores de Segurança do Trabalho

Prompt 0 do card "Indicadores". Só leitura: nenhum código foi alterado.
Data: 05/12/2026. Código auditado: JCN (`sst-jcn-skin`).

- **O Painel tem o mesmo código.** O `lib/hooks/useHomeStats.ts` da `cutover/2026-06-26` tem os mesmos `.limit(200)` nas mesmas linhas.
- **Os números do print são do Painel.** O banco do JCN só tem dados de teste (6 inspeções, 7 AEPs, 5 apreciações, nenhum relatório de conformidade, de NC ou AET). Por isso, a coluna "Número esperado" da tabela-resumo sai de `conferencia.sql` rodado no banco do Painel (.107), que daqui eu não alcanço.

Legenda: **CONFIRMADO** (visto no código ou no banco), **NÃO OCORRE**, **SUSPEITO** (possível, não comprovado).

---

## 0. Como o Início monta os números (vale para os 8 cards com contador)

- **Onde:** `app/(hub)/modulos/page.tsx`. A lista `CARDS` vai das linhas 70 a 168, e o rodapé do card (`HubCard`) das linhas 1052 a 1093. Os números vêm de `lib/hooks/useHomeStats.ts`.
- **Consulta:** cada módulo tem uma `useQuery` com a chave `["home-stats-<mod>", empresasVinculadas]`. Cada uma traz até **200 linhas** (`.limit(200)`), ordenadas por `updated_at desc`. Nenhuma usa `count: 'exact'`.
- **Contas** (`calcStats`):
  - total = `rows.length`;
  - pendente = status em RASCUNHO / EM_ANDAMENTO / ABERTA / EM_TRATAMENTO / PENDENTE, sem diferenciar maiúscula. Status nulo **não** é pendente;
  - recente = `updated_at` (senão `created_at`) nos últimos 30 dias, no relógio do navegador.
- **Rodapé:** o selo `{total}` tem a dica "Total no período", mas não existe período. Ao lado aparece "N pendentes"; se não houver pendente, "N novos (30d)"; se não houver nada, "Nenhum registro ainda" ou "Tudo em dia". Os cards são ordenados por pendentes (linha ~350), e o card da categoria soma os pendentes (linha ~576).
- **Quem vê o quê:** o Técnico filtra por `empresas_vinculadas` (`.in("id_empresa", …)`), e o Admin vê tudo. A RLS vale por cima.
- **A unidade ativa não é aplicada** (as listas dos módulos aplicam, com `inUnidade`).
- **Cache:** `lib/providers.tsx:26-28` tem staleTime de 5 min e não recarrega ao voltar para a aba. Só `lib/hooks/useErgonomiaInspecao.ts:141,367,388` invalida `home-stats-*`.

### Checagem (a)–(j) no Início

| | Situação | Onde |
|---|---|---|
| a) limite usado como contagem | **CONFIRMADO.** É o "200" da AEP e das Inspeções. Os pendentes também saem só das 200 linhas mais recentes | `useHomeStats.ts:146,166,186,206,230,251,272,295,322` |
| b) pendentes e total de fontes diferentes | **CONFIRMADO** (só no sentido): em NC, o total e os pendentes são de relatórios, não de itens. Ver §3 | `useHomeStats.ts:183` |
| c) grafia do status / nulo | NÃO OCORRE. As grafias batem com o banco (CONCLUIDA nas inspeções; CONCLUIDO na AEP/AET; FINALIZADO na Apreciação/Conformidade/NC), e nulo não é pendente | `useHomeStats.ts:80-90` |
| d) datas | **CONFIRMADO.** "Recente" usa `updated_at`/`created_at` (edição conta como "novo"), não a data do evento, e a janela de 30 dias usa o relógio do navegador | `useHomeStats.ts:71-77` |
| e) filtros que o contador ignora | **CONFIRMADO.** O Início não aplica a unidade ativa, e as listas aplicam | — |
| f) cache | **CONFIRMADO.** Nenhuma mutação dos módulos invalida `home-stats-*` (exceto a aba de ergonomia da inspeção). O número fica velho por até 5 min | `lib/providers.tsx:26-28` |
| g) duplicidade por join | NÃO OCORRE. As consultas não fazem join | — |
| h) rótulos | **CONFIRMADO.** "Total no período" não tem período; Químicos mostra "novos (30d)" ao lado de "pendentes" | `modulos/page.tsx:1052-1093` |
| i) cards sem contador | **CONFIRMADO.** Investigação, EPI e Consolidação usam `skipStats` + texto fixo | `modulos/page.tsx:143-167` |
| j) divisão por zero | NÃO OCORRE. O Início não calcula percentual | — |

---

## 1. Inspeções

- **Início:** `inspecoes` com `.neq("status","DELETADA")` e `.limit(200)`. Pendente = RASCUNHO + EM_ANDAMENTO.
- **Dashboard** (`app/(app)/dashboard/page.tsx`):
  - busca tudo com `fetchAllRows` e `.range()` (`:103-116`), na chave `["dashboard-stats","inspecoes"]`, e aplica a unidade (`:434`);
  - cartões Total / Em andamento / Concluídas / Rascunho (`:440-449`) contam **sem as renovações de documento** (`ehRenovacao(tipo_criacao)`, `:440`);
  - gráfico por mês no fuso de São Paulo.
- **Lista:** `lib/hooks/useInspecao.ts` usa `count:"exact"` + `.range` (`:424,443`). As pílulas usam `fetchAllRows` (`:468`). O período segue a conclusão em São Paulo (`lib/inspecoes/periodo.ts:46-67`).
- **Status possíveis:** RASCUNHO, EM_ANDAMENTO, CONCLUIDA, DELETADA (exclusão lógica).

| | Situação | Onde |
|---|---|---|
| a) | **CONFIRMADO** no Início (200). NÃO OCORRE no dashboard nem na lista | `useHomeStats.ts:146` |
| b) / h) | **CONFIRMADO.** O dashboard tira as RENOVACAO, a lista e o Início não. O cartão "Total Inspeções" abre a lista com outro total. No JCN não aparece porque não há renovação; no Painel pode haver | `dashboard/page.tsx:440`; `useInspecao.ts:371` |
| e) | SUSPEITO. O dashboard não filtra `empresas_vinculadas` no código e depende só da RLS | `dashboard/page.tsx:103-116` |
| f) | OK no dashboard (`dashboard-stats` é invalidado em `inspecoes/page.tsx:138`, `[id]/page.tsx:183,272`, `nova/page.tsx:283`); no Início, não | — |
| c), d), g), j) | NÃO OCORRE | `dashboard/page.tsx:371` (j protegido) |

**Ações 5W2H** (`app/(app)/acoes/page.tsx`, `lib/hooks/useAcoes.ts:11-29`): `select("*")` sem paginação.
- (a) SUSPEITO: teto de 1000 linhas do PostgREST.
- (e) **CONFIRMADO**: as pílulas contam todas as ações, ignorando o filtro de empresa (`acoes/page.tsx:150-160`).
- Status com caixa mista: `Pendente`, `Em Andamento`, `Concluida`, `Cancelada`.

## 2. Relatório de Conformidade

- **Início:** `relatorios_conformidade`, sem filtro de exclusão. A exclusão apaga a linha e guarda uma cópia em `registros_excluidos` (`lib/hooks/useLixeira.ts:143-170`). Pendente = RASCUNHO.
- **Módulo** (`app/(app)/relatorio-conformidade/page.tsx:24-28`; `lib/hooks/useRelatoriosConformidade.ts:26-40`, sem paginação): Total, Finalizados (`FINALIZADO`) e Rascunho = total − finalizados.
- **Status:** RASCUNHO e FINALIZADO, com CHECK no banco (`v32…sql:29`). O "pendente" do Início é o mesmo "Rascunho" do módulo.

| | Situação | Onde |
|---|---|---|
| a) | **CONFIRMADO** no Início (200); SUSPEITO no módulo (1000) | — |
| h) | **CONFIRMADO.** O card diz "7 pendentes", e o módulo chama de "Rascunho". Proposta: trocar para "em rascunho" | `modulos/page.tsx:1052-1093` |
| h) | SUSPEITO. O "Avaliação %" do detalhe = (CONFORME + N/A) ÷ itens visíveis. Não existe NÃO_CONFORME, então PENDENTE junta "não avaliado" com "não conforme" | `[id]/page.tsx:663-668` |
| f) | OK no módulo; não invalida o Início | `:220,754`, `:292-293` |
| b), c), g), j) | NÃO OCORRE | — |

## 3. Relatório de Não Conformidade

- **Início:** `relatorios_nao_conformidade`. O selo é o **número de relatórios**, e "pendente" é **relatório em rascunho** (`useHomeStats.ts:183`).
- **Módulo** (`relatorio-nao-conformidade/page.tsx:21-35`; `lib/hooks/useRelatoriosNaoConformidade.ts:27-41`, sem paginação): "Total de relatórios", "Finalizados" e "Em rascunho".
- **As NCs de verdade** ficam em `relatorios_nao_conformidade_itens`:
  - `criticidade` ALTA / MEDIA / BAIXA;
  - `status_tratativa` ABERTA / EM_TRATAMENTO / ENCERRADA;
  - `prazo`.
  Elas só são contadas no detalhe de um relatório (`[id]/page.tsx:113-115`).

| | Situação | Onde |
|---|---|---|
| b) | **CONFIRMADO.** "27 / 7 pendentes" = 27 relatórios, 7 em rascunho. ABERTA e EM_TRATAMENTO estão na lista de pendentes do Início, mas a tabela de itens nunca é consultada; nenhum painel mostra NC aberta ou vencida | `useHomeStats.ts:80-90,183` |
| h) | **CONFIRMADO.** O texto do card fala em itens, e o número é de relatórios | `modulos/page.tsx` (card `nao_conformidade`) |
| f) | SUSPEITO. Salvar sem internet atualiza só o detalhe; a lista fica velha até sincronizar | `useRelatoriosNaoConformidade.ts:192` |
| a) | **CONFIRMADO** no Início; SUSPEITO no módulo (1000) | — |
| c), g), j) | NÃO OCORRE | — |

## 4. AEP

- **Início:** `aep_relatorios` com `.or(FILTRO_VISIVEL_NO_MODULO)`, ou seja, AEP avulsa ou AEP da inspeção já enviada ao módulo (`lib/hooks/useAep.ts:138`). Não é exclusão lógica: a exclusão apaga a linha.
- **Lista e dashboard:** `useAepRelatorios` (`useAep.ts:140-165`), tabela inteira. A lista está em `app/(aep)/aep/page.tsx:30-36` e o dashboard em `app/(aep)/aep/dashboard/page.tsx:26-40`.
- **Status:** RASCUNHO, EM_ANDAMENTO e CONCLUIDO (constraint em `v266`). Concluir grava CONCLUIDO; reabrir grava EM_ANDAMENTO (`lib/hooks/useLaudoSessoes.ts:101`).

| | Situação | Onde |
|---|---|---|
| a) | **CONFIRMADO** no Início (200); SUSPEITO no módulo (1000) | `useAep.ts:147-151` |
| c) | SUSPEITO. A AEP de inspeção é "entregue" quando a inspeção conclui, mas o status dela pode continuar RASCUNHO e contar como pendente | `useAep.ts:169-175,242-244` |
| d) | O período da lista compara `data_elaboracao` como texto (data certa); o Início usa `updated_at` | `lib/aep/filtros-lista.ts:78-80` |
| e) | **CONFIRMADO.** O dashboard não aplica a unidade, e a lista aplica | `dashboard/page.tsx:26` vs `page.tsx:31-32` |
| f) | **CONFIRMADO.** Criar, salvar, excluir, concluir e reabrir não invalidam `home-stats-aep` | `useAep.ts:347,402,426`; `useLaudoSessoes.ts:90` |
| h) | SUSPEITO. "Requer AET" usa o `necessita_aet` gravado, que só é recalculado ao editar o setor. "Riscos Ident." conta a lista antiga `setor.riscos`, não a matriz AIHA | `dashboard/page.tsx:39-40` |
| b), g), j) | NÃO OCORRE | — |

## 5. AET

- **Início e módulo:** mesma regra de visibilidade da AEP. O hook está em `lib/hooks/useAet.ts:73-97`, a lista em `app/(aet)/aet/page.tsx:70-72` e o dashboard em `app/(aet)/aet/dashboard/page.tsx:130-157`.
- **Status:** RASCUNHO e CONCLUIDO, em coluna de texto sem constraint (`v107`).

| | Situação | Onde |
|---|---|---|
| a) | **CONFIRMADO** no Início; SUSPEITO no módulo (1000) | — |
| c) | SUSPEITO. Sem constraint no banco, e a AET de inspeção pode ficar RASCUNHO | — |
| d) | **CONFIRMADO.** "Este mês" usa `created_at` no fuso do navegador, não `data_elaboracao` nem `concluido_em` | `dashboard/page.tsx:138-141` |
| e) | **CONFIRMADO.** O dashboard não aplica a unidade | `dashboard/page.tsx:130` |
| f) | **CONFIRMADO.** As mutações não invalidam `home-stats-aet` | `useAet.ts:206,278,300` |
| h) | O cartão "Rascunho" tem o subtítulo "em andamento" | `dashboard/page.tsx:~190-200` |
| b), g), j) | NÃO OCORRE | `dashboard/page.tsx:230,257` |

## 6. Apreciação de Máquinas (NR-12)

- **Início:** `apreciacoes_maquinas` sem filtro (não há exclusão lógica nem envio ao módulo). Pendente = RASCUNHO.
- **Módulo:**
  - `app/(apreciacao-maquinas)/apreciacao-maquinas/page.tsx:45-48,117-141`: Total, Finalizadas e Rascunho = total − FINALIZADO;
  - máquinas e risco HRN vêm de `useApreciacaoDashboard` (`lib/hooks/useFichasMaquina.ts:399-432`), que lê `apreciacao_fichas_maquina` e `apreciacao_riscos_hrn` inteiras.
- **"16 de 16 pendentes" é dado real, não erro de conta:**
  - O status só vai para FINALIZADO (e grava `finalizado_em`) pelo botão **Finalizar** (`lib/hooks/useApreciacoesMaquinas.ts:290-294`; `[id]/page.tsx:333-343`).
  - O botão só libera com **todos os itens de todas as máquinas avaliados**, sem nenhum PENDENTE (`[id]/page.tsx:246-249`).
  - **Assinar o PDF não muda o status** (`[id]/laudo/page.tsx:559-562`). Provavelmente a equipe assina e entrega sem clicar em Finalizar.
  - No JCN, 3 dos 5 laudos ainda têm item PENDENTE (bloco 5 do `conferencia.sql`).

| | Situação | Onde |
|---|---|---|
| a) | **CONFIRMADO** no Início. SUSPEITO, com risco maior, no painel de máquinas e HRN: todas as fichas e riscos numa consulta só, sem paginação | `useFichasMaquina.ts:405-408` |
| b) | **CONFIRMADO.** Total, Finalizadas e Rascunho vêm de `apreciacoes_maquinas`; Máquinas e HRN, de outras tabelas | `page.tsx:45-80` |
| c) | NÃO OCORRE. Só existem RASCUNHO e FINALIZADO (`types.ts:1683`), e o Início trata certo | — |
| e) | **CONFIRMADO.** Máquinas e HRN respeitam a busca e o status; Total, Finalizadas e Rascunho não | `page.tsx:45-48` vs `:65-80` |
| f) | **CONFIRMADO.** Nada invalida `home-stats-apreciacao-maquinas` | `useApreciacoesMaquinas.ts:203,310,340` |
| h) | **CONFIRMADO.** "Risco das máquinas avaliadas" conta linhas de risco HRN, não máquinas | `useFichasMaquina.ts:417-426` |
| d), g), j) | NÃO OCORRE | — |

## 7. Análise de Químicos

- **Início:** `analises_quimicos`. A tabela **não tem status**, então pendente é sempre 0 e o card mostra "novos (30d)". O Técnico também vê as análises sem empresa (`id_empresa` nulo).
- **Módulo:** `total = analises.length` (`app/(analise-quimicos)/analise-quimicos/page.tsx:13`), sem filtro de unidade nem de empresa.

| | Situação | Onde |
|---|---|---|
| d) / h) | **CONFIRMADO.** "Novos (30d)" usa `updated_at`, então uma edição também conta como novo. A unidade é diferente da dos outros cards | `useHomeStats.ts:76-77,98` |
| e) | **CONFIRMADO.** As análises gerais (sem empresa) entram no total de todo Técnico | `useAnalisesQuimicos.ts:59-74` |
| f) | **CONFIRMADO.** As mutações não invalidam `home-stats-quimicos` | `useAnalisesQuimicos.ts:279,303,324` |
| h) | "Insalubre" e "Carcinogênico" do histórico vêm de texto livre da IA (`startsWith("SIM")`) | `historico/page.tsx:91-96` |
| a) | **CONFIRMADO** no Início; SUSPEITO no módulo (1000) | — |

## 8. Investigação de Acidente (sem contador hoje)

- **Tabela `investigacoes_acidente`** (`v84`, `v85`, `v114`):
  - `data_acidente`, que é diferente de `data_investigacao` e de `created_at`;
  - `tipo_acidente` TIPICO / TRAJETO / DOENCA e `gravidade` LEVE / GRAVE / FATAL, sem CHECK no banco;
  - `houve_afastamento`, `dias_afastamento`, `numero_cat`, `data_cat`, `causas_imediatas`, `causas_basicas`, `cinco_porques`, `ishikawa`, `qtd_acidentados`, `consequencias`.
- **Status:** RASCUNHO (padrão: toda investigação aberta é rascunho), CONCLUIDA (escolha manual) e DELETADA (exclusão lógica). Ações em `investigacao_acoes` (Pendente / Em Andamento / Concluida / Cancelada).
- **Já existe** "dias sem acidente com afastamento" (`useUltimoAcidenteAfastamento.ts:21-28`, `diasSemAcidente.ts:9-15`, hoje em São Paulo).
- **HHT (horas-homem trabalhadas) não existe** em nenhuma tabela de SST. Sem esse dado não dá para calcular a Taxa de Frequência e a Taxa de Gravidade (NBR 14280).

| | Situação | Onde |
|---|---|---|
| **segurança** | **CONFIRMADO no banco do JCN.** `investigacao_acoes` tem as políticas "auth read" e "auth write" com `true`: com acesso ao módulo, qualquer usuário lê e grava ações de **todas as empresas**. A política `rls_modulo` só confere o acesso ao módulo, não a empresa | `supabase/fila/v113_investigacao_acoes.sql`; `pg_policies` |
| a) | SUSPEITO. A lista não pagina (1000) | `useInvestigacaoAcidente.ts:38-44` |
| f) | **CONFIRMADO.** Salvar e excluir não invalidam `ultimo-acidente-afastamento` | `useInvestigacaoAcidente.ts:116-119,168` |
| dado | SUSPEITO. `dias_afastamento` continua gravado quando o afastamento é desmarcado; ao somar dias perdidos, filtre `houve_afastamento` | `[id]/page.tsx:358-359` |
| c), d), e), j) | NÃO OCORRE | — |

**Número proposto para o card:** "N investigações abertas" (`status = 'RASCUNHO'`, com `count: 'exact', head: true`). Linha de baixo: "X dias sem acidente c/ afastamento", com o hook que já existe.

## 9. Gestão de EPI (sem contador hoje)

- **Tabelas:**
  - `epi_catalogo`: `ca_numero`, `ca_validade`, `estoque_minimo`, `ativo`, `empresa_id`. A exclusão apaga a linha;
  - saldo na view `v_epi_saldo`;
  - `epi_entregas`: `data_entrega` e `total_itens`; o status é sempre "entregue";
  - ficha assinada = existe linha em `epi_entrega_assinaturas`.
- **Não existe vida útil nem periodicidade de troca:** "trocas previstas" fica sem dado.
- **Contadores que já existem** (uma empresa por vez; não há visão consolidada): C.A. vencido ou vencendo em 30 dias, abaixo do mínimo, assinada / não assinada.
- **Escopo:** a RLS (`epi_caller_interno()`) libera qualquer usuário interno; o Técnico **não** fica restrito às empresas vinculadas.

| | Situação | Onde |
|---|---|---|
| a) | **CONFIRMADO.** Entregas `.limit(300)`, movimentações `.limit(500)`, auditoria `.limit(5000)` (o servidor corta em 1000) | `lib/hooks/useEpi.ts:351,184,520` |
| d) | **CONFIRMADO.** A data sugerida da entrega usa `toISOString()` (UTC): depois das 21h, a entrega sai com a data de amanhã | `components/epi/EpiEntregasTab.tsx:34-35` |
| f) | **CONFIRMADO.** Assinar não atualiza a aba de auditoria | `useEpi.ts:490-492` |
| g) | SUSPEITO, para o futuro: contar entregas por join com os itens duplica. Use `total_itens` ou conte em `epi_entregas` | — |
| c), j) | NÃO OCORRE | — |

**Número proposto:** "N C.A. vencidos ou vencendo em 30 dias" (`ativo` e `ca_validade <= hoje em SP + 30`). Linhas de baixo: fichas sem assinatura e itens abaixo do mínimo. As duas precisam de uma RPC, porque a view de saldo não traz o mínimo.

## 10. Consolidação Psicossocial (sem contador hoje)

- **Tabelas:**
  - `empresa_grupos` (GRUPO / CONSOLIDACAO), `psico_setor_canonico` e `psico_setor_depara`;
  - execuções, itens (`nivel`) e validações, que só aceitam inserção;
  - pareceres CONFIRMAR / AET / DESCARTAR, fechamentos e reaberturas.
- **Dashboard** (`consolidacao-grupo/dashboard/page.tsx`): situação sem / pendente / concluída, pela regra de `lib/consolidacao/dashboard.ts:32-36`; funil, riscos sem intervenção, conversão em venda e tempo por pessoa.
- **Escopo:** só a RLS (`psico_caller_interno` + `caller_pode_ver_empresa`).

| | Situação | Onde |
|---|---|---|
| a) | SUSPEITO. DRPS e QPS não paginam | `lib/riscos-psicossociais/carregar.ts:154-161,217-222` |
| c) | SUSPEITO. A AEP entra só com CONCLUIDO; DRPS e QPS entram também com ENVIADO_CLIENTE | `carregar-conciliacao.ts:48`; `sinalizacao.ts:134` |
| e) | **CONFIRMADO, de propósito:** o período só afeta vendas e tempo, não a situação nem o funil | `dashboard/page.tsx:173-176` |
| d), f), j) | NÃO OCORRE | — |

**Número proposto:** "N conciliações pendentes", com a mesma regra do dashboard. O cálculo é pesado e convém virar RPC. Alternativa leve: "N empresas com AEP/DRPS concluído e sem consolidação".

---

## Tabela-resumo

"Número na tela" é o do print do Painel. "Número esperado" sai do bloco indicado do `conferencia.sql`, rodado no banco do Painel (.107).

| Card | Número na tela | Número esperado (SQL) | Erro | Gravidade | Correção proposta |
|---|---|---|---|---|---|
| Inspeções | 200 | bloco 1 `total_real` (a memória fala em ~231) | (a) limite de 200 usado como total; (b/h) renovação conta no Início e na lista, mas não no dashboard; (f) cache | **Alta** | contar no banco (`count: 'exact', head: true`); uma regra única para renovação; invalidar `home-stats-*` |
| AEP | 200 | bloco 1 `total_real` | (a) limite de 200; pendentes só das 200 mais recentes; (e) dashboard sem unidade; (f) cache | **Alta** | contar no banco; aplicar unidade no dashboard; invalidar |
| Apreciação de Máquinas | 16 de 16 pendentes | bloco 1 + bloco 5 (`com_item_pendente`) | conta certa, mas assinar o laudo não finaliza; (b/e/h) cartões internos misturam tabelas e filtros | Média | decidir com vocês: lembrar de Finalizar ao assinar, ou contar "assinado" como concluído |
| Relatório de Conformidade | 7 pendentes | bloco 1 (`pendente_real` = rascunhos) | (h) "pendentes" é rascunho | Baixa | trocar o texto para "em rascunho" |
| Relatório de Não Conformidade | 27 / 7 pendentes | bloco 4 (`relatorios`, `itens_abertos`, `itens_vencidos`) | (b/h) conta relatórios, não NCs; nenhuma NC aberta ou vencida aparece | **Alta** | card mostrar "NCs abertas" (itens ABERTA/EM_TRATAMENTO) e vencidas |
| Análise de Químicos | 39 novos (30d) | bloco 1 `novos_30d_real` | (h) unidade diferente; (d) edição conta como novo; (e) análises sem empresa | Média | contar por `created_at` e mudar o texto para "analisados (30d)"; separar as gerais |
| AET | — | bloco 1 | (a) limite; (d) "este mês" por `created_at`; (e) sem unidade; (f) cache | Média | como na AEP; usar `concluido_em` / `data_elaboracao` |
| Investigação de Acidente | sem número | bloco 6 | (i) sem contador; **RLS aberta em `investigacao_acoes`**; (f) cache de dias sem acidente | **Alta** (RLS) | corrigir a RLS; card "N abertas · X dias sem acidente c/ afastamento" |
| Gestão de EPI | sem número | bloco 7 | (i) sem contador; (a) `.limit(300/500)`; (d) data da entrega em UTC; Técnico vê todas as empresas | Média | card "N C.A. vencidos/vencendo"; paginar; data em SP |
| Consolidação Psicossocial | sem número | bloco 8 (base) | (i) sem contador; cálculo só no navegador | Baixa | RPC com a regra do dashboard; card "N pendentes" |
| (todos) | "Total no período" | — | (h) não existe período; (e) Início sem unidade ativa; (f) cache de 5 min | Média | trocar a dica do selo; aplicar a unidade ativa; invalidar ao salvar |

**No JCN** (banco de teste), o `conferencia.sql` rodou inteiro e bateu com a tela:
- Inspeções 6 (4 pendentes), AEP 7 (4), Apreciação 5 (5);
- Conformidade, NC e AET 0;
- 1 investigação aberta;
- EPI: 12 entregas, 1 sem assinatura.

Abaixo de 200 o limite não aparece; por isso o erro só se vê no Painel.

### Depois do Prompt 1 (JCN 0.3.376, banco v395)

Decisões (05/12/2026): A) apreciação assinada e não finalizada continua em rascunho; B) o card de NC conta NCs (itens); C) renovação de documento fora do Início; D) status vazio não é pendente.

| Card | Antes | Agora (conta no banco, regra de `lib/indicadores/status.ts`) | Número no JCN | Conferir no Painel |
|---|---|---|---|---|
| Inspeções | até 200 · "N pendentes" | total real sem renovação · "N em aberto" (RASCUNHO + EM_ANDAMENTO) | 6 · 4 em aberto | bloco 3 `sem_renovacao` |
| AEP | até 200 · "N pendentes" | total real visível no módulo · "N em aberto" | 7 · 4 em aberto | bloco 1 `total_real` / `pendente_real` |
| AET | até 200 | total real · "N em aberto" | 0 | bloco 1 |
| Apreciação de Máquinas | até 200 · "N pendentes" | total real · "N em rascunho" | 5 · 5 em rascunho | bloco 1 |
| Relatório de Conformidade | até 200 · "N pendentes" | total real · "N em rascunho" | 0 | bloco 1 |
| Relatório de Não Conformidade | relatórios · rascunhos | **NCs (itens)** · "N NCs abertas · M vencidas" (ABERTA/EM_TRATAMENTO; vencida = prazo antes de hoje em SP) | 0 (teste: 3 · 2 abertas · 1 vencida → encerrar uma pela tela → 3 · 1 aberta, sem F5) | bloco 4 `itens_nc` / `itens_abertos` / `itens_vencidos` |
| Análise de Químicos | até 200 · "novos (30d)" por `updated_at` | total real · "N analisados (30d)" por `created_at`, janela em SP | 0 | bloco 1 `novos_30d_real` (usa `coalesce(updated_at, created_at)`: pode dar um pouco a mais) |
| Investigação / EPI / Psicossocial | sem número | sem número (Prompt 2) | — | blocos 6, 7, 8 |

**Também corrigido:**
- **Unidade ativa:** os cards agora contam só as empresas da unidade escolhida. No JCN, com outra unidade, todos os cards ficam em 0.
- **Cache:**
  - um `MutationCache` invalida `["home-stats"]` e "dias sem acidente" depois de qualquer gravação;
  - as contagens recarregam sempre que a tela abre.
- **Segurança:** a v395 restringiu `investigacao_acoes` à empresa da investigação. O ensaio foi numa transação desfeita: Técnico de outra unidade não lê nem grava (42501); Técnico da mesma unidade e Admin, sim.
- **Datas em São Paulo:**
  - no dashboard da AET, "Este mês" usa a data de elaboração e o subtítulo passou a ser "elaborados";
  - a data sugerida da entrega de EPI usa o dia de São Paulo.
- **Painéis internos** passaram a usar a mesma constante de status: Inspeções (concluídas), Conformidade, NC, Apreciação e AET.

**Continua pendente** (Prompt 2 ou depois):
- contadores de Investigação, EPI e Psicossocial;
- listas internas sem paginação (teto de 1000 linhas) e os `.limit(300/500)` do EPI;
- "Avaliação %" da Conformidade;
- a lista de Inspeções ainda mostra as renovações, de propósito.

---

## Tabelas e colunas para indicadores gerenciais

| Módulo | Datas | Status / situação | Responsável | Empresa / setor | Prazo / validade | Gravidade / nível |
|---|---|---|---|---|---|---|
| Inspeções (`inspecoes`) | `data_inspecao`, `concluida_em`, `primeira_conclusao_em` | `status`, `elaboracao_status`, `situacao_documento`, `tipo_criacao` | `responsavel`, `tecnicos_campo`, `elaboracao_responsavel` | `id_empresa` (→ `empresas.id_unidade`); filhas `setores`, `riscos`, `treinamentos_nr` | `prazo`, `dias_espera` | `prioridade_efetiva`, `complexidade` |
| Ações 5W2H (`acoes_5w2h`) | — | `status` (caixa mista) | — | `id_empresa` | `when_prazo` | `prioridade` (Baixa…Critica) |
| Conformidade (`relatorios_conformidade` + itens) | `data_inspecao`, `finalizado_em` | `status`; itens `situacao`, `oculto` | `responsavel`, `responsavel_empresa` | `id_empresa`, `setor`, `cidade`, `nr_codigo` | `data_validade` | — |
| Não Conformidade (`relatorios_nao_conformidade` + `_itens`) | `data_inspecao`, `finalizado_em`, itens `created_at` | `status`; itens `status_tratativa` | itens `responsavel_tratativa` | `id_empresa`, `setor`, `nr_codigo`, itens `norma_violada` | `data_validade`, itens `prazo` | itens `criticidade` |
| AEP (`aep_relatorios`) | `data_elaboracao`, `concluido_em`, `liberado_comercial_em` | `status`, `enviado_modulo_em` | `responsavel_elaboracao`, `concluido_por` | `id_empresa`; setores (jsonb) com `qtd_expostos` | `data_validade` | setores `necessita_aet`, `aiha_organizacional[].nivel` |
| AET (`aet_relatorios`, `aet_acoes`) | `data_elaboracao`, `concluido_em` | `status` | `responsavel_elaboracao`, `concluido_por` | `id_empresa`, `setores[]` | `data_validade` | `setores[].riscos` |
| Apreciação NR-12 (`apreciacoes_maquinas` + itens, fichas, HRN, ações) | `data_apreciacao`, `finalizado_em` | `status`; itens `situacao`; ações `status` | `responsavel` | `id_empresa`, `setor`; fichas `setor`, `tipo` | `data_validade` | `risco_residual`; HRN `classificacao_risco/residual`; itens `item_categoria`, `nivel_risco_calculado` |
| Químicos (`analises_quimicos`) | `created_at` | (não tem) | `usuario_nome` | `id_empresa` (pode ser nulo); sem setor | `data_validade` | `conclusao_rapida` (texto da IA: insalubridade, carcinogênico, `medicao_necessaria`) |
| Investigação (`investigacoes_acidente`, `investigacao_acoes`) | `data_acidente`, `data_investigacao`, `data_cat` | `status`; ações `status` | — | `id_empresa` | `data_validade` | `gravidade`, `tipo_acidente`, `houve_afastamento`, `dias_afastamento`, `qtd_acidentados` |
| EPI (`epi_catalogo`, `v_epi_saldo`, `epi_entregas`, `epi_entrega_assinaturas`) | `data_entrega` | assinada = existe assinatura | — | `empresa_id` | `ca_validade` | `estoque_minimo` x saldo |
| Psicossocial (`empresa_grupos`, execuções, pareceres, fechamentos) | datas de fechamento e reabertura | situação calculada; `decisao` do parecer | autor da validação | grupo, empresa, `psico_setor_canonico` | — | itens `nivel` (Baixo…Crítico) |

**Sem dado hoje:**
- HHT por empresa e mês (Taxa de Frequência e Taxa de Gravidade);
- vida útil ou troca prevista de EPI;
- "agente exige medição" estruturado em Químicos (hoje é texto da IA);
- "não conforme" explícito nos itens de Conformidade.
