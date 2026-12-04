# Precificação: plano das 4 fases

Base: [AUDITORIA.md](AUDITORIA.md). Cada fase segue a Regra Zero:
1. o plano da fase é aprovado;
2. a fase é feita no **JCN** e testada no localhost;
3. vem o "aprovado" e a fase é publicada no JCN;
4. o MD vai para o Painel, com a numeração do Painel.

Numeração prevista:
- **JCN:** v389 a v392, a partir da versão 0.3.369.
- **Painel:** v427 a v430, a partir da 0.3.1084. Os devs renumeram se a ponta andar.

## Três decisões de arquitetura (valem para todas as fases)

1. **Quem é "gestor de preços".** Hoje o módulo não separa admin de vendedora (AUDITORIA §7). Proposta: uma lista própria,
   `comercial_gestores_preco`, e a função `comercial_eh_gestor_precos()`. A lista começa com os perfis Admin ativos e a gestão
   ajusta.
   - Por quê não usar só o perfil Admin: o usuário já tirou esse poder automático na Gestão (v388), e quem tem
     `modulos_permitidos` nulo também entra no Comercial.
2. **O preço é calculado no banco para a vendedora.** Custos, custo da hora e margem ficam em tabelas que só o gestor lê. A
   vendedora chama `comercial_calcular_preco(...)` (security definer), que devolve só preço, piso e o selo "estimado".
   - `lib/precificacao/calcular.ts` (pura) é o mesmo cálculo em TypeScript. Serve à tela do gestor e aos testes.
   - Um ensaio confere que o SQL e o TS dão o mesmo número nas contas de referência.
3. **Nada já enviado muda.**
   - O orçamento guarda o id da versão de custos, os direcionadores, o sugerido e o piso em `dados.precificacao`. Esses dados não
     são secretos.
   - O detalhamento com custo e margem vai para uma tabela só do gestor.
   - Um gatilho passa a impedir alterar o conteúdo de orçamento que não está em rascunho (hoje isso é só na tela).

---

## Fase 1: base de custos e ficha de composição

**Não mexe** no orçamento nem no PDF.

### Migration v389 (`comercial_precificacao_base`)

**Gestores**
- `comercial_gestores_preco` (`email` pk, `adicionado_por`, `adicionado_em`) e `comercial_eh_gestor_precos()`.
- Começa com os Admin ativos.

**Versões de custos**
- `comercial_custos_versoes` (`id_versao` `CUS-XXXXXXXX`).
- Identificação: `marca`, `vigente_desde`, `status` (`estimado` | `real`), `observacao`, `vigente`.
- Parâmetros: `impostos_pct`, `comissao_pct`, `margem_pct`, `desconto_max_pct`, `overhead_pct`, `custo_km`,
  `material_por_participante`, `tamanho_max_turma`.
- Índice único parcial: uma versão vigente por marca.
- RPC `comercial_nova_versao_custos(p_marca)`: copia a vigente com as funções. A antiga deixa de ser vigente, mas continua existindo
  para os orçamentos que apontam para ela.

**Funções da equipe**
- `comercial_custos_funcoes` (`id_funcao` `FUN-`): `id_versao` (cascade), `nome`, `salario`, `encargos_pct`, `beneficios`,
  `horas_produtivas_mes`, `valor_hora_pj`, `ordem`. Nome único por versão.

**Composição do item do catálogo**
- `comercial_catalogo_precos` ganha só o que não é segredo: `modo` (`calculado` | `manual`, padrão `manual`),
  `periodicidade_meses` (1, 12, 24 ou 0 = avulso), `motivo_valor_manual`.
- Os itens que já existem ficam `manual`, com o motivo "valor anterior à precificação". Nada muda para eles.
- `comercial_catalogo_composicao` (`id_preco` pk, **só gestor**): `custo_direto_fixo`, `custo_direto_por_trabalhador`,
  `usa_material` (boolean), `aplica_complexidade` (boolean, padrão true).
- `comercial_catalogo_etapas` (`id_etapa` `ETP-`, **só gestor**): `id_preco`, `nome`, `funcao` (nome da função), `horas_fixas`,
  `horas_por_trabalhador`, `horas_por_setor`, `horas_por_unidade`, `horas_por_turma`, `ordem` (deslocamento por local = `horas_por_unidade`).
  - `horas_por_turma`, `usa_material` e `aplica_complexidade` já entram agora para a fase 3 não precisar mudar o
    banco.
- Regra: `modo = 'manual'` exige motivo, conferido por gatilho só em inserção e alteração, para não travar os itens antigos.

**Cálculo**
- `comercial_calcular_preco(p_id_preco, p_marca, p_dir jsonb)`, security definer:
  - usa a versão vigente da marca;
  - devolve `{preco, piso, estimado, periodicidade}` a quem usa o Comercial;
  - para o gestor, devolve também `horas`, `custo`, `impostos`, `comissao`, `margem` e o detalhamento por etapa;
  - dá erro claro se o divisor for ≤ 0,2, ou se uma etapa usa uma função sem custo (ex.: médico com `valor_hora_pj = 0`).

