# Precificação: auditoria do módulo Comercial › Orçamentos

Feita em 04/12/2026, sem código. Lida no JCN (`sst-jcn-skin`, 0.3.368) e conferida com o Painel (`origin/cutover/2026-06-26`,
0.3.1082), só para leitura.

O módulo é **o mesmo nos dois**. O Painel o recebeu pelos MDs 0.3.1045 a 0.3.1049. Diferenças:
- a numeração das versões e das migrations;
- o MD 0.3.1083 (por setor ou por risco), que o Painel ainda não aplicou;
- no `useComercial.ts`, os avisos do Comercial (v399), que só existem no Painel.

Por isso o plano segue o fluxo de sempre: fazer no JCN, testar no localhost e entregar ao Painel por MD.

## 1. Arquivos do módulo

| Camada | Arquivos |
|---|---|
| Páginas | `app/(comercial)/comercial-orcamentos/page.tsx` (lista) · `novo/page.tsx` · `[id]/page.tsx` · `catalogo/page.tsx` · `modelos/page.tsx` · `app/(comercial)/layout.tsx` (menu) |
| Componentes | `components/orcamentos/OrcamentoEditor.tsx` (553 linhas: o editor de todos os modelos) · `SecoesFase2.tsx` (Grupo, Vida, CIPA, Tabela de exames) · `CatalogoPrecos.tsx` · `CatalogoModelos.tsx` · `estilos.ts` |
| Regras (puras, com testes) | `lib/orcamentos/modelo.ts` (655 linhas: tipos, textos padrão, totais, sugestão de itens, modelos prontos) · `modelo.test.ts` · `lib/orcamentos/marcas.ts` (Chabra, Holos e JCN: cores, CNPJ, cidade padrão, assinaturas) |
| Queries (TanStack) | `lib/hooks/useOrcamentos.ts`: `useCatalogoPrecos`, `useSalvarPreco`, `useExcluirPreco`, `useOrcamentos`, `useOrcamento`, `useSalvarOrcamento`, `useNovaVersao`, `useMudarSituacao`, `useExcluirOrcamento`, `useModelosProntos`, `useSalvarModeloPronto`, `useExcluirModeloPronto` |
| PDF | `app/api/pdf/orcamento/[id]/route.ts` · `components/pdf/templates/OrcamentoTemplate.tsx` · `lib/pdf/gerar-pdf.ts` (Puppeteer) |
| Zustand | **Nenhuma store.** O editor usa `useState` local. As stores do projeto são de outros módulos (`lib/drps/store.ts`, `lib/epi/store.ts`, `lib/apreciacao-maquinas/store.ts`). |

## 2. Tabelas Supabase

As migrations têm números diferentes em cada projeto:

| Migration | JCN | Painel |
|---|---|---|
| Orçamentos | v375 | v402 |
| Fase 2 | v376 | v403 |
| Modelos | v377 | v405 |

**Não existe tabela de itens nem de versões.** Os itens e os valores ficam no `jsonb` `dados`, e cada versão é uma linha nova da
própria `comercial_orcamentos`.

| Tabela | Colunas principais | ID |
|---|---|---|
| `comercial_catalogo_precos` | `tipo` (servico, treinamento, exame), `nome`, `descricao`, `unidade`, `valor numeric(12,2)`, `ativo`, `ordem`, `atualizado_por`. Nome único por tipo. | `PRC-XXXXXXXX` |
| `comercial_orcamentos` | `numero` (sequência `comercial_orcamento_numero_seq`), `versao`, `id_orcamento_origem` (versão anterior), `id_empresa`, `cliente_nome`, `cliente_cnpj`, `cidade`, `marca` (chabra, holos, jcn), `modelo` (essencial, grupo, vida, cipa, treinamentos, avulso, exames), `situacao` (rascunho, enviado, aprovado, recusado), `dados jsonb`, `total numeric`, `criado_por`, `enviado_em`, `decidido_em`. Único (`numero`, `versao`). | `ORC-XXXXXXXX` |
| `comercial_modelos_orcamento` | `nome` (único), `descricao`, `marca`, `modelo`, `dados jsonb` (sem cliente nem data), `ativo`, `ordem` | `MOD-XXXXXXXX` |

