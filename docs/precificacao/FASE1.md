# Precificação: Fase 1, base de custos e ficha de composição (plano)

JCN **0.3.369**, banco **v389**. No Painel: 0.3.1084, v427, por MD depois do "aprovado".
**Não mexe** no editor de orçamento nem no PDF.

Decisões aprovadas no PLANO e aplicadas aqui:
- **"Admin" = gestor de preços.** É uma lista própria, `comercial_gestores_preco`, que começa com os perfis Admin ativos. No JCN
  hoje são 5 Admin e 1 Visualizador com o Comercial; o Visualizador será a "vendedora" do teste.
- **Os itens que já estão no catálogo** (2 no JCN) ficam `manual`, com o motivo "valor anterior à precificação".

## 1. Migration `supabase/historico/v389_comercial_precificacao_base.sql`

Idempotente, numa transação. Rollback em `scripts/sql/v389_comercial_precificacao_base_rollback.sql`: apaga só o que é novo, e o
catálogo volta às colunas de antes.

### Tabelas

| Tabela | Colunas | Quem lê / grava |
|---|---|---|
| `comercial_gestores_preco` | `email` pk (minúsculo), `adicionado_por`, `adicionado_em` | lê: quem usa o Comercial (a tela precisa saber); grava: gestor |
| `comercial_custos_versoes` | `id_versao` `CUS-XXXXXXXX` · `marca` (chabra, holos, jcn) · `vigente_desde date` · `status` (estimado, real) · `observacao` · `vigente bool` · `impostos_pct`, `comissao_pct`, `margem_pct`, `desconto_max_pct`, `overhead_pct` (numeric, fração: 0,11 = 11%) · `custo_km`, `material_por_participante` (numeric 12,2) · `tamanho_max_turma int` · `criado_por`, `criado_em`, `atualizado_em`. Índice único parcial: `(marca) where vigente`. Checks: percentuais entre 0 e 1; turma ≥ 1. | só gestor |
| `comercial_custos_funcoes` | `id_funcao` `FUN-` · `id_versao` (fk, cascade) · `nome` · `salario`, `encargos_pct`, `beneficios`, `horas_produtivas_mes`, `valor_hora_pj` (padrão 0) · `ordem`. Nome único por versão. | só gestor |
| `comercial_catalogo_composicao` | `id_preco` pk (fk do catálogo, cascade) · `custo_direto_fixo`, `custo_direto_por_trabalhador` · `usa_material bool` (padrão false) · `aplica_complexidade bool` (padrão true) | só gestor |
| `comercial_catalogo_etapas` | `id_etapa` `ETP-` · `id_preco` (fk, cascade) · `nome` · `funcao` (o nome da função, que casa com `comercial_custos_funcoes.nome` na versão usada) · `horas_fixas`, `horas_por_trabalhador`, `horas_por_setor`, `horas_por_unidade` · `horas_por_turma` (padrão 0, para a fase 3; o deslocamento por local usa `horas_por_unidade`, então não há `horas_por_local`) · `ordem` | só gestor |

**Colunas novas em `comercial_catalogo_precos`**, que podem ser vistas por todo o Comercial porque não são segredo:
- `modo` (`calculado` | `manual`, padrão `manual`);
- `periodicidade_meses` (0, 1, 12 ou 24; padrão 0);
- `motivo_valor_manual`.

**Diferença em relação ao prompt.** `custo_direto_fixo` e `custo_direto_por_trabalhador` **não** ficam no item do catálogo, e sim
em `comercial_catalogo_composicao`. O catálogo é lido por todo o Comercial; com o custo ali, a vendedora conseguiria descobrir a
margem pela API. As colunas `horas_por_turma`, `usa_material` e `aplica_complexidade` entram agora com padrão
neutro: não mudam a conta desta fase e poupam uma migration na fase 3.

### Regras (gatilhos)
- **Catálogo:**
  - `modo = 'manual'` exige `motivo_valor_manual`. A regra vale em inserção e quando `modo` ou `valor` mudam, para não travar os
    itens antigos.
  - Só o gestor muda `modo`, `periodicidade_meses` e o `valor` de item `calculado`.
- **Versões:** a versão que não é vigente fica congelada; só a vigente aceita edição. Assim um orçamento antigo continua apontando
  para os números com que foi feito.

### Funções (security definer, `search_path = public`)

**`comercial_eh_gestor_precos()`**: diz se quem chama está na lista de gestores.

**`comercial_nova_versao_custos(p_marca, p_observacao)`** (só gestor):
1. copia a versão vigente com as funções;
2. a antiga deixa de ser vigente;
3. a nova nasce `vigente`, com `vigente_desde` = hoje e o mesmo status;
4. devolve o id novo.