**RLS**
- Versões, funções, composição e etapas: ler e gravar só o gestor.
- Catálogo: continua `comercial_pode_usar()`, e só o gestor altera `modo` e `periodicidade`, por gatilho.

**Seed (status `estimado`, para as 3 marcas)**
- Os parâmetros e as 5 funções do Prompt 1.
- O item "Diagnóstico psicossocial" com as 9 etapas. Se já existir um item com esse nome, não cria.

**Rollback:** `scripts/sql/v389_comercial_precificacao_base_rollback.sql`. Apaga só o que é novo; o catálogo fica como antes.

### Código
- `lib/precificacao/calcular.ts` + `calcular.test.ts`:
  - `custoHora`, `horasEtapa`, `calcular({etapas, custos, dir})`;
  - testes: Diagnóstico psicossocial (111,67 h · R$ 10.339,79 · R$ 17.525,06), divisor inválido, função sem custo, complexidade
    baixa/média/alta, PJ e item sem etapas.
- `lib/hooks/usePrecificacao.ts`: versões, funções, composição, etapas, `useCalcularPreco`, `useEhGestorPrecos`.
- **Tela nova** `app/(comercial)/comercial-orcamentos/custos/page.tsx` + `components/orcamentos/BaseCustos.tsx`:
  - escolher a marca; parâmetros; funções com o custo da hora calculado; botão "Nova versão"; histórico de versões;
  - selo amarelo "Valores estimados – trocar pelos custos reais";
  - no menu, só para o gestor.
- **Catálogo** (`CatalogoPrecos.tsx` + novo `FichaComposicao.tsx`):
  - modo, periodicidade, etapas e custos diretos;
  - preço do "cliente de referência" (50 trabalhadores, 5 setores, 1 unidade, 30 km, média);
  - "Ver composição" com horas e custo por etapa;
  - a vendedora vê só preço e piso; o selo "estimado" aparece aqui também.
- Novidade, versão e Ajuda, se houver tópico do Comercial.

### Teste
- `calcular.test.ts` e o ensaio da v389 numa transação desfeita, conferindo:
  - o SQL dá R$ 17.525,06;
  - a vendedora não lê as tabelas de custo (`set local role authenticated` com o e-mail dela);
  - a vendedora recebe só preço e piso.
- No localhost, com Playwright: gestor e vendedora.

---

## Fase 2: preço sugerido no orçamento

**O layout do PDF não muda.**

### Migration v390 (`comercial_orcamento_precificacao`)
- **Snapshot:** `comercial_orcamento_precificacao` (`id_orcamento` pk, cascade, **só gestor**): `id_versao_custos`, `custo`,
  `margem`, `detalhamento jsonb` (por serviço e por etapa).
- **Serviços do plano:** `comercial_catalogo_precos` ganha `servico_padrao text`, que liga o item do catálogo ao serviço padrão do
  Plano Essencial (`SERVICOS_ESSENCIAL`: PGR, PCMSO, …). Hoje esses serviços são textos fixos, sem preço.
- **Preço do plano:** RPC `comercial_precificar_plano(p_marca, p_dir, p_servicos text[])`.
  - Para cada serviço, calcula o preço e converte em valor por mês: `preço ÷ periodicidade`. Os avulsos, com periodicidade 0,
    somam à parte como "implantação".
  - Devolve o mensal sugerido, o piso, o valor por vida e a implantação.
  - Para o gestor, devolve também custo e margem, e grava o snapshot quando chamado com `p_id_orcamento`.
- **Trava:** gatilho `comercial_orcamentos_trava_enviado`.
  - Se `old.situacao <> 'rascunho'`, não deixa mudar `dados`, `total`, `marca`, `modelo` nem os campos do cliente.
  - A situação continua podendo mudar (enviado → aprovado/recusado → nova versão).

### Código
- `DadosOrcamento` ganha `setores`, `unidades`, `kmPorUnidade`, `complexidade` e `precificacao` (`{idVersao, sugerido, piso,
  implantacao, estimado, calculadoEm}`).
  - Na "Empresa do sistema", o editor pré-preenche trabalhadores e setores a partir do cadastro e das Oportunidades.
  - `dadosParaModelo` passa a tirar os direcionadores e a `precificacao`.
- `OrcamentoEditor`:
  - quadro "Preço sugerido" nos modelos mensais e nos itens do catálogo `calculado`;
  - **semáforo** ao lado do valor digitado: verde ≥ sugerido, amarelo entre piso e sugerido, vermelho < piso;
  - vermelho deixa salvar rascunho, mas bloqueia "Salvar e gerar PDF" até a fase 4;
  - selo "estimado" quando a versão de custos estiver estimada.
- Recalcular só no rascunho. Orçamento sem direcionadores (todos os antigos) abre sem semáforo e com o mesmo PDF.

