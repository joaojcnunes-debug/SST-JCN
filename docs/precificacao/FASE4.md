# Fase 4: aprovação de desconto, tabela por porte e painel do comercial (plano)

Base: [PLANO.md](PLANO.md) §Fase 4. **Depende das Fases 1 a 3** (base de custos, semáforo gravado pelo banco e retrato com custo e
margem). Numeração: JCN **v392** / **0.3.372**; Painel v430 / 0.3.1087.

## O que já existe (não precisa fazer)

- **Semáforo do orçamento:** o banco grava `dados.precificacao.semaforo` a cada save do rascunho (v390). No vermelho, a rota do PDF
  responde 409.
- **Trava:** fora do rascunho, o conteúdo (dados, total, marca, modelo, cliente) não muda (`comercial_orcamentos_trava_trg`).
- **Retrato com custo e margem**, que só o gestor lê: `comercial_orcamento_precificacao` (sugerido, piso, custo, margem, versão).
- **Gestores de preço:** `comercial_gestores_preco` e `comercial_eh_gestor_precos()`. Hoje são 5.
- **Avisos:** `comercial_avisar` (v374) grava em `gestao_notificacoes` (sino + e-mail do worker) para todos que têm o módulo
  Comercial. Para a aprovação, falta um aviso só para os gestores e outro só para quem pediu.
- **Orçamentos no banco do JCN:** 3, todos em rascunho.

## Achado que pesa na tabela por porte

No catálogo, só **2 itens** são calculados: "Diagnóstico psicossocial" (avulso) e "Treinamento psicossocial – encontro". **Nenhum
está ligado a um serviço do Plano Essencial** (PGR, PCMSO, LTCAT…). Como o mensal sugerido do Essencial soma só os serviços com item
calculado ligado, **a tabela por porte sai hoje com R$ 0 em todas as faixas**. Ela passa a ter valor à medida que o gestor monta a
composição desses itens no catálogo (Fase 1). Veja a decisão 4.

## O que muda

### 1. Aprovação de desconto

**Fluxo:**
1. Rascunho no **vermelho**: o editor e a tela do orçamento mostram **"Pedir aprovação do desconto"**, com um campo de
   justificativa obrigatório.
2. O pedido grava valor, sugerido e piso, além de uma **assinatura do conteúdo** (hash de dados + total). O orçamento vai para
   **"Aguardando aprovação"**, com o conteúdo travado pela trava que já existe, e os **gestores de preço** recebem o aviso (sino e
   e-mail).
3. **O gestor decide** na tela do orçamento: Aprovar ou Recusar, com comentário. Quem pediu recebe o aviso.
   - **Aprovado:** o orçamento volta para o rascunho com a **aprovação válida**. O semáforo continua vermelho, mas aparece "Desconto
     aprovado por X em dd/mm". O PDF sai e o Enviar libera.
   - **Recusado:** volta para o rascunho, ainda vermelho, com o comentário do gestor.
4. **Se a vendedora mudar o valor, os itens ou os dados depois da aprovação**, a assinatura muda, a aprovação deixa de valer e
   precisa de um pedido novo.
5. **Com o pedido aberto, a vendedora pode "Cancelar o pedido"** e voltar ao rascunho.

**Histórico:** a tela do orçamento lista os pedidos (quem, quando, valor, piso, decisão, comentário).

### 2. Tabela por porte (`/comercial-orcamentos/porte`)

- **Faixas da planilha (decisão 4 da Fase 1):**

  | Faixa | Trabalhadores | Locais | Setores |
  |---|---|---|---|
  | até 20 | 20 | 1 | 3 |
  | 21–50 | 50 | 1 | 5 |
  | 51–100 | 100 | 2 | 10 |
  | 101–250 | 250 | 3 | 25 |
  | 251–500 | 500 | 4 | 50 |

  Complexidade média e 30 km (o km do cliente de referência).
- **Para cada marca (Chabra, Holos, JCN), com a base de custos vigente:** o mensal sugerido do Plano Essencial, o piso, o valor
  por vida e a implantação (os serviços avulsos), além de quais serviços entraram e quais ficaram de fora por não ter item
  calculado.
