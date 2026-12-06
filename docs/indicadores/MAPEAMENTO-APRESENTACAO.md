# Mapeamento: Apresentação de Indicadores (`/apresentacao`)

Item 6.1 da especificação "Painel SST – Página de Apresentação de Indicadores". Levantado no JCN 0.3.378 em 05/12/2026.

Regra geral: cada número da apresentação vem da **mesma função** que alimenta a tela de origem. A apresentação não reescreve contagem; ela chama os mesmos hooks e as mesmas funções puras.

## 1. Indicador → origem

### Resumo executivo (seção 2)

| Indicador | Função reaproveitada | Campos | Situação |
|---|---|---|---|
| Inspeções concluídas | `useInspecoesConcluidas` (lib/hooks/useDashboardFontes.ts) + `mesDeConclusao` (lib/dashboard/inspecoes.ts) | `primeira_conclusao_em`, senão `concluida_em`, senão `created_at`; sem renovação | OK |
| Visitas novas × revisões | `porTecnico` / `ehCopiaOuRevisao` (lib/dashboard/inspecoes.ts) | `tipo_criacao` | OK |
| Documentos concluídos e enviados | `useDocumentosConcluidos` + `concluidosPorMes` / `admDoDoc` (lib/dashboard/documentos.ts) | `primeira_elaboracao_em`, senão `elaboracao_concluida_em`; renovação entra | OK. "Concluído" e "enviado" são o mesmo evento (ver 2a) |
| Documentos associados | `empresasAssociadasPorMes` (lib/dashboard/associacoes-empresas.ts) | `inspecao_associados` + RPC `dashboard_assuncoes` | OK |
| Horas de campo | `useTempoCampo` + `campoPorPessoa` (lib/inspecoes/campo.ts) | `campo_sessoes`; deslocamento à parte | OK |
| Horas em documentos | `useTempoDocumentos` + `horasPorMes` (lib/dashboard/tempo-documentos.ts) | `documento_sessoes`; "Aguardando cliente" fora | OK |
| Documentos concluídos (todas as ferramentas) | `indicadores_seguranca` (v398) + `documentosTodasFerramentas` (lib/apresentacao/producao.ts) | concluídos pela data do documento de Inspeções (régua do dashboard), RC, Apreciação, Químicos, AET, AEP, Investigação, DRPS e Questionários | OK. Fora: itens de NC, entregas de EPI e Sinalização (não são documento) |
| Pendências abertas (todas as ferramentas) | Inspeções: `situacaoPorColaborador` (lib/dashboard/colaboradores.ts). Outros cards + Ações 5W2H: `indicadores_seguranca` (v398) `hoje.modulos` | campo aberto, doc. não iniciado, em elaboração; nos outros, a régua de status de cada card | Só "hoje" (fotografia). Fim de um período passado: sem dados até existir snapshot (6.3) |
| Prazo vencido | `situacaoPorColaborador` + `hoje.modulos.*.atrasados` (NC e Ações) | `inspecoes.prazo`, `prazo` do item de NC, `when_prazo` | Só "hoje". Só esses cards têm prazo; o da inspeção é manual e opcional (ver 2b) |
| Pulso de Segurança | `calcularPulso` / `contarAcoes` (lib/visao-geral/pulso.ts) | validades das 9 fontes + `acoes_5w2h` | Só "hoje"; variação e mini-gráfico: sem dados até o snapshot |
| Dias sem acidente com afastamento | `diasSemAcidente` (lib/visao-geral/diasSemAcidente.ts) | `investigacoes_acidente.data_acidente`, `houve_afastamento` | OK |

### Produção por ferramenta (3, v398)

Uma linha por card (Segurança: Inspeções, RC, RNC, Apreciação, Químicos, AET, AEP, Investigação, EPI; Psicossocial: DRPS, Questionários, Sinalização). Fonte: `indicadores_seguranca` chamada duas vezes (período e comparação) com unidade e `p_responsavel` = colaborador; montagem em `linhasProducao` (lib/apresentacao/producao.ts).

