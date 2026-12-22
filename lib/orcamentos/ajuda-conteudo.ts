// Ajuda do Orçamentos (0.3.419; pedido do usuário em 18/12/2026: "criar a página ajuda para ensinar a equipe do comercial
// como funciona cada página e para que serve e como montar o orçamento"). Escrita a partir do comportamento real do código
// (app/(comercial)/comercial-orcamentos, components/orcamentos, lib/orcamentos, lib/precificacao e as funções do banco
// v389…v425). Dados puros, com teste (ajuda-conteudo.test.ts); a página só desenha.
// REGRA (decisão do usuário, 18/12/2026, igual à da Gestão): TODA mudança no Orçamentos (tela, botão, campo, cálculo,
// permissão) atualiza esta Ajuda no mesmo commit — e, no Painel, no mesmo MD.

import type { TopicoAjuda } from "@/lib/gestao/ajuda-busca";

export { filtrarAjuda, type BlocoAjuda, type TopicoAjuda } from "@/lib/gestao/ajuda-busca";

const COMECO = "Começando";
const MONTAR = "Montar um orçamento";
const TELAS = "Telas da equipe";
/** Telas que dependem de uma permissão do comercial (a página marca com cadeado). 0.3.420: antes "Telas do gestor de preços". */
export const GRUPO_GESTOR = "Telas com permissão";