- **Quem vê:** todos do Comercial veem os preços. O custo e a margem não aparecem.
- **"Exportar PDF"** no padrão da marca.

### 3. Painel do comercial (`/comercial-orcamentos/painel`, só o gestor)

- **Filtros:** ano e marca. As linhas são os meses, com uma aba ou filtro por vendedora (`criado_por`).
- **Colunas:**
  - **Orçamentos:** os criados no mês.
  - **Enviados:** os que saíram do rascunho.
  - **Aprovados** e **% de conversão:** aprovados ÷ (enviados + aprovados + recusados).
  - **Desconto médio sobre o sugerido:** média de (1 − digitado ÷ sugerido), só dos que têm preço sugerido.
  - **Margem estimada:** digitado − custo − impostos − comissão. O custo vem do retrato; os percentuais, da versão de custos do
    retrato.
  - **Pedidos de desconto:** quantos foram aprovados e quantos recusados.
- **Orçamentos antigos, sem preço sugerido:** entram na contagem, mas não no desconto nem na margem.

## Banco: v392 (`comercial_aprovacao_desconto`)

- **`comercial_orcamentos.situacao`** ganha `aguardando_aprovacao` no check.
- **`comercial_orcamento_aprovacoes`:**
  - campos: id, id_orcamento, pedido_por/em, justificativa, valor, sugerido, piso, assinatura, decisao (null, aprovado, recusado ou
    cancelado), decidido_por/em, comentario;
  - RLS: lê quem usa o Comercial; só as RPCs gravam.
- **RPCs** (security definer):
  - `comercial_pedir_aprovacao(id, justificativa)`: exige rascunho vermelho e não aceita dois pedidos abertos;
  - `comercial_decidir_aprovacao(id_aprovacao, decisao, comentario)`: só o gestor;
  - `comercial_cancelar_aprovacao(id_aprovacao)`: quem pediu ou o gestor.
- **`comercial_avisar_gestores` e o aviso para quem pediu:** gravam em `gestao_notificacoes` com tipo `comercial`.
- **Precificação:** o gatilho do rascunho acrescenta `dados.precificacao.aprovacao = {por, em}` quando o último pedido aprovado tem
  a mesma assinatura do conteúdo. A rota do PDF passa a aceitar vermelho com aprovação.
- **Trava de envio:** passar para `enviado` com vermelho e sem aprovação dá erro (veja a decisão 1).
- **`comercial_tabela_porte(marca)`:** usa a conta da Fase 2 e devolve só preço, piso, por vida e implantação.
- **`comercial_painel(ano, marca)`:** só o gestor; devolve as linhas por mês e por vendedora.
- **Rollback:** `scripts/sql/v392_comercial_aprovacao_desconto_rollback.sql`. Os pedidos voltam para o rascunho antes de recolocar o
  check antigo.

## Código

- **`lib/orcamentos/modelo.ts`:** situação `aguardando_aprovacao` (rótulo e cor), `aprovacaoValida`, regra do Enviar.
- **`lib/orcamentos/porte.ts`:** as faixas (puro, com teste) e o formato da tabela para a tela e o PDF.
- **Telas:**
  - editor e `[id]/page.tsx`: o botão de pedir, o quadro do pedido aberto (gestor: Aprovar/Recusar) e o histórico;
  - `porte/page.tsx` e o PDF `OrcamentoPorteTemplate` (rota `/api/pdf/orcamento-porte`);
  - `painel/page.tsx`, com links na lista de orçamentos.
- **Testes:** faixas, aprovação válida ou não pela assinatura, regra do Enviar, contas do painel. Ensaio da v392 numa transação
  desfeita: pedir → aprovar → PDF libera → mudar valor → invalida → rollback.
- **Localhost:** um orçamento vermelho do TESTE, com o pedido, a aprovação (gestor), a recusa e o cancelamento; a tabela por porte
  (com um item de teste ligado ao PGR dentro da transação desfeita, para ver valor nas faixas); o painel.

## Decisões que preciso de você

1. **Enviar no vermelho sem aprovação:** hoje só o PDF trava, e dá para marcar "Enviado" mesmo no vermelho. **Recomendo** travar o
   Enviar também (no banco), para o painel não contar como enviado um orçamento que não podia sair.