- Concluídos: pela data do documento (régua da tela Indicadores). **Inspeções usa a régua do dashboard** (mês da 1ª conclusão; pendentes e atrasados da Situação por colaborador) para bater com o Resumo; a % dela fica "—".
- RNC conta itens tratados; Químicos, produtos analisados; EPI, entregas (atrasado = C.A. vencido hoje); Sinalização só tem a situação de hoje (grupos e itens enviados ao PGR).
- Card sem acesso: "sem acesso". Com colaborador, Químicos, EPI e Sinalização: "sem dados por colaborador" (não têm responsável).
- Filtro de responsável no banco (v398): comparação sem acento e sem caixa (`ind_norm`); Inspeções olha `responsavel`, `tecnicos_campo` e `elaboracao_responsavel`.

### Etapa 2 (0.3.380): seções 4, 5 e 6 implementadas

Código puro em `lib/apresentacao/secoes.ts` (`montarCampo`, `montarEscritorio`, `montarTempo`), testes em `secoes.test.ts`. Consulta nova só de leitura: `useCicloDocumentos` (inspecoes com documento concluído: `primeira_conclusao_em`, `elaboracao_iniciada_em`, `primeira_elaboracao_em`). Decisões:
- Horas por técnico: sessões de campo **iniciadas** no período (régua de `horasPorMes`), agregadas por `campoPorPessoa`.
- Reabertas: `dashboard_reaberturas('inspecao')` com `reaberta_em` no período, das inspeções creditadas (unidade/colaborador).
- Por tipo de documento: não repetido; está na seção 3 (Produção por ferramenta).
- Rosca de situação: sempre da equipe toda (não há versão por pessoa).
- Ciclo: fila = início da elaboração − 1ª conclusão do campo; elaboração = 1ª conclusão do documento − início. Sem início registrado: entra só no total. Etapa "envio": sem dados (mesmo evento da conclusão).
- Aguardando cliente: `resumirSessoes(...).aguardandoClienteMs` dos documentos entregues no período, média só dos que esperaram.

### Etapa 3 (0.3.381): seções 7, 8 e 9 implementadas

Código puro em `lib/apresentacao/secoesE3.ts` (`montarPendencias`, `montarAtrasos`, `montarEvolucao`), testes em `secoesE3.test.ts`. Sem banco; `useCicloDocumentos` passou a trazer `prazo`, e a página usa `useAcoes` (lista de Ações) e os laudos de `useLaudosValidade`.
- Pendências: `itensAbertos` aplica as categorias da `situacaoPorColaborador` uma vez por inspeção (time) ou só as do colaborador; faixas por `dias_espera`; por módulo = `indicadores_seguranca.hoje.modulos`; 5W2H por `STATUS_ACAO_5W2H` / `noRecorte`.
- Atrasos: % no prazo = dia (SP) da 1ª conclusão do documento ≤ `prazo`, só com prazo, cobertura sempre visível; vencidos hoje = inspeções (Situação por colaborador) + NC e Ações (`atrasados` da função); saúde = `contarSaude`; radar = `derivarVencimentos`. Gestão fora (opcional).
- Evolução: 24 meses calculados (12 + ano anterior); ano anterior só a partir da 1ª conclusão registrada; MM3 tracejada; Pulso mês a mês = sem dados até o snapshot (E4).

### Produção de campo (3 → 4 na numeração final)

- Técnico: `tecnicosCreditados`. Ordem: técnicos travados na 1ª conclusão, depois a aba Responsáveis, depois quem abriu (marcado "sem registro"). Visita em dupla conta para os dois. **OK.**
- 12 meses e melhor mês: `serieMensal`. **OK.**
- Tabela por técnico (horas, horas/inspeção, deslocamento, sessões): `campoPorPessoa`. **OK.**
- Reabertas: RPC `dashboard_reaberturas('inspecao')`. Quantas foram concluídas de novo = cruzar com `status = CONCLUIDA`. **OK.**