export const AJUDA_ORCAMENTOS: TopicoAjuda[] = [
  // ── Começando ──────────────────────────────────────────────────────────────────────────────────────────────────
  {
    id: "visao-geral",
    grupo: COMECO,
    titulo: "Para que serve o Orçamentos",
    resumo: "Montar a proposta comercial com preço calculado e gerar o PDF na marca certa.",
    blocos: [
      { tipo: "p", texto: "O Orçamentos monta a **proposta comercial** para o cliente e gera o **PDF** no visual da marca (**Chabra**, **Holos** ou **JCN Consultoria**). O sistema sugere o preço de cada serviço a partir dos custos reais da empresa, para ninguém vender abaixo do que custa." },
      { tipo: "p", texto: "As telas se ligam assim:" },
      { tipo: "passos", itens: [
        "**Base de custos** (com permissão): quanto custa a hora de cada pessoa da equipe, o km rodado, os impostos, a comissão e a margem de cada marca.",
        "**Catálogo de preços**: cada serviço, treinamento e exame, com o preço calculado a partir da Base de custos (ou digitado).",
        "**Planos**: o que entra em cada plano mensal (os serviços) e o que não entra.",
        "**Orçamento**: a pessoa escolhe o modelo, o cliente e os itens; o sistema mostra o **preço sugerido** e o **piso**.",
        "**PDF**: sai com o que está gravado; abaixo do piso, só com o desconto aprovado.",
      ] },
      { tipo: "dica", texto: "O que já foi enviado não muda. Para alterar um orçamento enviado, use **Criar versão nova para alterar**: nasce a versão 2 com o mesmo número." },
    ],
  },
  {
    id: "quem-ve",
    grupo: COMECO,
    titulo: "Quem vê o quê",
    resumo: "A equipe do Comercial e as permissões de cada pessoa.",
    blocos: [
      { tipo: "p", texto: "O Comercial é **confidencial**: entra só quem o dono do Comercial liberou na tela **Permissões**. Ser Admin do sistema não basta. Quem entra vê os orçamentos, o preço sugerido, o piso e o semáforo; criar, alterar e apagar dependem das permissões abaixo (veja o tópico \"Permissões\")." },
      { tipo: "tabela", cabecalho: ["Permissão", "O que libera"], linhas: [
        ["**Acessar o Comercial**", "Entra no Comercial (Oportunidades, Matriz AIHA e Orçamentos) e vê tudo, só para ler. Sem ela, o card nem aparece."],
        ["**Editar**", "Cria e altera orçamentos, modelos e planos, muda a situação do orçamento, pede aprovação de desconto e registra venda (e desfaz a venda que ela mesma registrou)."],
        ["**Excluir**", "Apaga rascunhos de orçamento, modelos e planos, e desfaz qualquer venda."],
        ["**Ver custo e margem**", "Vê o custo e a margem no orçamento e no catálogo, e abre (só para ler) Base de custos, Clínicas e exames, Equipamentos, Laboratórios e Produtos."],
        ["**Mudar preços do catálogo**", "No catálogo: modo calculado, periodicidade, serviço do plano e a composição do item. Já inclui \"Ver custo e margem\"."],
        ["**Base de custos**", "Muda a Base de custos e cria versão nova. Já inclui \"Ver custo e margem\"."],
        ["**Cadastros de custo**", "Muda Clínicas e exames, Equipamentos, Laboratórios e Produtos. Já inclui \"Ver custo e margem\"."],
        ["**Painel do comercial**", "Abre o Painel do comercial."],
        ["**Configurar o Assistente IA**", "Abre o cadastro do Assistente IA e usa a IA sem o limite diário."],
        ["**Aprovar desconto**", "Recebe o aviso e aprova ou recusa os pedidos de desconto."],
        ["**Gerenciar permissões**", "Abre a tela Permissões e marca o que cada pessoa pode. Só o dono do Comercial passa ou tira esta permissão; quem recebe não mexe no dono nem em outro gestor."],
      ] },
      { tipo: "dica", texto: "Os tópicos com cadeado nesta Ajuda são telas que dependem de uma permissão. Vale ler para entender de onde vem o preço." },
    ],
  },

  // ── Montar um orçamento ────────────────────────────────────────────────────────────────────────────────────────
  {
    id: "passo-a-passo",
    grupo: MONTAR,
    titulo: "Passo a passo",
    resumo: "Do orçamento novo ao PDF enviado.",
    blocos: [
      { tipo: "p", texto: "Há três jeitos de começar: **Novo orçamento** (na lista), **Gerar orçamento** no cartão da empresa em **Oportunidades** (já vem com o cliente, os trabalhadores e os serviços a vender) ou **Usar** num modelo do **Catálogo de modelos**." },
      { tipo: "passos", itens: [
        "**Cliente e marca:** escolha a **Empresa do sistema** (preenche razão social, CNPJ, setores e trabalhadores) ou digite o cliente. Escolha a **Marca do PDF** e o **Modelo** (veja \"Qual modelo usar\").",
        "**Dados do cliente para o preço:** confira Trabalhadores, Setores/GHE, Unidades/obras, **Km por unidade (ida e volta)** e Complexidade. O **Preço sugerido** aparece na hora.",
        "**Valor e itens:** no plano mensal, digite o **Valor mensal** (ou clique em **Usar o sugerido**); nos outros modelos, adicione os itens (**+ Do catálogo…**, **+ Produto…**, **Item livre**, **Trazer das oportunidades**).",
        "**Confira o semáforo:** verde ou amarelo, pode seguir. Vermelho (abaixo do piso): suba o valor ou peça a aprovação do desconto.",
        "**Observações e exames:** se for o caso, marque **Anexar a tabela de exames complementares** e escreva as **Observações** (saem no fim do documento).",
        "**Salvar e gerar PDF:** grava e abre o PDF em outra aba. Para só guardar, use **Salvar rascunho**.",
        "**Depois de mandar ao cliente:** clique **Marcar como enviado**. Quando o cliente responder: **Cliente aprovou** ou **Cliente recusou**.",
      ] },
      { tipo: "dica", texto: "As pendências aparecem em amarelo no rodapé (ex.: \"Informe o cliente.\", \"1 item está sem valor.\"). Enquanto houver pendência, o PDF não sai." },
    ],
  },
  {
    id: "modelos",
    grupo: MONTAR,
    titulo: "Qual modelo usar",
    resumo: "O campo Modelo muda as seções da tela e o PDF.",
    blocos: [
      { tipo: "tabela", cabecalho: ["Modelo", "Quando usar"], linhas: [
        ["**Plano mensal** (os planos do cadastro, ex.: Plano Essencial)", "Contrato mensal com os serviços do plano. Tem limite de funcionários e valor por excedente."],
        ["**Grupo de empresas**", "Várias empresas do mesmo dono num valor só, com desconto de grupo sobre a soma individual."],
        ["**Valor por vida**", "Contrato mensal cobrado por colaborador, com mínimo de vidas."],
        ["**Inclusão do Designado CIPA**", "Acréscimo à mensalidade atual de quem já é cliente (NR-5)."],
        ["**Treinamentos**", "Treinamentos por participante ou um tema por mês."],
        ["**Avulso**", "Serviços avulsos (laudos, avaliações, produtos)."],
        ["**Tabela de exames**", "Só a tabela de valores dos exames; documento próprio, sem assinaturas."],
      ] },
      { tipo: "p", texto: "Em **Modelos prontos (Catálogo de modelos)** aparecem os orçamentos salvos para reaproveitar: escolher um preenche tudo, menos o cliente e a data." },
    ],
  },
  {
    id: "preco-sugerido",
    grupo: MONTAR,
    titulo: "Preço sugerido, piso e semáforo",
    resumo: "De onde vem o valor sugerido e o que cada cor quer dizer.",
    blocos: [
      { tipo: "p", texto: "O quadro **Preço sugerido** é calculado pelo sistema com a **Base de custos da marca** escolhida e os dados do cliente: horas da equipe, deslocamento, equipamentos, análises, impostos, comissão e margem. Só os itens **calculados** do catálogo entram na conta; itens digitados e itens livres ficam como estão, sem cor." },
      { tipo: "lista", itens: [
        "**Sugerido:** o preço que cobre o custo e dá a margem da empresa.",
        "**Piso:** o menor valor sem precisar de aprovação = sugerido × (1 − desconto máximo da marca).",
        "**Usar o sugerido (R$ …)** copia o valor para o campo; no item, o link **usar** faz o mesmo.",
        "**Deslocamento:** o quadro mostra as visitas, o km e as horas de viagem que **já estão dentro** do sugerido. Não some de novo como item.",
      ] },
      { tipo: "tabela", cabecalho: ["Cor", "Significa"], linhas: [
        ["🟢 Verde", "No sugerido ou acima."],
        ["🟡 Amarelo", "Abaixo do sugerido, dentro do desconto permitido. Pode gerar o PDF."],
        ["🔴 Vermelho", "Abaixo do piso: o PDF e o envio ficam bloqueados até o desconto ser aprovado (ou o valor subir)."],
      ] },
      { tipo: "p", texto: "**Detalhar a distância e o pedágio de cada unidade** abre uma linha por unidade/obra, com km e pedágio próprios. **Visitas no orçamento** (Treinamentos e Avulso) serve quando a equipe faz vários serviços na mesma ida: o deslocamento é ajustado para esse número de visitas." },
      { tipo: "p", texto: "**Fora do escopo:** marque **Oferecer hora técnica e visita extra** para o PDF trazer o valor da hora técnica adicional e da visita extra, caso o cliente peça algo a mais." },
      { tipo: "dica", texto: "Selo amarelo **Valores estimados – trocar pelos custos reais**: a Base de custos da marca ainda tem valores de exemplo. O preço funciona, mas confirme com quem cuida da Base de custos antes de fechar." },
    ],
  },
  {
    id: "itens",
    grupo: MONTAR,
    titulo: "Itens, produtos e laboratório",
    resumo: "Treinamentos, Avulso e os serviços adicionais do Grupo.",
    blocos: [
      { tipo: "tabela", cabecalho: ["Botão", "O que faz"], linhas: [
        ["**Trazer das oportunidades (N)**", "Traz os serviços marcados \"a vender\" nas Oportunidades da empresa. Com intervenções, dá para organizar por tema, setor ou risco."],
        ["**+ Do catálogo…**", "Um serviço ou treinamento do Catálogo de preços, com o valor e o detalhe preenchidos."],
        ["**+ Produto…**", "Um produto de revenda (EPI, extintor, placa…) com o preço sugerido da marca. No PDF sai num bloco \"Produtos\"."],
        ["**Item livre**", "Um item digitado, fora do catálogo. Não tem preço sugerido nem semáforo."],
      ] },
      { tipo: "lista", itens: [
        "Em cada item: Descrição (com **Detalhe** opcional), Qtd. (ou participantes), Unidade e **Valor unit.**; o valor 0 fica amarelo.",
        "Embaixo do valor de um item calculado: o semáforo, \"Sugerido R$ … · piso R$ …\" e o link **usar**.",
        "**Agentes a avaliar (laboratório):** nas avaliações que usam laboratório, escolha a análise e o número de **amostras** (**+ Agente** para outra). O custo entra no sugerido e o PDF diz as análises incluídas.",
        "**Condições (saem no PDF):** forma de realização, avaliação de aprendizado, duração e certificado dos treinamentos.",
        "**Forma de pagamento:** já vem com o texto padrão do modelo; dá para mudar.",
      ] },
    ],
  },
  {
    id: "plano-mensal",
    grupo: MONTAR,
    titulo: "Plano mensal, Grupo e Valor por vida",
    resumo: "Os orçamentos de contrato mensal.",
    blocos: [
      { tipo: "lista", itens: [
        "**Plano:** escolha o plano. Os **Serviços inclusos** vêm marcados; desmarque o que não entra. **+ Serviço a mais** acrescenta um serviço com título e descrição.",
        "**Valor mensal**, **Limite de funcionários** e **Por colaborador excedente** (só abre com limite). O limite e o excedente vêm do plano e podem ser trocados aqui.",
        "**Designado CIPA:** Quando aplicável, Incluído no plano ou Sem CIPA.",
        "**Mensal sugerido** soma os serviços do plano que têm preço no catálogo, cada um dividido pela periodicidade. Os serviços cobrados uma vez aparecem como **Implantação**.",
        "**Grupo de empresas:** inclua as empresas (do sistema ou digitadas) com o valor individual de cada uma e digite o **Valor do grupo, com desconto**. O valor do grupo precisa ser menor que a soma.",
        "**Valor por vida:** valor por vida, mínimo de vidas e as funções com o número de colaboradores.",
      ] },
      { tipo: "dica", texto: "Se aparecer \"Sugerido incompleto: N serviço(s) do plano ainda sem preço\", esses serviços ainda não estão ligados a um item calculado do catálogo. Avise quem tem a permissão \"Mudar preços do catálogo\"." },
    ],
  },
  {
    id: "tabela-exames",
    grupo: MONTAR,
    titulo: "Tabela de exames e exames anexados",
    resumo: "Exames complementares com valor por exame ou por vida.",
    blocos: [
      { tipo: "p", texto: "O modelo **Tabela de exames** é um documento só com os exames. Nos outros modelos, marque **Anexar a tabela de exames complementares** para levar a mesma tabela junto." },
      { tipo: "lista", itens: [
        "**Quem faz os exames:** \"O mais barato de cada exame\" ou uma clínica do cadastro. Define o preço sugerido de cada exame.",
        "**Trazer os exames do catálogo**, **Usar os sugeridos** (troca o valor pelo sugerido) e **+ Exame**.",
        "**Isento:** o exame sai sem cobrança. Se o plano inclui exames, **Marcar os exames do plano na tabela** já marca os isentos.",
        "**Exames por setor:** **+ Setor** com o número de colaboradores e os exames de cada setor; mostra o valor por colaborador.",
        "**Projeção do ano (PCMSO):** rotatividade e periodicidade de cada exame; calcula quantos exames saem no ano e o valor.",
        "**Como vender os exames:** por exame (a tabela) ou por vida (valor mensal por colaborador).",
      ] },
      { tipo: "dica", texto: "Exame abaixo do piso fica vermelho na tabela. Aqui é só aviso: não trava o PDF." },
    ],
  },
  {
    id: "desconto",
    grupo: MONTAR,
    titulo: "Desconto abaixo do piso (aprovação)",
    resumo: "Como pedir e como o desconto é aprovado.",
    blocos: [
      { tipo: "passos", itens: [
        "Com o valor abaixo do piso, **salve o rascunho** (vale o que está salvo).",
        "No alto do orçamento, clique **Pedir aprovação do desconto**, escreva **por que este valor** (obrigatório) e **Enviar o pedido**.",
        "O orçamento fica **Aguardando aprovação** e não muda. Quem tem a permissão **Aprovar desconto** recebe aviso no sino e por e-mail.",
        "Quem aprova lê a justificativa e clica **Aprovar o desconto** ou **Recusar** (com comentário). Quem pediu é avisado e o orçamento volta a rascunho.",
        "Aprovado: o PDF e o envio ficam liberados.",
      ] },
      { tipo: "dica", texto: "Se mudar o valor, os itens ou os dados do cliente depois da aprovação, ela deixa de valer e é preciso pedir de novo. Data, forma de pagamento e observações podem mudar sem perder a aprovação." },
      { tipo: "p", texto: "Só quem pediu pode **Cancelar o pedido** enquanto ele está aberto (quem aprova usa Aprovar ou Recusar). O histórico fica em **Pedidos de desconto**." },
    ],
  },
  {
    id: "pdf-situacoes",
    grupo: MONTAR,
    titulo: "PDF, envio, situações e versões",
    resumo: "O que cada situação permite.",
    blocos: [
      { tipo: "tabela", cabecalho: ["Situação", "O que significa", "Botões"], linhas: [
        ["**Rascunho**", "Em montagem; o único que muda e que pode ser excluído.", "Marcar como enviado · Excluir rascunho"],
        ["**Aguardando aprovação**", "Pedido de desconto aberto; não muda até alguém decidir.", "Aprovar / Recusar (permissão Aprovar desconto) · Cancelar o pedido (só quem pediu)"],
        ["**Enviado**", "Mandado ao cliente; fica como está.", "Cliente aprovou · Cliente recusou · Voltar a rascunho"],
        ["**Aprovado** / **Recusado**", "Resposta do cliente.", "Desfazer a decisão"],
      ] },
      { tipo: "lista", itens: [
        "**PDF gravado** abre o PDF do que está salvo. O PDF sempre usa o que está gravado, não o que está na tela.",
        "**Marcar como enviado** só marca a situação: o sistema não manda e-mail. O texto do e-mail pode ser gerado pelo **Assistente IA** do orçamento.",
        "**Criar versão nova para alterar** (enviado, aprovado ou recusado): cria um rascunho com o mesmo número e a versão seguinte. As versões aparecem embaixo dos botões.",
        "**Aprovado:** aparece **Registrar venda** para cada serviço, que leva a venda para as Oportunidades.",
        "**Salvar como modelo** guarda o orçamento no Catálogo de modelos (sem o cliente e a data).",
      ] },
    ],
  },
  {
    id: "assistente-orcamento",
    grupo: MONTAR,
    titulo: "Assistente IA no orçamento",
    resumo: "Textos prontos a partir do orçamento salvo.",
    blocos: [
      { tipo: "p", texto: "No orçamento já salvo, o quadro do assistente tem **Gerar textos**, **E-mail de envio**, **Follow-up** e **Dúvida do cliente**. A IA lê o orçamento **salvo** (salve antes) e nunca recebe custo nem margem. **Usar nas observações** põe o texto gerado nas Observações." },
    ],
  },

  // ── Telas da equipe ────────────────────────────────────────────────────────────────────────────────────────────
  {
    id: "lista-orcamentos",
    grupo: TELAS,
    titulo: "Orçamentos (a lista)",
    resumo: "Todos os orçamentos, com busca e filtros.",
    blocos: [
      { tipo: "lista", itens: [
        "**Buscar cliente, CNPJ ou número…** e os filtros de **situação** e **marca**.",
        "Cada linha: cliente, \"Nº 0012 · v2\", modelo, marca, data, quem criou, valor (\"/mês\" nos mensais) e a situação.",
        "Clique na linha para abrir; o ícone de PDF abre o PDF em outra aba.",
        "O aviso de pedido de desconto abre a lista já filtrada em **Aguardando aprovação**.",
      ] },
    ],
  },
  {
    id: "catalogo",
    grupo: TELAS,
    titulo: "Catálogo de preços",
    resumo: "Os valores padrão dos serviços, treinamentos e exames.",
    blocos: [
      { tipo: "p", texto: "Cada item do catálogo entra preenchido no orçamento (com o detalhe da **Descrição**) e pode ser trocado lá. Os exames alimentam a tabela de exames." },
      { tipo: "p", texto: "**Novo item** e o lápis pedem a permissão **Editar** do Comercial; a lixeira pede **Excluir**. Sem elas, o catálogo é só consulta." },
      { tipo: "tabela", cabecalho: ["Campo", "Para que serve"], linhas: [
        ["**Tipo**", "Serviço, Treinamento ou Exame (a unidade padrão acompanha)."],
        ["**Nome**, **Unidade**, **Ativo**", "Como sai no orçamento; inativo não aparece para escolher."],
        ["**Valor padrão (R$)**", "No item manual, o valor digitado. No calculado, fica travado e mostra \"Calculado · R$ …\"."],
        ["**Como o valor é definido** (permissão Mudar preços do catálogo)", "**Calculado pela base de custos** (o sistema calcula pela composição) ou **Manual (digitado, com motivo)**."],
        ["**Periodicidade** (permissão Mudar preços do catálogo)", "Avulso, Mensal, A cada 6 meses, Anual, Bienal, A cada 36 meses. No plano, o preço é dividido por ela para virar valor mensal."],
        ["**Serviço do plano** (permissão Mudar preços do catálogo)", "Liga o item a um serviço dos planos: é assim que o serviço ganha preço no mensal sugerido. Um serviço só pode estar ligado a um item."],
      ] },
      { tipo: "lista", itens: [
        "**Preços da Chabra / Holos / JCN Consultoria:** mostra o Valor padrão e o Piso dos itens calculados na base de custos daquela marca.",
        "Na tabela, \"calculado\" = preço para o **cliente de referência** (50 trabalhadores, 5 setores, 1 unidade, 30 km, complexidade média); \"manual\" = digitado, sem piso.",
        "**Ver composição** (ícone de calculadora): simule outro cliente (trabalhadores, setores, unidades, km, complexidade) e veja o preço e o piso.",
      ] },
      { tipo: "dica", texto: "O preço de verdade é o do orçamento, com os dados do cliente. O valor do catálogo é só a referência." },
    ],
  },
  {
    id: "planos",
    grupo: TELAS,
    titulo: "Planos",
    resumo: "Os planos mensais: serviços inclusos, exclusões, limite e excedente.",
    blocos: [
      { tipo: "lista", itens: [
        "**Plano novo**, Editar, **Duplicar** e Excluir (o plano padrão não se exclui).",
        "**Nome do plano** (sai no PDF), **Limite de funcionários** (vazio = sem limite), **Por colaborador excedente**, **Padrão dos orçamentos novos** e **Ativo**.",
        "**Serviços inclusos (na ordem do PDF):** título e descrição. Ao lado aparece \"preço: …\" ou \"sem item no catálogo\".",
        "**Exames inclusos no valor mensal:** no orçamento eles saem \"Isento\" e o custo deles entra no sugerido do plano.",
        "**O que o valor mensal não inclui:** vira a frase \"O valor mensal não inclui …\" do PDF.",
      ] },
      { tipo: "dica", texto: "Coluna **Com preço no catálogo** em amarelo: algum serviço do plano ainda não tem item calculado ligado. Ele sai no PDF, mas não entra no sugerido." },
      { tipo: "p", texto: "Os orçamentos já feitos guardam uma cópia do plano: mudar o plano não muda o que já foi orçado." },
    ],
  },
  {
    id: "catalogo-modelos",
    grupo: TELAS,
    titulo: "Catálogo de modelos",
    resumo: "Orçamentos prontos para reaproveitar.",
    blocos: [
      { tipo: "lista", itens: [
        "Um modelo nasce no orçamento, pelo botão **Salvar como modelo** (não guarda o cliente nem a data).",
        "**Usar** abre um orçamento novo com tudo preenchido; só falta o cliente.",
        "Lápis para renomear, **Ativo** para esconder sem apagar, lixeira para excluir (os orçamentos feitos com ele não mudam).",
        "Para mudar o conteúdo: **Usar**, ajustar e **Salvar como modelo** com o mesmo nome (substitui).",
      ] },
    ],
  },
  {
    id: "porte",
    grupo: TELAS,
    titulo: "Tabela por porte",
    resumo: "O plano padrão por faixa de vidas, para responder rápido ao cliente.",
    blocos: [
      { tipo: "p", texto: "Mostra o **Mensal sugerido**, o **Piso mensal**, o **Por vida**, o **Piso por vida** e a **Implantação** do plano padrão em cada faixa (até 20, 21–50, 51–100, 101–250 e 251–500 vidas), com a base de custos da marca escolhida. **Exportar PDF** gera a tabela para mandar." },
      { tipo: "dica", texto: "É uma referência de cliente médio (30 km por local, complexidade média). O orçamento de verdade, com os dados do cliente, pode dar outro valor." },
    ],
  },

  // ── Telas com permissão ───────────────────────────────────────────────────────────────────────────────────────
  {
    id: "ordem-cadastro",
    grupo: GRUPO_GESTOR,
    titulo: "Por onde começar (ordem de cadastro)",
    resumo: "O que precisa existir antes do quê para o preço sair.",
    blocos: [
      { tipo: "passos", itens: [
        "**Base de custos** de cada marca, com as **funções da equipe**. Sem ela, nada calcula (\"Não há base de custos vigente para a marca …\").",
        "**Equipamentos** (usados na composição dos serviços e na coleta das análises).",
        "**Laboratórios** e as análises.",
        "**Clínicas e exames** (os exames são itens do Catálogo do tipo Exame; dá para criar ali mesmo).",
        "**Planos** (os títulos dos serviços viram opção de \"Serviço do plano\" no Catálogo).",
        "**Catálogo de preços:** crie o item como **Calculado pela base de custos**, escolha a periodicidade e o serviço do plano, salve e abra **Ver composição** para cadastrar as etapas.",
        "Volte aos **Planos** e confira a coluna **Com preço no catálogo**; marque os exames inclusos.",
        "**Produtos** (precisam de \"Impostos na venda de produtos\" e \"Margem de revenda\" na Base).",
      ] },
      { tipo: "p", texto: "A **Tabela por porte** se preenche sozinha quando o plano padrão tem serviços com preço. O **Catálogo de modelos** nasce dos orçamentos." },
    ],
  },
  {
    id: "como-calcula",
    grupo: GRUPO_GESTOR,
    titulo: "Como o preço é calculado",
    resumo: "As contas, em palavras simples.",
    blocos: [
      { tipo: "tabela", cabecalho: ["O quê", "Conta"], linhas: [
        ["**Preço**", "custo ÷ (1 − impostos − comissão − margem)"],
        ["**Piso**", "preço × (1 − desconto máximo)"],
        ["**Custo do serviço**", "horas das etapas × custo da hora + deslocamento + equipamentos + laboratório + custos diretos + material"],
        ["**Horas da etapa**", "(fixas + por trabalhador + por setor + por unidade + por turma) × complexidade (Baixa 1,00 · Média 1,15 · Alta 1,30)"],
        ["**Custo da hora (CLT)**", "(salário × (1 + encargos) + benefícios) × (1 + despesas fixas) ÷ horas produtivas"],
        ["**Custo da hora (PJ)**", "valor/hora × (1 + despesas fixas)"],
        ["**Por produção**", "atendimentos × valor por atendimento × (1 + despesas fixas), sem complexidade"],
        ["**Cada visita**", "km × R$/km + pedágio + extras + diária (se passar do limite) + horas de viagem de quem vai"],
        ["**Equipamento**", "dias de uso × custo de 1 dia"],
        ["**Amostra de laboratório**", "análise + meio de coleta + 1 dia do equipamento de coleta"],
        ["**Produto**", "(custo de compra + frete) × quantidade ÷ (1 − impostos de produtos − comissão − margem de revenda)"],
        ["**Exame**", "custo da clínica ÷ (1 − impostos − comissão − margem dos exames)"],
        ["**Mensal do plano**", "soma de cada serviço ÷ periodicidade em meses (+ exames inclusos por mês); os avulsos viram Implantação"],
      ] },
      { tipo: "dica", texto: "Se impostos + comissão + margem passarem de 80%, o preço não fecha e a tela avisa." },
    ],
  },
  {
    id: "base-custos",
    grupo: GRUPO_GESTOR,
    titulo: "Base de custos",
    resumo: "Custo da hora de cada função e os parâmetros de cada marca.",
    blocos: [
      { tipo: "p", texto: "Escolha a marca (Chabra, Holos, JCN Consultoria). Cada marca tem uma **versão vigente**. **Criar versão nova** guarda a atual como está (os orçamentos feitos com ela não mudam) e começa uma cópia para editar. As anteriores ficam em **Versões anteriores**." },
      { tipo: "tabela", cabecalho: ["Campo", "O que é"], linhas: [
        ["**Situação**", "\"Estimado (valores de exemplo)\" liga o selo amarelo em todo o Comercial; \"Custos reais\" tira."],
        ["**Impostos sobre a nota (%)**", "Alíquota efetiva da marca (pedir à contabilidade)."],
        ["**Comissão de venda (%)**", "Política interna."],
        ["**Margem de lucro (%)**", "Sugestão: 20% a 30% para serviço técnico."],
        ["**Desconto máximo sem aprovação (%)**", "Define o piso."],
        ["**Despesas fixas (overhead %)**", "Aluguel, sistemas, carro, contador… sobre o custo da hora."],
        ["**Material por participante (R$)**", "Lista, certificado, material da dinâmica."],
        ["**Tamanho máximo da turma**", "Pessoas por turma nos treinamentos."],
        ["**Margem dos exames (%)**", "Vazio = a mesma dos serviços."],
        ["**Impostos na venda de produtos (%)** e **Margem de revenda (%)**", "Para os produtos de revenda. Vazios = produtos sem preço sugerido."],
      ] },
      { tipo: "lista", itens: [
        "**Deslocamento:** preço do litro, consumo (km/l), manutenção por km, velocidade média (o tempo de viagem vira horas de quem vai), extras por visita e diária acima de certa distância.",
        "**Fora do escopo:** quem faz a hora técnica e as horas de uma visita extra; o sistema calcula o preço da hora técnica e da visita.",
        "**Funções da equipe:** cada função paga como **CLT (salário)**, **PJ por hora** ou **Por produção** (ex.: ASO). Função \"sem custo\" (em amarelo) deixa sem preço os serviços que a usam.",
      ] },
    ],
  },
  {
    id: "composicao",
    grupo: GRUPO_GESTOR,
    titulo: "Ver composição (montar o custo do serviço)",
    resumo: "As etapas, visitas, equipamentos e custos de cada item calculado.",
    blocos: [
      { tipo: "lista", itens: [
        "**Etapas:** cada etapa tem quem executa (uma função da Base) e as horas: fixas, por trabalhador, por setor, por unidade e por turma (com **+ encontro**).",
        "**Visitas ao cliente:** por unidade/obra, por turma e fixas, e **quem vai**. Não crie etapa de \"Deslocamento\": a viagem já é contada aqui (a tela avisa).",
        "**Equipamentos usados:** dias fixos, por setor e por unidade.",
        "**Custo direto fixo**, **Custo direto por trabalhador**, **Material por participante**, **Usa análises de laboratório** e **Aplica a complexidade**.",
        "O resultado aparece ao vivo (horas, custo, preço, piso, impostos, comissão e margem). **Salvar composição** recalcula o valor do item.",
      ] },
    ],
  },
  {
    id: "clinicas",
    grupo: GRUPO_GESTOR,
    titulo: "Clínicas e exames",
    resumo: "Quem faz os exames e quanto custa cada um.",
    blocos: [
      { tipo: "lista", itens: [
        "**Clínica ou atendimento próprio:** nome, tipo, cidade, UF, contato e ativo.",
        "**Custo de cada exame:** grade com os exames nas linhas e os prestadores nas colunas; célula vazia = o prestador não faz. No atendimento próprio dá para usar o custo de uma função **Por produção**.",
        "**Preço sugerido** de cada exame pela marca escolhida (o prestador mais barato).",
        "**Exame novo no catálogo:** cria o exame no Catálogo de preços daqui mesmo.",
      ] },
    ],
  },
  {
    id: "equipamentos",
    grupo: GRUPO_GESTOR,
    titulo: "Equipamentos",
    resumo: "Equipamentos de medição e o custo de 1 dia de uso.",
    blocos: [
      { tipo: "p", texto: "**Próprio:** valor de compra, vida útil, calibração e manutenção por ano e dias de uso por ano. Custo do dia = (compra ÷ vida útil + calibração + manutenção) ÷ dias de uso. **Alugado:** a diária da locação." },
      { tipo: "p", texto: "O custo do dia entra nos serviços pela composição e nas amostras de laboratório. Um equipamento usado em alguma composição não pode ser excluído." },
    ],
  },
  {
    id: "laboratorios",
    grupo: GRUPO_GESTOR,
    titulo: "Laboratórios",
    resumo: "Laboratórios e o custo de cada análise.",
    blocos: [
      { tipo: "p", texto: "Cadastre o **Laboratório** e, dentro dele, cada **Análise**: agente, método, meio de coleta, prazo do resultado, custo da análise, custo do meio e o **equipamento de coleta** (cada amostra usa 1 dia dele). A tela mostra o custo de 1 amostra." },
      { tipo: "p", texto: "No Catálogo, marque **Usa análises de laboratório** na composição do serviço; no orçamento, o item passa a pedir os agentes e as amostras." },
    ],
  },
  {
    id: "produtos",
    grupo: GRUPO_GESTOR,
    titulo: "Produtos",
    resumo: "Produtos de revenda com o custo de compra.",
    blocos: [
      { tipo: "p", texto: "EPI, extintor e recarga, placas, kits de primeiros socorros, material de treinamento. Campos: categoria, unidade, nº do CA, fornecedor, **custo de compra**, **frete/embalagem**, prazo de entrega e ativo. A tela mostra o sugerido e o piso de cada marca." },
      { tipo: "dica", texto: "Sem \"Impostos na venda de produtos\" e \"Margem de revenda\" na Base de custos da marca, o produto aparece como \"sem sugerido\" no orçamento." },
    ],
  },
  {
    id: "painel",
    grupo: GRUPO_GESTOR,
    titulo: "Painel do comercial",
    resumo: "Números do ano por mês e por vendedora.",
    blocos: [
      { tipo: "p", texto: "Filtros de ano, marca e vendedora. Cartões de orçamentos enviados, conversão, desconto médio sobre o sugerido e margem estimada, e a tabela mês a mês (com os pedidos de desconto). Cada orçamento conta uma vez, mesmo com várias versões. Embaixo, o uso do assistente IA por pessoa (limite de 40 gerações por dia; quem tem \"Configurar o Assistente IA\" não tem limite)." },
    ],
  },
  {
    id: "assistente-ia",
    grupo: GRUPO_GESTOR,
    titulo: "Assistente IA (cadastro)",
    resumo: "O que a IA sabe e o que ela oferece na prospecção.",
    blocos: [
      { tipo: "lista", itens: [
        "**Base de conhecimento:** assuntos (ex.: PCMSO, NR-07) que a IA usa para responder a **Dúvida do cliente**. Assunto novo começa desligado: marque **Ligado (a IA usa)**.",
        "**Regras de serviço:** na prospecção pelo CNPJ, o sistema acha o grau de risco e oferece os serviços das regras daquele grau (sem grau marcado, vale para todos), com o motivo para a abordagem.",
      ] },
    ],
  },
  {
    id: "permissoes",
    grupo: GRUPO_GESTOR,
    titulo: "Permissões do comercial",
    resumo: "Quem pode o quê no Orçamentos, pessoa por pessoa.",
    blocos: [
      { tipo: "p", texto: "A tela lista todos os usuários do sistema e as permissões (veja o tópico \"Quem vê o quê\"). Marque as caixas da pessoa e clique **Salvar** na linha dela. Abre esta tela o **dono do Comercial** e quem ele liberou com **Gerenciar permissões**: o Comercial é confidencial, e nem o Admin do sistema entra sem ser liberado aqui." },
      { tipo: "passos", itens: [
        "Use a busca para achar a pessoa pelo nome ou e-mail.",
        "Marque **Acessar o Comercial** para a pessoa entrar. Marcar qualquer outra caixa já marca Acessar; desmarcar Acessar tira tudo.",
        "Marque o que ela pode. \"Mudar preços do catálogo\", \"Base de custos\" e \"Cadastros de custo\" já marcam \"Ver custo e margem\" (a caixa fica travada).",
        "Clique **Salvar** na linha. A mudança vale na hora (a pessoa só precisa recarregar a página).",
      ] },
      { tipo: "p", texto: "**Passar a gestão para alguém de confiança (só o dono):** marque **Gerenciar permissões** na linha da pessoa e clique **Salvar**. Ela passa a abrir esta tela e a liberar as outras pessoas, mas não mexe na linha do dono, na de outro gestor nem na própria, e não passa a gestão adiante. Para tirar, o dono desmarca a caixa e salva." },
      { tipo: "dica", texto: "Sem permissão de mudar, a tela de cadastro abre **só para ler**, com o aviso azul no alto. A linha do dono do Comercial fica travada: as permissões dele não mudam pela tela. Para quem não é o dono, a linha de quem também gerencia fica travada." },
    ],
  },
];