2. **O gestor de preços pode aprovar o próprio pedido?** **Recomendo** sim, com o registro de quem aprovou. Se ele mesmo monta um
   orçamento vermelho, o pedido aparece e ele aprova na hora. Alternativa: exigir outro gestor.
3. **Depois de aprovado, mudar o orçamento invalida a aprovação?** **Recomendo** que sim, mas só se mudar o conteúdo (valor, itens,
   dados do cliente). Mudar só a observação ou a validade também mexe em `dados`, então a assinatura vai deixar de fora os campos de
   texto livre (observações, condições, validade).
4. **Tabela por porte vazia hoje** (veja o achado):
   - **(a) Recomendo:** fazer a tela assim mesmo. Ela mostra "R$ 0 – nenhum serviço do Essencial tem item calculado" e a lista do que
     falta, e vai se preenchendo conforme o gestor monta as composições.
   - **(b)** Antes, vocês me passam as horas por etapa do PGR, PCMSO e LTCAT (pelo menos), e eu semeio esses itens calculados na v392.
   - **(c)** A tabela por porte fica para quando o catálogo estiver montado; nesta fase entram só a aprovação e o painel.
5. **Painel: o mês do orçamento** é o da criação (recomendo, porque é simples e estável) ou o do envio?

## Decisões (04/12/2026)

O usuário respondeu "Vamos seguir com o recomendado":
1. Enviar no vermelho sem aprovação fica travado no banco.
2. O gestor de preços pode aprovar o próprio pedido (fica registrado quem aprovou).
3. A aprovação vale para o conteúdo aprovado; observações, forma de pagamento e data do documento ficam de fora da assinatura.
4. **(a)** A tabela por porte entra agora, mostrando o que falta; ela se preenche quando o gestor montar as composições.
5. No painel, o mês é o da criação do orçamento.

## Como ficou (0.3.372, banco v392)

- **Banco v392** (aplicado no JCN; ensaio numa transação desfeita com pedido, recusa sem motivo, aprovação, mudança de valor,
  cancelamento, painel e rollback):
  - situação `aguardando_aprovacao`, tabela `comercial_orcamento_aprovacoes` (um pedido aberto por orçamento);
  - `comercial_pedir_aprovacao`, `comercial_decidir_aprovacao` (só o gestor; recusa exige motivo), `comercial_cancelar_aprovacao`;
  - avisos tipo `comercial_desconto` (sino e e-mail): o pedido vai para os gestores, menos quem pediu; a decisão, para quem pediu;
  - o gatilho da precificação grava `dados.precificacao.aprovacao` quando o último pedido aprovado tem a mesma assinatura;
  - gatilho da situação: `aguardando_aprovacao` só pelas funções; rascunho → enviado no vermelho sem aprovação dá erro;
  - `comercial_painel(ano, marca)`: só o gestor; por número de orçamento (versão aprovada, senão a mais nova).
- **Tela:**
  - página do orçamento: quadro de aprovação (pedir com justificativa, aprovar/recusar, cancelar, histórico); Enviar desabilitado no
    vermelho sem aprovação; editor travado durante o pedido;
  - lista abre filtrada com `?situacao=aguardando_aprovacao` (link do aviso);
  - menu de Orçamentos: **Tabela por porte** (todos; com PDF em `/api/pdf/orcamento-porte`) e **Painel do comercial** (só o gestor).
- **Código:** `bloqueadoPeloPiso` (rota do PDF, editor, Enviar), `lib/orcamentos/porte.ts` e `lib/orcamentos/painel.ts` (puros, com
  testes), hooks dos pedidos, da tabela e do painel.
- **Achado no teste:** pedir aprovação avisa os gestores de preço REAIS. No teste local, os 4 avisos foram apagados antes do worker
  mandar e-mail (nenhum saiu). Para testar de novo, apague os avisos `comercial_desconto` logo depois.
- **Ainda vazia:** a tabela por porte está em R$ 0 porque nenhum serviço do Essencial tem item calculado. No ensaio, ligando o
  Diagnóstico ao PGR (periodicidade 12), 20 vidas deram R$ 558,91/mês e 500 vidas R$ 4.099,67/mês.