### Produção do escritório (4)

- Associados × concluídos (12 meses), por ADM: funções da seção 2. **OK.**
- Documentos por situação: `porSituacao` / `situacaoDocumento`. **OK.** Só "hoje".
- Por tipo: não existe tipo de documento SGG. Usar o **módulo de origem** (`FONTES` de lib/validades/fontes.ts), como a própria especificação permite.
- Gerados e não enviados / não assinados: **SEM DADOS.**
  - `pdfs_gerados.assinado` nunca é gravado pelo app; as assinaturas vão para `pdfs_assinados`.
  - Não existe data de envio.

### Tempo (5)

- Horas por mês (documentos × campo) e média por complexidade: `horasPorMes` e `mediasPorComplexidade`. **OK.**
- Horas por documento e por inspeção, média e mediana: `resumirSessoes` e `campoPorPessoa`. A mediana é nova, mas é pura e vem dos mesmos dados.
- Ciclo total, em etapas:
  - conclusão do campo (`primeira_conclusao_em`);
  - início da elaboração (`elaboracao_iniciada_em`, v309);
  - conclusão (`primeira_elaboracao_em` / `elaboracao_concluida_em`).
  - A etapa "envio" é **SEM DADOS** (é a mesma data da conclusão).
- Aguardando cliente: `esperasPorMotivo` (documento_sessoes). **OK.**

### Pendências (6)

- KPIs, parado >30 dias, críticas/urgentes: `situacaoPorColaborador` (`LIMITE_PARADA = 30`, `prioridade_efetiva`). **OK, de hoje.**
- Aging: `dias_espera` (coluna calculada já usada no dashboard). **OK.**
- Por módulo: `useHomeStats` (contadores de /modulos). **OK.**
- 5W2H por status e prioridade: `useAcoes` + `STATUS_ACAO_5W2H`. **OK.**

### Atrasos e vencimentos (7)

- % de documentos no prazo: `elaboracao_concluida_em::date <= prazo`, **só onde `prazo` existe**. Mostrar sempre a cobertura ("N de M documentos têm prazo"). Hoje no JCN: 2 de 6.
- Itens com prazo vencido e ações 5W2H vencidas: OK.
- Atraso médio: só dos que têm prazo.
- Saúde dos documentos e radar: `useLaudosValidade` / `derivarVencimentos`. **OK.** "Sem validade" fica em número separado, com a frase pedida.
- Tarefas atrasadas da Gestão: opcional, desligado por padrão.

### Evolução, melhor mês, conquistas (8–10)

- Séries de 12 meses, média móvel e ano anterior: funções acima. A nota "antes de 04/08/26 a data é estimada" vem de `conclusaoEhAproximada`.
- Pulso mês a mês: **SEM DADOS** para o passado. Começa a existir com o snapshot (6.3).
- Melhor mês, recordes e conquistas automáticas: funções puras novas (`lib/apresentacao/`), em cima das séries acima.
- Conquistas manuais e próximos passos: **tabela nova** `conquistas` (6.2).

### Indicadores técnicos (11)

- Riscos altos: `useRiscosAltos`.
- NC abertas × tratadas: as regras da v396 (função `indicadores_seguranca`).
- AEP (setores triados × precisam de AET), Apreciação, Químicos, DRPS/QPS e Investigação: contagens dos módulos. Cada bloco aparece só para quem tem o módulo, como na tela Indicadores (v397).
- EPI: `epi_entregas.data_entrega`.

### Conclusão (12)

Texto montado por função pura (`montarConclusao`), testada, com os números já calculados na página.

### E4a (0.3.382, banco v399): Recordes (10), Conquistas (11), Indicadores técnicos (12)

Código puro em `lib/apresentacao/secoesE4.ts` (testes em `secoesE4.test.ts`).