**`comercial_calcular_preco(p_id_preco, p_marca, p_dir jsonb)`**: o mesmo cálculo do TS, com a versão vigente da marca.
- `p_dir`: `{trabalhadores, setores, unidades, km_por_unidade, complexidade}`.
- Devolve a todo o Comercial: `{preco, piso, estimado, periodicidade, modo}`.
- Para o gestor, devolve também: `horas`, `custo`, `impostos`, `comissao`, `margem`, `id_versao` e `etapas[{nome, funcao, horas,
  custo_hora, custo}]`.
- Item `manual`: devolve o `valor` como preço e piso, sem custo.
- Dá erro em três casos:
  - divisor ≤ 0,2;
  - etapa com uma função que não existe na versão;
  - função sem custo (ex.: médico com `valor_hora_pj = 0` e sem salário). A mensagem diz qual função preencher.

**`comercial_precos_referencia(p_marca)`**: o preço de **todos** os itens `calculado` para o cliente de referência (50
trabalhadores, 5 setores, 1 unidade, 30 km, média), numa chamada só. Dá a mesma resposta por papel. Itens com erro voltam com
`erro` em vez de preço.

**`comercial_atualizar_valores_calculados()`** (só gestor): grava no `valor` de cada item `calculado` o preço de referência da
marca **Chabra**.
- **Por que isto existe:** o editor de orçamento não muda nesta fase e continua copiando o `valor` do catálogo. Sem essa conta, um
  item calculado entraria com R$ 0,00.
- Na fase 2, o orçamento passa a calcular com os direcionadores do cliente e a marca do orçamento.
- A tela chama esta função depois de salvar custos, etapas ou o modo de um item.

### Seed (status `estimado`)
- **Versões:** uma vigente para cada marca, Chabra, Holos e JCN, com impostos 11%, comissão 5%, margem 25%, desconto máximo 10%,
  overhead 30%, km R$ 1,20, material R$ 3,00 e turma 30.
- **Funções** (salário / encargos / benefícios / horas):

  | Função | Salário | Encargos | Benefícios | Horas/mês | Valor hora PJ | Custo da hora |
  |---|---|---|---|---|---|---|
  | Psicólogo(a) | 5.000 | 80% | 900 | 130 | — | R$ 99 |
  | Técnico(a) SST | 3.500 | 80% | 900 | 130 | — | R$ 72 |
  | Engenheiro(a) SST | 9.000 | 80% | 900 | 130 | — | R$ 171 |
  | Administrativo | 2.500 | 80% | 900 | 130 | — | R$ 54 |
  | Médico(a) do trabalho | — | — | — | — | 0 (a gestão preenche) | sem custo |

- **Item "Diagnóstico psicossocial":** tipo serviço, `calculado`, periodicidade 0, com as 9 etapas do prompt. Se já existir um item
  com esse nome, só acrescenta a composição.
- **Gestores:** os perfis Admin ativos.
- **Itens antigos:** `modo = 'manual'` e o motivo "valor anterior à precificação".

## 2. Código

