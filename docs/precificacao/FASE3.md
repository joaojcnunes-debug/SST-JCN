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

## Decisões (04/12/2026)

O usuário respondeu "ok": valem as recomendações.
1. **(a)** O Grupo de empresas ganha a seção dos treinamentos. No PDF, ela vira uma página só quando há itens.
2. Cada item tem o campo "horas do encontro", com padrão de 2 h.
3. Meses vazios = meses do plano sem tema no orçamento, mais os temas indicados que ficaram de fora.
4. O Excel e o PDF do cartão por tema ficam para depois.

## Como ficou (0.3.371, banco v391)

- **Banco v391:**
  - **`comercial_catalogo_etapas.soma_horas_encontro`:** na etapa marcada, cada turma soma também as horas do encontro (direcionador
    `horas_encontro`, padrão 2 h).
  - **`comercial_calculo_interno`:** já usa as horas do encontro.
  - **`comercial_precificar_interno`:**
    - os itens do Grupo de empresas também têm sugerido, piso e semáforo;
    - o resultado ganha `sugeridoItens`, `pisoItens`, `custoItens` e `margemItens`;
    - cada item manda o seu `horasEncontro`.
  - **`comercial_precificacao_publica`:** tira também o custo e a margem dos itens.
  - **Seed do item `PRC-ENCONTRO-PSICO`, "Treinamento psicossocial – encontro":**
    - calculado, mensal, "por mês";
    - material por participante ligado, complexidade desligada;
    - etapas do Psicólogo(a): Preparação 4 h fixas; Encontro 0,5 h por turma + encontro; Deslocamento 1 h por unidade.
    - Para o cliente de referência (50/5/1/30), o valor é R$ 1.993,22.
  - **Ensaio:**
    - referência 120/4/30/2 h → **R$ 3.874,58**, também com complexidade alta;
    - encontro de 3 h → R$ 4.545,76;
    - Diagnóstico sem mudança (17.525,06);
    - o rollback volta tudo.
- **Modelo** (`lib/orcamentos/modelo.ts`):
  - `sugerirItens(..., "tema")`, `itemDoTema`, `temasDaOportunidade`, `temasDeFora`, `mesDoTemaNoPlano`, `mesesDoOrcamento`;
  - no item: `tema`, `idItens`, `horasEncontro`, `mes`;
  - nos dados do orçamento: `idGrupoComercial`;
  - `produtosDosItens` junta as `idItens` de cada tema;
  - `modeloSugerido` ganhou as opções `porTema` e `grupo`;
  - `pendencias` confere os itens do grupo;
  - `dadosParaModelo` tira as linhas, o mês e o grupo das Oportunidades.
- **Tela:**
  - **Cartão das Oportunidades:** a chave vira Por tema (o padrão) / Por setor / Por risco. Por tema vale para o orçamento; o Excel e o
    PDF saem por setor.
  - **Editor do orçamento:**
    - itens de tema com "Encontro de N h" e "Mês";
    - o valor recebe o sugerido assim que a conta chega;
    - do grupo, as empresas e os dados do cliente já vêm preenchidos (a soma das empresas, uma unidade por empresa);
    - o quadro "Cronograma do plano" mostra os meses vazios e os temas de fora, com "+ Incluir" (vai para o primeiro mês vazio).
  - **Aprovação:** o orçamento do grupo registra a venda nas empresas do grupo que ainda não têm, linha a linha.
- **Ficha de composição:** coluna "Por turma" com "+ encontro", mais as opções "Material por participante" e "Aplica a
  complexidade".
- **PDF:**
  - o Grupo com itens ganha a página "Treinamentos";
  - Treinamentos só de temas sai com "um tema por mês", "Tema" e "Qtd.";
  - o resto sai idêntico (comparado com o HTML da 0.3.370).
- **O que fica de fora:**
  - o retrato com custo e margem do grupo continua sendo o do mês; os itens ficam no detalhamento;
  - o Excel e o PDF do cartão por tema ficam para depois (decisão 4).