O padrão de ID é texto com prefixo e 8 caracteres de md5 (`'PRC-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8))`).

**RLS (igual nas 3 tabelas):** ler, criar e alterar exigem `comercial_pode_usar()`. Apagar também; em `comercial_orcamentos`, só
rascunho.
- `comercial_pode_usar()`: perfil Admin, ou `modulos_permitidos` nulo (todos os módulos), ou com `'comercial'` marcado.
- O gatilho `comercial_orcamentos_atualizado_trg` cuida do `atualizado_em`.

**Última migration e próxima:**
- JCN: última v388, próxima **v389**.
- Painel: última v426, próxima **v427** (os devs renumeram).

## 3. Como o valor é calculado e gravado hoje

Todo valor é **digitado** pela vendedora. Nada é calculado a partir de custos. O `total` da linha vem de
`totalOrcamento(modelo, dados)` (`lib/orcamentos/modelo.ts`), calculado no navegador e gravado ao salvar.

| Modelo | O que se digita | `total` |
|---|---|---|
| Plano Essencial | `dados.essencial.valorMensal`, limite de funcionários, valor do excedente (padrão R$ 20), opção da CIPA, serviços padrão tirados ou a mais | o valor mensal |
| Grupo de empresas | `dados.grupo.empresas[].valorIndividual` e `valorGrupo` (já com desconto). O desconto é calculado: mensal e anual (soma individual − grupo); a distribuição por empresa, opcional, é proporcional aos funcionários. | `valorGrupo` |
| Valor por vida | `dados.vida.valorPorVida`, mínimo de vidas, funções com colaboradores | vidas cobradas × valor por vida (`mensalPorVida`) |
| Designado CIPA | `dados.cipa.mensalidadeAtual` + acréscimo (padrão R$ 15) | `novaMensalidadeCipa` |
| Treinamentos e Avulso | `dados.itens[]`: descrição, quantidade, unidade, valor | Σ quantidade × valor |
| Tabela de exames | `dados.tabelaExames`: exames com valor ou isento, e os exames de cada setor | **0** (é tabela, não total) |

`dados.funcionarios` é **só informativo** (aparece no quadro do cliente). Ele entra na conta apenas no Valor por vida, quando não há
funções. Não existem setores/GHE, unidades, distância nem complexidade.

## 4. Como o catálogo alimenta o orçamento

O catálogo é uma lista de preços fixos (tipo, nome, unidade, valor). Ele entra no orçamento de três jeitos, e em todos o valor é
**copiado** para o item (fica congelado no orçamento):
1. **"+ Do catálogo…"** em Itens (Treinamentos e Avulso): copia nome, descrição, unidade e valor.
2. **"Trazer das oportunidades" / Gerar orçamento:** `sugerirItens` procura no catálogo um nome igual ou contido
   (`precoDoCatalogo`, sem acento e sem diferença de maiúsculas). Sem par, o item entra com R$ 0,00 e a tela avisa.
   - Treinamentos NR: 1 item por treinamento, "por participante".
   - AET: 1 item com quantidade = número de setores.
   - Intervenções: 1 item por intervenção, desde a 0.3.368 agrupadas por setor ou por risco.
   - Demais serviços: 1 item cada.
3. **Tabela de exames** (`TabelaExamesEditor`): os exames do catálogo (tipo `exame`) entram com o valor.

Os modelos mensais (Essencial, Grupo, Vida, CIPA) **não usam o catálogo**: o valor mensal é um número só.

## 5. Versionamento

- Só o **rascunho** é editável. Com outra situação, o editor abre em `somenteLeitura`.
- "Nova versão" (`useNovaVersao`) copia a linha com o mesmo `numero`, `versao` + 1, `id_orcamento_origem` = a anterior e
  situação rascunho.
- A situação muda em `useMudarSituacao`: enviado preenche `enviado_em`; aprovado ou recusado preenche `decidido_em`; ao aprovar, a
  tela oferece registrar a venda nas Oportunidades (`produtosDosItens`).
