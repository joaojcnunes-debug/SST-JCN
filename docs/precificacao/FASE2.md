# Fase 2: preço sugerido no orçamento (plano)

Base: [PLANO.md](PLANO.md) §Fase 2 e a Fase 1 publicada (JCN 0.3.369 / v389). **O layout do PDF não muda.**
Numeração: JCN **v390** / **0.3.370**; Painel v428 / 0.3.1085 (os devs renumeram se andar).

## O que a vendedora vê

1. **Dados do cliente** (no quadro do cliente, em todos os modelos com preço):
   - Trabalhadores, Setores/GHE, Unidades/obras, Km por unidade (ida e volta) e Complexidade (baixa/média/alta).
   - "Funcionários (informativo)" vira **Trabalhadores** e passa a entrar na conta. No PDF continua saindo no mesmo lugar, com o
     mesmo rótulo de hoje.
   - **Pré-preenchimento:**
     - trabalhadores = soma dos expostos dos setores nas Oportunidades (AEP/inspeção);
     - setores = número de setores;
     - unidades = 1, ou o número de empresas no grupo;
     - km = 30; complexidade = média.
     - Tudo editável.
   - O cadastro de empresas **não tem** número de funcionários (conferido no banco), por isso a soma dos expostos.
2. **Quadro "Preço sugerido"** (Plano Essencial, Grupo, Valor por vida, Treinamentos e Avulso):
   - **mensal sugerido** = Σ (preço do serviço ÷ periodicidade em meses);
   - os avulsos (periodicidade 0) somam à parte, como **implantação**;
   - também **piso mensal** e **valor por vida** (mensal ÷ trabalhadores);
   - nos itens (Treinamentos/Avulso): sugerido e piso por item, quando o item é do catálogo e calculado;
   - o selo "Valores estimados" aparece enquanto a versão de custos da marca estiver estimada.
3. **Semáforo** ao lado do valor digitado (o mensal nos modelos mensais; cada item nos itens):
   - 🟢 verde: ≥ sugerido;
   - 🟡 amarelo: entre o piso e o sugerido;
   - 🔴 vermelho: abaixo do piso. **Salvar rascunho** continua liberado; **Salvar e gerar PDF** fica bloqueado. A Fase 4 traz
     a aprovação de desconto que libera.
   - Serviço sem preço calculado no catálogo: aparece "sem preço na base" e não entra no sugerido. O quadro avisa "sugerido
     incompleto", sem semáforo vermelho por causa disso.
4. **Custo e margem:** só o gestor de preços vê, numa linha a mais do quadro (custo, impostos, comissão, margem).

## Banco: migration v390 (`comercial_orcamento_precificacao`)

- **Ligação do catálogo com os serviços do plano:** `comercial_catalogo_precos.servico_padrao text`, único quando preenchido.
  - Liga o item ao título de um serviço padrão do Plano Essencial (`SERVICOS_ESSENCIAL`: PGR, PCMSO…). Hoje esses serviços são
    textos fixos, sem preço.
  - O gestor faz a ligação no formulário do catálogo.
- **RPC `comercial_precificar(p_marca, p_dir jsonb, p_itens jsonb, p_servicos text[])`**, security definer:
  - para cada item (`id_preco`, quantidade) e cada serviço do plano, chama o cálculo da Fase 1 com os direcionadores;
  - devolve preço/piso por item, mensal sugerido, piso mensal, implantação, valor por vida, `id_versao` e `estimado`;
  - para o gestor, devolve também custo e margem. Para a vendedora, nada de custo.
- **Snapshot só do gestor:** tabela `comercial_orcamento_precificacao`.
  - Colunas: `id_orcamento` pk (cascade), `id_versao_custos`, `direcionadores`, `sugerido`, `piso`, `custo`, `margem`,
    `detalhamento jsonb`, `calculado_em`, `calculado_por`.
  - Gravada por `comercial_registrar_precificacao(p_id_orcamento)` (security definer, chamada ao salvar). Qualquer usuário do
    Comercial grava; só o gestor lê.
- **No `dados` do orçamento** (não é segredo): `dados.precificacao = {idVersao, estimado, sugerido, piso, implantacao,
  valorPorVida, porItem: {id: {preco, piso}}, calculadoEm}` e os direcionadores `dados.direcionadores = {trabalhadores, setores,
  unidades, kmPorUnidade, complexidade}`.
- **Trava no banco:** gatilho `comercial_orcamentos_trava_enviado`.
  - Fora do rascunho, não deixa mudar `dados`, `total`, `marca`, `modelo` nem o cliente.
  - A situação continua mudando (aprovar, recusar) e "Nova versão" continua criando uma linha nova.
  - Hoje essa regra está só na tela (AUDITORIA §5).
- Rollback: `scripts/sql/v390_..._rollback.sql`.

## Código