| Arquivo | O quê |
|---|---|
| `lib/precificacao/calcular.ts` (novo, puro) | Tipos `Funcao`, `Parametros`, `Etapa`, `Composicao`, `Direcionadores`, `Resultado`; `FATOR_COMPLEXIDADE` (baixa 1,00, média 1,15, alta 1,30); `custoHora(f, overhead)`; `horasEtapa`; `calcular({etapas, composicao, funcoes, parametros, dir})` → `{horas, custo, preco, piso, impostos, comissao, margem, etapas[]}`; `CLIENTE_REFERENCIA`. Fórmula exatamente a do prompt. Também tem os campos da fase 3, que ficam neutros com os padrões. |
| `lib/precificacao/calcular.test.ts` (novo) | Veja a seção 3. |
| `lib/hooks/usePrecificacao.ts` (novo) | `useEhGestorPrecos`, `useVersoesCustos(marca)`, `useSalvarVersao`, `useNovaVersao`, `useFuncoes`, `useSalvarFuncao`/`useExcluirFuncao`, `useComposicao(idPreco)`, `useSalvarComposicao` (composição + etapas), `usePrecosReferencia(marca)`, `useCalcularPreco`. Depois de gravar, chama `comercial_atualizar_valores_calculados` e invalida o catálogo. |
| `app/(comercial)/comercial-orcamentos/custos/page.tsx` + `components/orcamentos/BaseCustos.tsx` (novos) | **Base de custos.** Abas Chabra, Holos e JCN. Parâmetros em %. Tabela de funções com o custo da hora calculado ao vivo (com `custoHora`). Status estimado/real e observação. "Criar versão nova". Histórico das versões, que só podem ser lidas. Quem não é gestor vê "Só o gestor de preços acessa esta tela". |
| `components/orcamentos/SeloEstimado.tsx` (novo) | Selo amarelo "Valores estimados – trocar pelos custos reais". Aparece na Base de custos e no catálogo; na fase 2, também no orçamento. |
| `components/orcamentos/CatalogoPrecos.tsx` | Seletor de marca (padrão Chabra). Colunas novas: Modo, Periodicidade, "Preço (cliente de referência)" e Piso. Botão **Ver composição**: horas e custo por etapa para o gestor; só preço e piso para a vendedora. No formulário, o gestor escolhe calculado ou manual; manual exige motivo. |
| `components/orcamentos/FichaComposicao.tsx` (novo) | A ficha do item (só gestor): custos diretos e etapas (nome, função escolhida entre as da versão vigente, horas fixas, por trabalhador, por setor e por unidade), com a prévia do preço para o cliente de referência. |
| `lib/orcamentos/modelo.ts` | Só o tipo: `PrecoCatalogo` ganha `modo`, `periodicidade_meses`, `motivo_valor_manual`. A lógica do orçamento não muda. |
| `lib/hooks/useOrcamentos.ts` | `useSalvarPreco` passa a gravar os 3 campos novos. |
| `app/(comercial)/layout.tsx` | Item "Base de custos" no menu Orçamentos, só para o gestor. |
| `lib/novidades/catalogo.ts`, `package.json` | 0.3.369 e a novidade. |

## 3. Testes

**Automáticos** (`calcular.test.ts`):
1. **Referência do prompt e da planilha.** Diagnóstico psicossocial com 120 trabalhadores, 14 setores, 4 unidades, 30 km, média:
   - horas **111,665** (≈ 111,67);
   - custo **R$ 10.339,79** (o prompt diz ≈ 10.339,78; a conta exata dá 10.339,785);
   - preço **R$ 17.525,06**; piso R$ 15.772,55;
   - custo da hora de cada função conferido (99, 72, 171, 54).
   - **A planilha confere.** `Calculadora-Precificacao-SST.xlsx`, aba "Diagnóstico psicossocial", usa exatamente estas fórmulas:
     - horas da etapa = (fixas + trabalhador + setor + unidade) × fator;
     - km = unidades × km × R$/km, sem fator;
     - custo da hora = SE(PJ > 0; PJ × (1 + overhead); custo direto ÷ horas × (1 + overhead)).
     - O arquivo não guarda os resultados em cache, então os números esperados são os do prompt, recalculados.
   - Diferença: na planilha, o overhead fica **em cada profissional**. No sistema ele fica na versão (`overhead_pct`), como pede
     o prompt. Hoje dá no mesmo, porque é 30% para todos.
2. **Complexidade:** baixa (1,00) e alta (1,30) mudam horas e custo de etapa; o km não muda.
3. **Valor hora PJ** com overhead.
4. **Erros:** divisor ≤ 0,2; função sem custo; etapa com função que não existe.
5. **Custos diretos:** o fixo e o por trabalhador entram no custo.
6. **Item sem etapas:** só custos diretos e km.
7. **A suíte inteira continua verde.**

**Ensaio da v389** no banco do JCN, numa transação desfeita:
- o SQL `comercial_calcular_preco` dá o mesmo número do TS (17.525,06);
- com `set local role authenticated` e o e-mail do **Visualizador** (a "vendedora"):
  - não lê `comercial_custos_*`, nem a composição, nem as etapas;
  - recebe só preço e piso;
  - não cria versão;
- o gestor cria uma versão nova: a antiga congela e continua com os mesmos números;
- o rollback deixa o banco igual.

**Na tela** (localhost:3020, Playwright):
- Base de custos com o selo; mudar um salário altera o custo da hora;
- Catálogo com o preço de referência do Diagnóstico psicossocial e "Ver composição";
- como vendedora, nada de custo aparece e a Base de custos fica fechada.
- O editor de orçamento e o PDF continuam iguais: um orçamento existente gera o mesmo PDF.

## 4. Fora desta fase
- O orçamento usar o preço calculado, os direcionadores, o semáforo e a trava de enviado (fase 2).
- O tema, as turmas e o encontro psicossocial (fase 3).
- Aprovação de desconto, tabela por porte e painel (fase 4).