- **Atenção:** a regra "o que já foi enviado não muda" está **só na tela**. A política `orcamentos_upd` deixa alterar qualquer
  situação. Para a precificação (snapshot do preço e aprovação de desconto), vale travar isso no banco.

## 6. PDF

`POST /api/pdf/orcamento/[id]`:
1. abre a sessão;
2. lê a linha com o cliente do usuário (a RLS decide);
3. monta o HTML com `OrcamentoTemplate` (`renderToStaticMarkup`), usando a marca de `MARCAS[o.marca]` (o logo da JCN vem embutido);
4. gera com `gerarPdf` (Puppeteer, A4, margem 0, páginas montadas no template).

**O PDF lê:**
- da linha: `numero`, `versao`, `cliente_nome`, `cliente_cnpj`, `cidade`, `marca`, `modelo`;
- de `dados`: `data`, `funcionarios`, `essencial`, `grupo`, `vida`, `cipa`, `tabelaExames`, `anexarExames`, `itens` (descrição,
  detalhe, quantidade, unidade, valor; desde a 0.3.368 também `grupo`), `pagamento`, `observacoes`.

**Não lê:** `total` (recalcula com `totalOrcamento`) nem nenhum campo de custo. Campos novos dentro de `dados` são ignorados pelo
PDF, a menos que o template passe a usá-los.

**`FolhaAssinaturas` não é usada no orçamento.** Ela serve aos laudos (AEP, AET, DRPS, Apreciação e outros). O orçamento tem as
assinaturas próprias no template, vindas da marca.

## 7. Papéis: admin × vendedora

**Hoje não há distinção dentro do módulo.** Quem passa em `comercial_pode_usar()` vê e altera tudo: catálogo, modelos e
orçamentos de qualquer pessoa.
- Distinguir só pelo perfil (`usuarios.perfil = 'Admin'`) é possível, mas tem duas armadilhas:
  - quem tem `modulos_permitidos` nulo (todos os módulos) também entra no Comercial;
  - na Gestão, o usuário já pediu que o perfil Admin **não** desse poderes especiais (v388).
- **A Katherine:** não consultei o banco do Painel. É preciso confirmar o perfil dela e os módulos marcados. Se ela tiver
  `modulos_permitidos` nulo, ela é "vendedora" só por convenção.
- **Consequência para a precificação:** esconder custo e margem só na tela não basta. `dados` e as tabelas do catálogo podem ser
  lidos por qualquer usuário do Comercial pela API. Custo, custo da hora e margem precisam ficar em tabelas que só o gestor de preços
  lê. A vendedora deve receber só o preço e o piso, calculados no banco (veja o PLANO).

## 8. Comercial › Oportunidades

- **Página:** `app/(comercial)/comercial/page.tsx` (cartões por empresa ou por grupo).
- **Montagem dos dados:** `lib/comercial/oportunidades.ts`.
- **Plano e cronograma:** `lib/comercial/plano.ts`.
- **Grupo e vendas:** `lib/comercial/grupo-vendedor.ts`.
- **Exportar Excel/PDF:** `lib/comercial/exportar-cartao.ts`.
- **Hook:** `lib/hooks/useComercial.ts`, que chama a RPC `comercial_dados` (corpo atual na v356 do JCN; v372 no Painel) e lê
  `comercial_intervencoes`, `comercial_metodos`, `comercial_planos` e `comercial_intervencao_topicos`.