### Teste
- Testes do total mensal (periodicidade, implantação, valor por vida).
- Teste de que o HTML do PDF de um `dados` antigo fica **idêntico** antes e depois.
- Ensaio da trava: enviado não muda; aprovar e criar nova versão continuam funcionando.

---

## Fase 3: orçamento a partir das Oportunidades, por tema

O botão "Gerar orçamento" **já existe**, e a venda por intervenção também (AUDITORIA §8). Esta fase acrescenta o **tema** e o preço.

### Banco
- Só seed (v391, sem mudar a estrutura): o item "Treinamento psicossocial – encontro".
  - Etapas: preparação 4 h fixas; encontro = duração + 0,5 h de registro por turma (`horas_por_turma`); deslocamento 1 h por local
    (`horas_por_unidade`; o local é a unidade/obra, então não existe coluna `horas_por_local`).
  - Composição: `usa_material` ligado; `aplica_complexidade` desligado.
- O cálculo passa a usar `turmas = máx(locais, ⌈trabalhadores ÷ tamanho_max_turma⌉)`.
  - Teste de referência: 120 trabalhadores, 4 locais, 30 km, encontro de 2 h → **R$ 3.874,58** por mês.

### Código
- `sugerirItens(..., por: "setor" | "risco" | "tema")`: a terceira opção junta as linhas setor × risco pelo **nome da intervenção**
  (no Gênesis, 71 linhas viram 8 itens).
  - O detalhe de cada item mostra setores e riscos.
  - `ItemOrcamento` ganha `idItens: string[]`, e `produtosDosItens` registra a venda de todas as linhas do tema.
- A chave do cartão vira **Por setor / Por risco / Por tema**. "Por tema" é o padrão do Gerar orçamento quando há intervenções.
- O modelo sugerido passa a ser Treinamentos, ou Grupo de empresas quando houver serviços de documento.
  - Locais = número de empresas do grupo, que dá para editar.
  - Trabalhadores = soma das empresas.
- **Meses vazios:** o editor mostra os meses do cronograma (`comercial_planos`) sem tema e sugere os temas indicados que ficaram
  sem mês.

### Teste
- Testes de agrupamento por tema, `idItens` na venda e a conta de referência.
- No localhost: o grupo TESTE e um grupo com muitas intervenções.

---

## Fase 4: aprovação de desconto, tabela por porte e painel

### Migration v392 (`comercial_aprovacao_desconto`)
- `comercial_orcamentos.situacao` ganha `aguardando_aprovacao`.
- `comercial_orcamento_aprovacoes`:
  - campos: `id`, `id_orcamento`, `pedido_por`/`em`, `valor`, `piso`, `decisao` (aprovado/recusado), `decidido_por`/`em`,
    `comentario`;
  - ler: quem pediu e o gestor; decidir: só o gestor.
- `comercial_pedir_aprovacao(id)` e `comercial_decidir_aprovacao(id, decisao, comentario)`.
  - O aviso usa a fila de notificações que já existe (`gestao_notificacoes`).
  - No Painel, isso é o `comercial_avisar` da v399. No JCN, conferir se existe; se não, avisar só pelo sino da Gestão.
- Aprovado libera o PDF mesmo vermelho, e registra quem aprovou e quando.

### Telas
- **Tabela por porte** (`/comercial-orcamentos/porte`):
  - faixas de vidas: até 20, 21–50, 51–100, 101–250 e 251–500;
  - mostra o mensal sugerido do Plano Essencial e o valor por vida, por marca, com a versão vigente;
  - botão para exportar PDF.
  - Precisa de uma regra de setores e unidades por faixa (veja a decisão 4).
- **Painel do comercial** (só o gestor):
  - por mês e por vendedora (`criado_por`): número de orçamentos, % convertidos (aprovados ÷ enviados), desconto médio sobre o
    sugerido e margem estimada (do snapshot).

---

## O que preciso que você decida antes da fase 1

1. **Gestor de preços:** uma lista própria (recomendado), que começa com os Admin? Ou só o perfil Admin?
2. **A Katherine:** é só ela de vendedora? Ela tem o módulo Comercial marcado, ou "todos os módulos"? Isso muda quem vê o quê.
3. **Itens que já estão no catálogo:** ficam `manual` com o motivo automático "valor anterior à precificação" (recomendado)? Ou a
   gestão revisa um a um?
4. **Tabela por porte (fase 4):** a aba "Faixas por porte" da planilha já responde, e será usada:
   - trabalhadores de referência: 20, 50, 100, 250 e 500;
   - locais: 1, 1, 2, 3 e 4;
   - setores = máx(3, arredondar(trabalhadores ÷ 10));
   - complexidade média.
5. **Trabalhadores no orçamento (fase 2):** usar o número do cadastro da empresa, ou a soma dos expostos das Oportunidades?
   Proposta: o cadastro, editável.