- **Melhor mês (12 meses até o fim do período):** `serieMensal` + `concluidosPorMes`, inspeções + documentos; também o melhor de cada um.
- **Recordes (histórico, até 36 meses, até o mês atual):** mais inspeções / mais documentos num mês (mesmas séries); menor tempo médio por documento (`casosTempoDocumento`, extraída de `montarTempo`); maior % no prazo (`prazosDocumentos`, extraída de `montarAtrasos`). Média e % só em mês com **3+ documentos** (`MIN_CASOS_RECORDE`); abaixo disso, "Sem dados".
- **Destaques do período:** `porTecnico` (mais visitas novas) e `concluidosPorAdm` (mais documentos).
- **Maior redução de pendências:** "Sem dados" até existir a foto mensal (E4b, `indicadores_snapshot`).
- **Conquistas automáticas:** marcos do ano (500/750/1.000/1.500/2.000/3.000 inspeções ou documentos), recorde batido no período (só se havia meses antes com dado), 100% no prazo (3+ documentos com prazo), nenhum documento de cliente vencido (`derivarVencimentos`, carteira toda, sem filtro de colaborador), dias sem acidente com afastamento (`diasSemAcidente`, marcos 30/60/90/180/365/730/1.095; sem acidente registrado não conta), empresas novas (1ª inspeção concluída no período; só se o histórico começa antes do período).
- **Conquistas manuais (tabela `conquistas`, v399):** `periodo_ref` (1º dia do mês), `unidade_id` (vazia = todas), `tipo` CONQUISTA | PROXIMOS_PASSOS, `titulo`, `descricao`, `criado_por` (gravado pelo banco a partir do JWT), `criado_em`, `atualizado_em`. RLS: lê quem tem o módulo `indicadores_seguranca` (`ind_tem`); grava/edita/apaga quem tem o módulo **e** `caller_pode_editar()` (Admin ou Técnico; o JCN não tem perfil Gerência). Botão e formulário com `apresentando:hidden print:hidden`.
- **Indicadores técnicos:** blocos da função `indicadores_seguranca` (período): status por ferramenta (`modulos[*]` concluídos × em andamento), `top_riscos` (agentes mais citados; a função não classifica "risco alto" por categoria), `nao_conformidade`, `ergonomia`, `apreciacao`, `analise_quimicos`, DRPS/QPS, `epi`, `investigacao_acidente` + `acidentes`. Bloco sem dado não aparece.

### E4b (0.3.383, banco v400): Evolução do Programa (13), Conclusão (14), foto mensal e PDF

Código puro em `lib/apresentacao/secoesE4b.ts` (testes em `secoesE4b.test.ts`).

