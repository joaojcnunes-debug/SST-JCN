# Fase 3: orçamento do grupo por tema (plano)

Base: [PLANO.md](PLANO.md) §Fase 3 e o Prompt 3. **Depende da Fase 2**, que traz para o orçamento os direcionadores
(trabalhadores, setores, locais, km) e o preço calculado. Numeração: JCN **v391** / **0.3.371**; Painel v429 / 0.3.1086.

## O que já existe (não precisa fazer)

- **"Gerar orçamento" no cartão do grupo** (JCN 0.3.343): abre `/comercial-orcamentos/novo?grupo=…` com o nome do grupo e os itens a
  vender. Desde a 0.3.368 há a chave Por setor / Por risco.
- **Temas e cronograma:**
  - `lib/comercial/plano.ts` já tem `temasDoPlano` (tema = intervenção, sem repetir; no Gênesis, 71 linhas viram 8 temas) e
    `cronograma` (mês a mês, a partir de `comercial_planos`);
  - o cartão mostra "N de M vendidas".
- **Venda ao aprovar:** `produtosDosItens` registra a venda das intervenções pelo `idItem` de cada linha.

## O que muda

1. **Gerar orçamento do grupo:**
   - a chave do cartão vira **Por tema / Por setor / Por risco**;
   - **Por tema** é o padrão quando há intervenções;
   - o orçamento já vem com:
     - as empresas do grupo;
     - trabalhadores = soma dos expostos das empresas;
     - setores = soma;
     - locais = número de empresas;
     - km 30. Tudo editável.
   - **Modelo:** Treinamentos, ou Grupo de empresas quando houver serviços de documento (veja a decisão 1).
2. **Um item por tema** (`sugerirItens(..., "tema")`):
   - o detalhe mostra os setores e os riscos do tema, e a modalidade;
   - o item ganha `idItens: string[]` com **todas** as linhas setor × risco do tema;
   - ao aprovar, a venda marca todas elas, e o cartão passa a mostrar "x de 71 vendidas".
3. **Preço do tema** = item novo do catálogo **"Treinamento psicossocial – encontro"** (calculado, periodicidade mensal):
   - turmas = máx(locais, ⌈trabalhadores ÷ tamanho máximo da turma⌉);
   - horas = preparação 4 h + turmas × (duração do encontro + 0,5 h de registro) + locais × 1 h de deslocamento;
   - custo = horas × custo da hora do Psicólogo + locais × km × R$/km + trabalhadores × material;
   - sem complexidade;
   - referência: 120 trabalhadores, 4 locais, 30 km, encontro de 2 h → **R$ 3.874,58 por mês**, que é o valor do item;
   - o total do orçamento = soma dos temas escolhidos (um tema por mês).
4. **Meses do cronograma** (quadro no editor, abaixo dos itens):
   - mostra os meses do plano (`comercial_planos`: início e número de meses), com os temas que estão no orçamento;
   - os meses **sem tema** aparecem vazios e destacados;
   - ao lado, **"Temas indicados que ficaram de fora"**: os temas da conciliação que não estão no orçamento, com "+ Incluir"
     para pôr o tema num mês vazio;
   - fica só na tela; o PDF não muda nesta fase.

## Banco: v391 (só seed, sem mudar estrutura)

- O item "Treinamento psicossocial – encontro" nas 3 marcas (é um item só; o preço muda pela versão de custos da marca).
  - Etapas:
    - Preparação: 4 h fixas, Psicólogo(a);
    - Encontro: 2,5 h por turma, Psicólogo(a);
    - Deslocamento: 1 h por unidade/local, Psicólogo(a).
  - Composição: `usa_material` ligado, `aplica_complexidade` desligado.
- Teste da referência no ensaio: o SQL e o TS dão R$ 3.874,58.

## Código

- `lib/orcamentos/modelo.ts`:
  - `sugerirItens` com `por = "tema"` (usa `chaveTema`);
  - `ItemOrcamento.idItens`;
  - `produtosDosItens` junta `idItem` e `idItens`.
- `app/(comercial)/comercial/page.tsx`: a chave com 3 opções e o link com `&por=tema`.
  - O Excel e o PDF do cartão por tema ficam para depois, ou podem entrar se você quiser.
- `OrcamentoEditor.tsx`: as empresas e os direcionadores vindos do grupo; o quadro dos meses e dos temas de fora.
- Testes:
  - `sugerirItens` por tema: 71 linhas viram 8 itens, com os `idItens` certos;
  - a venda com `idItens`;
  - meses vazios e temas de fora;
  - a conta de referência no `calcular.test.ts`.
- Localhost: o grupo TESTE e um grupo com muitas intervenções.

## Decisões que preciso de você

1. **Grupo de empresas + temas.** O modelo "Grupo de empresas" hoje não tem lista de itens, só o valor de cada empresa e o valor
   do grupo. Para os temas entrarem nele:
   - **(a) Recomendo:** o Grupo ganha uma seção "Treinamentos psicossociais" com os itens. Ela só aparece no PDF quando houver
     itens, então os orçamentos antigos saem iguais.
   - **(b)** Gerar dois orçamentos: um "Grupo de empresas" para os documentos e um "Treinamentos" para os temas.
   - **(c)** Manter como hoje: com documento, usa o modelo Avulso, com tudo em itens.
2. **Duração do encontro:** fica fixa na composição (2 h + 0,5 h de registro), ou cada tema pode ter a sua? **Recomendo** um campo
   "horas do encontro" por item, com padrão de 2 h, que entra na conta como direcionador.
3. **Meses vazios:** entendi como "meses do plano sem tema no orçamento" + "temas indicados que não entraram no orçamento". É isso?
4. **Excel/PDF do cartão por tema:** entra nesta fase ou fica para depois? **Recomendo depois.**