| Dado | De onde vem |
|---|---|
| Empresas do grupo | `empresa_grupos` + `comercial_atendimentos_grupo` / `comercial_sessoes_grupo`. No cartão: `c.grupo.empresas` (id, nome, CNPJ). |
| Setores e trabalhadores | `setores` e `riscos` (expostos por setor, da AEP e da inspeção); `inspecao_maquinas_setores`. No cartão: `o.setores[{nome, expostos}]`, `c.expostosAet`. **Não há total de trabalhadores da empresa pronto:** o cadastro (`empresas`) e a soma de expostos são números diferentes, e a fase 2 precisa escolher. |
| Intervenções | `comercial_atendimento_intervencoes` (empresa) e `comercial_grupo_intervencoes` (grupo), vindas da Conciliação psicossocial (`psico_conciliacao_*`). Cada linha: setor × risco × intervenção, modalidade, responsável, método e venda (`comercial_vendas`). |
| Temas e cronograma | `comercial_planos` (`temas` jsonb por mês, `metodos`, `planejamento`: tema por mês ou EAD contínuo, `inicio`, `meses`). O cronograma e os meses vazios já são calculados em `lib/comercial/plano.ts`. **"Tema" = nome da intervenção:** no Gênesis, as 71 linhas setor × risco viram 8 nomes distintos. |
| Venda | Já existe: por serviço e por intervenção, e no grupo por empresa. O cartão mostra "N de M vendidas", e aprovar o orçamento oferece registrar a venda. |

**O plano da conversa está desatualizado em dois pontos:**
- "Gerar orçamento" nas Oportunidades **já existe**: JCN 0.3.339/0.3.343, Painel 0.3.1045/0.3.1049. Ele traz a empresa ou o grupo e
  os itens a vender, e desde a 0.3.368 organiza as intervenções por setor ou por risco.
- As intervenções **já se ligam** ao orçamento: um item por intervenção, com `idItem`, e a venda é marcada ao aprovar.

A fase 3 fica, então, menor: agrupar **por tema** (terceira opção, além de setor e risco) e dar preço ao tema.

## 9. Riscos de regressão

1. **Orçamentos já enviados:** a precificação não pode recalcular nada que já foi enviado. Hoje o valor está congelado em `dados`;
   o snapshot do cálculo deve seguir a mesma ideia. Travar no banco a alteração de quem não está em rascunho (hoje é só na tela).
2. **PDF:** o layout não muda nas fases 1 a 3. Campos novos ficam fora do que o template lê. O total do PDF continua vindo de
   `totalOrcamento`.
3. **Modelos prontos:** `dadosParaModelo` tira cliente, data e `idItem`. Também precisa tirar os direcionadores do cliente e o
   snapshot de preço, senão um modelo leva o preço de outra empresa.
4. **Catálogo:** hoje `valor` é o que entra no item. Se ele passar a ser "calculado", o valor do cliente de referência não pode
   entrar sozinho em orçamentos, porque o preço real depende dos direcionadores. Manter `valor` como está (o valor manual) e
   acrescentar o modo calculado ao lado.
5. **Vazamento de margem:** veja o item 7. Qualquer coisa gravada em `dados` ou no catálogo pode ser lida pela vendedora.
6. **Exportações e testes existentes:** `modelo.test.ts`, `exportar-cartao.test.ts` e a suíte inteira (1.627 testes no JCN)
   precisam continuar verdes.
7. **`FolhaAssinaturas`:** não é afetada, porque o orçamento não a usa.
8. **Painel:** a próxima migration é a v427, e a ponta da `cutover` anda enquanto a fase é montada. Conferir antes de entregar
   cada MD.

## Conferência das contas de referência dos prompts

As duas contas batem com a fórmula proposta:

- **Diagnóstico psicossocial** (120 trabalhadores, 14 setores, 4 unidades, 30 km, complexidade média):
  - custo da hora: Psicólogo R$ 99, Técnico R$ 72, Engenheiro R$ 171, Administrativo R$ 54;
  - horas: 97,1 × 1,15 = **111,67**;
  - custo: 8.865,90 × 1,15 + 144 de km = **R$ 10.339,79**;
  - preço: ÷ 0,59 = **R$ 17.525,06**.
  - Observação: o fator de complexidade multiplica **também** o deslocamento e o custo dele.
- **Treinamento psicossocial – encontro** (120 trabalhadores, 4 locais, 30 km, encontro de 2 h):
  - turmas = máx(4, ⌈120/30⌉) = 4;
  - horas = 4 + 4 × 2,5 + 4 × 1 = 18;
  - custo = 18 × 99 + 144 + 360 = R$ 2.286;
  - preço = **R$ 3.874,58**. Aqui não entra complexidade.

A planilha `Downloads/Calculadora-Precificacao-SST.xlsx` existe e vira o gabarito dos testes da fase 1.