- **Programa (não depende do período nem do colaborador; a unidade recorta):** do 1º registro de qualquer tipo até hoje (máx. 36 meses). Inspeções, documentos e associados por mês: `serieMensal`, `concluidosPorMes`, `empresasAssociadasPorMes`; horas apontadas: `horasPorMes` (documentos + campo).
- **Função `apresentacao_programa(p_unidade)` (v400):** devolve SÓ contagens por mês: horas ativas (`presenca_pings`, `least(pings,5)/60`), pessoas ativas, eventos da auditoria de pessoas (role `authenticated` com e-mail) × automáticos (postgres, service_role, anon), empresas cadastradas (`created_at`, por `id_unidade`), e os totais de PDFs gerados e ações 5W2H. Exige `ind_tem('indicadores_seguranca')`. Presença e auditoria são do sistema todo (não têm unidade).
- **Linha do tempo:** 1º mês de cada tipo de registro (empresa, inspeção, documento, associação, sessão de horas), 1º evento da Auditoria e da Presença, a nota de 04/08/26 (só se houver conclusão estimada), as entregas do catálogo de Novidades por mês e a versão atual. Diferença da especificação: as datas da tabela do item 12a são do Painel; aqui saem dos dados de cada sistema. "Módulos ativos ao longo do tempo" fica de fora (não há data de ativação de módulo).
- **Antes × agora:** por indicador, o 1º mês completo com dado (mês seguinte ao 1º com dado) × o último mês completo; sem dois meses diferentes, "Sem dados".
- **Totais:** inspeções concluídas, documentos concluídos, PDFs gerados, ações 5W2H, empresas atendidas (com inspeção concluída).
- **Conclusão (`montarConclusao`):** frases com os números já calculados (Resumo, Tempo › ciclo, Pendências, Atrasos, Recordes); pontos de atenção: estoque parado (itens > 30 dias), maior atraso (módulo com mais vencidos), ferramenta com mais pendências. Próximos passos: tabela `conquistas`, tipo `PROXIMOS_PASSOS`.
- **Foto mensal `indicadores_snapshot` (v400; `mes · unidade_id · indicador · valor`):** gravada pela página, não por job (para não duplicar as regras do TypeScript). O 1º **Admin** que abre o Início ou a Apresentação num mês novo grava o mês que fechou: Pulso e saúde (carteira, `calcularPulso`/`contarSaude`) e, pela Apresentação sem colaborador, pendências / críticas / prazo vencido da unidade escolhida. Função `indicadores_snapshot_gravar`: só Admin (quem vê a carteira inteira), só o mês que acabou de fechar, só os 8 indicadores da lista, sem sobrescrever. O navegador marca no localStorage que já tentou no mês. Usada no Pulso mês a mês (Programa) e na "Maior redução de pendências" (Recordes).
- **PDF:** `BotaoGerarPdf` (o mesmo dos outros PDFs) com a prop nova opcional `antesDeGerar`: a página vai para 1047 px (largura útil do A4 paisagem), os gráficos se redesenham, captura e volta. `@page { size: A4 landscape }` só nesta página; cada seção quebra página; cabeçalho de impressão (`.apresentacao-cab-print` no globals.css) com título, período, unidade e data. No desktop registra em `/pdfs-gerados` com o módulo "Apresentação de Indicadores"; no navegador abre a impressão (não registra, como os outros PDFs do sistema).

## 2. Respostas do item 6.1.3

- **a) Data de envio ao cliente separada da conclusão?** Não. "Concluído" no SGG = elaborado e enviado (`elaboracao_status = CONCLUIDO`, data em `elaboracao_concluida_em` / `primeira_elaboracao_em`). `sgg_envios` é outra coisa: o envio de riscos por setor para a API do SGG.
- **b) Prazo no documento?** Só `inspecoes.prazo` (v306). É manual, definido pela supervisão e vale para a inspeção inteira. Não há SLA por complexidade.
- **c) Tipo de documento?** Não. Existem `tipo_criacao` (branco, cópia, revisão, renovação), `complexidade` e o módulo de origem.
- **d) O histórico permite reconstruir as etapas?** Em parte. As colunas acima existem desde v295/v297/v309, e há a auditoria (`auditoria_eventos`, v212). Para documentos anteriores a essas versões, a etapa fica sem dado (não estimar).

## 3. O que falta (fica "Sem dados")

1. Data de envio ao cliente diferente da conclusão.
2. Status de assinatura e envio em `pdfs_gerados`: a coluna existe, mas o app não grava. Corrigir isso é outra tarefa.
3. Valor passado do Pulso, da saúde dos documentos e das pendências: depende do snapshot mensal (6.3).
4. "% no prazo" vale só para quem tem `prazo` preenchido. Mostrar a cobertura.

## 4. Dados do JCN

O JCN tem pouquíssimo dado: 6 inspeções, 0 PDFs registrados, 7 sessões de documento, 1 sessão de campo e 11 ações. A conferência no JCN prova a regra (com semente numa transação desfeita e comparação com /dashboard/*). A conferência com números reais (critério 7) só é possível no Painel.

Observação: o filtro da tela de PDFs gerados espera `sst` e `analise_quimicos`, mas o código grava `inspecoes` e `analises_quimicos`. Além disso, `/api/pdf/congelar` não existe. São problemas antigos, fora do escopo; ficam anotados aqui.