export const PERGUNTAS_ORCAMENTOS: TopicoAjuda[] = [
  {
    id: "faq-piso",
    grupo: "Perguntas frequentes",
    titulo: "O PDF não sai: \"O valor está abaixo do piso\"",
    blocos: [{ tipo: "p", texto: "O valor está abaixo do piso da marca. Suba o valor (ou clique em **usar** o sugerido) ou salve o rascunho e use **Pedir aprovação do desconto**, no alto da página. Veja o tópico \"Desconto abaixo do piso\"." }],
  },
  {
    id: "faq-estimado",
    grupo: "Perguntas frequentes",
    titulo: "O que é o selo amarelo \"Valores estimados\"?",
    blocos: [{ tipo: "p", texto: "A Base de custos da marca ainda está com valores de exemplo. O preço sugerido funciona, mas pode não ser o real. Quem tem a permissão Base de custos troca para \"Custos reais\" quando preencher os valores da empresa. O selo não bloqueia nada." }],
  },
  {
    id: "faq-sem-sugerido",
    grupo: "Perguntas frequentes",
    titulo: "Por que o item não tem preço sugerido nem cor?",
    blocos: [{ tipo: "p", texto: "Só os itens **calculados** do catálogo têm sugerido. Itens manuais, itens livres e itens de orçamentos antigos ficam com o valor digitado. Se o item deveria ser calculado, avise quem tem a permissão \"Mudar preços do catálogo\"." }],
  },
  {
    id: "faq-produto",
    grupo: "Perguntas frequentes",
    titulo: "O produto aparece como \"sem sugerido\"",
    blocos: [{ tipo: "p", texto: "Falta preencher \"Impostos na venda de produtos\" e \"Margem de revenda\" na Base de custos da marca, ou o produto está sem custo de compra no cadastro. Quem resolve é quem tem \"Base de custos\" (ou \"Cadastros de custo\", para o custo de compra)." }],
  },
  {
    id: "faq-plano-incompleto",
    grupo: "Perguntas frequentes",
    titulo: "\"Sugerido incompleto: serviços do plano sem preço\"",
    blocos: [{ tipo: "p", texto: "Alguns serviços do plano ainda não estão ligados a um item calculado do catálogo (campo **Serviço do plano**). Eles saem no PDF, mas não entram no mensal sugerido. Confira a coluna **Com preço no catálogo** em Planos." }],
  },
  {
    id: "faq-nao-muda",
    grupo: "Perguntas frequentes",
    titulo: "Não consigo mudar o orçamento",
    blocos: [{ tipo: "p", texto: "Só o rascunho muda. Se já foi enviado (ou aprovado/recusado), use **Criar versão nova para alterar**. Se está **Aguardando aprovação**, espere quem aprova decidir ou **Cancele o pedido**." }],
  },
  {
    id: "faq-mudou-aprovacao",
    grupo: "Perguntas frequentes",
    titulo: "Mudei o orçamento e a aprovação do desconto sumiu",
    blocos: [{ tipo: "p", texto: "A aprovação vale para o valor, os itens e os dados do cliente que estavam salvos. Mudou algum deles, é preciso pedir de novo. Data, forma de pagamento e observações podem mudar sem perder a aprovação." }],
  },
  {
    id: "faq-email",
    grupo: "Perguntas frequentes",
    titulo: "O sistema manda o orçamento por e-mail?",
    blocos: [{ tipo: "p", texto: "Não. Gere o PDF, mande pelo seu e-mail e clique **Marcar como enviado**. O texto do e-mail pode ser gerado pelo **E-mail de envio** do Assistente IA." }],
  },
  {
    id: "faq-preco-diferente",
    grupo: "Perguntas frequentes",
    titulo: "Por que o preço do orçamento é diferente do catálogo?",
    blocos: [{ tipo: "p", texto: "O catálogo mostra o preço para um cliente de referência (50 trabalhadores, 5 setores, 1 unidade, 30 km). No orçamento, o sistema calcula com os dados do seu cliente: mais trabalhadores, setores, unidades ou km mudam o preço." }],
  },
  {
    id: "faq-excluir",
    grupo: "Perguntas frequentes",
    titulo: "Como excluir ou duplicar um orçamento?",
    blocos: [{ tipo: "p", texto: "Só o rascunho pode ser excluído (botão **Excluir rascunho**, dentro do orçamento). Para reaproveitar um orçamento, use **Salvar como modelo** e depois **Usar** no Catálogo de modelos." }],
  },
];