- `lib/orcamentos/modelo.ts`:
  - tipos `Direcionadores` e `PrecificacaoOrcamento`;
  - `ItemOrcamento.idPreco` (de que item do catálogo veio; preenchido por "+ Do catálogo…" e por `sugerirItens`);
  - `semaforo(valor, sugerido, piso)`, `mensalSugerido(...)`;
  - `dadosParaModelo` passa a tirar direcionadores e precificação (senão o modelo pronto levaria o preço de outra empresa).
- `lib/hooks/usePrecificacao.ts`: `usePrecificarOrcamento` (RPC com debounce).
- `OrcamentoEditor.tsx` e `SecoesFase2.tsx`:
  - quadro dos dados do cliente e quadro "Preço sugerido";
  - semáforo;
  - bloqueio do "Salvar e gerar PDF" no vermelho.
- **Recalcular só no rascunho.** O rascunho guarda a versão de custos usada. Se a versão vigente mudou, aparece "Custos
  atualizados: recalcular".
- **Rota do PDF:** recusa gerar se `dados.precificacao` estiver vermelho e não houver aprovação (a Fase 4 cria a aprovação).
  - Orçamento sem `precificacao` (todos os antigos) gera como hoje.
  - O template não muda.
- Novidade e versão.

## Testes

- `modelo.test.ts`: mensal sugerido (periodicidade 1/12/24, avulso como implantação), valor por vida, os 3 limites do semáforo,
  `dadosParaModelo` sem direcionadores.
- **PDF idêntico:** renderizar o `OrcamentoTemplate` com um `dados` antigo (sem direcionadores) antes e depois e comparar o HTML.
- **Ensaio da v390** numa transação desfeita:
  - a vendedora não lê o snapshot;
  - o RPC não devolve custo para ela;
  - orçamento enviado não muda;
  - aprovar e criar nova versão continuam funcionando.
- Localhost com Playwright: gestor e vendedora; um orçamento antigo abre e gera o mesmo PDF.

## Decisões que preciso de você

1. **Trabalhadores:** soma dos expostos das Oportunidades, editável (o cadastro não tem esse número)? **Recomendo sim.**
2. **Grupo de empresas:** o sugerido do grupo usa o total do grupo (soma dos trabalhadores e setores, unidades = número de
   empresas). O "valor individual" de cada empresa continua digitado. **Recomendo assim nesta fase.**
3. **Serviço do plano sem preço na base:** fica de fora do sugerido, com o aviso "sugerido incompleto", sem bloquear?
   **Recomendo sim.** Até o gestor cadastrar PGR, PCMSO etc. como itens calculados, o Plano Essencial vai mostrar sugerido
   incompleto.
4. **Bloqueio no servidor:** além do botão, a rota do PDF também recusa o vermelho? **Recomendo sim**, senão dá para contornar
   pela URL.

## Como ficou (implementado na 0.3.370, banco v390)

Decisões: as 4 recomendações acima (aprovadas com "ok" em 04/12/2026).

- **O banco decide o semáforo.** O gatilho `trg_comercial_orcamentos_b_precificar` recalcula `dados.precificacao` a cada gravação
  do rascunho, com a versão de custos **vigente**. A tela só faz a prévia (`comercial_precificar`) e o semáforo com o valor que
  está sendo digitado. A rota do PDF confere o que o banco gravou. Por isso o "Custos atualizados: recalcular" do plano não foi
  preciso: o rascunho sempre recalcula ao salvar; enviado/decidido congela.
- **O retrato com custo e margem** (`comercial_orcamento_precificacao`) é gravado pelo gatilho depois do insert/update, mesmo
  quando quem salva é a vendedora (ela não lê a tabela).
- **Só itens e serviços CALCULADOS entram.** Os manuais não têm custo; se entrassem, qualquer desconto num item manual ficaria
  vermelho e travaria o que já se vende hoje.
- **Designado CIPA** só entra no mensal quando está "Incluído no plano". "Quando aplicável" é cobrado à parte.
- **Itens (Treinamentos/Avulso):** o semáforo compara o subtotal do item (quantidade × valor) com o preço calculado para o
  cliente. "usar" põe no valor unitário o preço ÷ quantidade.
- **Os serviços padrão do Plano Essencial** existem nos dois lados: `SERVICOS_ESSENCIAL` (TS) e
  `comercial_servicos_essencial_padrao()` (SQL). Um teste confere a lista do TS; se mudar lá, mude aqui.
- **Orçamento antigo em rascunho** abre com "Calcular o preço sugerido", que liga os dados do cliente. Sem isso, o orçamento fica
  como era.
- **Pré-preenchimento:**
  - trabalhadores = soma dos expostos por setor das oportunidades (o mesmo setor conta uma vez);
  - setores = setores das oportunidades e das intervenções;
  - unidades = empresas do grupo, ou 1.
- **Ensaio e tela:** o ensaio da v390 (transação desfeita) e a tela no localhost conferiram R$ 1.460,42 de mensal (17.525,06 ÷ 12),
  piso R$ 1.314,38, o item avulso com R$ 17.525,06, a trava, a vendedora sem custo e o 409 do PDF no vermelho.
