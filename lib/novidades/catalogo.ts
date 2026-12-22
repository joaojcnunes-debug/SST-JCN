import type { MelhoriasInternas, Novidade } from "@/lib/novidades/tipos";

/**
 * O CATÁLOGO — as novidades que sobem junto com o código.
 *
 * POR QUE AQUI E NÃO NO BANCO. A nota e a funcionalidade viajam no mesmo
 * commit e no mesmo deploy. Isso torna impossível as duas coisas que mais
 * estragam um changelog: anunciar o que ainda não subiu, e subir sem anunciar.
 * O banco (`novidades_avisos`) fica com o que não é versão — parada
 * programada, recado de operação — que não pode esperar deploy.
 *
 * A REGRA DE OURO: a entrada entra NO MESMO COMMIT da mudança, nunca depois.
 * Changelog que se escreve "na sexta" morre em três semanas. Se a mudança não
 * merece uma frase agora, provavelmente ela não merece estar nesta tela.
 *
 * UMA ENTRADA POR ASSUNTO, NÃO POR VERSÃO. As v0.3.546 e v0.3.547 eram a mesma
 * história contada em dois deploys; viram um item só, com as duas versões em
 * `versoes`. A pessoa quer saber o que mudou, não quantas vezes subiu.
 *
 * O histórico começa em 01/09/2026, por decisão do Sanmyo. Nada do que subiu
 * antes disso é importado: ninguém está esperando por aquilo, e texto velho
 * escrito de memória sai impreciso.
 *
 * ─── Modelo para copiar ─────────────────────────────────────────────────────
 *
 *   {
 *     id: "inspecao-quem-vai-a-campo",     // estável para sempre
 *     data: "2026-08-26",
 *     tipo: "novidade",
 *     titulo: "A nova inspeção pergunta quem vai a campo",
 *     texto:
 *       "Ao abrir uma inspeção, o painel já sugere o técnico responsável e " +
 *       "deixa você trocar. Dá para indicar um segundo técnico quando a " +
 *       "visita for em dupla.",
 *     onde: "Inspeções › Nova Inspeção",
 *     impacto: "Você não precisa fazer nada nas inspeções que já existem.",
 *     versoes: ["0.3.544"],
 *   },
 *
 * ────────────────────────────────────────────────────────────────────────────
 */
export const CATALOGO: Novidade[] = [
  {
    id: "inspecao-maquinas-dados-relacao",
    data: "2026-12-22",
    tipo: "melhoria",
    titulo: "Máquinas da inspeção com os dados da Relação de Máquinas",
    texto:
      "Na aba Máquinas da inspeção, cada máquina agora tem os mesmos dados da Relação de Máquinas (NR-12): CNPJ e endereço " +
      "do fabricante, registro no CREA, capacidade e peso, o botão N/I (não identificado) e a origem do dado (* manual do " +
      "fabricante; ** etiqueta de outra máquina). Dá para copiar o fabricante de outra máquina. Os dados aparecem na lista e " +
      "no relatório, e o \"Trazer da inspeção\" da Relação passa a trazer tudo.",
    onde: "Inspeções › aba Máquinas",
    versoes: ["0.3.430"],
  },
  {
    id: "comercial-delegar-permissoes",
    data: "2026-12-22",
    tipo: "melhoria",
    titulo: "Orçamentos: o dono pode passar a gestão das permissões",
    texto:
      "Na tela Permissões do Comercial, o dono agora pode marcar Gerenciar permissões para uma pessoa de confiança. Ela passa a " +
      "liberar quem vê, edita e exclui, mas não mexe na linha do dono, na de outro gestor nem na própria, e não passa a gestão " +
      "adiante. Só o dono tira a permissão.",
    onde: "Início › Comercial › Orçamentos › Permissões",
    versoes: ["0.3.429"],
  },
  {
    id: "comercial-botoes-por-permissao",
    data: "2026-12-22",
    tipo: "correcao",
    titulo: "Orçamentos: botões que respeitam a permissão",
    texto:
      "No Catálogo de preços, Novo item e o lápis agora pedem a permissão Editar do Comercial, e a lixeira pede Excluir (antes apareciam " +
      "para todos). Salvar como modelo e a caixa Ativo do Catálogo de modelos também pedem Editar. E o pedido de desconto só pode ser " +
      "cancelado por quem pediu: quem aprova usa Aprovar ou Recusar.",
    onde: "Início › Comercial › Orçamentos",
    versoes: ["0.3.428"],
  },
  {
    id: "relacao-maquinas-assinatura",
    data: "2026-12-22",
    tipo: "melhoria",
    titulo: "Assinatura do responsável técnico na Relação de Máquinas",
    texto:
      "O PDF da Relação de Máquinas e Equipamentos ganhou a Folha de Assinaturas do responsável técnico da relação, com o carimbo da " +
      "empresa. Antes de assinar, sai a linha para assinatura à mão; depois de finalizar, o botão Assinar (certificado A1 ou imagem do " +
      "cadastro) assina o PDF, e a relação mostra \"Assinado em…\" e Baixar PDF assinado. No Texto Padrão, a seção Assinatura do " +
      "Responsável Técnico pode ser colocada na ordem que você quiser.",
    onde: "Início › Segurança do Trabalho › Relação de Máquinas e Equipamentos › abrir uma relação finalizada",
    versoes: ["0.3.427"],
  },
  {
    id: "relacao-maquinas-texto-padrao",
    data: "2026-12-22",
    tipo: "melhoria",
    titulo: "Texto padrão na Relação de Máquinas",
    texto:
      "A Relação de Máquinas e Equipamentos ganhou o seu Texto Padrão, igual ao dos outros laudos: capítulos editáveis (objetivo, " +
      "metodologia, considerações finais…) com variáveis como empresa, CNPJ, data do levantamento, local e total de máquinas, e as seções " +
      "Identificação da Empresa, Sumário e a tabela das máquinas, na ordem que você arrastar. O botão Carregar modelo inicial traz um texto " +
      "pronto pela NR-12 (item 12.12.7). Sem nenhum capítulo, o PDF sai como antes.",
    onde: "Início › Segurança do Trabalho › Relação de Máquinas e Equipamentos › Texto Padrão",
    versoes: ["0.3.426"],
  },
  {
    id: "comercial-confidencial",
    data: "2026-12-22",
    tipo: "melhoria",
    titulo: "O Comercial agora é confidencial",
    texto:
      "Oportunidades, Matriz AIHA e Orçamentos só abrem para quem o dono do Comercial liberou — ser Admin não basta mais. " +
      "Na tela Permissões ele marca, pessoa por pessoa, Acessar (ver), Editar (criar e alterar orçamentos, modelos e planos e registrar venda) " +
      "e Excluir (apagar rascunhos, modelos e planos e desfazer venda). Quem não tem a permissão não vê os botões, e o sistema também recusa a gravação.",
    onde: "Início › Comercial › Orçamentos › Permissões",
    versoes: ["0.3.425"],
  },
  {
    id: "relacao-maquinas-apreciacao-ligadas",
    data: "2026-12-22",
    tipo: "melhoria",
    titulo: "Relação de Máquinas e Apreciação de Máquinas agora conversam",
    texto:
      "Na Apreciação de Máquinas, o botão Trazer da Relação de Máquinas cria as fichas já preenchidas (nome, setor, fabricante, " +
      "tipo, modelo, série, ano, capacidade e foto) com as máquinas da Relação de Máquinas e Equipamentos da empresa; a máquina " +
      "que já está na apreciação não entra de novo. Na Relação, cada máquina mostra a situação da apreciação: apreciada (com a data), " +
      "apreciação em rascunho ou sem apreciação, com link para abrir. O item Relação de Máquinas do menu da Apreciação agora abre o card " +
      "Relação de Máquinas e Equipamentos.",
    onde: "Início › Segurança do Trabalho › Apreciação de Máquinas › abrir uma apreciação › Máquinas; e Relação de Máquinas e Equipamentos",
    versoes: ["0.3.424"],
  },
  {
    id: "relacao-maquinas-tempo-reabrir",
    data: "2026-12-22",
    tipo: "melhoria",
    titulo: "Relação de Máquinas: contador de tempo e reabrir, como na AEP e na AET",
    texto:
      "A Relação de Máquinas agora tem o contador de tempo de trabalho (Iniciar, Pausar, Retomar), o mesmo da AEP e da AET. " +
      "Para criar uma relação, escolha a empresa e a unidade e clique em Iniciar e criar a relação: o tempo começa junto. " +
      "Para editar, o tempo precisa estar contando; sem o play, a tela avisa e não deixa mudar. Conta tempo quem é o responsável " +
      "técnico ou quem criou a relação. Ao finalizar, o tempo para sozinho. O supervisor ou o responsável pela relação pode reabrir " +
      "uma relação finalizada; apagar continua só com o Admin.",
    onde: "Início › Segurança do Trabalho › Relação de Máquinas e Equipamentos › abrir ou criar uma relação",
    versoes: ["0.3.423"],
  },
  {
    id: "relacao-maquinas-trazer-inspecao",
    data: "2026-12-22",
    tipo: "melhoria",
    titulo: "Relação de Máquinas: trazer as máquinas da inspeção, escolher o responsável e ver o histórico",
    texto:
      "Na Relação de Máquinas e Equipamentos, o botão Trazer máquinas da inspeção mostra a inspeção mais recente da empresa " +
      "(dá para escolher outra) com as máquinas da aba Máquinas: marque as que quer e elas entram na relação com nome, foto, " +
      "setor, fabricante (marca), tipo, modelo, nº de série, ano e TAG. É uma cópia: mudar depois na inspeção não muda a relação, " +
      "e a máquina já trazida não entra duas vezes. CNPJ, endereço do fabricante, capacidade, CREA e peso ficam para completar. " +
      "O responsável técnico agora é escolhido na lista de usuários, como na inspeção, e o botão Histórico mostra quem mudou o quê.",
    onde: "Início › Segurança do Trabalho › Relação de Máquinas e Equipamentos › abrir ou criar uma relação",
    versoes: ["0.3.422"],
  },
  {
    id: "comercial-permissoes",
    data: "2026-12-21",
    tipo: "novidade",
    titulo: "Comercial: permissões de quem pode o quê no Orçamentos",
    texto:
      "Tela nova \"Permissões\" no menu do Orçamentos: marque, pessoa por pessoa, quem vê custo e margem, muda os preços do catálogo, " +
      "a Base de custos e os cadastros de custo, abre o Painel do comercial, configura o Assistente IA, aprova desconto e gerencia as permissões. " +
      "Sem a permissão de mudar, as telas de custo abrem só para ler. A trava vale também no banco.",
    onde: "Comercial › Orçamentos › Permissões",
    impacto: "Quem era gestor de preços continua com tudo. As outras pessoas ficam como antes até alguém liberar.",
    versoes: ["0.3.420"],
  },
  {
    id: "orcamentos-ajuda",
    data: "2026-12-18",
    tipo: "novidade",
    titulo: "Orçamentos: página Ajuda para a equipe do Comercial",
    texto:
      "Item novo \"Ajuda\" no menu do Orçamentos: explica para que serve cada tela, como montar um orçamento passo a passo " +
      "(modelo, preço sugerido, piso e semáforo, itens, exames, desconto, PDF e versões) e traz as perguntas frequentes. " +
      "As telas que só o gestor de preços vê aparecem com cadeado. Tem busca e dá para exportar em PDF.",
    onde: "Comercial › Orçamentos › Ajuda",
    impacto: "Nada muda nos orçamentos; é só leitura.",
    versoes: ["0.3.419"],
  },
  {
    id: "gestao-mover-lista",
    data: "2026-12-18",
    tipo: "novidade",
    titulo: "Gestão: mover lista para outro espaço",
    texto:
      "Na barra lateral, passe o mouse sobre a lista e clique em \"Mover\" (ícone de pasta com seta): escolha o espaço e, se " +
      "quiser, a pasta de destino. Tarefas, status, campos da lista, automações e os acessos dados direto na lista vão junto. " +
      "Quem via a lista só pelo espaço antigo deixa de ver, e quem tem acesso ao novo espaço passa a ver.",
    onde: "Gestão › barra lateral › passar o mouse sobre a lista",
    impacto: "Precisa de acesso total à lista e ao espaço (ou pasta) de destino. Nada muda nas listas que não forem movidas.",
    versoes: ["0.3.418"],
  },
  {
    id: "orcamento-produtos-revenda",
    data: "2026-12-18",
    tipo: "novidade",
    titulo: "Orçamentos: produtos de revenda com preço sugerido",
    texto:
      "Tela nova \"Produtos\" (gestor de preços): cadastre os produtos que a empresa revende (EPI, extintores, placas, kits de " +
      "primeiros socorros, material de treinamento) com o custo de compra e o frete. Na Base de custos, os campos \"Impostos na " +
      "venda de produtos\" e \"Margem de revenda\" dão o preço sugerido. No orçamento, \"+ Produto…\" traz o produto com esse " +
      "preço e o semáforo acompanha; no PDF, os produtos saem num bloco próprio, com a nota de nota fiscal de mercadoria. " +
      "Corrigido também: as faixas de setor/risco da tabela do PDF saíam no alto da página; agora ficam na tabela.",
    onde: "Comercial › Orçamentos: Produtos, Base de custos e os itens do orçamento",
    impacto: "Os orçamentos sem produto não mudam de preço nem de PDF.",
    versoes: ["0.3.417"],
  },
  {
    id: "orcamento-laboratorios",
    data: "2026-12-18",
    tipo: "novidade",
    titulo: "Orçamentos: análises de laboratório no preço das avaliações",
    texto:
      "Tela nova \"Laboratórios\" (gestor de preços): cadastre os laboratórios e as análises de cada um (agente, método, meio de " +
      "coleta, custo da análise e do meio, prazo e o equipamento de coleta). No Catálogo de preços, marque \"Usa análises de " +
      "laboratório\" no serviço; no orçamento, o item dele ganha o quadro \"Agentes a avaliar\" com o número de amostras, e o " +
      "custo (análise + meio + 1 dia do equipamento por amostra) entra no preço sugerido. O PDF mostra as análises incluídas.",
    onde: "Comercial › Orçamentos: Laboratórios, Catálogo de preços › Ver composição e o item do orçamento",
    impacto: "Os serviços sem amostras e os orçamentos de antes não mudam de preço.",
    versoes: ["0.3.416"],
  },
  {
    id: "orcamento-equipamentos",
    data: "2026-12-18",
    tipo: "novidade",
    titulo: "Orçamentos: equipamentos de medição no custo dos serviços",
    texto:
      "Tela nova \"Equipamentos\" (gestor de preços): cadastre os equipamentos de medição, próprios (valor de compra, vida útil, " +
      "calibração e manutenção por ano, dias de uso por ano) ou alugados (diária), e o sistema calcula o custo de 1 dia de uso. " +
      "Na ficha de composição de cada serviço do Catálogo de preços, o quadro \"Equipamentos usados\" diz quantos dias de cada um " +
      "o serviço usa (fixos, por setor/GHE e por unidade/obra), e o custo entra no preço.",
    onde: "Comercial › Orçamentos: Equipamentos e Catálogo de preços › Ver composição",
    impacto: "Os serviços sem equipamento e os orçamentos de antes não mudam de preço.",
    versoes: ["0.3.414"],
  },
  {
    id: "orcamento-pcmso-projecao",
    data: "2026-12-17",
    tipo: "novidade",
    titulo: "Orçamentos: projeção do PCMSO, exames por vida e exames inclusos no plano",
    texto:
      "Na Tabela de exames, informe os colaboradores de cada setor e a rotatividade: o quadro \"Projeção do ano (PCMSO)\" conta " +
      "quantos exames saem no ano (periódicos pela periodicidade de cada exame, admissionais e demissionais pela rotatividade) e quanto dá " +
      "por mês e por colaborador. Os exames podem ser vendidos por exame (a tabela) ou por vida, com valor sugerido e piso. " +
      "No cadastro de Planos, marque os exames inclusos no valor mensal: no orçamento eles saem \"Isento\" e o custo deles entra no preço sugerido do plano.",
    onde: "Comercial › Orçamentos: a Tabela de exames (e o anexo dos planos) e Planos",
    impacto: "Os orçamentos, os preços sugeridos e os PDFs de antes não mudam. A Tabela por porte não conta os exames inclusos.",
    versoes: ["0.3.413"],
  },
  {
    id: "orcamento-clinicas-exames",
    data: "2026-12-17",
    tipo: "novidade",
    titulo: "Orçamentos: clínicas credenciadas e preço sugerido dos exames",
    texto:
      "Nova tela Clínicas e exames (gestor de preços): cadastre as clínicas credenciadas e o atendimento próprio e quanto custa " +
      "cada exame em cada um; no atendimento próprio, o custo pode vir da função paga por produção da Base de custos. " +
      "O sistema sugere o preço de cada exame pelo mais barato (custo ÷ impostos, comissão e margem dos exames) e o piso. " +
      "Na Tabela de exames do orçamento, escolha quem faz os exames, veja o sugerido e o piso de cada um, use \"Usar os sugeridos\" " +
      "e receba o aviso quando um valor fica abaixo do piso. A Base de custos ganha a \"Margem dos exames\" (vazia = a mesma dos serviços).",
    onde: "Comercial › Orçamentos › Clínicas e exames, Base de custos e a Tabela de exames do orçamento",
    impacto: "Os orçamentos e os PDFs de antes não mudam. Sem clínicas cadastradas, a Tabela de exames fica como era.",
    versoes: ["0.3.412"],
  },
  {
    id: "orcamento-planos",
    data: "2026-12-17",
    tipo: "novidade",
    titulo: "Orçamentos: cadastro de planos",
    texto:
      "Nova tela Planos no menu de Orçamentos: crie os planos que a empresa vende (nome, serviços inclusos com a descrição do PDF, " +
      "o que não está incluso, limite de funcionários e excedente). O Plano Essencial já vem cadastrado, igual ao de sempre. " +
      "No orçamento, o campo Modelo lista os planos; no Grupo de empresas e no Valor por vida, o plano se escolhe no quadro dos serviços. " +
      "O preço sugerido soma cada serviço pelo item do Catálogo de preços ligado a ele (\"Serviço do plano\"). O orçamento guarda uma " +
      "cópia do plano: mudar o cadastro depois não mexe nos orçamentos já feitos.",
    onde: "Comercial › Orçamentos › Planos, o orçamento e o Catálogo de preços",
    impacto: "Os orçamentos e os PDFs de antes não mudam. A Tabela por porte segue o plano padrão.",
    versoes: ["0.3.411"],
  },
  {
    id: "orcamento-mao-de-obra",
    data: "2026-12-17",
    tipo: "melhoria",
    titulo: "Orçamentos: mão de obra CLT, PJ e por produção + preço fora do escopo",
    texto:
      "Na Base de custos, cada função diz como é paga: CLT (salário e encargos), PJ (valor da hora) ou por produção " +
      "(valor por atendimento, por exemplo R$ por ASO). Na ficha do catálogo, a etapa de quem é pago por produção conta " +
      "os atendimentos, não horas. A Base de custos ganha o quadro \"Fora do escopo\": quem faz a hora técnica e quantas horas " +
      "tem uma visita extra; o sistema calcula o preço da hora técnica e da visita extra. No orçamento, dá para incluir esses " +
      "valores e eles saem no PDF, nas observações.",
    onde: "Comercial › Orçamentos › Base de custos, Catálogo de preços (Composição) e o orçamento",
    impacto: "Funções com valor da hora PJ passam a ser marcadas como PJ (a conta não muda). Os preços sugeridos não mudam.",
    versoes: ["0.3.410"],
  },
  {
    id: "orcamento-deslocamento",
    data: "2026-12-17",
    tipo: "melhoria",
    titulo: "Orçamentos: deslocamento de verdade (km, tempo de viagem e visitas)",
    texto:
      "O preço sugerido passa a cobrar o deslocamento pelas visitas de cada serviço, e não mais uma ida por item. " +
      "Na Base de custos, o custo do km sai do carro (preço do litro, consumo e manutenção) e entram a velocidade média " +
      "(o tempo de viagem vira horas de quem vai), os extras por visita e a diária para lugares longe. Na ficha do catálogo, " +
      "cada serviço diz quantas visitas precisa (fixas, por unidade, por turma) e quem vai. No orçamento, dá para detalhar " +
      "o km e o pedágio de cada unidade e, quando a equipe junta serviços na mesma ida, informar as visitas do orçamento.",
    onde: "Comercial › Orçamentos › Base de custos, Catálogo de preços (Composição) e o orçamento",
    impacto: "Os preços sugeridos mudam: a etapa \"Deslocamento\" das fichas virou o tempo de viagem automático. O PDF não muda.",
    versoes: ["0.3.409"],
  },
  {
    id: "relatorio-inspecao-foto-ampliar",
    data: "2026-12-17",
    tipo: "correcao",
    titulo: "Relatório da inspeção: clicar na foto da máquina abre a imagem",
    texto:
      "No relatório da inspeção, as fotos das máquinas (NR-12), dos extintores e da FDS do produto químico eram só " +
      "miniaturas, sem como ver a imagem inteira. Agora, clicando na foto, ela abre numa aba nova, como as outras fotos do relatório.",
    onde: "Inspeções › abrir a inspeção › Relatório",
    impacto: "Só a tela. O PDF não muda.",
    versoes: ["0.3.408"],
  },
  {
    id: "aet-plano-acao-varios-setores",
    data: "2026-12-17",
    tipo: "melhoria",
    titulo: "AET: ação do plano com vários setores",
    texto:
      "No Plano de Ação da AET, a ação não fica mais presa a um setor: em cada uma você marca os setores a que ela se " +
      "aplica (um, vários ou \"Todos os setores\"). Sem nenhum marcado, vale como geral do laudo. A tela virou uma lista " +
      "única, com as recomendações dos setores num quadro no topo, e no laudo/PDF o plano sai numa tabela só com a coluna " +
      "Setor(es). A IA lê as recomendações de todos os setores marcados.",
    onde: "AET › Preencher laudo › Plano de Ação e AET › Laudo / Imprimir",
    impacto: "As ações que já existiam continuam no setor delas. Ao enviar para o Plano de Ação do PGR, os setores vão no \"Onde\" e nas observações.",
    versoes: ["0.3.407"],
  },
  {
    id: "comercial-por-tema-condicoes",
    data: "2026-12-17",
    tipo: "melhoria",
    titulo: "Comercial: \"Por tema\" com os treinamentos e as condições, no cartão e no orçamento",
    texto:
      "No cartão das Oportunidades, as intervenções psicossociais ganharam o \"Por tema\": cada treinamento com os setores, " +
      "os riscos, a modalidade, o responsável e a forma de realização, avaliação, duração e certificado (sai também no Excel " +
      "e no PDF). No orçamento, trocar \"Intervenções por tema / setor / risco\" reorganiza os itens na hora, e cada item leva " +
      "as condições do treinamento, que saem no PDF. Tabela longa continua na página seguinte.",
    onde: "Comercial › Oportunidades (cartão aberto) e Orçamentos › Novo / editar",
    impacto: "O valor digitado volta quando o mesmo item já estava no orçamento. As condições de um item podem ser tiradas (botão Tirar).",
    versoes: ["0.3.406"],
  },
  {
    id: "aet-etapa3-owas-fatores",
    data: "2026-12-17",
    tipo: "melhoria",
    titulo: "AET: categoria de ação OWAS, fundamentação dos 13 fatores e tela da Matriz",
    texto:
      "Ao marcar as posturas do OWAS, o setor mostra a categoria de ação do método (1 a 4) e o que ela exige; sai também " +
      "no laudo e no PDF. O capítulo psicossocial ganhou o quadro dos 13 fatores (o que cada um avalia e como a nota é " +
      "calculada). O menu da AET tem a tela Matriz de Risco, e a IA passou a usar a matriz e o OWAS nos textos.",
    onde: "AET › Preencher laudo › Setores (OWAS), AET › Laudo / Imprimir e AET › Matriz de Risco",
    impacto: "Com várias posturas marcadas, vale a pior combinação. Laudos prontos mostram a categoria ao abrir de novo.",
    versoes: ["0.3.405"],
  },
  {
    id: "gestao-botao-modulos",
    data: "2026-12-17",
    tipo: "melhoria",
    titulo: "Gestão: botão Módulos no menu",
    texto:
      "No rodapé da barra lateral da Gestão há o botão Módulos, que abre a tela com todos os módulos. " +
      "O Voltar agora volta para a tela em que você estava antes da Gestão.",
    onde: "Gestão › barra lateral (rodapé)",
    versoes: ["0.3.404"],
  },
  {
    id: "aet-matriz-etapa2",
    data: "2026-12-16",
    tipo: "melhoria",
    titulo: "AET: nível do risco pela matriz Probabilidade × Severidade",
    texto:
      "Na AET, cada risco agora recebe a Probabilidade e a Severidade, e o nível sai sozinho da matriz de risco do sistema " +
      "(a mesma da AEP): Trivial, Baixo, Moderado, Alto ou Muito Alto. O laudo (tela e PDF) ganhou o capítulo Matriz de " +
      "Risco, com os critérios, a matriz colorida e o que cada nível exige, e as tabelas de riscos mostram P e S. Nos " +
      "fatores psicossociais, a zona vermelha passou a ser \"Muito Alto\".",
    onde: "AET › Preencher laudo › Setores (riscos) e AET › Laudo / Imprimir",
    impacto:
      "Laudos antigos continuam com o nível que foi escolhido à mão (De Atenção, Crítico...) até você escolher a " +
      "Probabilidade e a Severidade de cada risco.",
    versoes: ["0.3.402"],
  },
  {
    id: "aet-metodologia-etapa1",
    data: "2026-12-16",
    tipo: "melhoria",
    titulo: "AET: o laudo ganhou Introdução, Objetivo e Metodologia",
    texto:
      "O laudo da AET (na tela e no PDF) agora começa com os capítulos de Introdução, Objetivo e Metodologia: as etapas da " +
      "NR-17 (item 17.3.3), o levantamento em campo, as ferramentas usadas (lista da NR-17, OWAS, agentes ambientais, fatores " +
      "psicossociais e ferramentas complementares), a classificação e o plano de ação, e os limites da avaliação. " +
      "Os textos podem ser ajustados em AET › Texto Padrão. O CNPJ no texto passou a sair com pontuação.",
    onde: "AET › Laudo / Imprimir e AET › Texto Padrão",
    impacto: "Vale para todos os laudos AET, inclusive os já feitos, na próxima vez que o PDF for gerado.",
    versoes: ["0.3.401"],
  },
  {
    id: "ferias-escala-etapa4",
    data: "2026-12-16",
    tipo: "novidade",
    titulo: "Férias e Escala: avisos, calendário do mês e Excel",
    texto:
      "O RH e o responsável do setor recebem aviso (no sino e por e-mail) quando um período passa do prazo ideal, do prazo do gestor " +
      "ou da data máxima, 30 dias antes do limite da CLT e 7 dias antes de alguém sair de férias. Cada aviso vai uma vez só. " +
      "A nova tela Calendário mostra o mês com quem está de férias em cada dia e quantos ao mesmo tempo. " +
      "Férias e Escala ganharam o botão Exportar Excel, no formato da planilha do RH.",
    onde: "Férias e Escala › Calendário, Férias e Escala",
    impacto: "Os avisos saem todo dia de manhã. O Excel leva só o que está filtrado na tela.",
    versoes: ["0.3.400"],
  },
  {
    id: "ferias-escala-etapa3",
    data: "2026-12-16",
    tipo: "novidade",
    titulo: "Férias e Escala: escala 5x2 com horário, almoço e gestor",
    texto:
      "A nova tela Escala mostra, de cada pessoa, o horário de segunda a sexta, a saída para almoço (ou sem horário fixo), " +
      "se foi combinado com o colaborador e o gestor, agrupado por gestor. No topo, quantos entram em cada horário e quantos " +
      "saem para almoço em cada horário. Para mudar a escala, informe a partir de quando ela vale: a anterior fica no histórico.",
    onde: "Férias e Escala › Escala e Importar planilha",
    impacto: "A tela Importar planilha também lê a aba de escala. A escala da Segurança do Trabalho de Teresópolis já foi importada.",
    versoes: ["0.3.399"],
  },
  {
    id: "ferias-escala-etapa2",
    data: "2026-12-16",
    tipo: "novidade",
    titulo: "Férias e Escala: férias com prazos e importação da planilha",
    texto:
      "A tela Férias mostra, de cada pessoa, o período aquisitivo que pede atenção, quantos dias faltam programar, os prazos " +
      "(ideal, gestor, máxima e o limite da CLT) com cor, e as férias marcadas. O RH e o responsável do setor lançam as férias " +
      "em até 3 parcelas, com as regras da CLT. O RH importa a planilha de férias e ajusta os prazos em Configuração.",
    onde: "Férias e Escala › Férias, Importar planilha e Configuração",
    impacto: "Os períodos seguintes são criados sozinhos. A planilha da Segurança do Trabalho de Teresópolis já foi importada.",
    versoes: ["0.3.398"],
  },
  {
    id: "ferias-escala-etapa1",
    data: "2026-12-16",
    tipo: "novidade",
    titulo: "Férias e Escala: colaboradores por unidade e setor",
    texto:
      "Novo card \"Férias e Escala\" em JCN Sistema Interno. O RH cria os setores de cada unidade, escolhe os responsáveis " +
      "de cada setor e cadastra a data de admissão dos colaboradores. O responsável vê e ajusta só as pessoas do setor dele.",
    onde: "Módulos › JCN Sistema Interno › Férias e Escala",
    impacto: "O RH (marcado em Usuários) e os administradores veem tudo. As férias e a escala chegam nas próximas etapas.",
    versoes: ["0.3.397"],
  },
  {
    id: "gestao-tirar-de-dono",
    data: "2026-12-09",
    tipo: "correcao",
    titulo: "Gestão: tirar de dono quando há mais de um dono",
    texto:
      "Quem é dono da Gestão não mostrava o \"Tirar de administrador\". Agora, se houver mais de um dono, um dono vê " +
      "\"Tirar de dono\" nos outros: a pessoa continua na Gestão como membro e você pode tirá-la de uma lista ou mudar o nível dela.",
    onde: "Gestão › Membros e acessos › Por pessoa",
    impacto: "Só um dono vê o botão. A Gestão sempre fica com pelo menos um dono. Fica no Histórico.",
    versoes: ["0.3.396"],
  },
  {
    id: "gestao-tirar-tornar-administrador",
    data: "2026-12-09",
    tipo: "melhoria",
    titulo: "Gestão: tirar ou tornar administrador sem tirar da Gestão",
    texto:
      "Em Membros e acessos › Por pessoa, os botões \"Tirar de administrador\" e \"Tornar administrador\" trocam o papel " +
      "da pessoa. O administrador vê todas as listas; tirando o papel, ela continua na Gestão como membro e você pode tirá-la " +
      "de uma lista ou mudar o nível dela.",
    onde: "Gestão › Membros e acessos › Por pessoa",
    impacto: "Só dono e administradores da Gestão veem os botões. O dono não muda por aqui. Fica no Histórico.",
    versoes: ["0.3.395"],
  },
  {
    id: "gestao-modelo-criar-arrastar-campo",
    data: "2026-12-09",
    tipo: "melhoria",
    titulo: "Gestão: criar campo e arrastar os campos na janela do modelo",
    texto:
      "Na janela do modelo de tarefa, o gestor da lista agora arrasta os campos para mudar a ordem e cria campo novo no " +
      "fim da coluna (\"+ Criar campo\"), igual à janela da tarefa. Vale para a lista toda.",
    onde: "Gestão › Configurar › Modelos de tarefa › editar modelo",
    impacto: "Só o gestor da lista vê a alça e o \"+ Criar campo\".",
    versoes: ["0.3.394"],
  },
  {
    id: "gestao-modelo-na-janela-da-tarefa",
    data: "2026-12-08",
    tipo: "melhoria",
    titulo: "Gestão: o modelo de tarefa abre na mesma janela da tarefa",
    texto:
      "Em Configurar › Modelos de tarefa, o modelo agora é editado numa janela igual à da Nova tarefa, com todos os campos " +
      "da coluna da direita na ordem da lista: responsáveis, seguidores, prioridade, região, produtos, empresa, etiquetas, " +
      "término, estimativa, pontos e os campos da lista. Ao usar o modelo, a Nova tarefa recebe tudo isso (só no que estiver vazio).",
    onde: "Gestão › Configurar › Modelos de tarefa",
    impacto: "Novo modelo só é criado ao salvar (antes nascia um \"Novo modelo\" vazio).",
    versoes: ["0.3.393"],
  },
  {
    id: "gestao-arrastar-campos-tarefa",
    data: "2026-12-08",
    tipo: "melhoria",
    titulo: "Gestão: arraste os campos da tarefa para mudar a ordem",
    texto:
      "O gestor da lista agora muda a ordem dos campos da coluna da direita arrastando, direto na janela da tarefa (ou em " +
      "Configurar › Campos da tarefa). A ordem vale para todas as tarefas da lista.",
    onde: "Gestão › tarefa › coluna da direita (alça ao passar o mouse)",
    impacto: "Só o gestor da lista vê a alça.",
    versoes: ["0.3.392"],
  },
  {
    id: "gestao-valor-padrao-modelo-padrao",
    data: "2026-12-08",
    tipo: "novidade",
    titulo: "Gestão: valor padrão dos campos e modelo padrão da lista",
    texto:
      "Cada campo da tarefa padrão pode ter um valor padrão: a Nova tarefa (e a tarefa do formulário) já vem com ele. E um modelo " +
      "de tarefa pode ser o padrão da lista: a Nova tarefa já abre com ele aplicado. Os modelos agora preenchem também os campos da lista.",
    onde: "Gestão › Configurar › Campos da tarefa (Valor padrão) e Configurar › Modelos de tarefa (Padrão desta lista)",
    impacto: "Só o gestor da lista configura. Nada muda até alguém marcar.",
    versoes: ["0.3.391"],
  },
  {
    id: "inicio-empresas-so-com-modulo",
    data: "2026-12-08",
    tipo: "correcao",
    titulo: "Início: o card Empresas só aparece para quem usa algum módulo",
    texto: "Quem só entra na Gestão Chabra agora vê só o card dela na tela inicial, sem o card Empresas.",
    onde: "Tela inicial (escolha da área)",
    impacto: "Admin e quem tem qualquer módulo marcado continuam vendo Empresas.",
    versoes: ["0.3.391"],
  },
  {
    id: "gestao-tarefa-padrao-espaco-pasta",
    data: "2026-12-08",
    tipo: "novidade",
    titulo: "Gestão: tarefa padrão também no Espaço e na Pasta, e campos do Espaço",
    texto:
      "O Espaço e a Pasta agora têm a sua tarefa padrão (ordem dos campos, o que aparece e o que é obrigatório). Vale o mais " +
      "próximo: a da lista, senão a da pasta, senão a do espaço. E um campo pode ser do espaço: aparece em todas as listas dele.",
    onde: "Gestão › barra lateral › nome do Espaço ou da Pasta › ícone Campos da tarefa",
    impacto: "Só gestor configura Espaço e Pasta. Nada muda até alguém configurar.",
    versoes: ["0.3.390"],
  },
  {
    id: "gestao-subtarefa-criada-por",
    data: "2026-12-08",
    tipo: "correcao",
    titulo: "Gestão: a subtarefa não diz mais que quem só abriu foi quem criou",
    texto:
      "Ao abrir uma subtarefa pela primeira vez (por exemplo, só para mudar o status), ela passava a mostrar \"Criada por\" " +
      "quem abriu, com a hora em que abriu. Agora mostra a data em que a subtarefa foi criada; quem abriu e o que mudou " +
      "ficam no Histórico. As subtarefas que já estavam assim foram corrigidas.",
    onde: "Gestão › tarefa › subtarefa (topo da janela)",
    versoes: ["0.3.389"],
  },
  {
    id: "gestao-campos-da-tarefa",
    data: "2026-12-08",
    tipo: "novidade",
    titulo: "Gestão: a tarefa padrão de cada lista, e criar campo direto na tarefa",
    texto:
      "Em Configurar › Campos da tarefa, o gestor da lista monta a tarefa padrão: a ordem dos campos da coluna da direita " +
      "(ex.: \"Tipo de cliente\" logo abaixo de Produtos), o que aparece e o que é obrigatório para salvar. Na própria tarefa, " +
      "no fim da coluna da direita, \"+ Criar campo\" cria um campo e já escolhe onde ele entra.",
    onde: "Gestão › lista › Configurar › Campos da tarefa; e na tarefa, coluna da direita",
    impacto: "Só o gestor da lista configura. A Região continua sempre obrigatória. Nada muda nas tarefas que já existem.",
    versoes: ["0.3.388"],
  },
  {
    id: "dimensionamento-nome-do-usuario",
    data: "2026-12-08",
    tipo: "melhoria",
    titulo: "Dimensionamento: o nome do colaborador vem dos usuários do sistema",
    texto:
      "Em Colaboradores, o Nome agora busca nos usuários do sistema e liga o colaborador ao usuário (quem já está cadastrado " +
      "aparece como \"já cadastrado\"). Quem não é usuário, como um supervisor externo, continua com o nome digitado.",
    onde: "Dimensionamento › Colaboradores › Novo/Editar colaborador",
    versoes: ["0.3.388"],
  },
  {
    id: "documento-corrigir-data-conclusao",
    data: "2026-12-08",
    tipo: "novidade",
    titulo: "Documento (SGG): corrigir a data de conclusão, e o ADM pode pedir a correção",
    texto:
      "Quando o documento é concluído com a data errada, o supervisor corrige no card \"Documento (SGG)\" do relatório " +
      "(Corrigir data), com justificativa. A data nova vale para a produção de quem concluiu e para todos os painéis " +
      "(documentos por mês, horas por documento, Apresentação, Comercial); o tempo trabalhado não muda e a data de antes " +
      "fica no histórico (selo \"data corrigida\"). Quem não é supervisor usa Solicitar correção da data: informa a data " +
      "certa e o motivo, e o pedido aparece para o supervisor no card e num aviso no topo da lista de Inspeções, onde ele " +
      "aplica ou recusa (com resposta).",
    onde: "Inspeções › relatório da inspeção › card Documento (SGG)",
    impacto: "Só supervisor (Admin ou nível Aprovação/Admin) corrige, aplica ou recusa. Quem pediu pode cancelar enquanto estiver pendente.",
    versoes: ["0.3.387"],
  },
  {
    id: "relacao-maquinas-equipamentos",
    data: "2026-12-21",
    tipo: "novidade",
    titulo: "Relação de Máquinas e Equipamentos (NR-12)",
    texto:
      "Card novo em Segurança do Trabalho para levantar as máquinas do cliente: para cada máquina, TAG (MQ-01, MQ-02…), " +
      "nome, foto (tirada no celular), setor, fabricante (razão social, CNPJ e endereço), tipo, modelo, capacidade, nº de " +
      "série, ano de fabricação, registro no CREA e peso. Cada campo tem o botão N/I (Não identificado) e a marca da origem " +
      "do dado: * quando veio do manual do fabricante e ** quando veio da etiqueta de outra máquina do mesmo fabricante; o " +
      "botão Copiar fabricante de outra máquina já preenche e marca. O PDF sai em paisagem, 4 máquinas por página, com o " +
      "rodapé da NR-12 (itens 12.12.7 e 12.12.7.1) e as notas * e ** quando usadas. Finalizada, a relação não muda: use " +
      "Nova revisão. Não tem ligação com o inventário de equipamentos da empresa.",
    onde: "Início › Segurança do Trabalho › Relação de Máquinas e Equipamentos",
    impacto: "O Admin libera o módulo em Usuários. Admin e Técnico salvam e finalizam; Visualizador só consulta. Só o Admin reabre ou apaga.",
    versoes: ["0.3.421"],
  },
  {
    id: "brigada-incendio-salvar-pdf",
    data: "2026-12-07",
    tipo: "novidade",
    titulo: "Brigada de Incêndio: salvar por empresa, revisões e PDF",
    texto:
      "O cálculo da brigada agora é salvo por empresa e edificação. A tela inicial lista os cálculos de cada empresa, com " +
      "busca e filtro rascunho/finalizado. Ao finalizar, o resultado fica guardado como foi entregue e não muda mais; para " +
      "alterar, use Nova revisão (Rev. 01, 02…), e todas as revisões da edificação aparecem no histórico. O botão Gerar PDF " +
      "monta o laudo com os dados, o resultado por turno, a memória de cálculo, o treinamento e a assinatura do responsável; " +
      "o PDF entra em PDFs Gerados e nos documentos da empresa.",
    onde: "Início › Segurança do Trabalho › Brigada de Incêndio",
    impacto: "Admin e Técnico salvam e finalizam; Visualizador só consulta. Só o Admin reabre um finalizado ou apaga.",
    versoes: ["0.3.386"],
  },
  {
    id: "brigada-incendio-calculo",
    data: "2026-12-07",
    tipo: "novidade",
    titulo: "Brigada de Incêndio: cálculo pela NT 2-11 do CBMERJ",
    texto:
      "Card novo em Segurança do Trabalho. Escolha a ocupação (com mais de uma, vale a de maior risco), informe a área " +
      "construída e as pessoas de cada turno por setor ou pela edificação inteira (incluindo terceirizados). A tela mostra " +
      "quantos brigadistas voluntários (Anexo C) e bombeiros civis (Anexo D) cada turno precisa, a memória de cálculo com os " +
      "itens da norma, o treinamento exigido e avisos. A lista usa a numeração da NT 2-11 e mostra o código do COSCIP atual.",
    onde: "Início › Segurança do Trabalho › Brigada de Incêndio",
    impacto: "Só calcula na tela; nada é gravado ainda. O Admin libera o módulo para os outros usuários.",
    versoes: ["0.3.385"],
  },
  {
    id: "indicadores-personalizar",
    data: "2026-12-07",
    tipo: "novidade",
    titulo: "Indicadores: escolha o que aparece",
    texto:
      "Novo botão Personalizar na tela Indicadores e na barra da Apresentação. Dá para escolher quais ferramentas entram " +
      "(as desmarcadas saem das tabelas, dos gráficos e dos totais de pendências, documentos e taxa de conclusão), quais " +
      "cartões do topo da tela aparecem, quais cartões do Resumo executivo e quais seções da Apresentação (também no PDF). " +
      "A escolha vale para todos que veem os Indicadores; quem edita (Admin ou Técnico com o módulo) é quem muda.",
    onde: "Indicadores › Personalizar · Apresentação › Personalizar",
    impacto: "Nada muda até alguém desmarcar algo. A lista Empresas com mais pendências continua contando todas as ferramentas.",
    versoes: ["0.3.384"],
  },
  {
    id: "apresentacao-indicadores-e4b",
    data: "2026-12-06",
    tipo: "novidade",
    titulo: "Apresentação de Indicadores: Evolução do Programa, Conclusão e PDF",
    texto:
      "As duas últimas seções da Apresentação. Evolução do Programa (não depende do período): desde quando o painel existe, " +
      "a linha do tempo (marcos dos próprios dados e as entregas das Novidades), o crescimento mês a mês (inspeções, " +
      "documentos, associados, horas de uso do painel e horas apontadas, ações de pessoas × automáticas, pessoas ativas e " +
      "empresas), o antes × agora e os totais desde o início. Conclusão: um resumo automático do período, até 3 pontos de " +
      "atenção e os Próximos passos, que a equipe registra antes da reunião. O botão Exportar PDF gera o arquivo em A4 " +
      "paisagem, uma seção por página, com cabeçalho; no app de desktop ele fica em PDFs gerados. O Pulso de Segurança e as " +
      "pendências passam a ter histórico mês a mês: o primeiro Admin que abre o Início ou a Apresentação num mês novo grava " +
      "a foto do mês que fechou.",
    onde: "Indicadores › Apresentação",
    impacto: "Só leitura nos números; o único registro novo são os Próximos passos e a foto mensal (automática).",
    versoes: ["0.3.383"],
  },
  {
    id: "apresentacao-indicadores-e4a",
    data: "2026-12-05",
    tipo: "novidade",
    titulo: "Apresentação de Indicadores: Recordes, Conquistas e Indicadores técnicos",
    texto:
      "Mais três seções na Apresentação. Melhor mês e recordes: o mês mais forte dos últimos 12 (inspeções + documentos), os " +
      "recordes do histórico (mais inspeções e mais documentos em um mês, menor tempo médio por documento e maior % no prazo, " +
      "esses dois só em meses com 3 ou mais documentos) e quem se destacou no período (técnico com mais visitas novas e ADM " +
      "com mais documentos). Conquistas: as que o sistema calcula (marcos do ano, recorde batido, 100% no prazo, nenhum " +
      "documento de cliente vencido, dias sem acidente com afastamento, empresas novas atendidas) e as que a equipe registra " +
      "pelo botão \"Registrar conquista\" (Admin e Técnico com o módulo Indicadores; o botão some no modo apresentação). " +
      "Indicadores técnicos: documentos por ferramenta (concluídos × em andamento), agentes de risco mais citados, não " +
      "conformidades, AEP × AET, apreciação de máquinas, químicos, DRPS/questionários, EPI e investigações, só os que têm dados.",
    onde: "Indicadores › Apresentação",
    impacto: "Só leitura nos números; o único registro novo são as conquistas manuais.",
    versoes: ["0.3.382"],
  },
  {
    id: "apresentacao-indicadores-e3",
    data: "2026-12-05",
    tipo: "novidade",
    titulo: "Apresentação de Indicadores: Pendências, Atrasos e Evolução",
    texto:
      "Mais três seções na Apresentação. Pendências (hoje): campo aberto, parado há mais de 30 dias, documento não iniciado, " +
      "em elaboração e críticas/urgentes, há quanto tempo cada item está aberto, quem está com mais pendências (10 primeiros " +
      "e Outros), os pendentes por ferramenta e o Plano de Ação 5W2H por status e prioridade. Atrasos e vencimentos: % dos " +
      "documentos entregues no prazo (só os que têm prazo, com a cobertura), itens vencidos por ferramenta e por pessoa, " +
      "atraso médio, a validade dos documentos dos clientes igual à tela Início (os sem validade à parte) e o radar de " +
      "vencimentos. Evolução: 12 meses de inspeções, documentos, associados e horas, com média móvel de 3 meses, melhor mês " +
      "e o total do período comparado.",
    onde: "Indicadores › Apresentação",
    impacto: "Só leitura; nada muda nas telas de origem. O Pulso mês a mês chega com a gravação mensal (próxima etapa).",
    versoes: ["0.3.381"],
  },
  {
    id: "apresentacao-indicadores-e2",
    data: "2026-12-05",
    tipo: "novidade",
    titulo: "Apresentação de Indicadores: Campo, Escritório e Tempo",
    texto:
      "Três seções novas na Apresentação. Produção de campo: quem mais foi a campo (visitas novas e cópias/revisões), os " +
      "últimos 12 meses com o melhor mês, a tabela por técnico (horas de campo, horas por inspeção, deslocamento e sessões) e " +
      "as inspeções reabertas. Produção do escritório: o que entrou (associados) e o que saiu (concluídos e enviados) mês a " +
      "mês, quem mais entregou e os documentos por situação de hoje. Tempo nas atividades: horas de documentos e de campo por " +
      "mês, horas por documento e por inspeção (média e mediana), o ciclo do documento em etapas (espera até começar × " +
      "elaboração), a média por complexidade e o \"aguardando cliente\" à parte. Os números são os mesmos do Dashboard.",
    onde: "Indicadores › Apresentação",
    impacto: "Só leitura; nada muda nas telas de origem.",
    versoes: ["0.3.380"],
  },
  {
    id: "apresentacao-indicadores-e1",
    data: "2026-12-05",
    tipo: "novidade",
    titulo: "Apresentação de Indicadores: a página para a reunião com a gerência e a diretoria",
    texto:
      "Nova página só de apresentação, aberta pelo botão Apresentação da tela Indicadores (em nova aba). Começa com a capa " +
      "e o Resumo executivo: inspeções concluídas, visitas novas, documentos concluídos e enviados, documentos associados, " +
      "horas de campo e em documentos (com a variação contra o período de comparação e o mini-gráfico de 6 meses), e de hoje " +
      "as pendências, o prazo vencido, o Pulso de Segurança e os dias sem acidente com afastamento. Os números são os mesmos " +
      "do Dashboard e do Início (mesmas contas). Pendências e documentos concluídos somam todas as ferramentas (os 9 cards " +
      "de Segurança e os 3 de Psicossocial), e a seção Produção por ferramenta mostra cada card: concluídos no período com a " +
      "variação, pendentes e atrasados de hoje. Filtros de período, comparação, unidade e colaborador vão no endereço; o " +
      "Modo apresentação abre em tela cheia e as setas ← → passam as seções (Esc sai). As demais seções e o PDF chegam nas " +
      "próximas versões.",
    onde: "Indicadores › Apresentação",
    impacto:
      "Mesmo acesso da tela Indicadores (módulo Indicadores de Segurança do Trabalho); card que a pessoa não tem aparece como \"sem acesso\". " +
      "A página não tem link para outras telas. A tabela da tela Indicadores ganhou as linhas DRPS e Questionários Psicossociais.",
    versoes: ["0.3.379"],
  },
  {
    id: "indicadores-seguranca-card-tela",
    data: "2026-12-05",
    tipo: "novidade",
    titulo: "Indicadores: a visão de Segurança do Trabalho para gestão",
    texto:
      "Novo card Indicadores, o primeiro de Segurança do Trabalho, com a tela que junta os números de todos os módulos: " +
      "taxa de conclusão, pendências, ações vencidas, NCs abertas, acidentes, dias sem acidente com afastamento e C.A. " +
      "vencendo, com a comparação contra o período anterior (verde melhorou, vermelho piorou). Tem a tabela da situação " +
      "por módulo, gráficos de 12 meses e os pontos de atenção. Os filtros de período, empresa e unidade vão no endereço: " +
      "dá para mandar o link. Indicador que o sistema ainda não tem aparece como \"sem dado\", nunca como 0.",
    onde: "Módulos › Segurança do Trabalho › Indicadores",
    impacto:
      "É um módulo novo: os administradores já têm; para gerentes e diretores, o administrador libera em Usuários. " +
      "Cada pessoa só vê os números dos módulos que tem (os outros aparecem como \"sem acesso\").",
    versoes: ["0.3.378"],
  },
  {
    id: "modulos-contadores-corrigidos",
    data: "2026-12-05",
    tipo: "correcao",
    titulo: "Módulos: os números dos cards agora batem com o banco",
    texto:
      "Os cards de Segurança do Trabalho contavam no máximo 200 registros (por isso AEP e Inspeções mostravam 200). Agora a " +
      "contagem é feita direto no banco, respeita a unidade escolhida e atualiza logo depois de salvar, sem precisar recarregar. " +
      "Os textos ficaram mais claros: \"em rascunho\" (Conformidade e Apreciação), \"em aberto\" (Inspeções, AEP e AET) e " +
      "\"analisados (30d)\" em Químicos. O card de Não Conformidade passa a mostrar as NCs abertas e quantas estão vencidas, " +
      "em vez do número de relatórios. Inspeções não contam mais as renovações de documento, como já acontecia no painel.",
    onde: "Módulos › Segurança do Trabalho (e Início)",
    impacto: "Os números podem mudar em relação ao que aparecia antes: agora são os totais reais. Uma apreciação só sai de \"em rascunho\" pelo botão Finalizar; assinar o laudo não finaliza.",
    versoes: ["0.3.376"],
  },
  {
    id: "comercial-assistente-ia-duvida-prospeccao",
    data: "2026-12-05",
    tipo: "novidade",
    titulo: "Comercial: IA responde dúvidas do cliente e prospecta pelo CNPJ",
    texto:
      "\"Dúvida do cliente\" (no orçamento e no cartão das Oportunidades): cole a pergunta do cliente e a IA escreve a resposta " +
      "usando só a base de conhecimento dos gestores de preço e o que está no orçamento ou no cartão. O que não estiver lá, ela " +
      "diz que vai confirmar com a equipe técnica. \"Prospectar pelo CNPJ\" (nas Oportunidades): para uma empresa que ainda não " +
      "é cliente, a consulta traz a atividade e o grau de risco da NR-04 e mostra os serviços que as regras indicam; depois a IA " +
      "escreve o primeiro contato. Os gestores de preço cadastram a base e as regras em Orçamentos › Assistente IA.",
    onde: "Comercial › Orçamentos e Oportunidades (quadro Assistente IA e botão Prospectar pelo CNPJ); Orçamentos › Assistente IA (gestor de preços)",
    impacto: "A base de conhecimento começa desligada: a dúvida do cliente só funciona depois que os gestores revisarem e ligarem os assuntos. Confira sempre o texto antes de mandar.",
    versoes: ["0.3.375"],
  },
  {
    id: "oportunidades-assistente-ia-resumo-perguntas",
    data: "2026-12-04",
    tipo: "novidade",
    titulo: "Oportunidades: resumo para o cliente e perguntas que faltam, com IA",
    texto:
      "O cartão aberto das Oportunidades ganhou o quadro Assistente IA. \"Resumo para o cliente\" transforma o que a avaliação " +
      "indicou (os serviços com o motivo, as intervenções psicossociais por tema e o cronograma) num texto para mandar ao " +
      "cliente; norma, só a NR-01 / Portaria MTE nº 1.419/2024, e sem multa nem prazo. \"Perguntas que faltam\" lista o que o " +
      "orçamento precisa saber (trabalhadores, endereços, atividades de risco e o que cada serviço pede); desmarque o que não " +
      "quiser perguntar e a IA escreve a mensagem, para e-mail ou WhatsApp. O texto abre para editar e fica no histórico do cartão.",
    onde: "Comercial › Oportunidades › cartão aberto (abaixo do parecer da equipe)",
    impacto: "Confira sempre o texto antes de mandar ao cliente. O limite de 40 gerações por pessoa por dia vale para todas as ações da IA.",
    versoes: ["0.3.374"],
  },
  {
    id: "orcamentos-assistente-ia-textos-email",
    data: "2026-12-04",
    tipo: "novidade",
    titulo: "Orçamentos: assistente IA para os textos, o e-mail de envio e o follow-up",
    texto:
      "No orçamento salvo, o novo quadro Assistente IA tem três botões. \"Gerar textos\" escreve a apresentação, o escopo e as " +
      "observações a partir dos serviços e itens escolhidos; \"E-mail de envio\" e \"Follow-up\" escrevem o assunto e a mensagem " +
      "para mandar ao cliente. O texto abre para editar: copie, ou use \"Usar nas observações\" no rascunho (as observações já " +
      "saem no PDF). Tudo fica no histórico do orçamento. A IA não inventa preço nem prazo e não recebe custo nem margem. O " +
      "limite é de 40 gerações por pessoa por dia, e o Painel do comercial ganhou o quadro de uso da IA.",
    onde: "Comercial › Orçamentos › um orçamento (abaixo das Observações) e Painel do comercial",
    impacto: "O documento do orçamento (PDF) não muda. Confira sempre o texto antes de mandar ao cliente.",
    versoes: ["0.3.373"],
  },
  {
    id: "orcamentos-aprovacao-desconto-porte-painel",
    data: "2026-12-04",
    tipo: "novidade",
    titulo: "Orçamentos: aprovação de desconto, tabela por porte e painel do comercial",
    texto:
      "Abaixo do piso, o orçamento ganhou \"Pedir aprovação do desconto\": a vendedora escreve a justificativa, os gestores de " +
      "preço recebem o aviso (sino e e-mail) e aprovam ou recusam na página do orçamento. Aprovado, o PDF e o envio liberam para " +
      "aquele conteúdo; se o valor, os itens ou os dados do cliente mudarem, é preciso pedir de novo. Marcar como enviado no " +
      "vermelho, sem aprovação, agora também fica bloqueado. No menu de Orçamentos, a Tabela por porte mostra o Plano Essencial " +
      "por faixa de vidas (com PDF) e o Painel do comercial (só gestores de preço) mostra, por mês e por vendedora, a conversão, " +
      "o desconto médio sobre o sugerido e a margem estimada.",
    onde: "Comercial › Orçamentos (página do orçamento, Tabela por porte e Painel do comercial)",
    impacto: "Orçamentos sem preço sugerido continuam como antes. A tabela por porte só tem valor para os serviços com composição de custo no catálogo.",
    versoes: ["0.3.372"],
  },
  {
    id: "orcamentos-por-tema-encontro-psicossocial",
    data: "2026-12-04",
    tipo: "novidade",
    titulo: "Orçamentos: intervenções psicossociais por tema, com o preço do encontro mensal",
    texto:
      "No cartão das Oportunidades, a chave ganhou \"Por tema\" (o padrão). Gerar orçamento junta as intervenções pelo tema: " +
      "um item por intervenção, com todas as linhas setor × risco dela e o preço do novo item \"Treinamento psicossocial – " +
      "encontro\" (turmas por local, duração do encontro, deslocamento e material). Do cartão de um grupo, o orçamento já vem " +
      "com as empresas e os dados do cliente; com serviços de documento, vai para o Grupo de empresas, com uma seção de " +
      "treinamentos. O quadro Cronograma do plano mostra os meses sem tema e os temas indicados que ficaram de fora. Ao aprovar, " +
      "a venda marca todas as linhas de cada tema (também nas empresas do grupo).",
    onde: "Comercial › Oportunidades › cartão › Gerar orçamento",
    impacto: "Por setor e Por risco continuam como antes. Os orçamentos que já existem continuam iguais, com o mesmo PDF.",
    versoes: ["0.3.371"],
  },
  {
    id: "orcamentos-preco-sugerido-semaforo",
    data: "2026-12-04",
    tipo: "novidade",
    titulo: "Orçamentos: preço sugerido, piso e semáforo a partir dos dados do cliente",
    texto:
      "No orçamento, os dados do cliente (trabalhadores, setores/GHE, unidades/obras, km e complexidade) vêm das Oportunidades e " +
      "entram na conta da base de custos. O quadro Preço sugerido mostra o mensal sugerido, o piso e o valor por vida (ou o " +
      "sugerido de cada item calculado), e o semáforo avisa: verde no sugerido ou acima, amarelo até o piso, vermelho abaixo do " +
      "piso. No vermelho, o rascunho salva, mas o PDF não sai. O gestor de preços liga os itens do catálogo aos serviços do " +
      "Plano Essencial.",
    onde: "Comercial › Orçamentos › Novo",
    impacto: "Os orçamentos que já existem continuam iguais, com o mesmo PDF. O que já foi enviado não muda mais (alterar = versão nova).",
    versoes: ["0.3.370"],
  },
  {
    id: "orcamentos-precificacao-base-custos",
    data: "2026-12-04",
    tipo: "novidade",
    titulo: "Orçamentos: o Catálogo de preços passa a calcular o valor a partir dos custos",
    texto:
      "Na nova tela Base de custos (só para quem cuida dos preços), cada marca tem o custo da hora de cada função e os " +
      "percentuais de impostos, comissão, margem e desconto máximo. No Catálogo de preços, os itens calculados têm uma ficha de " +
      "composição (etapas, quem executa e quantas horas), e o valor padrão e o piso saem dessa conta. Os itens manuais " +
      "continuam como estão, agora com o motivo do valor. Quem vende vê só o preço e o piso.",
    onde: "Comercial › Orçamentos › Catálogo de preços · Base de custos",
    impacto: "Os custos ainda são de exemplo (selo Valores estimados). Os orçamentos e o PDF não mudam nesta etapa.",
    versoes: ["0.3.369"],
  },
  {
    id: "comercial-exportar-por-setor-ou-risco",
    data: "2026-12-04",
    tipo: "melhoria",
    titulo: "Comercial: Excel, PDF e orçamento por setor ou por risco",
    texto:
      "No cartão aberto das Oportunidades, ao lado de Exportar Excel, Exportar PDF e Gerar orçamento, a chave Por setor / " +
      "Por risco escolhe como as intervenções psicossociais saem: agrupadas pelo setor (com os riscos dentro) ou pelo risco " +
      "(com os setores dentro). É a mesma chave da tabela de intervenções do cartão. No orçamento, os itens vêm com uma faixa " +
      "por setor ou por risco, também no PDF, e dá para trocar em Itens antes de Trazer das oportunidades.",
    onde: "Comercial › Oportunidades · Orçamentos › Novo",
    versoes: ["0.3.368"],
  },
  {
    id: "gestao-direto-que-limita",
    data: "2026-12-04",
    tipo: "melhoria",
    titulo: "Gestão: ao pôr alguém numa equipe, aviso de acesso direto que limitaria o papel",
    texto:
      "Quem volta a uma lista por outra equipe continua com os vínculos nas tarefas. Mas um acesso direto na lista (como o " +
      "Manter só as próprias) vale mais do que o da equipe que entra pela pasta ou pelo espaço. Agora, ao pôr a pessoa na " +
      "equipe (+ Pessoas, Adicionar pessoa › Numa equipe ou equipe nova), a Gestão pergunta se tira esse acesso direto, " +
      "para valer o papel da equipe.",
    onde: "Gestão › Membros e acessos",
    versoes: ["0.3.367"],
  },
  {
    id: "gestao-so-proprias-subtarefa-e-troca-de-equipe",
    data: "2026-12-04",
    tipo: "correcao",
    titulo: "Gestão: \"só as próprias\" vê só a subtarefa; aviso ao tirar alguém da equipe",
    texto:
      "Quem tem \"só as próprias\" e está numa tarefa só por causa de uma subtarefa (responsável ou alocado) passa a ver no " +
      "quadro só o cartão da subtarefa, também quando a subtarefa é antiga ou veio do Runrun. Ao tirar alguém de uma equipe, " +
      "se houver tarefa aberta dele numa lista que vai deixar de ver, a Gestão avisa e oferece Manter só as próprias: ele " +
      "continua vendo só as tarefas dele nessas listas. Os vínculos nas tarefas nunca se perdem ao trocar de equipe.",
    onde: "Gestão › quadro · Membros e acessos › Equipes",
    versoes: ["0.3.366"],
  },
  {
    id: "gestao-nova-equipe-pular",
    data: "2026-12-04",
    tipo: "melhoria",
    titulo: "Gestão: equipe nova sem lugar nem pessoas, com o botão Pular",
    texto:
      "Na equipe nova, só o nome é obrigatório. Em Onde entra e Quem entra, sem nada marcado, o botão vira Pular, e os " +
      "lugares e as pessoas podem ser dados depois. Em Membros e acessos › Por pessoa, quem tem perfil Admin do sistema " +
      "agora também pode ser tirado da Gestão (só o dono não).",
    onde: "Gestão › Membros e acessos › Equipes · Por pessoa",
    versoes: ["0.3.365"],
  },
  {
    id: "gestao-admin-nao-ve-tudo",
    data: "2026-12-04",
    tipo: "atencao",
    titulo: "Gestão: o perfil Admin do sistema não vê mais tudo na Gestão",
    texto:
      "Na Gestão, quem vê e gerencia todas as listas sem precisar de equipe passa a ser só o dono e os administradores da " +
      "Gestão. O perfil Admin do sistema vê só os espaços e listas em que foi colocado (por equipe ou acesso direto), como " +
      "qualquer pessoa, e em Colaboradores vê as equipes que supervisiona. Forçar uma etapa barrada e mexer em automações " +
      "continuam valendo para ele nas listas que acessa.",
    onde: "Gestão",
    impacto: "Admin que precisar ver uma lista deve ser posto numa equipe dela, receber acesso direto ou virar administrador da Gestão.",
    versoes: ["0.3.364"],
  },
  {
    id: "gestao-busca-equipe",
    data: "2026-12-04",
    tipo: "melhoria",
    titulo: "Gestão: busca na lista de equipes",
    texto:
      "Em Membros e acessos › Equipes, o campo Buscar equipe ou pessoa filtra a lista pelo nome da equipe ou pelo nome de " +
      "quem está nela, sem precisar de acento. Buscar uma pessoa mostra as equipes dela.",
    onde: "Gestão › Membros e acessos › Equipes",
    versoes: ["0.3.363"],
  },
  {
    id: "comercial-medicoes-quimicos-ergonomicos",
    data: "2026-12-03",
    tipo: "correcao",
    titulo: "Comercial: medições, químicos e ergonômicos voltam a aparecer",
    texto:
      "Desde 17/11 o Comercial recebia zerados os riscos físicos com medição, os químicos (e seus agentes por setor) e os " +
      "ergonômicos das inspeções, por causa de um erro de acentuação no banco. Corrigido: as medições (como a dosimetria de " +
      "ruído) e os demais voltam a aparecer, e a mensagem de falta de permissão sai com os acentos certos.",
    onde: "Comercial",
    versoes: ["0.3.362"],
  },
  {
    id: "aep-meio-situacao-tempo-por-fator",
    data: "2026-12-03",
    tipo: "melhoria",
    titulo: "AEP: meio de propagação, situação e tempo de exposição por fator, com padrão Não aplicável, Controlado e Permanente",
    texto:
      "Na biblioteca psicossocial, meio de propagação, situação e tempo de exposição passaram a ser como fontes geradoras e " +
      "evidências: cada fator tem a sua lista, com a marca de padrão em cada opção, e dá para incluir, editar, bloquear e " +
      "sugerir ali mesmo. Todos os fatores vêm com Não aplicável, Controlado e Permanente como padrão (Controlado e " +
      "Permanente são opções novas), e o inventário de risco da AEP já abre com elas.",
    onde: "AEP › Biblioteca psicossocial · AEP › inventário de risco",
    impacto: "Vale para todas as AEPs: as escolhas feitas à mão nesses três campos foram trocadas pelo padrão novo.",
    versoes: ["0.3.361"],
  },
  {
    id: "gestao-acesso-direto-pessoa",
    data: "2026-12-03",
    tipo: "novidade",
    titulo: "Gestão: dar acesso a uma pessoa sem precisar de equipe",
    texto:
      "No Compartilhar da lista, da pasta ou do espaço (e na aba Por espaço e lista), Adicionar pessoa agora vem em Só nesta " +
      "lista: a pessoa recebe o lugar com o papel escolhido, sem entrar em equipe. Quem ainda não é da Gestão entra nela. As " +
      "pessoas com acesso direto aparecem numa seção própria, com o papel (dá para mudar), de onde vem e o botão de tirar. " +
      "Numa equipe continua a um clique.",
    onde: "Gestão › Compartilhar · Membros e acessos › Por espaço e lista",
    versoes: ["0.3.359"],
  },
  {
    id: "gestao-acessos-por-espaco-lista",
    data: "2026-12-03",
    tipo: "melhoria",
    titulo: "Gestão: Membros e acessos ganhou a aba Por espaço e lista",
    texto:
      "Em Membros e acessos, a aba Por espaço e lista mostra a árvore de espaços, pastas e listas com quantas equipes e " +
      "pessoas entram em cada lugar, quais estão abertos para toda a Gestão e quais só os administradores veem. Ao clicar " +
      "num lugar, aparece o mesmo painel do Compartilhar: quem pode ver, as equipes com acesso e de onde vem cada uma, dar " +
      "acesso a uma equipe, adicionar pessoa e, na lista, quem acessa pessoa por pessoa. A Ajuda da Gestão explica a aba nova.",
    onde: "Gestão › Membros e acessos › Por espaço e lista",
    versoes: ["0.3.358"],
  },
  {
    id: "gestao-pagina-ajuda",
    data: "2026-12-03",
    tipo: "novidade",
    titulo: "Gestão: página Ajuda com tudo o que a Gestão faz",
    texto:
      "Na barra lateral da Gestão, o item Ajuda abre o guia completo: espaços, pastas, listas e tarefas; os campos e as abas da " +
      "tarefa; os modos de ver; Meu Espaço, Agenda e avisos; como configurar a lista (status, campos, formulários, automações, " +
      "modelos, prazo de atendimento); Lixeira e Produtos; e Membros e acessos inteiro (equipes, papéis, compartilhar, perfis, " +
      "pedidos e histórico). Tem busca, índice, perguntas frequentes e Exportar PDF.",
    onde: "Gestão › barra lateral › Ajuda",
    versoes: ["0.3.357"],
  },
  {
    id: "gestao-equipes-reorganizada",
    data: "2026-12-03",
    tipo: "melhoria",
    titulo: "Gestão: aba Equipes mais clara, com papel padrão e equipe nova passo a passo",
    texto:
      "Em Membros e acessos › Equipes, cada equipe abre com um resumo (quantas pessoas, onde entra) e o papel padrão da " +
      "equipe. As pessoas e os lugares ficam em duas abas, Pessoas e Onde entra, e os formulários só aparecem ao clicar em " +
      "+ Pessoas ou + Onde entra. Quem segue o papel padrão aparece como \"padrão da equipe\"; quem tem papel próprio fica " +
      "destacado e volta ao padrão em um clique. Supervisor virou um selo (vê o Meu Quadro das pessoas da equipe). Nova " +
      "equipe agora é passo a passo: nome, onde entra, quem entra e papel padrão.",
    onde: "Gestão › Membros e acessos › Equipes",
    versoes: ["0.3.356"],
  },
  {
    id: "gestao-pedir-acesso",
    data: "2026-12-02",
    tipo: "novidade",
    titulo: "Gestão: pedir acesso a uma lista",
    texto:
      "Quem não vê uma lista agora pode pedir acesso: o botão Pedir acesso, na barra lateral, mostra o nome das listas que a " +
      "pessoa não vê (só o nome e o caminho), e quem abre o link de uma lista sem acesso também vê o botão. Os gestores da " +
      "Gestão recebem o aviso e, em Membros e acessos › Pedidos, aprovam pondo a pessoa numa equipe com o papel escolhido (se " +
      "a equipe ainda não acessa a lista, passa a acessar) ou recusam com uma resposta. Quem pediu é avisado nos dois casos.",
    onde: "Gestão › barra lateral (Pedir acesso) · Membros e acessos › Pedidos",
    versoes: ["0.3.355"],
  },
  {
    id: "gestao-aberta-motivo-opcional",
    data: "2026-12-01",
    tipo: "melhoria",
    titulo: "Gestão: lista ou espaço aberto para toda a Gestão, e motivo opcional nos acessos",
    texto:
      "No Compartilhar da lista ou do espaço, a seção Quem pode ver deixa a lista privada (só quem recebeu acesso) ou aberta " +
      "para toda a Gestão como Leitor, Comentarista ou Editor. Quem tem acesso maior por equipe continua com o maior, e o " +
      "espaço aberto vale para todas as listas dele. A lista aberta mostra o selo no topo. Nas mudanças de acesso, o motivo " +
      "agora é opcional (com sugestões); sem motivo, o histórico registra \"sem motivo informado\".",
    onde: "Gestão › Compartilhar (lista e espaço) · Membros e acessos",
    versoes: ["0.3.354"],
  },
  {
    id: "gestao-entrada-saida-pessoas",
    data: "2026-12-01",
    tipo: "novidade",
    titulo: "Gestão: perfis de acesso, copiar acesso de outra pessoa e passar as tarefas de quem sai",
    texto:
      "Em Membros e acessos, a nova aba Perfis guarda modelos de acesso com nome (por exemplo, \"Técnico Teresópolis\": as " +
      "equipes com o papel em cada uma e as unidades). Na aba Por pessoa, quem chega recebe um perfil em 1 clique (com " +
      "sugestão pelo cargo) ou copia o acesso de outra pessoa, sempre com a prévia do que entra e do que muda. Ao tirar alguém " +
      "da Gestão, a janela mostra as tarefas abertas dela e o gestor escolhe para quem passar as que ela era responsável (ou " +
      "deixa sem responsável); as concluídas ficam no nome dela.",
    onde: "Gestão › Membros e acessos › Perfis e Por pessoa",
    versoes: ["0.3.353"],
  },
  {
    id: "gestao-papeis-de-acesso",
    data: "2026-12-01",
    tipo: "melhoria",
    titulo: "Gestão: papéis de acesso com nome — Leitor, Comentarista, Editor e Gestor da lista",
    texto:
      "O nível de acesso agora é um papel: Leitor (só vê), Comentarista (vê e comenta), Editor (cria, edita, move e exclui " +
      "tarefas) e Gestor da lista (tudo do Editor e configura a lista). Ao lado, a chave \"só as próprias\" faz a pessoa ver " +
      "só as tarefas em que está. Em Membros e acessos, \"O que cada papel pode fazer\" abre a tabela de permissões. Status, " +
      "campos personalizados, automações e a ordem das colunas passaram a ser só do Gestor da lista. Quem tinha o nível " +
      "máximo virou Gestor da lista e não perdeu nada; quem entra numa equipe começa como Editor.",
    onde: "Gestão › Membros e acessos · Compartilhar · Configurar",
    versoes: ["0.3.352"],
  },
  {
    id: "gestao-compartilhar-na-lista",
    data: "2026-12-01",
    tipo: "melhoria",
    titulo: "Gestão: Compartilhar a partir da lista, da pasta e do espaço, e os membros no topo da lista",
    texto:
      "O botão Compartilhar da lista agora mostra quem tem acesso e de onde vem: a equipe dada na própria lista ou herdada " +
      "da pasta ou do espaço, com as pessoas de cada equipe e o nível delas. Dali mesmo dá para dar acesso a uma equipe e pôr " +
      "uma pessoa numa equipe que já tem acesso, e ver, pessoa por pessoa, o acesso que vale de fato. Espaços e pastas ganharam " +
      "o mesmo botão na barra lateral, com as listas que recebem o acesso. No topo da lista aparecem os membros dela, e na aba " +
      "Equipes cada acesso de espaço ou pasta diz para quais listas ele vale.",
    onde: "Gestão › lista (Compartilhar e membros no topo) · barra lateral (espaço e pasta) · Membros e acessos › Equipes",
    versoes: ["0.3.351"],
  },
  {
    id: "gestao-produtos-formularios-sempre",
    data: "2026-12-01",
    tipo: "correcao",
    titulo: "Gestão: produto novo aparece nos formulários; Produtos só na tela Produtos",
    texto:
      "Um produto incluído pelos Campos personalizados não ia para a pergunta Produtos dos formulários. Agora os " +
      "formulários seguem a lista de Produtos sempre. Nos Campos personalizados, o campo Produtos fica só para ver, com o " +
      "botão Gerenciar em Produtos: lá, incluir, renomear e excluir valem também para os formulários, os cartões e as automações.",
    onde: "Gestão › Configurar › Campos personalizados · Gestão › Produtos",
    versoes: ["0.3.350"],
  },
  {
    id: "risco-psicossocial-listas-biblioteca",
    data: "2026-12-01",
    tipo: "melhoria",
    titulo: "Risco psicossocial: meio de propagação, tempo de exposição e fator com as opções da biblioteca",
    texto:
      "No editor de risco, quando o tipo é Psicossocial, o meio de propagação e o tempo de exposição mostram as opções da " +
      "biblioteca psicossocial (as mesmas da AEP), e o fator psicossocial sugere os 13 fatores da AEP. O Trazer riscos da AEP " +
      "grava o tempo como está no laudo (por exemplo, \"Habitual e permanente\") e não preenche mais a situação, que fica para o " +
      "técnico escolher (Controlada, Não controlada ou Em avaliação). O envio ao SGG continua entendendo o tempo. Na biblioteca " +
      "psicossocial, cada fator mostra no resumo o meio de propagação e o tempo de exposição, e, aberto, o meio, a situação e o " +
      "tempo dele (o Admin troca ali mesmo).",
    onde: "Inspeções › Riscos · AEP › Biblioteca",
    versoes: ["0.3.349"],
  },
  {
    id: "biblioteca-bloquear-riscos-aep-completos",
    data: "2026-11-30",
    tipo: "melhoria",
    titulo: "Biblioteca psicossocial: bloquear opção; Trazer riscos da AEP leva o inventário inteiro",
    texto:
      "Na biblioteca psicossocial, o Admin pode bloquear uma opção que não deve mais ser escolhida: ela some da lista e do padrão, " +
      "mas continua nos setores e laudos que já a usaram. O Trazer riscos da AEP agora leva todo o inventário do fator para o risco " +
      "da inspeção: fontes geradoras, meio de propagação, situação, tempo de exposição, medidas já adotadas e a adotar, e os campos " +
      "novos do editor de risco (descrição do risco, danos à saúde, evidências, sugestões iniciais e ações), que também aparecem no " +
      "relatório e no PGR. Sem setor na inspeção, a aba Riscos já mostra o botão Trazer riscos, que cria os setores do laudo.",
    onde: "AEP › Biblioteca · Inspeções › Riscos",
    versoes: ["0.3.348"],
  },
  {
    id: "aet-pagina-unica-iniciar-concluir",
    data: "2026-11-30",
    tipo: "melhoria",
    titulo: "AET: página única com Iniciar, Concluir e Nova revisão, como a AEP",
    texto:
      "A AET agora é editada numa página só, com as abas Dados do laudo, Setores / Riscos, Análise, Psicossocial e Plano de ação, " +
      "e o mesmo topo da inspeção e da AEP: Iniciar/Pausar o tempo de trabalho, Concluir (com desfazer em até 10 minutos), " +
      "Reabrir, Histórico, Copiar para outra empresa, Visualizar laudo e Imprimir (PDF). O Novo Laudo tem 3 passos e permite " +
      "começar em branco, por uma nova revisão ou por cópia de outra empresa, levando junto o plano de ação e os 13 fatores.",
    onde: "AET › Laudos",
    versoes: ["0.3.347"],
  },
  {
    id: "aep-iniciar-concluir-revisao",
    data: "2026-11-30",
    tipo: "melhoria",
    titulo: "AEP: Iniciar, Concluir e Nova revisão, como na inspeção",
    texto:
      "A AEP ganhou o mesmo jeito de trabalhar da inspeção. No topo: Iniciar/Pausar para contar o tempo de trabalho (sem o play, " +
      "quem faz a AEP não edita), Concluir com confirmação (quem concluiu pode desfazer em até 10 minutos; depois, o supervisor " +
      "reabre), Histórico e Copiar para outra empresa. A Nova Análise agora tem 3 passos (Empresa, Tipo e Dados) e permite começar " +
      "em branco, por uma nova revisão de uma AEP anterior da empresa ou por cópia de outra empresa. Cada AEP mostra o número da revisão.",
    onde: "AEP › Análises",
    versoes: ["0.3.346"],
  },
  {
    id: "aep-pagina-unica",
    data: "2026-11-30",
    tipo: "melhoria",
    titulo: "AEP: edição numa página só, com abas",
    texto:
      "A AEP agora é editada numa página só, como a inspeção: as abas Dados / Conclusão, Setores / Triagem e Checklist de gestão, " +
      "nessa ordem. Trocar de aba não perde o que ainda não foi salvo, e o Salvar de uma aba não apaga o que está sendo digitado " +
      "em outra. No topo ficam \"Visualizar laudo\" e \"Imprimir (PDF)\". A aba AEP da inspeção segue a mesma ordem.",
    onde: "AEP › Análises › Editar",
    versoes: ["0.3.345"],
  },
  {
    id: "comercial-exportar-cartao",
    data: "2026-11-30",
    tipo: "melhoria",
    titulo: "Oportunidades: exportar o cartão em Excel e PDF",
    texto:
      "Ao abrir uma empresa (ou o cartão do grupo) nas Oportunidades, os botões \"Exportar Excel\" e \"Exportar PDF\" baixam o que " +
      "aparece no cartão: os serviços indicados, as intervenções psicossociais com o método, o plano de intervenções e o parecer da " +
      "equipe. O Excel vem em abas (Resumo, Serviços, Intervenções e Plano); o PDF sai em A4, pronto para enviar ao cliente ou à equipe.",
    onde: "Comercial › Oportunidades",
    versoes: ["0.3.344"],
  },
  {
    id: "comercial-cartao-do-grupo",
    data: "2026-11-30",
    tipo: "melhoria",
    titulo: "Oportunidades: conciliação por grupo num cartão só, do grupo",
    texto:
      "Quando a conciliação é liberada pelo grupo de empresas, as intervenções aparecem num cartão do grupo, e não mais repetidas " +
      "em cada empresa: o Comercial vende ao grupo. O cartão lista as empresas do grupo e mostra, em cada intervenção, em quantas " +
      "empresas ela está. Marcar como vendido registra a venda em todas essas empresas. \"Gerar orçamento\" no cartão do grupo já " +
      "traz o nome do grupo e as intervenções. As oportunidades próprias de cada empresa (inspeção, AEP) continuam no cartão dela.",
    onde: "Comercial › Oportunidades",
    versoes: ["0.3.343"],
  },
  {
    id: "comercial-catalogo-modelos",
    data: "2026-11-30",
    tipo: "novidade",
    titulo: "Orçamentos: Catálogo de modelos prontos",
    texto:
      "Monte um orçamento uma vez e reaproveite: \"Salvar como modelo\" grava o tipo, a marca, os valores, os serviços e os textos " +
      "(sem o cliente e sem a data) no novo Catálogo de modelos, no menu de Orçamentos. No próximo orçamento, escolha o modelo pronto no " +
      "campo Modelo (ou clique em Usar no catálogo) e só complete o cliente. Salvar com o mesmo nome substitui o modelo; no catálogo dá " +
      "para renomear, desativar e excluir.",
    onde: "Comercial › Orçamentos › Catálogo de modelos",
    versoes: ["0.3.342"],
  },
  {
    id: "comercial-dois-cards",
    data: "2026-11-30",
    tipo: "melhoria",
    titulo: "Comercial em 2 cards: Oportunidades e Orçamentos",
    texto:
      "O card Comercial, em Módulos, agora abre 2 cards. Oportunidades leva às Oportunidades e à Matriz AIHA e mostra quantas estão a vender. " +
      "Orçamentos leva aos Orçamentos e ao Catálogo de preços e mostra quantos estão em rascunho e quantos foram enviados. " +
      "Cada um tem o seu menu, e o Catálogo de preços virou item do menu de Orçamentos.",
    onde: "Módulos › Comercial",
    versoes: ["0.3.341"],
  },
  {
    id: "comercial-orcamentos-fase2",
    data: "2026-11-27",
    tipo: "novidade",
    titulo: "Orçamentos: grupo de empresas, valor por vida, inclusão do Designado CIPA e tabela de exames",
    texto:
      "Os Orçamentos do Comercial ganharam 4 modelos. Grupo de empresas: a soma dos valores individuais aparece riscada, " +
      "seguida do valor do grupo, do desconto por mês e da economia no ano, com um anexo opcional da distribuição por empresa. " +
      "Valor por vida: mínimo de vidas, faturamento mínimo e tabela por função. Inclusão do Designado CIPA: a conta " +
      "mensalidade atual + R$ 15,00 = nova mensalidade, com as condições e as assinaturas. Tabela de exames: exames por " +
      "setor e valores unitários, como documento próprio ou anexo de qualquer orçamento. Os exames podem vir do catálogo.",
    onde: "Comercial › Orçamentos › Novo orçamento › Modelo",
    versoes: ["0.3.340"],
  },
  {
    id: "comercial-orcamentos",
    data: "2026-11-27",
    tipo: "novidade",
    titulo: "Comercial: Orçamentos no padrão de cada marca",
    texto:
      "O Comercial ganhou Orçamentos: Plano Essencial (os 20 serviços, limite de funcionários com excedente, Designado CIPA " +
      "e as 3 exclusões padrão), Treinamentos (por participante) e Avulso, em PDF no padrão da Chabra, da Holos ou da JCN. " +
      "\"Gerar orçamento\" no cartão da empresa já traz os dados e os serviços a vender. Os preços vêm do catálogo (que a " +
      "equipe cadastra) e podem ser trocados em cada orçamento. Cada orçamento tem número, situação (rascunho, enviado, " +
      "aprovado, recusado) e versões; ao aprovar, dá para registrar a venda.",
    onde: "Comercial › Orçamentos",
    versoes: ["0.3.339"],
  },
  {
    id: "comercial-avisos-oportunidade",
    data: "2026-11-27",
    tipo: "novidade",
    titulo: "Comercial: aviso por e-mail e no sino quando entra uma oportunidade",
    texto:
      "Quando uma empresa ou serviço entra nas Oportunidades do Comercial — inspeção ou AEP liberada, ou conciliação " +
      "(da empresa ou do grupo) liberada com as intervenções psicossociais —, quem tem o módulo Comercial recebe um aviso " +
      "no sino da foto e por e-mail, como nos quadros da Gestão. Clicar abre as Oportunidades. Quem liberou não recebe, e " +
      "a preferência de avisos de cada pessoa (Meu espaço › Notificações) continua valendo.",
    onde: "Comercial › Oportunidades",
    versoes: ["0.3.338"],
  },
  {
    id: "plano-mes-por-risco",
    data: "2026-11-27",
    tipo: "correcao",
    titulo: "Plano de intervenções: um mês para cada risco",
    texto:
      "No Plano de intervenções da Conciliação, o mês agora é escolhido para cada risco. Antes, a mesma intervenção em " +
      "vários riscos (por exemplo, um treinamento de liderança) tinha um mês só, e mudar num risco mudava em todos — não " +
      "dava para montar o cronograma anual. O mês já escolhido continua valendo até ser trocado. O cronograma e a tela do " +
      "vendedor mostram o risco de cada mês.",
    onde: "Consolidação › Conciliação › Intervenções › Plano de intervenções",
    versoes: ["0.3.337"],
  },
  {
    id: "consolidacao-grupos-em-cartoes",
    data: "2026-11-27",
    tipo: "melhoria",
    titulo: "Grupos de empresas e Por empresa em cartões",
    texto:
      "As telas Grupos de empresas e Por empresa não abrem mais vazias: cada grupo (ou consolidação salva) é um cartão com a " +
      "situação do registro (sem registro, aguardando validação, validando, validada), as empresas, os documentos usados e " +
      "avisos (empresa sem AEP ou DRPS/QPS, documento com mais de 2 anos, empresa fora do acesso), com busca, filtro e " +
      "ações (abrir, Conciliação, editar). O grupo aberto fica no endereço, para voltar ou mandar o link, e o último aberto " +
      "vira o atalho \"Continuar onde parou\".",
    onde: "Consolidação › Grupos de empresas e Por empresa",
    versoes: ["0.3.336"],
  },
  {
    id: "consolidacao-dashboard",
    data: "2026-11-27",
    tipo: "novidade",
    titulo: "Dashboard da Consolidação",
    texto:
      "A Consolidação ganhou um Dashboard, que passa a ser a tela de entrada do módulo: a situação da consolidação das " +
      "empresas e dos grupos (sem consolidação, pendente e concluída), o andamento até a venda, os riscos e as intervenções " +
      "(fatores mais confirmados, intervenções e modalidades mais indicadas, riscos ainda sem intervenção), as vendas e o " +
      "tempo da equipe. Clicar num número mostra a lista, com o link para abrir cada uma.",
    onde: "Consolidação › Dashboard",
    versoes: ["0.3.335"],
  },
  {
    id: "intervencoes-motivo-so-leitura",
    data: "2026-11-27",
    tipo: "melhoria",
    titulo: "Intervenções da conciliação: a tela diz por que não dá para inserir",
    texto:
      "Na etapa Intervenções da conciliação (por empresa e por grupo), quando não dá para inserir ou alterar, um aviso diz o " +
      "motivo: o tempo não está rodando (Iniciar/Retomar no relógio), já foi liberado ao Comercial (reabra a liberação) ou o " +
      "perfil não pode alterar. Antes aparecia só \"Nenhuma intervenção indicada\", sem o campo de inserir.",
    onde: "Consolidação › Conciliação › Intervenções",
    versoes: ["0.3.334"],
  },
  {
    id: "trazer-riscos-laudo-sempre-atual",
    data: "2026-11-27",
    tipo: "correcao",
    titulo: "Trazer riscos da AEP/AET: o risco recém-incluído na AEP já aparece",
    texto:
      "A janela Trazer riscos da AEP/AET passa a ler a AEP/AET de novo toda vez que é aberta. Antes, quem ajustava a AEP e " +
      "voltava à inspeção em poucos minutos via a lista antiga, sem o risco novo para trazer.",
    onde: "Inspeções › Riscos › Trazer riscos da AEP/AET",
    versoes: ["0.3.333"],
  },
  {
    id: "relatorio-laudo-trivial-baixo-fora-pgr",
    data: "2026-11-27",
    tipo: "melhoria",
    titulo: "Relatório: risco da AEP/AET Trivial ou Baixo avisa que não entra no PGR",
    texto:
      "No relatório da inspeção, o risco trazido da AEP/AET com nível Trivial ou Baixo mostra o aviso \"Não entra no PGR\" " +
      "no cartão do risco, ao lado do quadro de avaliação.",
    onde: "Inspeções › Relatório",
    versoes: ["0.3.332"],
  },
  {
    id: "trazer-riscos-laudo-setor-automatico",
    data: "2026-11-27",
    tipo: "melhoria",
    titulo: "Trazer riscos da AEP/AET: o setor já vem casado",
    texto:
      "Ao trazer os riscos da AEP/AET para a inspeção, um quadro no topo mostra cada setor do laudo e para onde ele vai: " +
      "nome igual a um setor da inspeção vai direto, nome parecido vem sugerido para conferir e, quando a inspeção não tem " +
      "o setor, a sugestão é criá-lo com o nome do laudo (com a descrição do cadastro da empresa, se ela já tem esse setor " +
      "em outra inspeção). Escolhe-se uma vez por setor, não risco por risco.",
    onde: "Inspeções › Riscos › Trazer riscos da AEP/AET",
    versoes: ["0.3.331"],
  },
  {
    id: "catalogo-busca-metodo-por-intervencao",
    data: "2026-11-27",
    tipo: "melhoria",
    titulo: "Catálogo de intervenções: busca, filtros e o método de cada intervenção",
    texto:
      "O catálogo de intervenções ganhou busca pelo nome e filtros por modalidade, responsável e situação (ativas ou " +
      "inativas). E cada intervenção pode ter o seu próprio texto de método — forma de realização, duração, avaliação e " +
      "certificado, por modalidade — no botão Método da linha. Em branco vale o texto da modalidade. A Conciliação e o " +
      "vendedor passam a ver o texto da intervenção, e cada empresa ainda pode ajustar o seu na Conciliação.",
    onde: "Consolidação › Intervenções",
    versoes: ["0.3.330"],
  },
  {
    id: "comercial-intervencoes-por-setor-ou-risco",
    data: "2026-11-27",
    tipo: "melhoria",
    titulo: "Listas em cartões; no Comercial, intervenções por setor ou por risco",
    texto:
      "Na tela de Oportunidades, a tabela de intervenções psicossociais ganhou o botão Por setor | Por risco, como na " +
      "Conciliação. Por setor, cada setor tem um título com as intervenções dele e o risco ao lado; por risco, cada risco " +
      "tem um título com os setores em que aparece e o setor ao lado. Cada intervenção é um cartão, com o método no rodapé, " +
      "e os serviços indicados (AET, DRPS, NR-12, treinamentos) também aparecem em cartões. E as listas do sistema (Inspeções, " +
      "Ações, Certificados, Dashboards, Relatórios, Validades, Vendas, AET, Psicossocial, Usuários e outras) passam a mostrar " +
      "cada linha como um cartão com sombra, com espaço entre elas.",
    onde: "Comercial › Oportunidades",
    versoes: ["0.3.329"],
  },
  {
    id: "comercial-metodo-e-plano-de-intervencoes",
    data: "2026-11-26",
    tipo: "novidade",
    titulo: "Comercial: método de cada intervenção e Plano de intervenções",
    texto:
      "Na tela de Oportunidades, cada intervenção psicossocial traz embaixo, numa faixa, a forma de realização, a avaliação de " +
      "aprendizado, a duração e o certificado, como a equipe descreveu na Conciliação. E abaixo da tabela vem o Plano de " +
      "intervenções: o planejamento, o mês de cada intervenção e o cronograma. Assim o vendedor tem tudo para montar a proposta.",
    onde: "Comercial › Oportunidades",
    versoes: ["0.3.328"],
  },
  {
    id: "conciliacao-plano-colunas-setor-risco",
    data: "2026-11-26",
    tipo: "melhoria",
    titulo: "Plano de intervenções com colunas de setor e risco",
    texto:
      "No Planejamento das ações, a tabela passa a ter colunas: Por setor, Setor | Risco | Intervenção | Método | Mês; Por " +
      "risco, Risco | Setores | Intervenção | Método | Mês. O setor (ou o risco) aparece na primeira linha do grupo, e a " +
      "coluna que se chamava Tema agora é Intervenção, o mesmo nome da tabela de cima.",
    onde: "Consolidação › Conciliação DRPS/QPS × AEP",
    versoes: ["0.3.327"],
  },
  {
    id: "conciliacao-intervencoes-titulos-no-bloco-sem-prazo",
    data: "2026-11-26",
    tipo: "melhoria",
    titulo: "Intervenções: títulos em cima dos campos, sem prazo, e Por setor | Por risco no plano",
    texto:
      "Na etapa Intervenções, os títulos Intervenção, Modalidade e Responsável ficam em cima de cada campo, junto do " +
      "bloco do risco, e a coluna Prazo saiu (o tempo agora é do Plano de intervenções). O Plano de intervenções ganhou " +
      "o próprio botão Por setor | Por risco, que troca a visão da tabela junto.",
    onde: "Consolidação › Conciliação DRPS/QPS × AEP",
    versoes: ["0.3.326"],
  },
  {
    id: "conciliacao-intervencoes-por-setor-titulo-fixo",
    data: "2026-11-26",
    tipo: "melhoria",
    titulo: "Intervenções: Por setor agrupa pelo setor, plano na mesma visão e título fixo",
    texto:
      "Na etapa Intervenções, a visão Por setor agora mostra um título para cada setor e, embaixo, os riscos dele com as " +
      "intervenções; a Por risco mostra cada risco com todos os setores em que aparece. O Planejamento das ações segue a " +
      "visão escolhida (temas agrupados por setor ou por risco, e o cronograma diz onde cada tema entra). E o título da " +
      "tabela (texto, Por setor | Por risco e as colunas) fica fixo enquanto a tabela rola por dentro, com barra lateral.",
    onde: "Consolidação › Conciliação DRPS/QPS × AEP",
    versoes: ["0.3.325"],
  },
  {
    id: "conciliacao-intervencao-com-metodo-na-tabela",
    data: "2026-11-26",
    tipo: "melhoria",
    titulo: "Intervenções: cada uma com a descrição do método logo embaixo",
    texto:
      "Na etapa Intervenções, cada risco vira um bloco: em cima o risco e o setor (ou os setores), e embaixo cada intervenção " +
      "com a modalidade e o responsável, seguida das linhas Forma de realização, Avaliação de aprendizado, Duração e " +
      "Certificado. O texto vem do catálogo da modalidade e pode ser ajustado ali mesmo, só para aquela intervenção. Vale " +
      "nas visões Por setor e Por risco. O Plano de intervenções fica só com o planejamento das ações (os itens que " +
      "repetiam a tabela saíram).",
    onde: "Consolidação › Conciliação DRPS/QPS × AEP",
    versoes: ["0.3.324"],
  },
  {
    id: "subtarefa-varias-responsaveis",
    data: "2026-11-26",
    tipo: "melhoria",
    titulo: "Automação cria subtarefa com várias responsáveis; status da subtarefa na lista",
    texto:
      "Nas automações que criam subtarefas (do modelo ou a partir dos Produtos), o campo de responsável virou uma lista: dá " +
      "para pôr quantas pessoas forem necessárias, e todas ficam responsáveis pela subtarefa e recebem o aviso. As regras " +
      "antigas, com uma pessoa só, continuam iguais. E na lista de subtarefas do cartão dá para escolher o status da " +
      "subtarefa direto na linha (também nas que vieram do Runrun), sem mover o cartão.",
    onde: "Gestão › Automações e Gestão › Cartão › Subtarefas",
    versoes: ["0.3.323"],
  },
  {
    id: "conciliacao-intervencoes-por-risco-metodo-por-intervencao",
    data: "2026-11-26",
    tipo: "melhoria",
    titulo: "Intervenções por risco mais legíveis e descrição do método em cada intervenção",
    texto:
      "Na visão Por risco, o risco e os seus setores ficam numa linha própria, em cima, e as intervenções (com modalidade, " +
      "responsável e prazo) vêm embaixo, com a largura toda. No Plano de intervenções, a descrição dos métodos (forma, " +
      "duração, avaliação e certificado) aparece embaixo de cada intervenção, e o ajuste feito numa intervenção vale só para ela.",
    onde: "Consolidação › Conciliação DRPS/QPS × AEP",
    versoes: ["0.3.322"],
  },
  {
    id: "conciliacao-plano-intervencoes",
    data: "2026-11-26",
    tipo: "novidade",
    titulo: "Intervenções da conciliação: riscos convergentes, visão por risco e plano de intervenções",
    texto:
      "A etapa Intervenções passa a mostrar também os riscos em que o questionário e a AEP concordam (convergentes), que antes " +
      "ficavam de fora. Dá para ver por setor ou por risco — por risco, a intervenção escolhida vale para todos os setores com " +
      "aquele risco. E abaixo da tabela vem o Plano de intervenções: setores, riscos, temas, método por tema, a descrição de " +
      "cada método (com texto padrão no catálogo, ajustável na empresa) e o planejamento (um tema por mês, ou EAD o período " +
      "todo com ações online e presenciais todo mês), com o cronograma.",
    onde: "Consolidação › Conciliação DRPS/QPS × AEP",
    versoes: ["0.3.321"],
  },
  {
    id: "subtarefa-como-cartao",
    data: "2026-11-26",
    tipo: "melhoria",
    titulo: "Quem vê só as próprias tarefas vê a sua subtarefa como cartão",
    texto:
      "Quem tem o acesso \"só as próprias\" e está num cartão apenas por ser responsável de uma subtarefa passa a ver, no " +
      "quadro, um cartão para cada subtarefa sua no lugar do cartão principal. Todo cartão de subtarefa mostra agora o nome " +
      "da tarefa principal em destaque e o da subtarefa embaixo. E o responsável de uma subtarefa passa a seguir o cartão.",
    onde: "Gestão › Quadro",
    versoes: ["0.3.320"],
  },
  {
    id: "automacao-subtarefas-produtos",
    data: "2026-11-23",
    tipo: "novidade",
    titulo: "Automações: ações nas subtarefas e Produtos que viram subtarefas",
    texto:
      "O \"Então\" das automações tem agora dois tópicos: Tarefa (todas as ações juntas) e Subtarefas (as mesmas ações, " +
      "rodando em cada subtarefa do cartão — o \"só se…\" é testado em cada uma, ex.: o nome da subtarefa contém PGR). " +
      "E a ação nova \"Criar subtarefas a partir dos Produtos\" cria, para cada produto marcado, as subtarefas do modelo dele " +
      "(ou uma com o nome do produto, quando não há modelo), sem repetir, " +
      "com o responsável do \"Funcionários por produto\". Há duas receitas prontas: Produtos viram subtarefas (cartão novo " +
      "e ao marcar Produtos).",
    onde: "Gestão › Automações",
    versoes: ["0.3.319"],
  },
  {
    id: "roteamento-unidade-produtos",
    data: "2026-11-23",
    tipo: "correcao",
    titulo: "Encaminhamento para a unidade: vai para a lista certa e não perde os Produtos",
    texto:
      "O cartão concluído no Comercial agora vai sempre para a lista da unidade (ex.: Friburgo › Empresas Novas), " +
      "nunca para a Agenda da unidade. Mudar o status na janela da tarefa leva junto os Produtos e a Região escolhidos " +
      "e ainda não salvos. Se nenhum encaminhamento for rodar (Produtos vazio ou sem Região), o sistema avisa antes. " +
      "O \"Adicionar tarefa\" do Comercial pede também os Produtos.",
    onde: "Gestão › Comercial",
    versoes: ["0.3.318"],
  },
  {
    id: "automacao-excluir",
    data: "2026-11-23",
    tipo: "melhoria",
    titulo: "Automações: botão Excluir à vista, com confirmação",
    texto:
      "Na janela de Automações, cada regra tem agora o botão Excluir ao lado de Duplicar (antes era só uma lixeirinha " +
      "dentro do Editar). Ele sempre pede confirmação e avisa que não dá para desfazer — para só parar uma regra, basta " +
      "desmarcar Ativa.",
    onde: "Gestão › Automações",
    versoes: ["0.3.317"],
  },
  {
    id: "relatorio-sumario-margem",
    data: "2026-11-19",
    tipo: "correcao",
    titulo: "Relatório: Sumário e capítulos antes do corpo com margem",
    texto:
      "No relatório da inspeção, o Sumário, a Identificação da Empresa e os capítulos de texto padrão que vêm logo " +
      "depois da capa ficavam colados na borda da folha. Agora têm a mesma margem do resto do relatório (a impressão " +
      "não muda).",
    onde: "Inspeção › Relatório",
    versoes: ["0.3.316"],
  },
  {
    id: "inspecao-tempo-campo-etapa2",
    data: "2026-11-19",
    tipo: "novidade",
    titulo: "Tempo de campo: sem sinal, no relatório, no Dashboard e correção",
    texto:
      "Sem internet, o Iniciar e o Pausar do tempo de campo ficam guardados no aparelho com o horário certo e vão " +
      "sozinhos quando a conexão voltar. O tempo de campo aparece também no relatório da inspeção e no Dashboard › " +
      "Tempo nos documentos (por técnico: no mês, 12 meses, deslocamento). A supervisão corrige uma sessão errada, " +
      "com justificativa — a sessão fica marcada como corrigida.",
    onde: "Inspeção, relatório e Dashboard",
    versoes: ["0.3.315"],
  },
  {
    id: "inspecao-tempo-campo",
    data: "2026-11-19",
    tipo: "novidade",
    titulo: "Inspeção: contador do tempo de campo",
    texto:
      "No topo da inspeção, o técnico de campo tem o mesmo painel de tempo do relatório: Iniciar, Pausar (com motivo) " +
      "e Retomar, com a janelinha no canto da tela. Sem o play ligado, não dá para incluir, editar nem excluir — " +
      "aparece o aviso para dar o play. Pausa sozinho com 30 minutos sem atividade; deslocamento e aguardando " +
      "cliente contam à parte. A supervisão vê o tempo de todos, por pessoa.",
    onde: "Inspeção › cabeçalho",
    versoes: ["0.3.314"],
  },
  {
    id: "tabelas-grade-pontilhada",
    data: "2026-11-19",
    tipo: "melhoria",
    titulo: "Tabelas com grade pontilhada e colunas centralizadas",
    texto:
      "As tabelas de lista do sistema (Minhas inspeções, Dashboard, Relatórios, Certificados, Plano de Ação, aba " +
      "Riscos, AET, DRPS, QPS, Usuários, Comercial, Vendas e outras) ganharam a grade pontilhada e os títulos " +
      "centralizados da lista de Inspeções. Plano de Ação, Relatórios e Certificados passam a usar a largura toda.",
    onde: "Várias telas",
    versoes: ["0.3.313"],
  },
  {
    id: "inspecoes-grade-centralizada",
    data: "2026-11-19",
    tipo: "melhoria",
    titulo: "Inspeções: lista mais larga, com grade e colunas centralizadas",
    texto:
      "A lista de Inspeções usa a largura toda da tela, ganhou linhas de grade pontilhadas entre as células, e cada " +
      "título fica centralizado com as informações da coluna, para ler a linha inteira com mais facilidade.",
    onde: "Inspeções › lista",
    versoes: ["0.3.312"],
  },
  {
    id: "certificados-pessoas-foto",
    data: "2026-11-19",
    tipo: "melhoria",
    titulo: "Certificados: foto de quem emitiu",
    texto:
      "Na lista de Certificados, a coluna Emitido por e o quadro Por emissor mostram a foto ou as iniciais da pessoa " +
      "antes do nome, como no resto do sistema.",
    onde: "Certificados",
    versoes: ["0.3.311"],
  },
  {
    id: "comercial-pessoas-foto",
    data: "2026-11-19",
    tipo: "melhoria",
    titulo: "Comercial e Vendas: foto de quem fez, liberou e vendeu",
    texto:
      "Nos cartões das Oportunidades comerciais, quem realizou, enviou, liberou e vendeu aparece com a foto ou as " +
      "iniciais antes do nome. Na lista de Vendas, a coluna Vendido por também.",
    onde: "Comercial › Oportunidades e Consolidação › Vendas",
    versoes: ["0.3.310"],
  },
  {
    id: "caixinha-pessoas-no-lugar",
    data: "2026-11-19",
    tipo: "correcao",
    titulo: "Caixinha das pessoas abre junto dos círculos",
    texto:
      "Na lista de Inspeções e no Dashboard, a caixinha que abre ao clicar nos círculos das pessoas podia aparecer " +
      "longe da linha. Agora ela abre logo abaixo dos círculos, ou logo acima quando não há espaço embaixo.",
    onde: "Inspeções e Dashboard",
    versoes: ["0.3.309"],
  },
  {
    id: "inspecao-riscos-da-aep-aet",
    data: "2026-11-19",
    tipo: "novidade",
    titulo: "Riscos da AEP e da AET na aba Riscos",
    texto:
      "Na aba Riscos da inspeção, o botão Trazer riscos da AEP/AET mostra, por setor, os riscos do laudo e os fatores " +
      "organizacionais com o nível AIHA. Você marca o que quer e eles entram como os demais riscos, com o selo AEP ou " +
      "AET. Trazer de novo não duplica: atualiza o que mudou no laudo.",
    onde: "Inspeção › Riscos",
    versoes: ["0.3.308"],
  },
  {
    id: "inspecao-aep-aet-da-empresa",
    data: "2026-11-19",
    tipo: "melhoria",
    titulo: "Inspeção: AEP e AET feitas à parte aparecem nas abas",
    texto:
      "Quando a inspeção ainda não tem AEP ou AET, as abas mostram as que a empresa já tem: sem inspeção, em outra " +
      "inspeção ou em outro cadastro com o mesmo CNPJ. Dá para consultar o laudo ou trazê-lo para a inspeção, sem " +
      "mudar o conteúdo.",
    onde: "Inspeção › abas AEP e AET",
    versoes: ["0.3.307"],
  },
  {
    id: "sinalizacao-pessoas-foto",
    data: "2026-11-19",
    tipo: "melhoria",
    titulo: "Sinalização psicossocial: foto de quem fez e de quem enviou",
    texto:
      "Nos cartões das empresas e no detalhe da AEP, Realizada por e Enviada por mostram a foto ou as iniciais da " +
      "pessoa antes do nome, como na Gestão e nas Inspeções.",
    onde: "Sinalização psicossocial e AEP psicossocial",
    versoes: ["0.3.306"],
  },
  {
    id: "dashboard-pessoas-circulos",
    data: "2026-11-19",
    tipo: "melhoria",
    titulo: "Dashboard: pessoas em círculos",
    texto:
      "Na Atividade recente, os técnicos de campo e quem está no documento aparecem em círculos com foto ou iniciais, " +
      "como na lista de Inspeções. Passe o mouse para ver o nome ou clique para ver a lista. Em Situação por " +
      "colaborador, a foto aparece antes do nome.",
    onde: "Dashboard",
    versoes: ["0.3.305"],
  },
  {
    id: "inspecoes-pessoas-circulos",
    data: "2026-11-19",
    tipo: "melhoria",
    titulo: "Inspeções: responsável e associados em círculos",
    texto:
      "Na lista de Inspeções, as colunas Responsável e Associados mostram as pessoas em círculos com foto ou iniciais, " +
      "como na Gestão. Passe o mouse para ver o nome. Clicando, abre a lista; o supervisor troca o responsável e " +
      "associa ou tira pessoas ali mesmo, sem abrir janela.",
    onde: "Inspeções › lista",
    versoes: ["0.3.304"],
  },
  {
    id: "gestao-minhas-segue-janela",
    data: "2026-11-18",
    tipo: "correcao",
    titulo: "Minhas: quem saiu da subtarefa não vê mais a tarefa",
    texto:
      "O filtro Minhas deixava de fora quem tinha saído da subtarefa só pela janela dela: a tarefa continuava aparecendo. " +
      "Agora vale quem está na subtarefa de verdade. O Minhas continua mostrando também as tarefas que você criou e as que segue.",
    onde: "Gestão › lista › Minhas",
    versoes: ["0.3.303"],
  },
  {
    id: "gestao-subtarefa-sem-responsavel",
    data: "2026-11-18",
    tipo: "correcao",
    titulo: "Subtarefas: quem foi retirado não aparece mais nos Alocados",
    texto:
      "Quando a última pessoa era tirada da subtarefa, a coluna Alocados voltava a mostrar o responsável antigo. Agora a " +
      "subtarefa sem ninguém aparece sem ninguém, igual à janela dela.",
    onde: "Gestão › tarefa › Subtarefas",
    versoes: ["0.3.302"],
  },
  {
    id: "gestao-alocados-estilo-runrun",
    data: "2026-11-18",
    tipo: "melhoria",
    titulo: "Subtarefas: Alocados no jeito do Runrun",
    texto:
      "A coluna Alocados das subtarefas mostra só as fotos das pessoas, com o nome ao passar o mouse. Clicando, abre a lista " +
      "\"Alocados\", com o × para tirar alguém e o botão Adicionar.",
    onde: "Gestão › tarefa › Subtarefas",
    versoes: ["0.3.301"],
  },
  {
    id: "gestao-janela-tarefa-ampla-alocados",
    data: "2026-11-18",
    tipo: "melhoria",
    titulo: "Tarefa: janela mais larga e Alocados antes da Prioridade",
    texto:
      "A janela da tarefa ficou mais larga e um pouco mais alta, e na aba Subtarefas a coluna Alocados veio para logo " +
      "depois do Título, antes da Prioridade.",
    onde: "Gestão › tarefa",
    versoes: ["0.3.300"],
  },
  {
    id: "gestao-automacao-duplicar",
    data: "2026-11-18",
    tipo: "melhoria",
    titulo: "Automações: botão Duplicar",
    texto:
      "Cada automação tem agora o botão Duplicar, ao lado do Editar: escolha esta lista ou outra, e a cópia é criada com o " +
      "mesmo gatilho, condição e ações, desligada, para você revisar e ativar.",
    onde: "Gestão › Configurar › Automações",
    impacto: "Em outra lista, confira status, campos e etiquetas antes de ativar a cópia: podem ter outros nomes lá.",
    versoes: ["0.3.299"],
  },
  {
    id: "gestao-recorrencia-passa-adiante",
    data: "2026-11-18",
    tipo: "correcao",
    titulo: "Recorrência: desmarcar agora para a repetição",
    texto:
      "A recorrência passou a ficar sempre na tarefa mais recente da série: cada tarefa nova criada pela repetição leva a " +
      "regra junto. Para parar, escolha \"Não repete\" na tarefa mais recente. Antes, a regra ficava escondida na primeira " +
      "tarefa, e desmarcar numa cópia não adiantava.",
    onde: "Gestão › tarefa › Recorrência",
    impacto: "As séries que já existiam foram ajustadas: a regra foi para a tarefa mais nova de cada uma.",
    versoes: ["0.3.298"],
  },
  {
    id: "grupo-escolher-empresas-documentos",
    data: "2026-11-17",
    tipo: "melhoria",
    titulo: "Grupos de empresas: escolha quais empresas entram",
    texto:
      "Na aba Fontes da Consolidação de Grupo, cada empresa tem uma caixa de marcar: desmarcada, ela sai da consolidação, do " +
      "relatório e da Conciliação por grupo. A escolha dos documentos agora fica gravada no grupo, e a Conciliação por grupo " +
      "usa exatamente o que foi escolhido. \"Voltar ao padrão\" volta a usar todas as empresas e o documento mais recente de cada tipo.",
    onde: "Consolidação › Grupos de empresas › Fontes e Conciliação por grupo",
    impacto: "A empresa que ficou fora não é coberta pela liberação do grupo no Comercial (vale a foto do fechamento da conciliação).",
    versoes: ["0.3.297"],
  },
  {
    id: "gestao-alocados-janela-vale",
    data: "2026-11-17",
    tipo: "correcao",
    titulo: "Subtarefas: quem sai da subtarefa sai da coluna Alocados",
    texto:
      "Tirar uma pessoa na janela da subtarefa agora a tira também da coluna Alocados da tarefa, inclusive nas subtarefas " +
      "vindas do Runrun. A coluna Alocados ganhou o × para tirar e o + Adicionar também nessas subtarefas.",
    onde: "Gestão › tarefa › Subtarefas",
    versoes: ["0.3.296"],
  },
  {
    id: "gestao-texto-grande-colado-vira-arquivo",
    data: "2026-11-17",
    tipo: "melhoria",
    titulo: "Comentários: texto grande colado vira arquivo .txt",
    texto:
      "Ao colar no comentário um texto com mais de 2.000 caracteres ou 30 linhas, ele vira um arquivo .txt que vai junto " +
      "com o comentário, como no Discord. Na conversa aparece um cartão com as primeiras linhas; Abrir mostra o texto inteiro " +
      "para copiar ou baixar. Se preferir, \"Colar como texto normal\" desfaz.",
    onde: "Gestão › tarefa › Comentários",
    impacto: "@menção e o Resumir com IA leem só o texto do comentário, não o arquivo.",
    versoes: ["0.3.295"],
  },
  {
    id: "gestao-automacao-condicao-salva-sozinha",
    data: "2026-11-17",
    tipo: "correcao",
    titulo: "Automações: a condição do \"Se\" não se perde mais",
    texto:
      "A condição \"Só rodar se…\" agora é salva automaticamente, como o resto da automação — não precisa mais clicar em " +
      "\"Aplicar condição\". Cada automação tem o botão Editar à vista, e a janela ganhou o botão Concluir.",
    onde: "Gestão › Configurar › Automações",
    impacto: "Cláusula sem valor fica marcada em amarelo e só vale depois de preenchida.",
    versoes: ["0.3.294"],
  },
  {
    id: "gestao-colaboradores-pelo-supervisor",
    data: "2026-11-17",
    tipo: "melhoria",
    titulo: "Gestão: Colaboradores mostra só as equipes do supervisor",
    texto:
      "Em Colaboradores, cada supervisor vê só os colaboradores das equipes em que é supervisor, cadastradas em Membros e " +
      "acessos › Equipes. Ver todos fica para o dono da Gestão e para quem tem perfil Admin.",
    onde: "Gestão › Colaboradores",
    impacto: "Quem não é supervisor de nenhuma equipe (nem Admin) deixa de ver o item Colaboradores no menu.",
    versoes: ["0.3.293"],
  },
  {
    id: "gestao-responsavel-da-equipe-da-lista",
    data: "2026-11-17",
    tipo: "melhoria",
    titulo: "Gestão: o Responsável vem só da equipe da lista",
    texto:
      "Na janela da tarefa, o campo Responsável, o Alocado e o responsável das subtarefas mostram só as pessoas da equipe " +
      "da lista (quem foi colocado nela em Membros e acessos, direto ou por equipe), em vez de todos os usuários. Quem já " +
      "estava escolhido continua aparecendo, e você sempre pode se atribuir.",
    onde: "Gestão › janela da tarefa",
    impacto:
      "Lista sem equipe cadastrada em Membros e acessos continua mostrando todos. Para limitar, cadastre a equipe da lista.",
    versoes: ["0.3.292"],
  },
  {
    id: "gestao-regiao-obrigatoria-filtro-subtarefas",
    data: "2026-11-17",
    tipo: "melhoria",
    titulo: "Gestão: Região obrigatória e filtro nas subtarefas",
    texto:
      "Toda tarefa agora precisa de Região: na janela da tarefa o campo fica sempre à vista, marcado com asterisco, e o " +
      "Salvar/Criar avisa se faltar; no \"+ Adicionar tarefa\" do pé da coluna há um seletor de Região, que lembra a última " +
      "escolhida. Na aba Subtarefas, ao lado do Buscar, entrou o filtro por Situação (abertas, concluídas, atrasadas), " +
      "Status e Alocado, que vale junto com a busca.",
    onde: "Gestão › janela da tarefa e quadro",
    impacto:
      "Tarefa antiga sem Região pede a Região ao ser salva pela janela. Arrastar o cartão, automações e a sincronização " +
      "do Runrun não mudam. Subtarefa não tem Região.",
    versoes: ["0.3.291"],
  },
  {
    id: "conciliacao-grupo-comercial",
    data: "2026-11-16",
    tipo: "novidade",
    titulo: "Conciliação por grupo: Intervenções e Liberar para o Comercial",
    texto:
      "A Conciliação por grupo ganha as etapas Intervenções e Liberar para o Comercial, com o tempo (Iniciar), como na " +
      "conciliação por empresa. As intervenções são indicadas uma vez por risco do grupo e o parecer é um só. Ao liberar, " +
      "o vendedor vê cada empresa do grupo em Oportunidades, com as intervenções dos setores dela e a marca \"Liberada " +
      "pelo grupo\"; a venda continua por empresa. Se a empresa tinha liberação própria, a do grupo passa a valer no " +
      "Comercial (a dela fica no histórico).",
    onde: "Consolidação › Conciliação por grupo › um grupo",
    impacto: "Dar parecer, fechar e indicar intervenções no grupo agora pede Iniciar, como na tela da empresa.",
    versoes: ["0.3.290"],
  },
  {
    id: "gestao-lista-sem-laco-ao-carregar",
    data: "2026-11-16",
    tipo: "correcao",
    titulo: "Gestão: a lista não fica mais recalculando sem parar ao carregar",
    texto:
      "Enquanto os cartões de uma lista ainda não tinham chegado (e no Meu Espaço), a tela se atualizava em laço até o " +
      "navegador interromper. Não aparecia para quem usa, mas gastava processamento e podia deixar a abertura mais lenta.",
    onde: "Gestão",
    versoes: ["0.3.289"],
  },
  {
    id: "gestao-salvar-nao-fecha",
    data: "2026-11-16",
    tipo: "melhoria",
    titulo: "Salvar não fecha mais a janela da tarefa",
    texto:
      "Clicar em Salvar grava e deixa a janela aberta; ela fecha só pelo X ou pelo Esc. Na Nova tarefa, depois de " +
      "salvar, a janela passa a ser a da tarefa criada, com Comentários e Anexos.",
    onde: "Gestão › cartão",
    versoes: ["0.3.288"],
  },
  {
    id: "gestao-subtarefas-arrastar-buscar",
    data: "2026-11-16",
    tipo: "melhoria",
    titulo: "Subtarefas: arrastar para mudar a ordem, busca e cabeçalho fixo",
    texto:
      "Na aba Subtarefas, a ordem muda arrastando a alça (ou com as setas do teclado), há uma busca no topo, a " +
      "lixeira fica no fim da linha, o cabeçalho da tabela fica fixo e a barra de rolagem fica sempre à vista.",
    onde: "Gestão › cartão › Subtarefas",
    versoes: ["0.3.288"],
  },
  {
    id: "gestao-filtro-pessoa",
    data: "2026-11-16",
    tipo: "melhoria",
    titulo: "Filtro Pessoa no lugar de Responsável, Seguidor e Criada por",
    texto:
      "Nos filtros das listas, Responsável, Seguidor e Criada por viraram um filtro só, Pessoa: escolha as pessoas e " +
      "em que papel (responsável, seguidor ou quem criou) elas devem aparecer no cartão.",
    onde: "Gestão › qualquer lista › Filtros",
    versoes: ["0.3.288"],
  },
  {
    id: "gestao-comentario-mencao-imagens",
    data: "2026-11-16",
    tipo: "melhoria",
    titulo: "Comentários e imagens: Shift+Enter, @ só de quem é da lista e miniaturas",
    texto:
      "No comentário, Enter envia e Shift+Enter desce uma linha. O @ sugere só quem é da lista e do cartão. As imagens " +
      "da descrição aparecem em miniatura, e na imagem aberta as setas do teclado passam para a próxima.",
    onde: "Gestão › cartão",
    versoes: ["0.3.288"],
  },
  {
    id: "gestao-comentarios-conversa-e-mencao",
    data: "2026-11-12",
    tipo: "novidade",
    titulo: "Comentários em forma de conversa e @ para marcar pessoas",
    texto:
      "Os comentários do cartão viram uma conversa, como no Runrun: os seus à direita, os dos outros à " +
      "esquerda, o balão do robô com a criação do cartão e a caixa \"Digite uma mensagem…\" presa no rodapé, com " +
      "emoji, @, atribuir e imagem. Ao digitar @ aparece a lista de pessoas; quem foi marcado recebe o aviso " +
      "\"Fulano mencionou você em …\". \"@Primeiro\" só marca se o primeiro nome for único, e o @ de um e-mail não " +
      "conta.",
    onde: "Gestão › cartão › Comentários",
    versoes: ["0.3.287"],
  },
  {
    id: "gestao-imagem-dentro-da-descricao",
    data: "2026-11-12",
    tipo: "melhoria",
    titulo: "A imagem do cartão fica dentro da descrição",
    texto:
      "Colar (Ctrl+V), \"Inserir imagem\" e \"Colar imagem copiada\" põem a imagem dentro da descrição, onde está o " +
      "cursor; ela sobe ao Salvar. As imagens que estavam embaixo da descrição entram no fim do texto. Tirar " +
      "uma imagem do texto faz o Salvar perguntar se ela deve ser excluída. Na subtarefa, \"Do cartão original\" " +
      "mostra também as imagens do cartão principal. A IA recebe \"[imagem]\" no lugar.",
    onde: "Gestão › cartão › Descrição",
    versoes: ["0.3.287"],
  },
  {
    id: "gestao-calendario-da-lista",
    data: "2026-11-12",
    tipo: "melhoria",
    titulo: "Calendário: cada lista mostra só os cartões dela",
    texto:
      "O calendário de uma lista mostra só os cartões daquela lista (as outras listas de cada pessoa ficam na " +
      "página Agenda). No calendário de uma pessoa ou equipe entram os cartões desta lista em que ela é " +
      "responsável, segue ou criou, e o filtro de status volta a valer.",
    onde: "Gestão › qualquer lista › Calendário",
    versoes: ["0.3.287"],
  },
  {
    id: "gestao-listas-ordem-alfabetica",
    data: "2026-11-12",
    tipo: "melhoria",
    titulo: "Listas em ordem alfabética no menu",
    texto:
      "No menu da Gestão, as listas de cada espaço e pasta aparecem em ordem alfabética.",
    onde: "Gestão › menu lateral",
    versoes: ["0.3.287"],
  },
  {
    id: "gestao-minhas-alocados-runrun",
    data: "2026-11-12",
    tipo: "correcao",
    titulo: "\"Minhas\" acha as subtarefas em que você está entre os alocados",
    texto:
      "O botão Minhas dava erro ao procurar as subtarefas em que você está entre os alocados (as que vieram do " +
      "Runrun). Agora elas aparecem.",
    onde: "Gestão › qualquer lista › Minhas",
    versoes: ["0.3.287"],
  },
  {
    id: "inspecao-riscos-quadro-abas-paginacao",
    data: "2026-11-12",
    tipo: "melhoria",
    titulo: "Inspeção: aba Riscos no Quadro por setor, abas e páginas no topo",
    texto:
      "A aba Riscos da inspeção mostra os riscos no Quadro, por setor, com as ações (Enviar para o Plano de " +
      "Ação, Adicionar risco) na barra do grupo. A barra de rolagem das abas fica no topo, e na lista de " +
      "inspeções a troca de página também.",
    onde: "Inspeções › lista e abrir uma inspeção",
    versoes: ["0.3.287"],
  },
  {
    id: "relatorio-inspecao-forma-agente",
    data: "2026-11-12",
    tipo: "correcao",
    titulo: "Relatório da inspeção: \"Forma do agente\" não sai mais como Poeira",
    texto:
      "Nos riscos Químicos do relatório, a \"Forma do agente\" saía sempre \"Poeira\", um texto fixo herdado do " +
      "modelo. Agora sai em branco, porque o risco não tem esse campo.",
    onde: "Inspeções › abrir uma inspeção › Relatório",
    versoes: ["0.3.287"],
  },
  {
    id: "conciliacao-grupo-igual-consolidacao",
    data: "2026-11-12",
    tipo: "melhoria",
    titulo: "Conciliação por grupo usa os setores padronizados do grupo",
    texto:
      "A Conciliação por grupo passa a seguir a Consolidação do mesmo grupo (Grupos de empresas): os setores " +
      "padronizados na aba Setores e os fatores deixados de fora valem também na conciliação. Assim o relatório do " +
      "grupo e o que vai para parecer e para o Comercial falam dos mesmos setores e fatores.",
    onde: "Consolidação › Conciliação por grupo",
    impacto: "O que você mudar na aba Setores ou nos fatores do grupo muda também a conciliação dele.",
    versoes: ["0.3.286"],
  },
  {
    id: "conciliacao-por-grupo",
    data: "2026-11-12",
    tipo: "novidade",
    titulo: "Conciliação DRPS/QPS × AEP por grupo de empresas",
    texto:
      "A conciliação agora pode ser feita com o grupo de empresas inteiro: entram a AEP e o DRPS/QPS mais recentes de " +
      "cada empresa do grupo, e a AEP de um CNPJ é comparada com o questionário de outro. Cada nível mostra de qual " +
      "empresa veio. Parecer, ligação de setores, fechamento, reabertura e PDF são do grupo; o parecer Confirmar ou AET " +
      "cria a ação no Plano de Ação de cada empresa que tem o setor.",
    onde: "Consolidação › Conciliação por grupo",
    impacto: "A conciliação por empresa continua igual. A etapa do Comercial no grupo vem numa próxima versão.",
    versoes: ["0.3.285"],
  },
  {
    id: "gestao-subtarefa-data-nao-derruba",
    data: "2026-11-12",
    tipo: "correcao",
    titulo: "Mudar a data da subtarefa na lista não derruba mais a tela",
    texto:
      "Na janela do cartão, trocar a data de uma subtarefa direto na lista fazia a tela inteira dar erro. Agora a data " +
      "muda e a coluna Alocados continua mostrando as pessoas.",
    onde: "Gestão › cartão › Subtarefas",
    versoes: ["0.3.284"],
  },
  {
    id: "gestao-minhas-criei-alocado-sigo",
    data: "2026-11-12",
    tipo: "correcao",
    titulo: "\"Minhas\" mostra o que você criou, onde está alocado e o que segue",
    texto:
      "O botão Minhas da lista passa a mostrar as tarefas que você criou, aquelas em que você é responsável ou está " +
      "alocado (inclusive numa subtarefa aberta) e as que você segue. Antes ele só olhava o responsável, e as " +
      "tarefas do Runrun em que você não era o primeiro alocado ficavam de fora.",
    onde: "Gestão › qualquer lista › botão Minhas",
    versoes: ["0.3.284"],
  },
  {
    id: "gestao-sem-sino",
    data: "2026-11-12",
    tipo: "melhoria",
    titulo: "Gestão: notificações só na sua foto",
    texto:
      "O sininho saiu da barra das listas e do Meu Espaço. As notificações continuam na sua foto, no canto de cima: " +
      "a bolinha vermelha mostra quantas não foram lidas e o item Notificações abre a Caixa de entrada.",
    onde: "Gestão › foto no canto superior direito › Notificações",
    impacto: "Só mudou o lugar; nenhuma notificação se perde.",
    versoes: ["0.3.284"],
  },
  {
    id: "gestao-imagens-no-cartao-e-comentarios",
    data: "2026-11-12",
    tipo: "novidade",
    titulo: "Gestão: cole e insira imagens nos cartões e nos comentários",
    texto:
      "Com o cartão aberto, aperte Ctrl+V com uma imagem copiada (um print, por exemplo) em qualquer lugar da janela: " +
      "ela aparece em miniatura logo abaixo da descrição. Também há os botões Inserir imagem e Colar imagem copiada. " +
      "Clique na miniatura para ampliar. Funciona na Nova tarefa e na subtarefa (as imagens vão junto ao criar). Nos " +
      "comentários, cole a imagem na caixa de escrever ou use o botão de imagem: ela aparece junto do comentário.",
    onde: "Gestão › cartão › Descrição e Comentários",
    impacto:
      "Colar texto num campo de texto continua colando texto. As imagens também ficam na aba Anexos (até 25 MB cada).",
    versoes: ["0.3.284"],
  },
  {
    id: "formularios-colar-imagem",
    data: "2026-11-12",
    tipo: "novidade",
    titulo: "Formulários aceitam imagens, inclusive coladas com Ctrl+V",
    texto:
      "Nos formulários da Gestão, os campos de anexo (Anexos, Foto do atestado, Foto do EPI, Anexar a CAT…) agora " +
      "recebem arquivos, como já acontecia na Ordem de Serviço. Em todos eles, inclusive na OS, dá para colar um print " +
      "ou uma imagem copiada com Ctrl+V, ou pelo botão Colar imagem copiada. A imagem aparece em miniatura antes " +
      "de enviar e vai para os anexos do cartão.",
    onde: "Formulários da Gestão (link do formulário e Cadastrar empresa)",
    impacto: "Esses campos deixam de ser texto: links ou observações vão nos outros campos do formulário.",
    versoes: ["0.3.284"],
  },
  {
    id: "gestao-subtarefa-alocar-na-lista",
    data: "2026-11-12",
    tipo: "melhoria",
    titulo: "Gestão: alocar e tirar pessoas da subtarefa direto na lista",
    texto:
      "Na lista de subtarefas, a coluna Alocados ganhou \"+ Adicionar\" para acrescentar outra pessoa sem abrir a " +
      "subtarefa, e um × em cada pessoa para tirar. Vale para as subtarefas criadas na Gestão; as que vêm do Runrun " +
      "continuam como estão.",
    onde: "Gestão › tarefa › Subtarefas › Alocados",
    impacto: "Mesma regra da janela da subtarefa: quem não tem nível Completo na lista só consegue se alocar (ou se tirar).",
    versoes: ["0.3.284"],
  },
  {
    id: "gestao-subtarefa-todos-alocados",
    data: "2026-11-12",
    tipo: "melhoria",
    titulo: "Gestão: subtarefa mostra todos os alocados, e as linhas ficaram mais altas",
    texto:
      "Na lista de subtarefas da tarefa, a coluna Alocados mostra todas as pessoas, cada uma com foto e nome — os " +
      "responsáveis escolhidos na janela da subtarefa, o da linha e os que vêm do Runrun, sem repetir. As linhas da " +
      "lista ficaram mais altas.",
    onde: "Gestão › tarefa › Subtarefas",
    impacto: "Só exibição.",
    versoes: ["0.3.284"],
  },
  {
    id: "gestao-automacoes-pagina-e-subtarefa",
    data: "2026-11-12",
    tipo: "novidade",
    titulo: "Gestão: automações explicadas, em ordem, e com gatilhos de subtarefa",
    texto:
      "A janela de Automações mostra cada regra recolhida, com número (a ordem em que roda), nome e um resumo em português; " +
      "ao abrir, os blocos aparecem como 1. Quando, 2. Se e 3. Então, e cada ação diz o que faz. As setas mudam a ordem. " +
      "No destino de \"criar tarefa em outro quadro\", a etapa aparece pelo nome (ex.: Empresas Novas de Guapimirim). " +
      "O \"Quando\" ganhou gatilhos de subtarefa: criada, concluída, reaberta, etapa muda, renomeada, responsável colocado ou " +
      "retirado, entrega desejada se aproximando ou vencida e início desejado chegando. A equipe de T.I ganhou a página " +
      "Automações, com todas as regras de todos os quadros, para consultar, editar e criar.",
    onde: "Gestão › lista › ⚡ Automações · Gestão › Automações (T.I)",
    impacto: "Nenhuma automação mudou de comportamento. A ordem só muda quando alguém usa as setas.",
    versoes: ["0.3.284"],
  },
  {
    id: "gestao-subtarefa-volta-ao-original",
    data: "2026-11-12",
    tipo: "melhoria",
    titulo: "Subtarefa: o nome da tarefa no topo leva ao cartão original",
    texto:
      "Na janela de uma subtarefa, o nome em \"Subtarefa de …\" agora é um link. Clique nele para ir ao cartão original: " +
      "se a subtarefa foi aberta de dentro da tarefa, a janela da subtarefa fecha e a tarefa aparece; se foi aberta pelo " +
      "cartão, pela Agenda ou por um aviso, a janela passa a mostrar a tarefa.",
    onde: "Gestão › subtarefa › topo da janela",
    impacto: "O que ainda não foi salvo na subtarefa não vai junto: salve antes de clicar.",
    versoes: ["0.3.284"],
  },
  {
    id: "gestao-mover-colunas-arrastando",
    data: "2026-11-12",
    tipo: "melhoria",
    titulo: "Gestão: mude as colunas de lugar arrastando",
    texto:
      "No Quadro, segure o título de uma coluna e arraste para a esquerda ou para a direita: uma faixa verde mostra onde " +
      "ela vai entrar. Vale em todas as listas, para quem pode editar a lista.",
    onde: "Gestão › lista › Quadro (agrupado por Status)",
    impacto:
      "A ordem das colunas é da lista: muda para todos que usam a lista, como já acontecia em Configurar › Status.",
    versoes: ["0.3.284"],
  },
  {
    id: "gestao-nivel-por-membro",
    data: "2026-11-12",
    tipo: "melhoria",
    titulo: "Gestão: o nível de acesso agora é de cada funcionário na equipe",
    texto:
      "Em Membros e acessos › Equipes, o nível (Ver, Comentar, Editar, Completo…) saiu dos Acessos da equipe e foi " +
      "para cada pessoa da lista de Membros. A equipe diz onde as pessoas entram (espaços, pastas, listas) e cada " +
      "funcionário tem o seu nível, que vale para todos esses acessos. Mudar o nível pede motivo e fica no histórico.",
    onde: "Gestão › Membros e acessos › Equipes › Membros",
    impacto: "Ninguém ganhou nem perdeu acesso: todos começam em Completo, como as equipes estavam. Acessos dados direto a uma pessoa não mudaram.",
    versoes: ["0.3.284"],
  },
  {
    id: "gestao-texto-do-cartao-no-google",
    data: "2026-11-12",
    tipo: "melhoria",
    titulo: "Gestão: o Google Agenda e a dica do calendário mostram o texto do cartão",
    texto:
      "O evento que vai para o Google Agenda passa a levar a descrição do cartão e o link para abrir no sistema; na " +
      "subtarefa (visita), vai também a descrição do cartão original. No calendário, passar o mouse numa atividade mostra " +
      "esse texto, sem precisar abrir.",
    onde: "Google Agenda de quem conectou; Gestão › Calendário e Agenda",
    impacto: "O cartão original só vai para quem pode vê-lo, e o texto de um evento que você criou na sua agenda não é trocado.",
    versoes: ["0.3.283"],
  },
  {
    id: "gestao-tela-produtos",
    data: "2026-11-12",
    tipo: "novidade",
    titulo: "Gestão: tela Produtos para criar, renomear e excluir",
    texto:
      "No menu Configuração da Gestão (abaixo de Membros e acessos), Produtos mostra a lista com quantos cartões e " +
      "automações usam cada um. Renomear muda em tudo, inclusive nos cartões e nas automações; excluir tira da lista e " +
      "os cartões que já tinham continuam com o produto.",
    onde: "Gestão › Configuração › Produtos",
    impacto: "Só gestores da Gestão veem a tela. A Lixeira também passou para o menu Configuração.",
    versoes: ["0.3.282"],
  },
  {
    id: "gestao-subtarefas-edita-na-hora",
    data: "2026-11-11",
    tipo: "melhoria",
    titulo: "Gestão: a lista de subtarefas grava na hora e ganhou Status e Prioridade",
    texto:
      "Na aba Subtarefas de uma tarefa já salva, concluir, renomear, trocar responsável, prioridade, status, etapa ou datas " +
      "grava na hora, sem precisar de Salvar. Nova subtarefa abre uma janela completa, como a da Nova tarefa.",
    onde: "Gestão › tarefa › Subtarefas",
    versoes: ["0.3.281"],
  },
  {
    id: "gestao-lixeira",
    data: "2026-11-11",
    tipo: "novidade",
    titulo: "Gestão: Lixeira de cartões e listas",
    texto:
      "Cartão ou lista excluídos vão para a Lixeira (menu da Gestão, abaixo de Membros e acessos) e podem ser " +
      "restaurados por 180 dias, com comentários, checklist, anexos, subtarefas e responsáveis, sem avisar ninguém de novo.",
    onde: "Gestão › Lixeira",
    impacto: "Você vê o que excluiu; os gestores veem tudo. Depois de 180 dias o item sai sozinho.",
    versoes: ["0.3.280"],
  },
  {
    id: "gestao-data-criacao-no-cartao",
    data: "2026-11-11",
    tipo: "melhoria",
    titulo: "Gestão: data de criação no cartão",
    texto: "Os cartões mostram \"Criada em dd/mm/aaaa\" logo abaixo da empresa. Passe o mouse para ver a hora.",
    onde: "Gestão › qualquer lista › Quadro",
    versoes: ["0.3.279"],
  },
  {
    id: "gestao-subtarefa-descricao-do-original",
    data: "2026-11-11",
    tipo: "melhoria",
    titulo: "Gestão: a subtarefa mostra a descrição do cartão original",
    texto:
      "Ao abrir uma subtarefa (duplo clique, Agenda), a aba Descrição mostra primeiro a descrição do cartão original " +
      "(empresa, CNPJ, produtos…), só para ler, e embaixo a descrição da própria subtarefa.",
    onde: "Gestão › tarefa › Subtarefas › abrir uma subtarefa",
    versoes: ["0.3.279"],
  },
  {
    id: "gestao-limite-wip-coluna",
    data: "2026-11-11",
    tipo: "novidade",
    titulo: "Gestão: limite de cartões por coluna",
    texto:
      "Em Configurar › Status, cada coluna pode ter um limite de cartões abertos (WIP), no total ou por pessoa " +
      "responsável. O cabeçalho mostra a contagem e fica vermelho quando passa, e arrastar um cartão para uma coluna " +
      "cheia pede confirmação.",
    onde: "Gestão › lista › Configurar › Status",
    impacto: "É um aviso, não uma trava: você confirma e o cartão muda de coluna. Automações não são barradas.",
    versoes: ["0.3.278"],
  },
  {
    id: "gestao-automacao-etiquetas-cartao-novo",
    data: "2026-11-11",
    tipo: "melhoria",
    titulo: "Automações: o cartão criado em outra lista pode ganhar etiquetas",
    texto:
      "Na ação Criar tarefa em outro quadro, o campo \"etiquetas do cartão novo\" põe etiquetas no cartão criado " +
      "(por exemplo, o tipo do serviço), além das que forem copiadas.",
    onde: "Gestão › lista › Configurar › Automações",
    versoes: ["0.3.278"],
  },
  {
    id: "gestao-roteamento-regiao-produto",
    data: "2026-11-11",
    tipo: "novidade",
    titulo: "Gestão: venda concluída no Comercial cria os cartões de cada produto",
    texto:
      "Quando um cartão do Comercial vai para Concluído, os Produtos marcados decidem para onde vai o trabalho: " +
      "programas (PGR, PCMSO, LTCAT, LI, LP) viram um cartão em Empresas Novas na lista da unidade, já com as " +
      "subtarefas; avaliações quantitativas vão para a coluna Avaliações de Quantitativos; Treinamento, CIPA/Designado " +
      "e Psicossocial ganham um cartão nas listas deles.",
    onde: "Gestão › Comercial › Configurar › Automações",
    impacto: "As listas Treinamento e CIPA/DESIGNADO são novas. A Região do cartão do Comercial decide a lista da unidade.",
    versoes: ["0.3.277"],
  },
  {
    id: "comercial-botao-cadastro-empresa",
    data: "2026-11-11",
    tipo: "novidade",
    titulo: "Botão Cadastrar empresa no Comercial e na lista Comercial da Gestão",
    texto:
      "No topo de Comercial › Oportunidades e na barra da lista Comercial da Gestão, Cadastrar empresa abre numa janela " +
      "o formulário \"Cadastro de empresa - Comercial\", sem sair da tela. Ao enviar, o cartão novo aparece na lista.",
    onde: "Comercial › Oportunidades; Gestão › Comercial",
    impacto: "O formulário precisa existir e estar ativo na Gestão com esse nome; sem ele, o botão explica como criar.",
    versoes: ["0.3.276"],
  },
  {
    id: "gestao-ia-checklist",
    data: "2026-11-11",
    tipo: "melhoria",
    titulo: "Gestão: checklist sugerido pela IA",
    texto:
      "Na aba Checklist, Sugerir com IA propõe itens a partir do título e da descrição da tarefa, sem repetir os que já " +
      "existem. Você marca quais entram antes de adicionar.",
    onde: "Gestão › tarefa › Checklist › Sugerir com IA",
    versoes: ["0.3.275"],
  },
  {
    id: "gestao-ia-resumo-comentarios",
    data: "2026-11-11",
    tipo: "novidade",
    titulo: "Gestão: resumo da conversa com IA",
    texto:
      "Na aba Comentários, quando a tarefa tem 3 ou mais comentários, Resumir com IA mostra onde a tarefa está, o que " +
      "já foi decidido, o que falta e o próximo passo — bom para quem pega uma tarefa no meio. O resumo não fica " +
      "salvo; confira sempre nos comentários.",
    onde: "Gestão › tarefa › Comentários › Resumir com IA",
    versoes: ["0.3.275"],
  },
  {
    id: "gestao-responsavel-sugerido",
    data: "2026-11-11",
    tipo: "novidade",
    titulo: "Gestão: responsável sugerido",
    texto:
      "Quando a tarefa ainda não tem responsável, a janela mostra quem costuma fazer tarefas de título parecido naquela " +
      "lista. Um clique coloca a pessoa como responsável.",
    onde: "Gestão › tarefa › Responsável",
    impacto: "A conta é feita no próprio sistema, sem IA externa, e só considera as tarefas que você já vê.",
    versoes: ["0.3.275"],
  },
  {
    id: "usuarios-para-supervisores",
    data: "2026-11-11",
    tipo: "novidade",
    titulo: "Supervisores agora gerenciam usuários",
    texto:
      "Quem tem nível de supervisão passa a abrir Sistema › Usuários: cria contas, ativa e desativa, libera módulos, " +
      "unidades e empresas, e troca senha e e-mail.",
    onde: "Sistema › Usuários (atalho Sistema em Módulos e no Início)",
    impacto:
      "Contas de administradores e de outros supervisores ficam com um administrador, assim como perfil Admin, nível de " +
      "supervisão, envio ao SGG, assinatura, certificado e excluir usuário.",
    versoes: ["0.3.274"],
  },
  {
    id: "usuarios-senha-minima-8",
    data: "2026-11-11",
    tipo: "correcao",
    titulo: "Usuários: a senha precisa ter pelo menos 8 caracteres",
    texto:
      "Ao criar um usuário ou trocar a senha, o sistema avisa na hora, em português, que a senha precisa ter pelo menos " +
      "8 caracteres.",
    onde: "Sistema › Usuários",
    impacto: "Nenhuma senha atual muda. Só vale para a próxima troca ou para usuário novo.",
    versoes: ["0.3.274"],
  },
  {
    id: "gestao-subtarefas-colunas-runrun",
    data: "2026-11-11",
    tipo: "melhoria",
    titulo: "Gestão: a lista de subtarefas mostra as mesmas colunas do Runrun",
    texto:
      "Na aba Subtarefas da tarefa, cada subtarefa aparece numa tabela com Etapa, Tipo, Alocados, Horas trabalhadas, " +
      "Progresso, Início desejado e Entrega desejada. Subtarefa aberta com a entrega vencida fica em vermelho.",
    onde: "Gestão › abrir uma tarefa › Subtarefas",
    impacto: "As subtarefas criadas na Gestão continuam iguais; as colunas novas ficam vazias até serem preenchidas.",
    versoes: ["0.3.273"],
  },
  {
    id: "gestao-modelos-de-tarefa",
    data: "2026-11-11",
    tipo: "novidade",
    titulo: "Gestão: modelos de tarefa com descrição e checklist",
    texto:
      "Em Configurar › Modelos de tarefa, cada modelo (ex.: Visita técnica, Empresa nova) guarda descrição, " +
      "checklist, subtarefas, prioridade, etiquetas e prazo em dias. Na Nova tarefa, Usar modelo preenche tudo isso " +
      "sem apagar o que já foi escrito.",
    onde: "Gestão › lista › Configurar › Modelos de tarefa; Nova tarefa › Usar modelo",
    impacto: "Os modelos que já existiam (das automações) continuam iguais e só aparecem na Nova tarefa se alguém marcar.",
    versoes: ["0.3.272"],
  },
  {
    id: "gestao-atalhos-de-teclado",
    data: "2026-11-11",
    tipo: "melhoria",
    titulo: "Gestão: atalhos de teclado",
    texto:
      "Com o mouse sobre um cartão: Espaço entra ou sai como responsável, D muda o prazo, L marca etiquetas e " +
      "Enter abre. No quadro: N cria tarefa, / vai para a busca e ? mostra a lista. Na janela da tarefa, Ctrl+Enter " +
      "salva.",
    onde: "Gestão › lista (botão do teclado ao lado dos filtros)",
    versoes: ["0.3.272"],
  },
  {
    id: "gestao-mostrar-no-filtros",
    data: "2026-11-11",
    tipo: "melhoria",
    titulo: "Gestão: escolher tarefas, subtarefas ou as duas dentro do Filtros",
    texto:
      "O Mostrar (Só tarefas, Só subtarefas ou Tarefas e subtarefas) saiu da barra e agora é a primeira opção do botão " +
      "Filtros (no Calendário, na coluna de filtros da esquerda). Ele entra no Limpar e pode ser guardado num filtro salvo.",
    onde: "Gestão › qualquer lista › Filtros › Mostrar",
    impacto: "A lista continua abrindo com Só tarefas. Os filtros salvos antes abrem com Só tarefas.",
    versoes: ["0.3.271"],
  },
  {
    id: "gestao-contagem-subtarefa-vale-tarefa",
    data: "2026-11-11",
    tipo: "melhoria",
    titulo: "Gestão: subtarefa concluída conta como uma tarefa feita",
    texto:
      "No Painel da lista, Total e Concluídas agora incluem as subtarefas: fechar uma subtarefa conta uma tarefa feita, e a " +
      "tarefa-mãe também conta quando fecha. Novo gráfico Concluídas por pessoa, com o crédito para o responsável da " +
      "subtarefa (sem responsável nela, para o da tarefa-mãe).",
    onde: "Gestão › lista › Painel",
    impacto:
      "Vale mesmo com Mostrar = Tarefas. Os gráficos por status, prioridade e responsável seguem o filtro Mostrar, como antes.",
    versoes: ["0.3.271"],
  },
  {
    id: "gestao-formulario-grava-quem-criou",
    data: "2026-11-11",
    tipo: "melhoria",
    titulo: "Gestão: cartão aberto por formulário mostra quem preencheu em \"Criada por\"",
    texto:
      "Quem envia um formulário da Gestão logado no sistema passa a ficar registrado como quem criou o cartão: aparece " +
      "no filtro Criada por e no topo da janela da tarefa. O formulário mostra \"Enviando como\" com o seu nome. " +
      "Quem envia sem login aparece como \"Formulário: <nome do formulário>\".",
    onde: "Gestão › qualquer lista › Filtros › Criada por",
    impacto:
      "Não muda quem vê o cartão nem quem recebe os avisos. Os cartões de formulário enviados antes aparecem como \"Formulário\".",
    versoes: ["0.3.271"],
  },
  {
    id: "gestao-agenda-vazia-sem-pessoa",
    data: "2026-11-11",
    tipo: "correcao",
    titulo: "Agenda: sem ninguém marcado, o calendário fica vazio",
    texto:
      "Na Agenda, ao desmarcar todas as pessoas (Limpar), o calendário continuava mostrando as atividades de quem estava " +
      "marcado antes. Agora ele fica vazio até você escolher alguém.",
    onde: "Gestão › Agenda",
    versoes: ["0.3.270"],
  },
  {
    id: "gestao-vinculados-ao-criar",
    data: "2026-11-11",
    tipo: "correcao",
    titulo: "Gestão: criar tarefa com responsável voltou a funcionar",
    texto:
      "Ao criar uma tarefa já com responsável (ou seguidores), aparecia \"Não foi possível salvar os vinculados\" e a tarefa " +
      "ficava sem ninguém. Aprovar ou recusar uma aprovação também falhava. As duas coisas foram corrigidas.",
    onde: "Gestão › Nova tarefa; aprovação na tarefa",
    impacto: "As tarefas criadas com o erro continuam sem responsável: abra e coloque a pessoa de novo.",
    versoes: ["0.3.270"],
  },
  {
    id: "gestao-regiao-produtos",
    data: "2026-11-10",
    tipo: "melhoria",
    titulo: "Gestão: Região e Produtos em toda tarefa",
    texto:
      "No painel de campos da tarefa, logo abaixo da Prioridade, agora há Região (as unidades) e Produtos (lista com " +
      "busca: PGR, PCMSO, LTCAT, AET, DRPS e outros). A lista de produtos se ajusta em Campos da lista Comercial.",
    onde: "Gestão › abrir uma tarefa",
    versoes: ["0.3.269"],
  },
  {
    id: "gestao-requisitos-estimativa-prazo-comentario",
    data: "2026-11-10",
    tipo: "novidade",
    titulo: "Gestão: requisitos da coluna, tempo estimado, prazo de atendimento e comentário para alguém",
    texto:
      "Cada coluna pode exigir checklist completo ou um anexo para a tarefa entrar nela. A tarefa ganhou tempo estimado " +
      "(com a barra de gasto × estimado) e mostra há quanto tempo está na coluna. No botão Prazo da lista, o gestor liga " +
      "o prazo de atendimento (1ª resposta e resolução por prioridade, em horário comercial), com selo no cartão e aviso " +
      "quando está para vencer. Ao comentar, dá para atribuir o comentário a alguém: ele vira pendência dessa pessoa até ser resolvido.",
    onde: "Gestão › abrir uma tarefa; Status do quadro; botão Prazo",
    impacto: "Nada muda sozinho: nenhuma coluna exige nada e nenhum quadro conta prazo até alguém ligar.",
    versoes: ["0.3.268"],
  },
  {
    id: "gestao-janela-duas-colunas-checklist",
    data: "2026-11-10",
    tipo: "novidade",
    titulo: "Gestão: janela da tarefa em duas colunas, com checklist e datas com atalhos",
    texto:
      "A janela da tarefa ficou como no Runrun: à esquerda o título e as abas (Descrição, Subtarefas, Checklist, " +
      "Comentários…), à direita os campos, um por linha. Campo vazio aparece como Adicionar. A nova aba Checklist tem " +
      "itens simples de marcar (colar uma lista cria um item por linha). Início e Término têm atalhos (Hoje, Amanhã, " +
      "+3 dias, Próx. semana) e hora opcional. Ao lado do número da tarefa, Copiar link. E cada subtarefa atribuída a " +
      "alguém agora gera o seu próprio aviso.",
    onde: "Gestão › abrir uma tarefa",
    versoes: ["0.3.267"],
  },
  {
    id: "gestao-acessos-so-por-equipe",
    data: "2026-11-10",
    tipo: "melhoria",
    titulo: "Gestão: o acesso às listas agora é dado só por equipe",
    texto:
      "Em Membros e acessos, saíram as abas Dar acesso e Por lista: o acesso a espaços, pastas e listas é dado à equipe, e " +
      "quem entra nela herda. O botão Compartilhar da lista abre em Equipes, com a lista já marcada: escolha a equipe e o nível.",
    onde: "Gestão › Membros e acessos",
    impacto: "Os acessos dados direto a uma pessoa continuam valendo; aparecem em Por pessoa, de onde dá para tirar.",
    versoes: ["0.3.266"],
  },
  {
    id: "gestao-criar-na-coluna-aprovar-na-tarefa",
    data: "2026-11-10",
    tipo: "melhoria",
    titulo: "Gestão: criar tarefa direto na coluna, aprovar dentro da tarefa e avisos no menu da foto",
    texto:
      "No pé de cada coluna, \"+ Adicionar tarefa\" cria com o título (Enter) e já deixa a caixa pronta para a próxima. " +
      "Na Nova tarefa, marque \"Criar outra\" para criar várias em sequência. A aprovação pendente aparece dentro da " +
      "tarefa, com Aprovar e Recusar. As colunas mostram as tarefas mais recentes primeiro. As chaves de notificação e a " +
      "Google Agenda agora ficam no menu da sua foto.",
    onde: "Gestão",
    versoes: ["0.3.265"],
  },
  {
    id: "inspecoes-tecnico-ver-relatorio",
    data: "2026-11-10",
    tipo: "melhoria",
    titulo: "Inspeções: o técnico vê o \"Ver relatório\" na lista",
    texto: "Na lista de inspeções, o técnico agora tem o botão Ver relatório para consultar as inspeções dos colegas, sem Editar nem Excluir.",
    onde: "Painel SST › Inspeções",
    versoes: ["0.3.265"],
  },
  {
    id: "gestao-empresa-na-tarefa-agenda",
    data: "2026-11-10",
    tipo: "novidade",
    titulo: "Gestão: ligue a tarefa a uma empresa e veja a empresa na Agenda",
    texto:
      "A janela da tarefa tem o campo Empresa, ligado ao cadastro de Empresas. Se o título já tem o nome ou o CNPJ da " +
      "empresa, o sistema sugere: clique na sugestão e salve. O cartão mostra a empresa, e a ficha da empresa ganhou a " +
      "aba Tarefas. Na Agenda, cada atividade aparece com a empresa na frente; a subtarefa usa a empresa da tarefa de que faz parte.",
    onde: "Gestão › abrir uma tarefa › Empresa; Gestão › Agenda; Empresas › ficha › Tarefas",
    impacto: "Nenhuma tarefa muda sozinha: a empresa só é ligada quando alguém escolhe e salva.",
    versoes: ["0.3.264"],
  },
  {
    id: "gestao-agenda-pessoas",
    data: "2026-11-10",
    tipo: "novidade",
    titulo: "Gestão: nova página Agenda, com as tarefas e subtarefas de cada pessoa por dia",
    texto:
      "No menu da Gestão, abaixo do Meu Espaço, a Agenda mostra num calendário (Mês, Semana, Dia ou Agenda) as tarefas " +
      "e as subtarefas com data em que você é responsável, em todas as listas. Na coluna da esquerda, marque outras " +
      "pessoas (ou uma equipe) para ver a agenda delas. As subtarefas aparecem com ↳ e mostram de qual tarefa fazem parte. " +
      "Clique numa atividade para abrir.",
    onde: "Gestão › Agenda",
    impacto: "Só aparece o que você já podia abrir: as tarefas seguem o acesso de cada lista. Subtarefa sem data não aparece.",
    versoes: ["0.3.263"],
  },
  {
    id: "gestao-calendario-runrun-pessoa-equipe",
    data: "2026-11-10",
    tipo: "novidade",
    titulo: "Gestão: calendário novo, com Mês, Semana, Dia e o calendário de uma pessoa",
    texto:
      "O calendário das listas ganhou as visões Mês, Semana, Dia e Agenda. Na Semana e no Dia, as tarefas com hora " +
      "aparecem na grade de horários. Arraste para mudar o dia ou a hora; clique num dia vazio para criar a tarefa já " +
      "com a data. Na coluna da esquerda, \"Calendário de\" mostra as tarefas desta lista, de uma pessoa ou de uma " +
      "equipe (em todas as listas que você vê), com filtros por seguidor, quem criou, situação, região, produtos e prazo.",
    onde: "Gestão › abrir uma lista › Calendário",
    impacto: "Só aparece o que você já podia abrir: as tarefas de outras listas seguem o acesso de cada lista.",
    versoes: ["0.3.262"],
  },
  {
    id: "inicio-visao-geral-filtros",
    data: "2026-11-10",
    tipo: "melhoria",
    titulo: "Visão geral: Acontecendo agora mais rápido e lista de empresas com rolagem",
    texto:
      "O Acontecendo agora mostra os últimos 14 dias e, para o técnico com empresas vinculadas, só as empresas dele; " +
      "o contador de riscos altos segue o mesmo recorte. A lista de empresas ganhou rolagem própria, sem esticar a página.",
    onde: "Visão geral",
    versoes: ["0.3.261"],
  },
  {
    id: "aep-ocultar-setor",
    data: "2026-11-10",
    tipo: "novidade",
    titulo: "AEP: botão para ocultar um setor do documento",
    texto:
      "Cada setor da AEP agora tem o botão Ocultar. O setor sai da tela de edição, do laudo, do PDF e dos painéis, " +
      "e deixa de contar nos alertas e na indicação de AET. Os dados ficam guardados: é só clicar em Desocultar, " +
      "em Setores ocultos, para ele voltar.",
    onde: "AEP › abrir uma análise › Setores",
    impacto: "O PDF já assinado não muda: ele só reflete a alteração se o documento for assinado de novo.",
    versoes: ["0.3.260"],
  },
  {
    id: "relatorio-assinatura-imagem-grava",
    data: "2026-11-10",
    tipo: "correcao",
    titulo: "Relatório: assinar com a imagem do técnico volta a funcionar",
    texto:
      "Faltava uma informação no banco: abrir o relatório gerava um erro escondido e assinar o PDF com a imagem do " +
      "técnico não era gravado. Agora a assinatura por imagem é registrada e o relatório abre sem erro.",
    onde: "Inspeções › Relatório › Assinatura",
    versoes: ["0.3.259"],
  },
  {
    id: "menu-da-foto-os-e-sair",
    data: "2026-11-10",
    tipo: "melhoria",
    titulo: "A sua foto no topo virou um menu: Notificações e Sair",
    texto:
      "Clique na sua foto (ou nas suas iniciais) no topo da tela: abre um menu com o seu nome e e-mail, as Notificações " +
      "e o Sair. Na Visão geral, a foto fica ao lado do sino.",
    onde: "Topo de todas as telas",
    versoes: ["0.3.258"],
  },
  {
    id: "ajuda-tela-inteira-imprimir-topicos",
    data: "2026-11-10",
    tipo: "melhoria",
    titulo: "Ajuda: a tela ocupa todo o espaço e dá para imprimir só o tópico que você quer",
    texto:
      "Os guias de ajuda dos módulos agora ocupam todo o espaço ao lado do menu. O botão Exportar PDF abre a lista de " +
      "tópicos: marque só o que quer e clique em Imprimir.",
    onde: "Ajuda de cada módulo",
    versoes: ["0.3.258"],
  },
  {
    id: "varias-imagens-de-uma-vez",
    data: "2026-11-10",
    tipo: "melhoria",
    titulo: "Fotos: agora dá para enviar várias imagens de uma vez",
    texto:
      "Nos campos que guardam mais de uma foto, selecione várias imagens de uma vez. Nas Fotos da inspeção, cada imagem " +
      "vira uma foto, com a mesma categoria, setor e legenda. Nos campos com limite, entra o que couber e o sistema avisa " +
      "quantas ficaram de fora. Em Conformidade e RNC, Tirar foto abre a câmera no celular ou tablet, e Escolher fotos " +
      "seleciona várias.",
    onde: "Inspeções, AET, Apreciação de Máquinas, Conformidade e RNC",
    versoes: ["0.3.258"],
  },
  {
    id: "os-ti-nome-email-do-login",
    data: "2026-11-10",
    tipo: "melhoria",
    titulo: "Formulários: nome e e-mail podem vir do login, e seleção em caixas",
    texto:
      "Ao montar um formulário da Gestão, a pergunta de nome ou e-mail pode ser marcada como \"preencher com o login\": " +
      "quem está logado no sistema não precisa digitar e vê \"Enviando como…\"; quem abre sem conta preenche normalmente. " +
      "A pergunta de várias opções pode aparecer como caixas de seleção, todas à vista, com \"Marcar todas\".",
    onde: "Gestão › Formulários",
    versoes: ["0.3.258"],
  },
  {
    id: "quadro-coluna-notificacoes-ordenar",
    data: "2026-11-10",
    tipo: "novidade",
    titulo: "Quadros: notificações e ordenação em cada coluna",
    texto:
      "Cada coluna do quadro ganhou o botão \"…\". \"Habilitar notificações\" avisa você (no sino e por e-mail) quando " +
      "uma tarefa entra naquela coluna. \"Ordenar por\" organiza a coluna por Início desejado, Entrega desejada, " +
      "Criada em, Cliente, Projeto, Tipo ou Título; clique de novo para inverter. A ordenação é só sua: não muda o " +
      "quadro dos colegas.",
    onde: "Gestão › quadro › \"…\" no topo da coluna",
    versoes: ["0.3.257"],
  },
  {
    id: "meu-espaco-ligar-desligar-notificacoes",
    data: "2026-11-10",
    tipo: "novidade",
    titulo: "Meu espaço: escolha onde receber os avisos da Gestão",
    texto:
      "No Meu espaço, o cartão \"Notificações\" tem duas chaves: \"No sistema\" (o sino da Gestão) e \"Por e-mail\". " +
      "Desligue o e-mail para receber só no sino, desligue o sino para receber só por e-mail, ou desligue as duas. " +
      "A escolha vale para todos os avisos: tarefas atribuídas, comentários, prazos, colunas que você segue e automações.",
    onde: "Gestão › Meu espaço › Notificações",
    impacto: "Quem não mexer continua recebendo no sino e por e-mail, como antes.",
    versoes: ["0.3.257"],
  },
  {
    id: "gestao-tarefa-abas-campos-os",
    data: "2026-11-10",
    tipo: "melhoria",
    titulo: "Gestão: tarefa com abas no topo",
    texto:
      "A janela da tarefa ganhou abas no topo: Detalhes, Subtarefas, Comentários, Anexos, Histórico e Dependências. Os " +
      "comentários saíram da coluna da direita e ficam na aba própria, e o Histórico junta as movimentações e as " +
      "alterações sem repetir. Os campos personalizados aparecem junto de Prioridade e Status.",
    onde: "Gestão › abrir uma tarefa",
    versoes: ["0.3.256"],
  },
  {
    id: "gestao-subtarefa-balao-comentarios",
    data: "2026-11-10",
    tipo: "melhoria",
    titulo: "Gestão: a subtarefa mostra quantos comentários tem",
    texto:
      "Na aba Subtarefas, a subtarefa que tem comentários mostra um balão com o número deles. Clique no balão " +
      "para abrir a subtarefa e ler.",
    onde: "Gestão › abrir uma tarefa › Subtarefas",
    versoes: ["0.3.256"],
  },
  {
    id: "gestao-tempo-em-detalhes",
    data: "2026-11-10",
    tipo: "melhoria",
    titulo: "Gestão: o tempo da tarefa fica em Detalhes, com Iniciar no rodapé",
    texto:
      "O botão Iniciar fica ao lado do Salvar, e o total aparece numa linha no início de Detalhes; clique nela para " +
      "lançar horas à mão ou ver os apontamentos. Iniciar, parar, lançar e excluir tempo aparecem na hora na aba " +
      "Histórico, com o nome de quem fez.",
    onde: "Gestão › abrir uma tarefa",
    versoes: ["0.3.256"],
  },
  {
    id: "inspecoes-botao-relatorio-marcados",
    data: "2026-11-10",
    tipo: "melhoria",
    titulo: "Inspeções: botão Ver relatório na lista para quem for marcado",
    texto:
      "Quem tiver a marcação no cadastro vê o botão Ver relatório na lista de Inspeções, sem precisar passar por Minhas " +
      "inspeções. Os botões Editar e Excluir continuam só com supervisores e administradores.",
    onde: "Inspeções · Sistema › Usuários",
    impacto: "Para quem não tem a marcação, a lista continua igual.",
    versoes: ["0.3.255"],
  },
  {
    id: "documento-qualquer-associado-conclui",
    data: "2026-11-10",
    tipo: "correcao",
    titulo: "Documento: quem está associado consegue concluir",
    texto:
      "Com o documento em elaboração, qualquer pessoa associada vê a opção Concluir, mesmo com outra pessoa como " +
      "responsável. Quando o documento ainda está como Atribuído, o card mostra o botão Iniciar elaboração. A partir de " +
      "agora, o documento conta para a pessoa associada que fez a primeira conclusão, e ela passa a ser a responsável. " +
      "Reabrir e concluir de novo não muda a pessoa, e os documentos já concluídos ficam como estão.",
    onde: "Inspeções › Relatório › Documento",
    versoes: ["0.3.255"],
  },
  {
    id: "inspecoes-voltar-a-lista-com-filtros",
    data: "2026-11-10",
    tipo: "melhoria",
    titulo: "Inspeções: o documento tem botão para voltar à lista como você deixou",
    texto:
      "Ao abrir um documento ou uma inspeção por Minhas inspeções ou pela lista de Inspeções, aparece o botão Voltar para " +
      "a lista de onde você veio, com a pessoa e os filtros que você tinha escolhido. Não é mais preciso refazer a busca.",
    onde: "Inspeções › Minhas inspeções e Inspeções › documento e editor",
    versoes: ["0.3.255"],
  },
  {
    id: "quimicos-composicao-sem-cas",
    data: "2026-11-10",
    tipo: "correcao",
    titulo: "Análise de Químicos: a composição traz também os ingredientes sem CAS",
    texto:
      "Ao ler a FISPQ, ingredientes declarados sem número CAS, como \"Segredo industrial 1: < 5,0%\", passam a entrar na " +
      "composição, com o sinal de menor que na concentração. Cada CAS fica na linha do seu ingrediente. As análises " +
      "já gravadas não mudam: para atualizar uma delas, refaça a análise com a FISPQ.",
    onde: "Análise de Químicos › Nova análise",
    versoes: ["0.3.254"],
  },
  {
    id: "quimicos-leitura-fds-cas-com-espacos",
    data: "2026-11-10",
    tipo: "correcao",
    titulo: "Análise de Químicos: a composição aparece nas FDS que vinham vazias",
    texto:
      "A leitura agora reconhece o número CAS escrito com espaços, como \"16961 - 83 - 4\", que deixava a composição " +
      "vazia em muitas fichas, e mantém a faixa inteira da concentração: \"10% - 40%\" não vira mais só \"10%\". O PDF de " +
      "um laudo gerado pelo sistema é recusado, com o pedido da ficha original. Confira a composição na tela de revisão " +
      "antes de gerar a análise.",
    onde: "Análise de Químicos › Nova análise",
    versoes: ["0.3.254"],
  },
  {
    id: "quimicos-pdf-escaneado-recusado",
    data: "2026-11-10",
    tipo: "correcao",
    titulo: "Análise de Químicos: PDF escaneado agora é avisado na hora",
    texto:
      "Um PDF que é só imagem não tem texto para ler, e a análise seguia com a composição vazia e, às vezes, com um nome " +
      "de produto que não era o da ficha. Agora o sistema avisa ao enviar o arquivo: use um PDF com texto ou a Entrada " +
      "Manual. As análises já gravadas não mudam.",
    onde: "Análise de Químicos › Nova análise",
    versoes: ["0.3.254"],
  },
  {
    id: "usuarios-permissoes-por-modulo",
    data: "2026-11-10",
    tipo: "novidade",
    titulo: "Usuários: Criar, Editar e Excluir separados por módulo, e Visualizar por tela",
    texto:
      "Em Acesso aos módulos, cada grupo abre e fecha, e cada módulo tem Visualizar, Criar, Editar e Excluir: a pessoa " +
      "só faz o que estiver marcado naquele módulo. A seta ao lado do módulo mostra as telas dele, cada uma com o seu " +
      "Visualizar; a tela desmarcada some do menu e não abre pelo endereço. Empresas e Validades têm linha própria.",
    onde: "Sistema › Usuários",
    impacto: "Nenhuma conta muda: todas continuam com o que tinham até alguém salvar a grade nova.",
    versoes: ["0.3.253"],
  },
  {
    id: "comercial-setores-da-maquina",
    data: "2026-11-10",
    tipo: "correcao",
    titulo: "Oportunidades: o setor da máquina aparece certo",
    texto:
      "Na Apreciação NR-12, a coluna Setor mostrava \"Setor não informado\" para máquinas cadastradas com setor, e a " +
      "máquina de vários setores mostrava só um. Agora ela lê os setores da máquina como o resto do sistema.",
    onde: "Comercial › Oportunidades",
    versoes: ["0.3.252"],
  },
  {
    id: "documento-responsavel-inicia",
    data: "2026-11-10",
    tipo: "correcao",
    titulo: "Documento: o responsável consegue iniciar e retomar",
    texto:
      "Quem é o responsável pelo documento, mesmo sem estar na lista de associados, agora consegue Iniciar e Retomar o " +
      "tempo. Antes o documento aparecia em Minhas inspeções, mas o Iniciar dava erro.",
    onde: "Inspeções › Documento",
    versoes: ["0.3.252"],
  },
  {
    id: "gestao-meu-espaco-status-exclusao",
    data: "2026-11-10",
    tipo: "melhoria",
    titulo: "Gestão: abre no Meu Espaço, status move o cartão e o excluído some na hora",
    texto:
      "A Gestão abre sempre no Meu Espaço, e abrir uma tarefa por ali não leva mais para o quadro. Na janela da tarefa, " +
      "escolher outro status já grava e move o cartão, sem precisar de Salvar. O que você exclui (tarefa, várias tarefas " +
      "ou lista) some da tela na hora. A caixa da descrição ficou maior e pode ser esticada.",
    onde: "Gestão",
    versoes: ["0.3.252"],
  },
  {
    id: "formularios-publicos-largos-modo-escuro",
    data: "2026-11-10",
    tipo: "correcao",
    titulo: "Formulários da Gestão: mais largos e com a letra visível no modo escuro",
    texto:
      "Os formulários públicos ficaram mais largos, e o texto digitado volta a aparecer para quem usa o sistema no modo escuro.",
    onde: "Gestão › Formulários",
    versoes: ["0.3.252"],
  },
  {
    id: "escala-padrao-data-passada",
    data: "2026-11-10",
    tipo: "correcao",
    titulo: "Escala: consultar uma data passada não regrava o histórico",
    texto:
      "No Padrão semanal, com \"Padrão vigente em\" numa data passada, abrir uma célula e salvar começa a valer hoje, " +
      "em vez de regravar o que valia naquela data. Para mudar o passado, escolha a data em \"Passa a valer em\".",
    onde: "Escala › Padrão semanal",
    versoes: ["0.3.252"],
  },
  {
    id: "modulos-cards-diretos-contam",
    data: "2026-11-10",
    tipo: "correcao",
    titulo: "Módulos: quem só tem o Comercial ou a Gestão já vê o seu card",
    texto:
      "A tela de módulos mostrava \"Sem módulos liberados\" para quem tinha só o Comercial, a Gestão Gerencial ou a " +
      "Gestão, porque só os cards de categoria contavam. Agora esses cards também contam e aparecem.",
    onde: "Módulos",
    versoes: ["0.3.251"],
  },
  {
    id: "comercial-empresas-em-cartoes",
    data: "2026-11-09",
    tipo: "melhoria",
    titulo: "Oportunidades: cada empresa num bloco separado",
    texto:
      "A lista de empresas do Comercial mostra cada empresa num cartão próprio, com espaço entre eles, em vez de uma " +
      "lista corrida. A empresa aberta ganha uma sombra maior, para ficar claro onde começa e termina.",
    onde: "Comercial › Oportunidades",
    versoes: ["0.3.250"],
  },
  {
    id: "comercial-desfazer-venda-servico-inteiro",
    data: "2026-11-09",
    tipo: "correcao",
    titulo: "Oportunidades: desfazer a venda antiga do serviço inteiro",
    texto:
      "A venda de Intervenção psicossocial marcada como serviço inteiro, antes da venda por intervenção, agora aparece " +
      "numa faixa no topo da tabela das intervenções, com quem vendeu e o botão Desfazer. Desfeita, cada intervenção " +
      "volta a ter o seu \"Marcar como vendido\".",
    onde: "Comercial › Oportunidades",
    impacto: "O Desfazer aparece para quem registrou a venda ou para um Admin.",
    versoes: ["0.3.249"],
  },
  {
    id: "comercial-coluna-setor",
    data: "2026-11-09",
    tipo: "melhoria",
    titulo: "Oportunidades: coluna Setor em cada serviço",
    texto:
      "A tabela de serviços do Comercial ganhou a coluna Setor, com os setores a que cada serviço se refere: os setores " +
      "da AET e os com fatores organizacionais na AEP, o setor de cada máquina, de cada medição e dos riscos químicos e " +
      "psicossociais da inspeção. Treinamentos NR aparecem como \"Empresa toda\", porque são cadastrados para a empresa; " +
      "item cadastrado sem setor aparece como \"Setor não informado\".",
    onde: "Comercial › Oportunidades",
    versoes: ["0.3.248"],
  },
  {
    id: "comercial-venda-por-intervencao",
    data: "2026-11-09",
    tipo: "melhoria",
    titulo: "Oportunidades: cada intervenção psicossocial se vende sozinha",
    texto:
      "Na tabela das intervenções psicossociais do Comercial, cada intervenção tem agora a sua Situação e o seu botão " +
      "Marcar como vendido, com Desfazer, e o serviço só sai do \"a vender\" quando todas forem vendidas. Elas ficam só na " +
      "tabela própria (saíram da tabela de serviços), com o setor e o risco numa célula só para as linhas do mesmo grupo. Em Consolidação › Vendas, a venda mostra a intervenção vendida. " +
      "Os títulos das duas tabelas ganharam uma faixa que separa o que indicamos (em azul) das colunas do Comercial " +
      "(em âmbar), e cada título explica a coluna ao passar o mouse.",
    onde: "Comercial › Oportunidades e Consolidação › Vendas",
    versoes: ["0.3.247"],
  },
  {
    id: "comercial-lista-de-empresas",
    data: "2026-11-09",
    tipo: "melhoria",
    titulo: "Oportunidades: primeiro a lista de empresas, e cada serviço numa linha",
    texto:
      "A tela Oportunidades do Comercial agora mostra primeiro a lista de empresas, recolhida, com os serviços de cada uma " +
      "em selos e quantos estão a vender. Ao abrir a empresa, cada serviço aparece numa linha com a origem da indicação " +
      "(Inspeção, AEP ou Conciliação), o que justifica (com o nome de cada item em destaque), a situação e o botão Marcar como vendido. As intervenções psicossociais vêm numa tabela própria embaixo: Setor, Risco, Intervenção, Modalidade, Responsável e Prazo. Abrir todas e Recolher " +
      "todas ficam ao lado da contagem.",
    onde: "Comercial › Oportunidades",
    versoes: ["0.3.246"],
  },
  {
    id: "vendas-o-que-foi-vendido",
    data: "2026-11-09",
    tipo: "melhoria",
    titulo: "Vendas: cada venda mostra o que foi vendido",
    texto:
      "Na página Vendas, cada venda abre embaixo o que foi vendido. Em Intervenções psicossociais aparece a tabela da " +
      "Conciliação (setor, risco, intervenção, modalidade, responsável e prazo) e o parecer da equipe; nos outros serviços, " +
      "os itens que justificaram a oportunidade. A seta ao lado da empresa recolhe ou abre o detalhe.",
    onde: "Consolidação › Vendas",
    versoes: ["0.3.245"],
  },
  {
    id: "conciliacao-intervencoes-colunas-setor-risco",
    data: "2026-11-09",
    tipo: "melhoria",
    titulo: "Conciliação: Setor e Risco em colunas separadas na etapa Intervenções",
    texto:
      "Na etapa Intervenções da Conciliação, Setor e Risco agora são duas colunas. O setor aparece uma vez, na primeira " +
      "linha dele, e ao lado vêm os riscos daquele setor com as intervenções de cada um.",
    onde: "Consolidação › Conciliação DRPS/QPS × AEP › Intervenções",
    versoes: ["0.3.244"],
  },
  {
    id: "conciliacao-intervencoes-rotulo-setor-risco",
    data: "2026-11-09",
    tipo: "melhoria",
    titulo: "Conciliação: Setor e Risco identificados na etapa Intervenções",
    texto:
      "Na etapa Intervenções da Conciliação, a coluna Risco virou \"Setor e risco\" e mostra \"Setor:\" antes do nome do setor e \"Risco:\" " +
      "antes do fator, para identificar cada linha mais rápido.",
    onde: "Consolidação › Conciliação DRPS/QPS × AEP › Intervenções",
    versoes: ["0.3.243"],
  },
  {
    id: "intervencoes-topicos-por-coluna",
    data: "2026-11-09",
    tipo: "melhoria",
    titulo: "Intervenções: cada coluna tem a própria lista de tópicos",
    texto:
      "Na página Intervenções, o título de cada coluna (Intervenção, Modalidades e Responsável) abre a lista de tudo o que " +
      "existe naquela coluna, com o número de intervenções em que cada um aparece. Ali você insere um tópico novo: uma " +
      "modalidade ou um responsável inserido fica disponível nas linhas e na Conciliação mesmo antes de entrar em alguma " +
      "intervenção, e inserir em Intervenção cria a linha. Tópico sem uso pode sair da lista pelo X.",
    onde: "Consolidação › Intervenções",
    versoes: ["0.3.242"],
  },
  {
    id: "intervencoes-lista-na-linha",
    data: "2026-11-09",
    tipo: "melhoria",
    titulo: "Intervenções: altere cada coluna direto na tabela",
    texto:
      "Na página Intervenções, Modalidades e Responsável viraram listas suspensas em cada linha: marque, desmarque ou " +
      "insira outro valor ali mesmo, sem abrir o Editar. Tudo grava na hora. No Responsável, a estrela indica o que vem " +
      "preenchido na Conciliação e troca o padrão. O nome e a observação da intervenção também se alteram com um clique.",
    onde: "Consolidação › Intervenções",
    versoes: ["0.3.241"],
  },
  {
    id: "intervencoes-campos-livres",
    data: "2026-11-06",
    tipo: "melhoria",
    titulo: "Intervenções: insira o que não está na lista, direto na Conciliação",
    texto:
      "Na etapa Intervenções da Conciliação, Intervenção, Modalidade e Responsável ganharam a opção + Inserir novo. O que " +
      "você inserir fica gravado na linha e entra sozinho na página Intervenções, na coluna certa. O Responsável e o Prazo " +
      "também podem ser preenchidos antes de escolher a intervenção, e cada intervenção agora aceita mais de um responsável.",
    onde: "Consolidação › Conciliação DRPS/QPS × AEP e Consolidação › Intervenções",
    versoes: ["0.3.240"],
  },
  {
    id: "conciliacao-documento-unico",
    data: "2026-11-06",
    tipo: "melhoria",
    titulo: "Empresa com um documento só também chega ao Comercial",
    texto:
      "A empresa que só tem AEP, só DRPS ou só QPS não fica mais parada na Conciliação. O que o documento aponta aparece " +
      "como Fonte única e pede parecer. Depois é o caminho de sempre: fechar, indicar as intervenções e liberar. Esse " +
      "fechamento não tem PDF, porque não houve comparação.",
    onde: "Consolidação › Conciliação DRPS/QPS × AEP",
    impacto: "Na lista, o filtro Não dá para conciliar passou a se chamar Sem comparação.",
    versoes: ["0.3.239"],
  },
  {
    id: "liberar-dentro-da-conciliacao",
    data: "2026-11-06",
    tipo: "melhoria",
    titulo: "Liberar para o Comercial agora é etapa da Conciliação",
    texto:
      "Tudo acontece na tela da empresa, em quatro etapas: Comparar, Fechar, Intervenções e Liberar. O tempo cobre o " +
      "trabalho inteiro, então é preciso Iniciar para dar parecer, fechar e indicar. Depois de liberado, a tela fica só " +
      "leitura. Retirar do Comercial serve para ajustar intervenção ou parecer; Reabrir conciliação, para quando a " +
      "análise muda. A lista ganhou a coluna Comercial e os filtros Para liberar e Liberadas.",
    onde: "Consolidação › Conciliação DRPS/QPS × AEP",
    impacto: "O item Liberar para o Comercial saiu do menu; os links antigos levam à Conciliação.",
    versoes: ["0.3.238"],
  },
  {
    id: "conciliacao-reabrir",
    data: "2026-11-05",
    tipo: "novidade",
    titulo: "Conciliação: reabrir depois de fechar",
    texto:
      "A Conciliação DRPS/QPS × AEP ganhou o botão Reabrir, com motivo. O fechamento e o PDF continuam guardados como " +
      "estão. Até fechar de novo, a empresa sai de Liberar para o Comercial e o vendedor deixa de ver as intervenções, " +
      "os riscos que pediram AET e o parecer.",
    onde: "Consolidação › Conciliação DRPS/QPS × AEP › Conciliações fechadas",
    versoes: ["0.3.237"],
  },
  {
    id: "comercial-registro-venda",
    data: "2026-11-05",
    tipo: "novidade",
    titulo: "Comercial: marcar serviço como vendido",
    texto:
      "Em Oportunidades, cada serviço a vender ganhou o botão Marcar como vendido, com observação para a equipe. Ele " +
      "sai do \"a vender\" e aparece em Consolidação › Vendas, com empresa, serviço, quem vendeu e quando. Quem registrou " +
      "ou um Admin pode desfazer.",
    onde: "Comercial › Oportunidades e Consolidação › Vendas",
    versoes: ["0.3.236"],
  },
  {
    id: "comercial-liberar-servicos",
    data: "2026-11-05",
    tipo: "novidade",
    titulo: "Liberar para o Comercial: as intervenções saem da Conciliação",
    texto:
      "A Consolidação ganhou a tela Liberar para o Comercial, com as empresas de conciliação fechada. Em cada empresa " +
      "você aperta Iniciar e o tempo conta como na inspeção. Para cada risco confirmado, escolhe uma ou mais intervenções " +
      "do novo catálogo, com modalidade, responsável e prazo, escreve o parecer com ajuda da IA e conclui. O vendedor só " +
      "vê depois de concluído, e dá para reabrir informando o motivo.",
    onde: "Consolidação › Liberar para o Comercial e Consolidação › Intervenções",
    impacto: "A liberação da inspeção e da AEP continua igual.",
    versoes: ["0.3.233", "0.3.235"],
  },
  {
    id: "ia-modelos-groq",
    data: "2026-11-05",
    tipo: "correcao",
    titulo: "IA: leitura de foto de máquina volta a funcionar",
    texto:
      "O fornecedor da IA retirou do ar os modelos que o sistema usava. A leitura de foto da Apreciação de Máquinas e " +
      "da aba Máquinas da inspeção estava sem modelo e voltou a funcionar. As demais sugestões de IA ficam com os " +
      "modelos que continuam disponíveis e ganham uma terceira opção de reserva.",
    onde: "Apreciação de Máquinas, Inspeções › Máquinas e os botões de IA dos laudos",
    versoes: ["0.3.234"],
  },
  {
    id: "escala-adicionar-supervisor-no-padrao",
    data: "2026-11-04",
    tipo: "melhoria",
    titulo: "Adicionar supervisor direto no Padrão Semanal",
    texto:
      "O Padrão Semanal ganhou o botão \"Adicionar supervisor\". Ele abre o mesmo cadastro da Configuração: você " +
      "escolhe a conta do painel e a pessoa entra como nova linha do quadro. No mesmo botão dá para trazer de volta " +
      "quem tinha sido inativado.",
    onde: "Escala › Padrão semanal",
    impacto: "Quem já está no quadro continua igual.",
    versoes: ["0.3.232"],
  },
  {
    id: "correcoes-config-psicossocial-escala",
    data: "2026-11-04",
    tipo: "correcao",
    titulo: "Psicossocial e Escala: correções nas configurações",
    texto:
      "Desativar todos os agravos ou todas as medidas recomendadas deixa a lista da Análise vazia, em vez de trazer a " +
      "base inteira de volta. Excluir uma ação do plano avisa quantos \"Como\" vão junto e que eles não voltam pela " +
      "Lixeira. Na Escala, o dia gravado numa unidade desativada mostra o nome dela marcado (inativa), e \"Limpar o " +
      "dia\" do padrão semanal usa a data escolhida na tela, não mais a de hoje. Textos de ajuda corrigidos nos " +
      "supervisores, nas unidades e nas regras.",
    onde: "Psicossocial › Configurações e Escala › Configuração",
    versoes: ["0.3.231"],
  },
  {
    id: "config-aet-aep-correcoes",
    data: "2026-11-04",
    tipo: "correcao",
    titulo: "Configurações da AET e da Biblioteca da AEP mais seguras",
    texto:
      "Salvar as perguntas QPS não muda mais o número das outras, então as respostas dos laudos ficam no lugar. " +
      "Restaurar o checklist OWAS mantém as perguntas criadas, e o trabalho predominante editado sai no laudo e no PDF. " +
      "Nos 13 Fatores, os campos que o laudo não usa ficaram só leitura, e restaurar pede confirmação. " +
      "Na Biblioteca psicossocial, mudar o texto de uma opção avisa antes e leva junto o padrão dos fatores.",
    onde: "AET › Config. OWAS e Config. 13 Fatores; AEP › Biblioteca psicossocial",
    versoes: ["0.3.230"],
  },
  {
    id: "correcoes-configuracoes-sistema",
    data: "2026-11-04",
    tipo: "correcao",
    titulo: "Configurações do Sistema: correções achadas na revisão das telas",
    texto:
      "As Listas auxiliares passam a valer no formulário de risco. Renomear tipo de risco, probabilidade ou " +
      "severidade leva o nome novo para os riscos já gravados, e a matriz não perde mais o ajuste manual. O PGR " +
      "mostra o texto das perguntas customizadas. Trocar o certificado A1 só apaga o antigo depois de salvar, " +
      "\"Aplicar padrão\" em Funções grava tudo ou nada, o Portal SST ganhou link no menu e o prazo sai com data.",
    onde: "Sistema",
    versoes: ["0.3.229"],
  },
  {
    id: "usuarios-escrita-so-admin",
    data: "2026-11-04",
    tipo: "correcao",
    titulo: "Cadastro de usuários protegido no banco",
    texto:
      "Só administradores alteram contas de usuário, também direto no banco. No portal do cliente, a pessoa " +
      "continua trocando o próprio nome e cargo em Meu perfil.",
    onde: "Sistema e Portal do cliente",
    versoes: ["0.3.228"],
  },
  {
    id: "correcoes-gestao",
    data: "2026-11-04",
    tipo: "correcao",
    titulo: "Gestão: correções achadas na revisão das telas",
    texto:
      "Quem tem o nível ver e comentar já consegue comentar. Pôr responsável pela lista ou pela ação em massa agora " +
      "cria o responsável de verdade (a pessoa é avisada e a tarefa entra na agenda dela), e quem edita a lista pode " +
      "atribuir outros membros. A Caixa de entrada mostra a aprovação sem aprovador só a quem pode decidir. Salvar a " +
      "tarefa não apaga mais o que uma automação mudou, e mudar o status pela lista respeita as dependências. Mensagens " +
      "de erro com acento, números da automação que não voltam ao digitar, aviso ao trocar o código de um modelo e " +
      "renomear espaço ou pasta sem perder o texto.",
    onde: "Gestão",
    versoes: ["0.3.227"],
  },
  {
    id: "dicas-configuracoes-modulos",
    data: "2026-11-04",
    tipo: "melhoria",
    titulo: "Dicas nas configurações da AET, na Biblioteca da AEP e na Escala",
    texto:
      "Config. OWAS, Config. 13 Fatores, a Biblioteca psicossocial da AEP e a Configuração da Escala (unidades, " +
      "supervisores, feriados e regras) ganharam a dica de como preencher cada campo.",
    onde: "AET, AEP e Escala",
    versoes: ["0.3.226"],
  },
  {
    id: "dicas-configuracoes-sistema",
    data: "2026-11-04",
    tipo: "melhoria",
    titulo: "Dicas de preenchimento nas Configurações do Sistema",
    texto:
      "Usuários, Funções, Tipos de risco, Catálogo, Perguntas, Matrizes, Portal SST e o editor de capítulo do " +
      "Texto padrão ganharam a dica de como preencher cada campo: passe o mouse ou toque no nome do campo.",
    onde: "Sistema",
    versoes: ["0.3.225"],
  },
  {
    id: "trava-config-por-endereco",
    data: "2026-11-04",
    tipo: "correcao",
    titulo: "Telas de configuração fechadas também pelo endereço",
    texto:
      "As telas de configuração da AET, da AEP, dos Químicos e do QPS, que o menu já escondia de quem não " +
      "supervisiona, agora não abrem nem digitando o endereço. A área Sistema só mostra a tela depois de confirmar " +
      "o acesso.",
    onde: "AET, AEP, Químicos, QPS e Sistema",
    versoes: ["0.3.224"],
  },
  {
    id: "dicas-gestao-automacoes",
    data: "2026-11-04",
    tipo: "melhoria",
    titulo: "Dicas de preenchimento nas automações e nos acessos da Gestão",
    texto:
      "As automações (quando roda cada gatilho, filtros, condição, ações, agenda e SLA) e as telas de acesso (dar " +
      "acesso, copiar de outra pessoa, motivo, equipes) ganharam a dica de como preencher cada campo.",
    onde: "Gestão",
    versoes: ["0.3.222"],
  },
  {
    id: "dicas-gestao-tarefa",
    data: "2026-11-04",
    tipo: "melhoria",
    titulo: "Dicas de preenchimento na tarefa e nos formulários da Gestão",
    texto:
      "A janela da tarefa (datas e horas, prioridade, status, responsáveis, seguidores, recorrência, etiquetas, " +
      "subtarefas), a configuração e o formulário público, os modelos de checklist e as opções dos campos ganharam a " +
      "dica de como preencher, dizendo quem é avisado e o que vai para a Google Agenda.",
    onde: "Gestão",
    versoes: ["0.3.221"],
  },
  {
    id: "correcoes-apreciacao",
    data: "2026-11-03",
    tipo: "correcao",
    titulo: "Apreciação de Máquinas: correções e mais dados no PDF",
    texto:
      "Abrir outro laudo não mantém mais a máquina do laudo anterior (o risco novo podia ir para a máquina errada); " +
      "enviar foto ou salvar no painel não apaga a identificação ainda não salva; o item livre nasce na máquina " +
      "aberta; gerar ações, o parecer da IA e o Sugerir risco residual usam todas as máquinas; mudar POD, FEP ou GPD " +
      "não troca a classificação já gravada. No PDF entram Componentes, Limites, NPE, Sistemas de segurança e a " +
      "Notificação SIT/MTE, quando preenchidos, e o risco residual com rótulo. Prioridade e status com acento. A nova " +
      "apreciação já grava o título padrão e a cidade da empresa.",
    onde: "Apreciação de Máquinas",
    versoes: ["0.3.220"],
  },
  {
    id: "dicas-apreciacao-maquinas",
    data: "2026-11-03",
    tipo: "melhoria",
    titulo: "Dicas de preenchimento na Apreciação de Máquinas",
    texto:
      "Nova apreciação, Dados gerais, Identificação da máquina, a ficha de cada máquina, Item livre, a tabela de " +
      "riscos HRN, os itens do checklist, a Conclusão e o Plano de Adequação ganharam a dica de como preencher cada " +
      "campo, dizendo o que sai no PDF e quando cada coisa é gravada.",
    onde: "Apreciação de Máquinas",
    versoes: ["0.3.219"],
  },
  {
    id: "correcoes-drps-qps",
    data: "2026-11-03",
    tipo: "correcao",
    titulo: "DRPS e Questionário psicossocial: correções achadas na revisão das telas",
    texto:
      "DRPS: concluir por qualquer caminho agora grava a data da capa (os 2 relatórios concluídos sem data foram " +
      "acertados); a Análise não perde mais agravos, medidas e fontes ainda não salvos; o Responsável do Monitoramento " +
      "fica no setor certo; itens do catálogo não voltam como texto livre; a impressão da Análise não mostra mais " +
      "código na Conclusão Geral. Nos dois módulos: trocar o ano do Plano anual avisa antes de descartar, e " +
      "\"Concluído\" aparece com acento. Questionário: Respondentes só para quem pode editar; a tela Resultados só " +
      "mostra (o ajuste da probabilidade fica na Análise); a capa ganhou as variáveis do questionário; a IA da " +
      "conclusão recebe o CRP.",
    onde: "DRPS e Questionários psicossociais",
    versoes: ["0.3.218"],
  },
  {
    id: "dicas-qps",
    data: "2026-11-03",
    tipo: "melhoria",
    titulo: "Dicas de preenchimento no Questionário psicossocial",
    texto:
      "Nova aplicação, os dados da aplicação, Análise, Plano anual, Monitoramento, Revisão, Plano de ação 5W2H, " +
      "Respondentes e Tipos de questionário ganharam a dica de como preencher cada campo, dizendo o que sai no " +
      "laudo e onde cada coisa é gravada.",
    onde: "Questionários psicossociais",
    versoes: ["0.3.217"],
  },
  {
    id: "dicas-drps",
    data: "2026-11-03",
    tipo: "melhoria",
    titulo: "Dicas de preenchimento no DRPS",
    texto:
      "Novo relatório, Metadados, a barra do Dashboard e da Análise, Fontes geradoras, Conclusões, Dados, Plano anual, " +
      "Plano de ação 5W2H, Monitoramento, Revisão e o editor de Capa ganharam a dica de como preencher cada campo, " +
      "dizendo o que sai no laudo e onde cada coisa é gravada.",
    onde: "DRPS",
    versoes: ["0.3.216"],
  },
  {
    id: "correcoes-aet-aep",
    data: "2026-11-03",
    tipo: "correcao",
    titulo: "AET e AEP: correções achadas na revisão das telas",
    texto:
      "AET: as telas Setores e Análise não apagam mais o que a outra gravou; o Visualizador não edita a tela " +
      "Psicossocial nem o bloco QPS; o Gerar Laudo pede para salvar quando a validade mudou; prioridade e status do " +
      "Plano de Ação aparecem com acento; e as Seções 2 a 12 saíram da aba Dados (o texto do laudo é editado em " +
      "Texto padrão da AET). AEP: arrastar um setor grava só a nova ordem; setor sem nome e análise sem responsável " +
      "não salvam; trocar o responsável não deixa o registro do anterior; excluir setor pede confirmação; e o endereço " +
      "editado na análise passa a sair na Identificação do laudo.",
    onde: "AET e AEP",
    versoes: ["0.3.215"],
  },
  {
    id: "dicas-aep",
    data: "2026-11-03",
    tipo: "melhoria",
    titulo: "Dicas de preenchimento na AEP",
    texto:
      "Nova análise, Dados, Checklist de gestão e a aba Setores (coleta, sinais, matriz, motivo do N/I, origem da " +
      "evidência, Inventário de risco, parecer e recomendações) ganharam a dica de como preencher cada campo, " +
      "dizendo o que sai no laudo e o que vai só para a planilha ou para a IA.",
    onde: "AEP",
    versoes: ["0.3.214"],
  },
  {
    id: "dicas-aet",
    data: "2026-11-03",
    tipo: "melhoria",
    titulo: "Dicas de preenchimento na AET",
    texto:
      "Novo laudo, Dados, Setores, QPS, Fatores psicossociais, Análise e Plano de Ação ganharam a dica de como preencher " +
      "cada campo, inclusive o que sai no laudo e quais blocos têm botão de salvar próprio: passe o mouse (ou chegue " +
      "com Tab) no nome sublinhado com pontinhos.",
    onde: "AET",
    versoes: ["0.3.213"],
  },
  {
    id: "dicas-epi",
    data: "2026-11-03",
    tipo: "melhoria",
    titulo: "Dicas de preenchimento no módulo EPI",
    texto:
      "Catálogo, Estoque, Entregas, Colaboradores, Transferências e Assinatura ganharam a dica de como preencher cada " +
      "campo: passe o mouse (ou chegue com Tab) no nome sublinhado com pontinhos.",
    onde: "EPI",
    versoes: ["0.3.212"],
  },
  {
    id: "dicas-editor-inspecao",
    data: "2026-11-03",
    tipo: "melhoria",
    titulo: "Dicas de preenchimento em todas as abas da inspeção",
    texto:
      "Setor, Cargo, EPI/EPC, Extintor, Treinamento, Máquinas, Responsáveis, Complemento e Foto ganharam a dica de " +
      "como preencher cada campo: passe o mouse (ou chegue com Tab) no nome sublinhado com pontinhos.",
    onde: "Inspeções",
    versoes: ["0.3.211"],
  },
  {
    id: "dicas-riscos-inspecao",
    data: "2026-11-03",
    tipo: "melhoria",
    titulo: "Dicas de preenchimento no Risco e na Nova inspeção",
    texto:
      "Os campos do formulário de Risco (tipo, setores, agente, fonte geradora, matriz, probabilidade, severidade, " +
      "medições, dados de químicos e os demais) e da tela Nova inspeção ganharam a dica de como preencher: passe o " +
      "mouse (ou chegue com Tab) no nome sublinhado com pontinhos.",
    onde: "Inspeções",
    versoes: ["0.3.210"],
  },
  {
    id: "casca-sem-moldura",
    data: "2026-11-03",
    tipo: "melhoria",
    titulo: "Sem a faixa escura em volta da tela",
    texto:
      "A área de conteúdo voltou a encostar no topo e na borda direita da janela: saiu a faixa azul-marinho que " +
      "aparecia em cima e à direita, como uma moldura preta. O menu lateral continua no azul-marinho.",
    onde: "Todas as telas",
    versoes: ["0.3.209"],
  },
  {
    id: "encantamento",
    data: "2026-11-03",
    tipo: "melhoria",
    titulo: "Pequenos toques: comemoração ao concluir, cartões com profundidade e modo escuro revisado",
    texto:
      "Ao concluir uma inspeção ou um documento, finalizar um relatório de Conformidade ou de Não Conformidade, " +
      "finalizar uma Apreciação de máquinas ou assinar um documento, um confete discreto sai de perto do aviso de " +
      "sucesso. Os cartões da Visão geral ganham uma leve profundidade ao passar o mouse. No modo escuro, botões e " +
      "linhas de lista não clareiam mais de repente, e o contorno dos campos em foco ficou azul. Com \"reduzir " +
      "movimento\" ligado no sistema, o app para todas as animações (só o ícone de carregando continua girando).",
    onde: "Todo o sistema",
    versoes: ["0.3.208"],
  },
  {
    id: "visao-geral-vivo",
    data: "2026-11-03",
    tipo: "novidade",
    titulo: "Visão geral viva: radar de vencimentos, empresas por situação e \"Acontecendo agora\"",
    texto:
      "A Visão geral ganhou três partes que se mexem. O radar de vencimentos mostra cada documento como um ponto: os " +
      "vencidos no centro, depois os que vencem em até 30 dias e em 31 a 60 dias; passe o mouse para ver qual é e clique " +
      "para abrir. Ao lado fica o contador de riscos altos das inspeções. O painel de empresas mostra um ponto por empresa, " +
      "agrupado por cidade, na cor da pior situação dos documentos dela. E \"Acontecendo agora\" lista o que a equipe " +
      "acabou de fazer nos documentos, atualizando sozinho a cada 30 segundos. Com \"reduzir movimento\" ligado no " +
      "sistema, nada pisca.",
    onde: "Visão geral",
    versoes: ["0.3.207"],
  },
  {
    id: "visao-geral-pulso",
    data: "2026-11-03",
    tipo: "novidade",
    titulo: "Pulso de segurança na Visão geral",
    texto:
      "A Visão geral ganhou uma nota de 0 a 100 com uma linha de batimento: 70% vem dos documentos com validade em dia " +
      "(em dia ou a vencer) e 30% das ações 5W2H abertas dentro do prazo. De 85 para cima é Em dia, de 60 a 84 Atenção e " +
      "abaixo de 60 Crítico. Passe o mouse no título para ver de onde a nota vem. Documentos sem validade informada não " +
      "entram na conta.",
    onde: "Visão geral",
    versoes: ["0.3.206"],
  },
  {
    id: "visao-geral-bento",
    data: "2026-11-03",
    tipo: "melhoria",
    titulo: "Visão geral reorganizada: o que exige ação agora vem primeiro",
    texto:
      "A Visão geral abre com o bloco \"O que exige ação agora\": os documentos vencidos (os mais atrasados no topo) e " +
      "os que vencem em até 30 dias, cada um com o atalho Resolver. Ao lado ficam a saúde dos documentos, o contador de " +
      "dias sem acidente com afastamento (das empresas que você vê) e os totais de empresas, inspeções e laudos. O menu " +
      "desta tela também ficou no azul-marinho da JCN.",
    onde: "Visão geral (página inicial)",
    versoes: ["0.3.205"],
  },
  {
    id: "skin-casca-inset",
    data: "2026-11-03",
    tipo: "melhoria",
    titulo: "Visual: o conteúdo agora fica numa folha ao lado do menu",
    texto:
      "No computador, o menu marinho continua em volta da tela e o conteúdo de cada módulo fica numa folha clara com " +
      "cantos arredondados, com a barra azul no topo. A folha acompanha o menu aberto, recolhido ou com a largura " +
      "ajustada. O fundo das telas também deixou o tom esverdeado. No celular e na impressão nada muda.",
    onde: "Todos os módulos e a Gestão",
    versoes: ["0.3.204"],
  },
  {
    id: "dicas-campos-empresas",
    data: "2026-11-03",
    tipo: "novidade",
    titulo: "Dicas de preenchimento no cadastro de Empresas",
    texto:
      "No cadastro de Empresas, os nomes dos campos com um sublinhado pontilhado têm dica. Passe o mouse, chegue com Tab " +
      "ou toque no nome do campo para ver, em uma ou duas linhas, como preencher. Esc fecha a dica. As dicas vão chegar " +
      "aos outros módulos aos poucos.",
    onde: "Empresas › Nova / Editar Empresa",
    versoes: ["0.3.203"],
  },
  {
    id: "skin-azul-documentos",
    data: "2026-11-03",
    tipo: "atencao",
    titulo: "Laudos e relatórios impressos agora saem em azul",
    texto:
      "Os títulos de capítulo e de seção, as faixas de cabeçalho das tabelas e os rótulos dos laudos (DRPS, QPS, AEP, " +
      "AET, Conformidade, Não conformidade, Máquinas, Químicos, relatório e Versão PGR da inspeção) passaram do verde " +
      "para o azul-marinho da JCN, na tela e no PDF. O verde continua onde tem significado: conforme, risco baixo, " +
      "concluído e a zona verde da AET. Os PDFs já emitidos e assinados não mudam; só os gerados a partir de agora.",
    onde: "Laudos, relatórios impressos e PDFs",
    versoes: ["0.3.202"],
  },
  {
    id: "skin-azul-base",
    data: "2026-11-02",
    tipo: "melhoria",
    titulo: "Visual: o sistema fica todo no azul da JCN",
    texto:
      "O menu lateral, a barra do topo dos módulos, a tela de Módulos, o login e os fundos claros de destaque deixaram " +
      "o verde antigo e passaram para o azul e o marinho da JCN. Nos Questionários, no DRPS, na AEP, na AET nos relatórios de Conformidade e Não conformidade, nas Inspeções, na Apreciação de Máquinas, em Químicos, em Equipamentos e na Frota, os botões, campos e seleções também ficaram azuis. O verde continua só onde tem significado, como " +
      "concluído, em dia ou risco baixo. Impressões e PDFs não mudaram.",
    onde: "Todo o sistema",
    versoes: ["0.3.194", "0.3.195", "0.3.196", "0.3.197", "0.3.198", "0.3.199", "0.3.200"],
  },
  {
    id: "lote-painel-historico-documento",
    data: "2026-11-02",
    tipo: "novidade",
    titulo: "Histórico: veja quem mudou o quê em cada documento",
    texto:
      "Os documentos ganharam o botão Histórico: inspeção, empresa, AEP, AET, DRPS, QPS, Conformidade, Não " +
      "conformidade, Apreciação NR-12, Químicos, Investigação de acidente, Equipamento e Veículo. Ele mostra, dia a " +
      "dia, quem criou, editou ou excluiu o documento e os itens dele (setores, riscos, fotos, ações…), com o antes e " +
      "o depois de cada campo. Vê o histórico quem consegue abrir o documento. Na Auditoria, o botão Exportar XLSX " +
      "baixa todos os eventos dos filtros escolhidos.",
    onde: "Botão Histórico no topo de cada documento e Sistema › Auditoria",
    versoes: ["0.3.193"],
  },
  {
    id: "lote-painel-gestao-automacoes",
    data: "2026-11-02",
    tipo: "novidade",
    titulo: "Gestão: Funcionários por produto, automação pausada que volta sozinha e campos de outro quadro",
    texto:
      "Nas Automações do quadro, a nova aba Funcionários por produto liga cada funcionário aos produtos que ele cuida: " +
      "as subtarefas criadas pelo modelo daquele produto já nascem com ele como responsável, e ele é avisado. A ação " +
      "também aceita escolher o responsável na hora. A automação que fica incompleta enquanto você edita é pausada " +
      "e volta a rodar sozinha quando você completa; se ficar 15 minutos parada, quem mexeu recebe um aviso. A tarefa " +
      "criada a partir de outro quadro mostra, só para leitura, os campos que vieram de lá.",
    onde: "Gestão › Configurar › Automações e janela da tarefa",
    versoes: ["0.3.192"],
  },
  {
    id: "lote-painel-gestao-subtarefas-acessos",
    data: "2026-11-02",
    tipo: "melhoria",
    titulo: "Gestão: responsável de subtarefa é avisado, recusa vira correção e busca em Membros e acessos",
    texto:
      "Quem é colocado como responsável de uma subtarefa recebe o aviso de atribuição e passa a ver a tarefa em " +
      "Minhas tarefas e na Agenda. Recusar uma aprovação cria a subtarefa \"Corrigir a recusa\" para quem pediu, e a " +
      "tarefa fica segurada até a correção. Em Membros e acessos, as abas Por pessoa e Por lista ganharam busca e o " +
      "botão de tirar a pessoa da lista.",
    onde: "Gestão JCN Consultoria",
    versoes: ["0.3.192"],
  },
  {
    id: "lote-painel-copia-completa",
    data: "2026-11-02",
    tipo: "melhoria",
    titulo: "Copiar inspeção leva tudo, inclusive a AEP e a AET",
    texto:
      "A cópia para outra empresa e a revisão agora levam também treinamentos, complementos, PAE, extintores e máquinas, " +
      "além de setores, cargos, riscos, EPIs, responsáveis e fotos. A AEP e a AET da inspeção também podem ir junto: " +
      "entram na empresa destino como Rascunho, com a data de hoje. Você escolhe o que levar na janela da cópia.",
    onde: "Nova inspeção (cópia ou revisão) e Editor da inspeção › Copiar p/ Empresa",
    versoes: ["0.3.191"],
  },
  {
    id: "lote-painel-epi-setores-associar",
    data: "2026-11-02",
    tipo: "melhoria",
    titulo: "EPI em vários setores de uma vez, Associar-me e menu com largura ajustável",
    texto:
      "Um EPI ou EPC pode ser lançado em vários setores de uma vez, e a aba EPIs fica agrupada por setor e risco, com " +
      "filtro de setor. No card Documento (SGG), quem não é supervisor pode se associar ao documento com Associar-me. " +
      "O menu lateral pode ficar mais largo ou mais estreito arrastando a borda; dois cliques na borda voltam ao padrão.",
    onde: "Aba EPIs da inspeção, relatório da inspeção e menu lateral",
    versoes: ["0.3.191"],
  },
  {
    id: "lote-painel-relacao-maquinas",
    data: "2026-11-02",
    tipo: "atencao",
    titulo: "Relação de Máquinas vem direto das inspeções",
    texto:
      "A Relação de Máquinas (NR-12, item 1.7 \"a\") passa a listar as máquinas da aba Máquinas das inspeções, a " +
      "inspeção mais recente de cada empresa. A tela é só de consulta: cada linha abre a aba Máquinas da inspeção para " +
      "corrigir. Saíram o cadastro avulso, o Importar de inspeção e o botão Enviar p/ Apreciação NR-12 da inspeção.",
    onde: "Apreciação de Máquinas › Relação de Máquinas",
    versoes: ["0.3.191"],
  },
  {
    id: "lote-painel-inspecoes-treinamento",
    data: "2026-11-02",
    tipo: "correcao",
    titulo: "Inspeções: ordem pela data da visita e formulário de treinamento que não apaga mais",
    texto:
      "\"Mais recentes\" na lista de Inspeções e em Minhas inspeções passa a ordenar pela data da visita (a coluna Data), " +
      "não pela data em que a inspeção foi cadastrada. No formulário de treinamento, o que você digita não some mais " +
      "quando a inspeção recarrega no meio do preenchimento.",
    onde: "Inspeções, Minhas inspeções e aba Treinamentos da inspeção",
    versoes: ["0.3.190"],
  },
  {
    id: "lote-painel-gestao",
    data: "2026-11-02",
    tipo: "melhoria",
    titulo: "Gestão: pesquisar listas, Produtos em NRs e Outros e quadros grandes sem erro",
    texto:
      "O menu lateral da Gestão ganhou uma barra para pesquisar as listas pelo nome da lista, da pasta ou do espaço. " +
      "Campos de múltipla escolha com muitas opções, como Produtos, ficam separados em NRs e Outros, com busca, e o que " +
      "estiver marcado aparece mesmo que a opção tenha saído da lista. Quadros com muitas tarefas carregam anexos e " +
      "tempos em lotes, sem o erro de carregamento. A janela de Automações ficou quadrada e não muda de tamanho ao " +
      "trocar de aba, e o Esc fecha só a lista aberta, não a janela inteira.",
    onde: "Gestão JCN Consultoria",
    versoes: ["0.3.190"],
  },
  {
    id: "lote-painel-quimicos-assinatura-usuarios",
    data: "2026-11-02",
    tipo: "melhoria",
    titulo: "Químicos, assinatura, Usuários e Dimensionamento: ajustes",
    texto:
      "Análise de Químicos: a FISPQ com acento \"solto\" volta a puxar nome, forma física e concentração, e a análise " +
      "ganhou o botão Laudo / PDF no topo. Assinar PDF e Assinar com imagem mostram só o seu nome para quem assina " +
      "apenas por si, e avisam antes se falta o certificado. Em Usuários, o acesso à Gestão fica dentro de Acesso aos " +
      "módulos (unidades e setores continuam em Gestão › Membros e acessos). No Dimensionamento, a linha do gráfico de " +
      "prazos passa a ser a equipe que continua, sem quem saiu no mês.",
    onde: "Análise de Químicos, assinaturas de documentos, Usuários e Dimensionamento",
    versoes: ["0.3.190"],
  },
  {
    id: "inspecao-copia-data-de-hoje",
    data: "2026-10-30",
    tipo: "correcao",
    titulo: "Copiar para outra empresa: a nova inspeção fica com a data de hoje",
    texto:
      "Ao copiar uma inspeção para outra empresa, a nova inspeção passa a ter a data do dia da cópia, e não mais a data " +
      "da inspeção de origem. Antes ela aparecia como aberta há muitos dias e entrava no mês errado dos gráficos.",
    onde: "Editor da inspeção › Copiar p/ Empresa",
    versoes: ["0.3.189"],
  },
  {
    id: "documento-painel-tempo",
    data: "2026-10-30",
    tipo: "melhoria",
    titulo: "Documento: painel de tempo em destaque",
    texto:
      "O card Documento (SGG) do relatório ganhou um painel de tempo. Uma faixa colorida mostra a situação: verde com " +
      "cronômetro em segundos quando o seu tempo está correndo, azul quando outra pessoa está trabalhando, âmbar quando " +
      "está aguardando o cliente, cinza quando está pausado ou não iniciado, e índigo quando foi entregue. Iniciar, " +
      "Retomar e Pausar ficam na própria faixa. Logo abaixo aparecem os indicadores (trabalhado, você hoje, aguardando " +
      "cliente, sessões e pessoas). A linha do tempo, o tempo por pessoa e a lista das sessões ficam em Detalhes, que " +
      "abre e fecha. O botão de levar para o canto transforma o painel numa janelinha flutuante, que dá para arrastar, " +
      "com o cronômetro e o Pausar. Ela também aparece sozinha quando o seu tempo está correndo e você rola o documento. " +
      "Ao Liberar ou Concluir o documento, o cronômetro para na hora.",
    onde: "Relatório da inspeção (card Documento SGG)",
    versoes: ["0.3.186", "0.3.187", "0.3.188"],
  },
  {
    id: "documento-desfazer-conclusao",
    data: "2026-10-30",
    tipo: "melhoria",
    titulo: "Documento: confirmação ao concluir e Desfazer por 10 minutos",
    texto:
      "O botão Concluir do documento agora pede confirmação. Se mesmo assim o documento for concluído por engano, quem " +
      "concluiu vê o botão Desfazer conclusão por 10 minutos: o documento volta para Em elaboração, o tempo de trabalho " +
      "continua de onde parou e ele deixa de contar como emitido no mês. Depois dos 10 minutos, só um supervisor reabre.",
    onde: "Relatório da inspeção (card Documento SGG)",
    versoes: ["0.3.185"],
  },
  {
    id: "documento-tempo-correcao-indicadores",
    data: "2026-10-30",
    tipo: "novidade",
    titulo: "Tempo nos documentos: correção pelo supervisor e indicadores no Dashboard",
    texto:
      "No relatório, o card Documento (SGG) lista as sessões de trabalho de cada pessoa. O supervisor corrige o início ou o fim " +
      "de uma sessão (por exemplo, quando alguém esqueceu o cronômetro ligado), com justificativa obrigatória, e o horário " +
      "anterior fica guardado. No Dashboard, a nova página Tempo nos documentos mostra quem está trabalhando agora, os " +
      "documentos parados há 3 dias ou mais, as horas apontadas por mês e por pessoa e o tempo médio por complexidade dos " +
      "documentos entregues, uma base para prever prazos.",
    onde: "Relatório da inspeção (card Documento) e Dashboard › Situação por colaborador › Tempo nos documentos",
    impacto: "Correção e página de indicadores só para supervisores e administradores.",
    versoes: ["0.3.183", "0.3.184"],
  },
  {
    id: "documento-apontamento-tempo",
    data: "2026-10-30",
    tipo: "novidade",
    titulo: "Documento: controle do tempo trabalhado (Iniciar, Pausar, Retomar)",
    texto:
      "O Iniciar do documento agora conta o tempo de trabalho de cada associado. Iniciar ou Retomar abre o documento com o " +
      "cronômetro correndo, e Pausar pede o motivo: pausa, aguardando cliente, aguardando informação do técnico, outra " +
      "prioridade ou fim do expediente. Com 30 minutos sem atividade, a sessão pausa sozinha. O tempo \"aguardando cliente\" " +
      "aparece à parte e não entra no tempo trabalhado. Minhas inspeções mostra o trabalhado de cada documento e o total de " +
      "hoje; o card Documento (SGG) mostra o tempo de cada pessoa. O associado abre o documento com o tempo contando.",
    onde: "Minhas inspeções (aba Como associado) e o relatório da inspeção",
    impacto: "Supervisores e administradores abrem o documento direto. Documento entregue abre para leitura.",
    versoes: ["0.3.182"],
  },
  {
    id: "inspecoes-acoes-supervisor-iniciar",
    data: "2026-10-30",
    tipo: "melhoria",
    titulo: "Inspeções: ações só para supervisores; associado abre o documento depois de Iniciar",
    texto:
      "Na lista de Inspeções, a coluna Ações (Editar, Relatório e Excluir) e a troca de prioridade e complexidade ficam só " +
      "para supervisores e administradores. Técnicos e associados consultam a lista e trabalham pela tela Minhas inspeções. " +
      "O associado só abre o documento (relatório e Versão PGR) depois de apertar Iniciar: em Minhas inspeções o botão " +
      "Abrir documento aparece depois do Iniciar, e quem chega ao documento por outro caminho vê o aviso com o botão Iniciar. " +
      "O botão Nova Inspeção fica nas duas telas, Inspeções e Minhas inspeções, para quem pode criar inspeção.",
    onde: "Inspeções e Minhas inspeções",
    impacto: "Supervisores e administradores continuam com tudo como antes.",
    versoes: ["0.3.180", "0.3.181"],
  },
  {
    id: "inspecoes-acoes-fixas",
    data: "2026-10-30",
    tipo: "melhoria",
    titulo: "Inspeções: botões de ação sempre à vista na lista",
    texto:
      "Na lista de Inspeções, a coluna Ações (Editar, Relatório e Excluir) agora fica presa à direita. Com nome de empresa " +
      "longo, zoom no navegador ou tela menor, a tabela rola de lado e os botões continuam à vista. As colunas ficaram um " +
      "pouco mais próximas, e a tabela cabe sem rolagem em mais telas.",
    onde: "Inspeções",
    versoes: ["0.3.179"],
  },
  {
    id: "conciliacao-pdf-revisao",
    data: "2026-10-29",
    tipo: "melhoria",
    titulo: "Conciliação DRPS/QPS × AEP: PDF para o PGR e avisos de revisão",
    texto:
      "Cada conciliação fechada tem agora o seu PDF, para anexar ao PGR: documentos comparados, método, resumo, os pareceres " +
      "setor por setor e as ações do Plano de Ação com responsável, prazo e situação. A página também avisa quando é hora de " +
      "revisar: documento com 2 anos ou mais (NR-01, 1.5.4.4.6), AEP e questionário com 1 ano ou mais de diferença, e documento " +
      "mais recente que os do último fechamento. Na lista, a coluna Revisão e o filtro Precisa revisar.",
    onde: "Consolidação › Conciliação DRPS/QPS × AEP (botão PDF em Conciliações fechadas)",
    impacto: "Só leitura: o PDF sai da foto gravada no fechamento. Nada muda na AEP, no DRPS ou no QPS.",
    versoes: ["0.3.178"],
  },
  {
    id: "conciliacao-parecer-nr01-nr17",
    data: "2026-10-29",
    tipo: "melhoria",
    titulo: "Conciliação DRPS/QPS × AEP: parecer, ação no plano e histórico (NR-01 e NR-17)",
    texto:
      "Cada divergência entre o questionário e a AEP agora recebe um parecer: Confirmar no inventário do PGR, Aprofundar com AET " +
      "ou Descartar com justificativa, e Confirmar ou AET podem criar a ação 5W2H no Plano de Ação. A tabela abre pelo que mais " +
      "pede atenção, mostra quantos responderam frente aos expostos do setor (com aviso de baixa representatividade) e indica quando " +
      "a divergência sugere AET (NR-17). Setores escritos de outro jeito podem ser ligados na própria página, com sugestão de pares " +
      "parecidos. Fechar a conciliação guarda uma foto com documentos, régua, resultados e pareceres, que fica no histórico. Na lista, " +
      "as colunas Pareceres e Fechada em e o filtro Falta parecer ou ação.",
    onde: "Consolidação › Conciliação DRPS/QPS × AEP",
    impacto: "Qualquer pessoa que edita a empresa dá parecer, liga setores e fecha a conciliação. Nada muda na AEP, no DRPS ou no QPS.",
    versoes: ["0.3.176", "0.3.177"],
  },
  {
    id: "conciliacao-drps-qps-aep",
    data: "2026-10-29",
    tipo: "novidade",
    titulo: "Consolidação: Conciliação DRPS/QPS × AEP",
    texto:
      "Nova página no módulo Consolidação, abaixo de Por empresa. Ela lista as empresas com AEP ou questionário concluído e " +
      "compara, setor por setor e fator por fator, o que o DRPS e o QPS (a percepção de quem trabalha) apontam com o que a AEP " +
      "(a observação do técnico) viu. Cada cruzamento sai como Convergente, Nível divergente, Só questionário, Só AEP ou Sem " +
      "indicação, com DRPS e QPS em colunas separadas. A página abre nas divergências e mostra os setores que aparecem numa fonte só.",
    onde: "Consolidação › Conciliação DRPS/QPS × AEP",
    versoes: ["0.3.174", "0.3.175"],
  },
  {
    id: "dashboard-revisao-colaborador",
    data: "2026-10-28",
    tipo: "melhoria",
    titulo: "Dashboard: números por unidade e a situação de cada colaborador",
    texto:
      "A tela principal do Dashboard agora tem o filtro de Unidade, como as telas de detalhe, e todos os cartões seguem a unidade escolhida. " +
      "O novo quadro Situação por colaborador mostra, para cada pessoa, o que está aberto em campo, o que está parado há mais de 30 dias, " +
      "os documentos não iniciados e em elaboração, o que foi entregue no mês, os itens críticos e os prazos vencidos. " +
      "Em Documentos por Situação há a fatia Aguardando campo, para o documento cuja inspeção ainda não terminou. " +
      "A Atividade recente mostra as inspeções alteradas por último, com o técnico de campo e os associados do documento. " +
      "Os cartões de KPI abrem a lista de Inspeções já filtrada, e o botão Atualizar recarrega a tela inteira.",
    onde: "Painel › Dashboard",
    impacto:
      "Os números da tela principal passam a ser da unidade ativa (como no detalhe). O aviso de Em Andamento só aparece quando há inspeção parada há mais de 30 dias.",
    versoes: ["0.3.173"],
  },
  {
    id: "documento-atribuido-x-em-elaboracao",
    data: "2026-10-28",
    tipo: "melhoria",
    titulo: "Documento: \"Atribuído\" separado de \"Em elaboração\"",
    texto:
      "Ter um associado no documento não quer dizer que o trabalho começou. Agora o documento com associado aparece como " +
      "Atribuído (não iniciado) e só passa para Em elaboração quando o associado clica em Iniciar elaboração ou faz a primeira " +
      "edição no documento, com a inspeção já concluída em campo. Fica registrado quando e por quem o trabalho começou. Em Minhas " +
      "inspeções › Como associado há o botão Iniciar, o filtro Documento e há quantos dias cada documento espera para começar.",
    onde: "Painel › Inspeções · Minhas inspeções · Dashboard › Documentos por Situação",
    impacto: "Os documentos com associado que ninguém começou deixam de contar como Em elaboração e passam para Atribuídos.",
    versoes: ["0.3.172"],
  },
  {
    id: "gestao-acessos-no-menu",
    data: "2026-10-28",
    tipo: "melhoria",
    titulo: "Gestão: Membros e acessos agora fica no menu lateral",
    texto:
      "O botão Membros e acessos saiu da barra de cima da lista e foi para o menu lateral da Gestão, logo abaixo de " +
      "Colaboradores. Ele abre a mesma tela de antes. O Compartilhar de cada lista continua na barra.",
    onde: "Gestão › menu lateral › Membros e acessos",
    versoes: ["0.3.168"],
  },
  {
    id: "inspecoes-visoes-complexidade",
    data: "2026-10-28",
    tipo: "melhoria",
    titulo: "Inspeções: filtros por Técnicos ou Associados e a coluna Complexidade",
    texto:
      "A lista de Inspeções ganhou três visões: Todas, Técnicos (campo) e Associados (documento). Cada uma mostra " +
      "só os filtros que fazem sentido para ela. A busca do topo saiu: escolha a empresa no seletor. Ao lado da " +
      "Prioridade há a coluna Complexidade (Baixa, Média, Alta, Muito alta), marcada na própria linha e com filtro. " +
      "Em Minhas inspeções, os filtros ganharam títulos e a busca é pelo nome da empresa. Nas duas telas, Status, " +
      "Documento, Prioridade e Complexidade viraram listas suspensas, como o Tempo de espera; dá para marcar mais de uma opção em cada.",
    onde: "Painel › Inspeções · Painel › Minhas inspeções",
    versoes: ["0.3.166", "0.3.167", "0.3.169", "0.3.170", "0.3.171"],
  },
  {
    id: "inspecoes-minhas-e-filtros",
    data: "2026-10-28",
    tipo: "novidade",
    titulo: "Inspeções: Minhas inspeções, prioridade e filtros que não se perdem",
    texto:
      "Nova página Minhas inspeções: o técnico vê as inspeções em que foi a campo e o associado os documentos em que " +
      "está, o mais urgente primeiro, com há quantos dias cada uma espera e o prazo. A prioridade (Baixa, Média, " +
      "Urgente, Crítica) é marcada direto na lista por quem edita a inspeção, junto com um prazo; quando o prazo, a " +
      "validade do documento ou o tempo parado pedem mais, o sistema sobe a prioridade sozinho e mostra o motivo. Na " +
      "lista de Inspeções: busca por ID ou empresa, técnico e associado numa lista, \"Só as minhas\", atalhos de " +
      "período, filtros de Documento e Prioridade, e os filtros ficam no link.",
    onde: "Painel › Minhas inspeções · Painel › Inspeções",
    versoes: ["0.3.164", "0.3.165"],
  },
  {
    id: "gestao-acessos-reorganizado",
    data: "2026-10-28",
    tipo: "melhoria",
    titulo: "Gestão: dar acesso a espaços e pastas, a várias pessoas de uma vez, e ver quem acessa o quê",
    texto:
      "Membros e acessos foi reorganizado. Dá para dar acesso a um espaço ou pasta inteiros (vale também para as " +
      "listas criadas depois), escolher várias pessoas de uma vez e copiar os acessos de outra pessoa. As abas Por " +
      "pessoa e Por lista mostram o acesso que vale de fato e de onde ele vem, e o botão Compartilhar da lista abre " +
      "direto em quem acessa aquela lista. O motivo é pedido só na hora de confirmar, e a aba Histórico mostra as " +
      "alterações feitas.",
    onde: "Gestão › Membros e acessos · Gestão › lista › Compartilhar",
    versoes: ["0.3.163"],
  },
  {
    id: "gestao-niveis-claros",
    data: "2026-10-28",
    tipo: "melhoria",
    titulo: "Gestão: níveis de acesso com nomes que dizem o que a pessoa vê e faz",
    texto:
      "Em Membros e acessos, o nível agora diz o que a pessoa vê (todas as tarefas do quadro ou só as próprias) e o que " +
      "faz (só ver, ver e comentar, ou ver e editar). O antigo \"Visualizador total\" é \"Todas as tarefas · ver e " +
      "editar\" — ele sempre permitiu editar. E existem dois níveis novos: ver todas as tarefas só lendo, ou lendo e " +
      "comentando. Os acessos já dados continuam iguais.",
    onde: "Gestão › Membros e acessos",
    versoes: ["0.3.162"],
  },
  {
    id: "consolidacao-por-empresa-completa",
    data: "2026-10-27",
    tipo: "melhoria",
    titulo: "Consolidação por empresa agora faz tudo o que a de grupo faz",
    texto:
      "Em Consolidação › Por empresa, crie uma consolidação com um nome e as empresas que quiser: ela tem as mesmas " +
      "abas da de grupo — inclusive Setores, Fatores e Validação — e o relatório ao cliente em PDF. A seleção fica " +
      "salva para você voltar a ela, dá para editar as empresas depois, e nenhuma empresa muda de grupo.",
    onde: "Consolidação › Por empresa",
    versoes: ["0.3.161"],
  },
  {
    id: "consolidacao-por-empresa",
    data: "2026-10-27",
    tipo: "novidade",
    titulo: "Consolidação: consolidar várias empresas sem montar um grupo",
    texto:
      "Nova página \"Por empresa\" no menu da Consolidação: escolha as empresas na hora (dá para marcar " +
      "todas as de uma busca) e veja as mesmas análises da consolidação de grupo — Comparativo AEP, Visões, Confronto, " +
      "Harmonização e Sim/Não — com as planilhas e a apresentação. Os setores são casados pelo nome e nada fica " +
      "gravado; para validar com o cliente e gerar o PDF, use um grupo.",
    onde: "Consolidação › Por empresa",
    versoes: ["0.3.159", "0.3.160"],
  },
  {
    id: "dimensionamento-desligados-quadro",
    data: "2026-10-27",
    tipo: "correcao",
    titulo: "Dimensionamento: quem saiu da empresa não conta mais no quadro necessário",
    texto:
      "No Headcount, quem tem desligamento no mês escolhido continua na produção desse mês, mas o déficit para " +
      "eliminar o vencido agora desconta só a equipe que continua. A equipe mostra \"saiu em dd/mm\" e a tabela do " +
      "quadro necessário ganhou a coluna \"Equipe que continua\".",
    onde: "Dimensionamento › Headcount",
    versoes: ["0.3.158"],
  },
  {
    id: "gestao-criar-tarefa-etapa",
    data: "2026-10-26",
    tipo: "melhoria",
    titulo: "Gestão: criar tarefa em outro quadro escolhe a etapa e os responsáveis",
    texto:
      "Na automação que cria (ou move) tarefa em outro quadro, agora dá para escolher a etapa de destino, os " +
      "responsáveis da tarefa nova e mandar para o quadro da unidade da tarefa. Também entrou o gatilho " +
      "\"Quando a aprovação é recusada\".",
    onde: "Gestão › quadro › Automações",
    versoes: ["0.3.157"],
  },
  {
    id: "gestao-automacoes-pacote-d",
    data: "2026-10-26",
    tipo: "novidade",
    titulo: "Gestão: automações ligadas às inspeções e aos vencimentos",
    texto:
      "As automações da Gestão agora reagem ao SST: quando uma inspeção ou um documento é concluído pela primeira vez, " +
      "e quando um documento ou extintor está para vencer, uma tarefa é criada no quadro escolhido, já com empresa, " +
      "unidade, técnico e validade. Há receitas prontas para elaboração, recarga de extintor e renovação de documento.",
    onde: "Gestão › quadro › Automações (grupo SST)",
    versoes: ["0.3.156"],
  },
  {
    id: "gestao-automacoes-pacote-c",
    data: "2026-10-26",
    tipo: "novidade",
    titulo: "Gestão: receitas prontas, botão ⚡ e distribuição em rodízio",
    texto:
      "No modal de automações há receitas prontas para começar em um clique (aviso ao concluir, cobrança de tarefa " +
      "parada, e-mail na véspera do prazo, pauta semanal e outras). A nova ação distribui tarefas em rodízio ou para quem " +
      "tem menos tarefas abertas. Automações do tipo manual aparecem no botão ⚡ da tarefa e das ações em massa.",
    onde: "Gestão › quadro › Automações; tarefa › ⚡",
    versoes: ["0.3.155"],
  },
  {
    id: "gestao-automacoes-pacote-b",
    data: "2026-10-26",
    tipo: "novidade",
    titulo: "Gestão: automações por agenda, cobrança de tarefa parada e espera",
    texto:
      "As automações agora podem rodar num horário (todo dia, dias úteis, dias da semana ou dia do mês), agindo nas " +
      "tarefas do quadro ou criando uma tarefa a partir de um modelo. Também cobram tarefas paradas há N horas ou dias " +
      "(ou no mesmo status), avisam quando a data de início chega e quando as tarefas que bloqueavam outra são " +
      "concluídas. A nova ação Aguardar faz o resto da automação rodar depois de um tempo.",
    onde: "Gestão › quadro › Automações",
    versoes: ["0.3.154"],
  },
  {
    id: "gestao-automacoes-pacote-a",
    data: "2026-10-26",
    tipo: "novidade",
    titulo: "Gestão: automações com várias ações, novos gatilhos e histórico",
    texto:
      "Cada automação agora executa várias ações em sequência, e cada ação pode ter a sua própria condição. Novos " +
      "gatilhos: prioridade, campo ou etiqueta alterados, responsável adicionado e comentário. Novas ações: comentar, " +
      "enviar e-mail, definir prazo relativo (dias úteis), adicionar ou remover etiqueta, concluir e duplicar. Os textos " +
      "aceitam variáveis como {titulo}, {responsavel} e {prazo}. A aba Histórico mostra o que cada automação fez.",
    onde: "Gestão › quadro › Automações",
    versoes: ["0.3.153"],
  },
  {
    id: "dashboard-filtro-unidade",
    data: "2026-10-26",
    tipo: "melhoria",
    titulo: "Dashboard: filtro por unidade nas telas de inspeções, documentos e associados",
    texto:
      "As telas Inspeções realizadas por TST, Documentos concluídos (ADM) e Documentos associados ganharam o filtro " +
      "Unidade no topo. Ele começa na unidade ativa do sistema e vale também para a página da pessoa, aberta ao clicar " +
      "num nome.",
    onde: "Painel SST › Dashboard › Inspeções / Documentos concluídos / Documentos associados",
    versoes: ["0.3.152"],
  },
  {
    id: "dashboard-tst-primeira-conclusao",
    data: "2026-10-26",
    tipo: "novidade",
    titulo: "Dashboard: Inspeções realizadas por TST, reaberturas e a página de cada pessoa",
    texto:
      "O gráfico de inspeções passa a se chamar Inspeções realizadas por TST: cada inspeção conta para o técnico que foi a " +
      "campo, no mês em que foi concluída pela primeira vez — reabrir e concluir de novo não muda a contagem, e um aviso " +
      "mostra quem reabriu e a lista dos campos alterados. Documentos concluídos seguem a mesma regra. Documentos " +
      "associados contam empresas por pessoa em cada mês, com um gráfico acumulado. Clicar no nome de alguém abre a " +
      "relação das empresas em que a pessoa atuou.",
    onde: "Painel SST › Dashboard",
    impacto:
      "Inspeção sem técnico na aba Responsáveis conta para quem abriu; um supervisor (Admin ou nível Aprovação) escolhe o " +
      "técnico na nota que aparece na tela de inspeções. Quem reabre e se inclui na aba Responsáveis não leva o crédito: " +
      "vale quem estava lá na primeira conclusão.",
    versoes: ["0.3.149", "0.3.150", "0.3.151"],
  },
  {
    id: "usuarios-modulos-por-categoria",
    data: "2026-10-23",
    tipo: "melhoria",
    titulo: "Usuários: módulos separados por categoria e botão Marcar todos",
    texto:
      "Na janela do usuário, o Acesso aos módulos aparece nas mesmas três categorias da tela Módulos (Segurança do " +
      "Trabalho, Fatores Psicossociais e JCN Sistema Interno), com o botão Marcar todos e a opção de marcar uma " +
      "categoria inteira.",
    onde: "Sistema › Usuários › editar usuário",
    versoes: ["0.3.148"],
  },
  {
    id: "ia-limite-tente-de-novo",
    data: "2026-10-23",
    tipo: "melhoria",
    titulo: "IA: quando o limite de uso é atingido, a tela diz quanto esperar",
    texto:
      "Se muita gente usar a IA ao mesmo tempo, o serviço recusa por alguns segundos. Em vez de \"Erro ao gerar com " +
      "IA\", a tela agora mostra \"Limite de uso da IA atingido. Tente de novo em N segundos\". A análise da foto da " +
      "plaqueta (Máquinas, na inspeção) passou a tentar outros modelos quando um não está disponível.",
    onde: "Todos os botões de IA",
    versoes: ["0.3.148"],
  },
  {
    id: "gestao-meu-quadro-dono-responsavel",
    data: "2026-10-23",
    tipo: "melhoria",
    titulo: "Gestão: tarefa do Meu Quadro já nasce com você como responsável",
    texto:
      "Ao criar uma tarefa no seu Meu Quadro, você entra como responsável automaticamente (a janela da tarefa já " +
      "vem preenchida e dá para trocar). Assim a tarefa com prazo vai para a sua Google Agenda e aparece no Meu Espaço.",
    onde: "Gestão › Meu Espaço › Meu Quadro",
    impacto: "As tarefas que já estavam no Meu Quadro sem responsável receberam o dono do quadro.",
    versoes: ["0.3.146"],
  },
  {
    id: "gestao-varios-responsaveis-avisos-email",
    data: "2026-10-23",
    tipo: "novidade",
    titulo: "Gestão: vários responsáveis por tarefa e avisos também por e-mail",
    texto:
      "O botão \"+\" inclui mais de um responsável na tarefa. Quem é responsável ou seguidor recebe aviso no sino e " +
      "por e-mail quando é incluído, quando o status muda, quando há comentário e quando é mencionado com @nome. " +
      "Os membros do quadro são avisados de tarefa nova nele, e a tarefa que vence hoje também gera e-mail.",
    onde: "Módulos › Gestão JCN Consultoria",
    impacto:
      "Quem fez a ação não é avisado. Avisos antigos não geram e-mail. Os e-mails saem quando alguém abre a Gestão.",
    versoes: ["0.3.142"],
  },
  {
    id: "gestao-google-agenda-completa",
    data: "2026-10-23",
    tipo: "novidade",
    titulo: "Gestão: Google Agenda com hora, evento que vira tarefa e foto da conta",
    texto:
      "A tarefa ganha Hora de início e Hora fim e vai para a agenda com horário. Ao conectar, as tarefas abertas que " +
      "já existem vão para a agenda. O evento que você cria no Google Agenda vira tarefa no seu Meu Quadro, e os " +
      "convidados entram como responsáveis. O card Google Agenda mostra o status e tem o botão Desconectar, e a foto " +
      "da conta Google aparece no lugar das iniciais.",
    onde: "Gestão › Meu Espaço › Google Agenda",
    impacto: "Quem já estava conectado precisa reconectar uma vez para a foto aparecer.",
    versoes: ["0.3.142"],
  },
  {
    id: "gestao-acesso-por-unidade",
    data: "2026-10-23",
    tipo: "novidade",
    titulo: "Gestão: acesso por unidade",
    texto:
      "Em Usuários, o acesso à Gestão ganhou as colunas Unidades e Setores. Quem tem unidades marcadas vê, nos quadros " +
      "de setor, só as tarefas dessas unidades; continua vendo as tarefas em que é responsável, seguidor ou criador.",
    onde: "Usuários › Acesso ao módulo Gestão",
    impacto: "Ninguém tem unidade marcada: todos continuam vendo o que já viam.",
    versoes: ["0.3.142"],
  },
  {
    id: "gestao-subtarefa-janela-formulario-anexos",
    data: "2026-10-23",
    tipo: "melhoria",
    titulo: "Gestão: subtarefa abre como tarefa, formulário com anexos e novas vistas",
    texto:
      "Duplo clique na subtarefa abre a janela completa (descrição, datas, responsáveis, comentários, anexos). O " +
      "formulário público aceita fotos, vídeos e documentos (até 10 arquivos de 50 MB) e múltipla escolha em lista " +
      "fechada. O Meu Espaço ganhou a Agenda, o calendário do Meu Quadro mostra os outros quadros, e as listas têm " +
      "Mostrar/Agrupar. A recorrência cria as repetições que ficaram para trás, e uma automação incompleta não fica mais " +
      "ativa (antes, uma delas podia apagar o responsável).",
    onde: "Módulos › Gestão JCN Consultoria",
    versoes: ["0.3.142"],
  },
  {
    id: "psicossocial-consolidacao-grupo",
    data: "2026-10-22",
    tipo: "novidade",
    titulo: "Novo módulo: Consolidação Psicossocial de Grupo",
    texto:
      "Junta a AEP e o DRPS/Questionário concluídos das empresas de um grupo (Empresas › Grupos). Abas Fontes, " +
      "Setores (sugere um nome padronizado para cada setor, para o técnico confirmar) e Fatores; depois as análises: " +
      "Comparativo AEP, Visões, Confronto AEP × DRPS, Harmonização (o que cada empresa precisa incluir ou revisar) e " +
      "Sim/Não por empresa e setor. Exporta três planilhas coloridas, o relatório ao cliente em PDF e uma " +
      "apresentação em PowerPoint. A aba Validação registra a versão enviada ao cliente e a validação de cada " +
      "empresa, e gera a lista para lançar no PGR.",
    onde: "Módulos › Segurança do Trabalho › Consolidação Psicossocial de Grupo",
    impacto:
      "Ninguém tem o módulo marcado ainda: o Admin libera a caixa \"Consolidação Psicossocial de Grupo\" em Usuários. " +
      "A tela só lê a AEP e o DRPS/Questionário; registros e validações não podem ser editados nem apagados, e nada é " +
      "lançado no PGR sozinho.",
    versoes: ["0.3.141"],
  },
  {
    id: "exportar-excel-pdf-psicossocial-aep-empresa",
    data: "2026-10-22",
    tipo: "novidade",
    titulo: "Exportar Excel e PDF em Riscos Psicossociais e AEP",
    texto:
      "Na página de cada empresa, em Riscos Psicossociais e em AEP, há os botões Exportar Excel (uma linha por risco, " +
      "pronta para filtrar, com os dados da empresa numa aba própria) e Exportar PDF (a mesma tabela da tela, numa " +
      "aba nova).",
    onde: "Painel SST › Riscos Psicossociais / AEP › empresa",
    versoes: ["0.3.141"],
  },
  {
    id: "qps-aplicacao-salvar-e-responsavel",
    data: "2026-10-22",
    tipo: "correcao",
    titulo: "Questionários: salvar a aplicação avisa quando não gravou, e o Responsável vira lista da equipe",
    texto:
      "Ao editar uma aplicação, se nada for gravado (por exemplo, por falta de permissão), a tela agora avisa " +
      "em vez de dizer que salvou. O Responsável passa a ser escolhido numa lista com a equipe psicossocial. " +
      "O card de detalhe deixou de vazar da tela e o lápis da Unidade voltou a funcionar.",
    onde: "Questionários Psicossociais › Aplicação",
    versoes: ["0.3.140"],
  },
  {
    id: "aet-ia-direcao-da-escala",
    data: "2026-10-22",
    tipo: "correcao",
    titulo: "AET: a IA da observação psicossocial entende que nota alta é condição boa",
    texto:
      "Na escala de 1 a 5 dos fatores psicossociais da AET, nota alta é a condição favorável (zona verde). " +
      "A IA que redige a observação passa a saber disso e não chama mais de \"baixa\" ou \"preocupante\" " +
      "uma média em zona verde.",
    onde: "AET › Psicossocial › Gerar com IA",
    versoes: ["0.3.140"],
  },
  {
    id: "aep-formulario-branco-sem-matriz-riscos",
    data: "2026-10-22",
    tipo: "melhoria",
    titulo: "Formulário em Branco da AEP sem a Matriz de Riscos",
    texto:
      "A seção \"Matriz de Riscos\" saiu do Formulário em Branco da AEP, como já tinha saído da tela de " +
      "Setores. As seções seguintes foram renumeradas: 4. Indicador de AET, 5. Parecer Técnico Preliminar, " +
      "6. Recomendações e 7. Considerações finais.",
    onde: "AEP › Formulário em Branco",
    impacto: "Folhas impressas antes desta versão ainda trazem a matriz; basta deixá-la em branco.",
    versoes: ["0.3.140"],
  },
  {
    id: "aep-formulario-branco-so-triagem",
    data: "2026-10-22",
    tipo: "melhoria",
    titulo: "Formulário em Branco da AEP: imprimir só a Triagem Ergonômica",
    texto:
      "Para levar a campo só o que vai ser marcado lá, o Formulário em Branco da AEP ganhou a opção " +
      "\"Só a Triagem (item 3)\": sai apenas a triagem física, cognitiva e organizacional (com os sinais, " +
      "o roteiro de campo e o motivo do N/I), um bloco por setor, com espaço para empresa, técnico e data. " +
      "\"Formulário completo\" continua imprimindo tudo, como antes.",
    onde: "AEP › Formulário em Branco",
    impacto: "Nada muda no que já existe; a escolha vale só para a impressão do formulário.",
    versoes: ["0.3.140"],
  },
  {
    id: "drps-alinhar-agravos-medidas",
    data: "2026-10-22",
    tipo: "novidade",
    titulo: "DRPS: botões de alinhar nos Agravos e nas Medidas",
    texto:
      "Na Análise do DRPS, os quadros Possíveis Agravos à Saúde Mental e Medidas de controle recomendadas " +
      "ganharam os mesmos 4 botões do Word que a Conclusão já tem: alinhar à esquerda, centralizar, alinhar " +
      "à direita e justificar. Um clique já salva, e o laudo, o PDF e a impressão saem com o alinhamento " +
      "escolhido. Cada setor (e cada unidade) tem o seu.",
    onde: "Psicossocial › Análise e Avaliação",
    impacto:
      "Quem não mexer continua com o texto justificado. Laudos já congelados ou assinados continuam como estão.",
    versoes: ["0.3.140"],
  },
  {
    id: "drps-agravos-medidas-justificados",
    data: "2026-10-22",
    tipo: "melhoria",
    titulo: "Laudo do DRPS: Agravos e Medidas saem justificados",
    texto:
      "No laudo, os Possíveis Agravos à Saúde Mental e as Medidas de Controle recomendadas agora saem " +
      "justificados, como a Conclusão. Cada item vira um parágrafo, com inicial maiúscula e ponto final, " +
      "igual ao laudo dos Questionários. Não é preciso fazer nada na hora de preencher.",
    onde: "Psicossocial › Laudo (PDF e tela)",
    impacto: "Laudos já congelados ou assinados continuam como estão até se congelar uma nova versão.",
    versoes: ["0.3.140"],
  },
  {
    id: "qps-analise-agravos-medidas-por-setor",
    data: "2026-10-22",
    tipo: "correcao",
    titulo: "Questionários: agravos e medidas de cada setor voltam a aparecer e a salvar",
    texto:
      "Na Análise (régua do DRPS), os agravos e as medidas de controle de cada setor abriam vazios, mesmo " +
      "salvos — só o consolidado aparecia preenchido, e quem salvava de novo substituía o que estava gravado. " +
      "Agora cada setor abre com o que foi salvo. E o texto digitado na caixa sem apertar Enter também é " +
      "salvo ao clicar em \"Salvar agravos e medidas\".",
    onde: "Questionários Psicossociais › aplicação › Análise",
    impacto:
      "Medidas digitadas antes desta correção sem Enter não chegaram a ser salvas: confira os setores e " +
      "preencha de novo o que estiver faltando.",
    versoes: ["0.3.140"],
  },
  {
    id: "psicossocial-5w2h-folha-deitada",
    data: "2026-10-22",
    tipo: "melhoria",
    titulo: "Laudos psicossociais: plano de ação 5W2H na folha deitada",
    texto:
      "No PDF do DRPS e dos Questionários Psicossociais, a seção \"Plano de Ação 5W2H\" sai sempre na folha " +
      "deitada (paisagem), com as 8 colunas lado a lado. Tabelas coladas nas conclusões com 5 colunas ou " +
      "mais também vão para a folha deitada — antes só a partir de 6, e um plano de 5 colunas saía em pé com " +
      "o texto espremido. O texto em volta da tabela continua em pé.",
    onde: "DRPS › Laudo (PDF) · Questionários Psicossociais › Laudo (PDF)",
    impacto: "Basta gerar o PDF de novo. Tabelas de até 4 colunas continuam em pé.",
    versoes: ["0.3.140"],
  },
  {
    id: "aep-ia-criterio-drps-e-recomendacoes",
    data: "2026-10-22",
    tipo: "correcao",
    titulo: "IA da AEP: DRPS/Questionário pelo critério do sistema e Recomendações só com ações",
    texto:
      "O \"Gerar IA\" do Parecer e das Recomendações da AEP passa a receber pronto se o " +
      "DRPS/Questionário é recomendado — 3 ou mais alertas organizacionais na AEP ou algum fator Alto " +
      "ou Muito Alto no setor — em vez de o modelo decidir sozinho (ele chegou a recomendar DRPS com um " +
      "único fator Baixo). As Recomendações ganharam um lembrete para trazer só ações por prazo " +
      "(imediatas, preventivas, estruturais), sem repetir o diagnóstico do Parecer.",
    onde: "AEP › Setores › Gerar IA (Parecer e Recomendações)",
    impacto: "Textos já gerados não mudam; vale para os próximos cliques em Gerar IA.",
    versoes: ["0.3.140"],
  },
  {
    id: "aet-checklist-texto-unico",
    data: "2026-10-22",
    tipo: "correcao",
    titulo: "AET: as perguntas do checklist têm o mesmo texto na tela e no PDF",
    texto:
      "O PDF do AET tinha a sua própria cópia dos textos padrão do checklist, e " +
      "três deles não batiam com a tela. Agora os dois leem a mesma lista. Na " +
      "prática muda só a pontuação da pergunta do monitor; as perguntas com texto " +
      "editado na configuração continuam como estão.",
    onde: "AET › Setores, Análise e PDF",
    impacto: "Laudo já assinado não muda.",
    versoes: ["0.3.140"],
  },
  {
    id: "qap-crp-do-cadastro",
    data: "2026-10-22",
    tipo: "correcao",
    titulo: "Laudo da QAP mostra o CRP do psicólogo",
    texto:
      "O CRP ao lado do Responsável Técnico, na Análise por Setor do laudo, " +
      "saía em branco na prévia. Agora ele vem sozinho do cadastro do " +
      "psicólogo, o mesmo que a assinatura usa, na prévia e no PDF. O cartão " +
      "\"CRP do responsável (laudo)\" da aplicação mostra qual número vai sair.",
    onde: "Questionários Psicossociais › Aplicação › Laudo",
    impacto:
      "O nome do Responsável precisa estar igual ao do cadastro do psicólogo. " +
      "PDF já assinado não muda: gere de novo.",
    versoes: ["0.3.140"],
  },
  {
    id: "laudo-qps-igual-ao-drps-checklist",
    data: "2026-10-22",
    tipo: "melhoria",
    titulo: "Laudo QPS: sumário com páginas, 11 seções e sem folha em branco",
    texto:
      "No laudo do QPS — Questionário Psicossocial, o Sumário agora mostra a página de cada seção. A capa sai " +
      "com a data da conclusão, que o sistema grava sozinho ao concluir; ao " +
      "reconcluir, ele pergunta se mantém a data antiga ou usa a de hoje. Os " +
      "setores seguem na mesma folha quando cabem, agravos e medidas saem em " +
      "parágrafos, tabela larga da conclusão vai para a folha deitada sem " +
      "partir palavra e acabou a folha em branco antes da assinatura. A tela " +
      "do Laudo lista o que ainda falta preencher.",
    onde: "Questionários Psicossociais › Aplicação › Laudo",
    impacto:
      "O Período Início/Fim da aplicação agora pode ser editado — é ele que " +
      "sai na Metodologia quando a planilha importada não trouxe a data das " +
      "respostas. Laudos já assinados não mudam.",
    versoes: ["0.3.140"],
  },
  {
    id: "questionarios-psicossociais-sigla-qps",
    data: "2026-10-22",
    tipo: "melhoria",
    titulo: "Questionários Psicossociais: a sigla agora é QPS",
    texto:
      "O laudo dos Questionários Psicossociais deixou de se chamar “QAP — " +
      "Questionário de Avaliação Psicossocial” e passou a ser “QPS — " +
      "Questionários Psicossociais”: na capa, no texto do laudo, no título " +
      "do PDF, no código do documento e nos textos de Gestão, Monitoramento " +
      "e Revisão. A capa também deixou de dizer “Diagnóstico de Riscos " +
      "Psicossociais”, frase herdada do DRPS.",
    onde: "Questionários Psicossociais › Laudo",
    impacto:
      "Laudos já assinados não mudam. O DRPS continua como estava.",
    versoes: ["0.3.140"],
  },
  {
    id: "qps-importacao-coluna-extra",
    data: "2026-10-22",
    tipo: "correcao",
    titulo: "Importar respondentes: planilha com coluna a mais não desloca mais as respostas",
    texto:
      "Se a planilha do formulário trazia uma coluna de identificação a mais " +
      "antes do setor ou da função — como “Qual sua unidade de trabalho?” —, " +
      "o painel a lia como a primeira pergunta: todas as respostas iam para a " +
      "pergunta seguinte e a última se perdia. Agora essa coluna é lida como " +
      "dado do respondente, e o diagnóstico da importação avisa qual foi.",
    onde: "Questionários Psicossociais › Aplicação › Importar respondentes",
    impacto:
      "Nenhuma importação feita até hoje tinha essa coluna a mais; nada do que " +
      "já está gravado muda.",
    versoes: ["0.3.140"],
  },
  {
    id: "pdf-aet-aep-gestao-com-empresa",
    data: "2026-10-22",
    tipo: "correcao",
    titulo: "PDFs de AET, AEP e Gestão do DRPS passam a sair ligados à empresa",
    texto:
      "Esses três documentos eram registrados sem a empresa, e por isso não " +
      "apareciam na lista de PDFs da unidade nem na área do cliente. Os " +
      "gerados a partir de agora já saem com a empresa.",
    onde: "AET › Laudo, AEP › Laudo e Psicossocial › Gestão (botão Gerar PDF)",
    impacto:
      "Os PDFs gerados antes continuam sem a empresa; se precisar de um deles " +
      "na área do cliente, gere de novo.",
    versoes: ["0.3.140"],
  },
  {
    id: "aet-plano-paisagem-e-introducao-dos-capitulos",
    data: "2026-10-22",
    tipo: "melhoria",
    titulo: "AET: Plano de Ação deitado no PDF e introdução editável nos capítulos do sistema",
    texto:
      "No PDF do AET, o capítulo Plano de Ação (5W2H) agora sai em folha deitada, " +
      "e a coluna “Quem” não quebra mais o cargo em várias linhas. O botão " +
      "Retrato/Paisagem do Texto Padrão do AET passou a valer de verdade — antes " +
      "tudo saía em pé. Os capítulos Agentes Ambientais, Análise Ergonômica, " +
      "Fatores Psicossociais e Plano de Ação ganharam um campo “Texto de " +
      "introdução”, que sai logo abaixo do título no laudo.",
    onde: "AET › Texto Padrão (o campo) e AET › Laudo › Imprimir (o PDF)",
    impacto:
      "Os demais capítulos continuam em pé, como sempre saíram. Laudo sem ações " +
      "no plano não muda nada.",
    versoes: ["0.3.140"],
  },
  {
    id: "empresas-fantasia-abaixo-do-nome",
    data: "2026-10-22",
    tipo: "melhoria",
    titulo: "Empresas: o nome fantasia aparece abaixo do nome",
    texto:
      "No card da empresa, nos campos de escolher empresa e na ficha, o nome fantasia aparece em letra menor " +
      "abaixo do nome quando for diferente dele. A busca de empresa também acha pelo nome fantasia.",
    onde: "Empresas e campos de escolher empresa",
    versoes: ["0.3.139"],
  },
  {
    id: "conformidade-fotos-inteiras-pdf",
    data: "2026-10-22",
    tipo: "melhoria",
    titulo: "Relatório de Conformidade: fotos inteiras no PDF",
    texto:
      "As fotos dos tópicos não são mais cortadas para caber na moldura. Todas saem com a mesma altura e " +
      "a largura acompanha a foto, então aparece a imagem inteira (do teto ao chão) e as fotos de cada " +
      "tópico ficam alinhadas. Vale para o PDF do cliente e para o laudo na tela.",
    onde: "Relatório de Conformidade › PDF e laudo",
    impacto: "PDFs já congelados ou assinados continuam como estão; gere de novo para pegar o novo formato.",
    versoes: ["0.3.139"],
  },
  {
    id: "conformidade-ocultar-topico-pdf",
    data: "2026-10-22",
    tipo: "novidade",
    titulo: "Relatório de Conformidade: ocultar um tópico do PDF do cliente",
    texto:
      "Cada tópico do checklist tem o botão Ocultar do PDF. O tópico continua no relatório, com fotos e " +
      "observação, mas não sai no PDF nem no laudo, e deixa de contar no resumo. O botão Mostrar no PDF " +
      "traz o tópico de volta. Funciona também com o relatório finalizado.",
    onde: "Relatório de Conformidade › tópicos do checklist",
    impacto: "Os relatórios existentes continuam com todos os tópicos no PDF até alguém ocultar.",
    versoes: ["0.3.139"],
  },
  {
    id: "conformidade-trocar-responsavel-tecnico",
    data: "2026-10-22",
    tipo: "correcao",
    titulo: "Relatório de Conformidade: dá para trocar o responsável técnico",
    texto:
      "Ao lado do nome do Responsável técnico (JCN Consultoria) há um botão Trocar, no relatório e na tela do laudo. " +
      "Ele funciona também com o relatório finalizado. O novo nome vai para a folha de assinaturas e para o PDF. " +
      "Se o laudo já tiver sido congelado ou assinado, congele uma nova versão e assine de novo.",
    onde: "Relatório de Conformidade › relatório e laudo",
    impacto: "Os relatórios existentes continuam com o responsável que já tinham até alguém trocar.",
    versoes: ["0.3.139"],
  },
  {
    id: "empresas-lista-abre-rapido",
    data: "2026-10-22",
    tipo: "melhoria",
    titulo: "A lista de Empresas abre mais rápido",
    texto:
      "A tela Empresas mostra os primeiros cards logo ao abrir e carrega os outros conforme você rola. " +
      "A busca e os filtros continuam procurando em todas as empresas. Nos campos de escolher empresa, " +
      "a lista mostra as 50 primeiras; para achar uma empresa que não aparece, digite parte do nome, " +
      "o CNPJ ou o CPF.",
    onde: "Empresas e campos de escolher empresa",
    impacto: "Nada muda nos cadastros.",
    versoes: ["0.3.139"],
  },
  {
    id: "empresa-card-clicavel",
    data: "2026-10-22",
    tipo: "melhoria",
    titulo: "Clicar no card da empresa abre a ficha",
    texto:
      "Na lista de Empresas, clicar em qualquer parte do card abre a ficha da empresa na Visão geral. " +
      "Os botões do card continuam fazendo o de sempre: Documentos abre a aba Documentos & Laudos, " +
      "o lápis edita e a lixeira exclui. Pelo teclado, o Tab chega ao card e o Enter abre a ficha.",
    onde: "Empresas › card da empresa",
    versoes: ["0.3.139"],
  },
  {
    id: "empresa-pagina-documentos",
    data: "2026-10-22",
    tipo: "novidade",
    titulo: "Todos os documentos de uma empresa num lugar só",
    texto:
      "A aba Documentos & Laudos da empresa passa a listar tudo o que a empresa tem no sistema, " +
      "do mais recente para o mais antigo: Inspeções, AEP, AET, DRPS, Questionários, Conformidade, " +
      "Não Conformidade, Análise de Químicos, Apreciação NR-12 e Investigação de Acidente — " +
      "inclusive os que ainda não têm PDF. Cada linha abre o documento e, quando existe, o PDF. " +
      "No card da empresa, o botão Inspeções virou Documentos e leva direto para essa aba; a ficha " +
      "mostra o ID da empresa com botão para copiar.",
    onde: "Empresas › card da empresa › Documentos (ou a aba Documentos & Laudos da ficha)",
    impacto:
      "Os documentos dos módulos que a sua conta não acessa não aparecem: a aba avisa quais são. " +
      "PDFs de documentos já excluídos ficam no fim da aba, recolhidos.",
    versoes: ["0.3.139"],
  },
  {
    id: "grupo-empresas-varias-matrizes",
    data: "2026-10-22",
    tipo: "correcao",
    titulo: "Grupo de empresas aceita mais de uma matriz, e o campo Grupo aceita digitação",
    texto:
      "Um grupo pode ter várias empresas com CNPJ de matriz, como condomínios administrados pela " +
      "mesma imobiliária ou contabilidade. Marcar uma empresa como matriz não rebaixa mais as " +
      "outras, e cada matriz ganhou o botão Tornar filial. O campo Grupo, no cadastro e no filtro " +
      "de Empresas, aceita digitação direto no campo: clique para ver a lista ou digite para filtrar.",
    onde: "Empresas › Grupos e cadastro da empresa",
    impacto: "Nada muda nos grupos que já existem.",
    versoes: ["0.3.139"],
  },
  {
    id: "conformidade-checklist-nr24-21-itens",
    data: "2026-10-22",
    tipo: "melhoria",
    titulo: "Relatório de Conformidade: checklist da NR-24 com 21 perguntas",
    texto:
      "O checklist da NR-24 passou a ter as 21 perguntas do Checklist Completo de " +
      "Conformidade da equipe, em cinco grupos: instalações sanitárias, vestiários e " +
      "armários, locais para refeições, água potável e higiene/acessibilidade. Cada item " +
      "traz a fundamentação conferida com o texto vigente da norma. Onde o modelo original " +
      "divergia da NR-24 (chuveiros, lixeiras, refeições até 30 trabalhadores, " +
      "higienização), o texto segue a norma.",
    onde: "Relatório de Conformidade › Novo relatório › NR-24 · Relatório de Não Conformidade",
    impacto: "Relatórios já criados mantêm os itens antigos; a lista nova vale para os próximos.",
    versoes: ["0.3.139"],
  },
  {
    id: "empresa-troca-unidade-avisa-quem-perde-acesso",
    data: "2026-10-22",
    tipo: "melhoria",
    titulo: "Trocar a unidade de uma empresa agora avisa quem deixa de vê-la",
    texto:
      "Ao editar uma empresa e mudar a unidade, o sistema lista os técnicos que fizeram " +
      "inspeções nela e não têm acesso à unidade nova — para eles, a empresa e as " +
      "inspeções sumiriam da tela. O Salvar só libera depois de marcar “Entendi, trocar " +
      "a unidade mesmo assim”. Se ninguém perde acesso, nada muda.",
    onde: "Empresas › Editar empresa › Unidade",
    impacto:
      "Se o técnico precisa continuar vendo a empresa, libere a unidade nova para ele em Usuários.",
    versoes: ["0.3.139"],
  },
  {
    id: "inspecoes-pilulas-varias",
    data: "2026-10-22",
    tipo: "melhoria",
    titulo: "Inspeções: marque mais de uma pílula ao mesmo tempo",
    texto:
      "As pílulas da lista agora combinam. Status somam (Em Andamento + Concluídas traz as duas) e se cruzam " +
      "com Associados/Não associados (Não associados + Em Andamento traz só as em andamento sem ninguém no " +
      "documento). Embaixo aparece o que está marcado e quantas inspeções a lista tem; Todos limpa tudo.",
    onde: "Inspeções › lista",
    versoes: ["0.3.138"],
  },
  {
    id: "inspecoes-filtro-nao-associados",
    data: "2026-10-22",
    tipo: "novidade",
    titulo: "Inspeções: filtro \"Não associados\"",
    texto:
      "Ao lado de Associados entrou a pílula Não associados: um clique e a lista mostra só as inspeções sem " +
      "ninguém no documento (SGG). Os dois números somados dão o total de Todos.",
    onde: "Inspeções › lista",
    versoes: ["0.3.138"],
  },
  {
    id: "inspecoes-coluna-status-associados",
    data: "2026-10-22",
    tipo: "melhoria",
    titulo: "Inspeções: coluna \"Status Assoc.\" mostra se o documento foi concluído",
    texto:
      "A lista de inspeções ganhou a coluna Status Assoc., ao lado de Associados. Ela mostra a situação do " +
      "documento (SGG): Concluído, com a data da entrega; Em elaboração, com quem está nele; ou Pendente, " +
      "quando a inspeção já terminou e ninguém assumiu.",
    onde: "Inspeções › lista",
    versoes: ["0.3.138"],
  },
  {
    id: "dashboard-documentos-por-situacao-regra-lista",
    data: "2026-10-22",
    tipo: "correcao",
    titulo: "Dashboard: Documentos por Situação igual à lista de Inspeções",
    texto:
      "O gráfico Documentos por Situação agora segue a mesma regra da lista de Inspeções: documento com " +
      "alguém associado conta como Assumido, mesmo que ninguém tenha clicado em \"Assumir elaboração\". " +
      "Antes ele aparecia como Pendente no gráfico e como \"Em elaboração\" na lista.",
    onde: "Dashboard › Documentos por Situação",
    impacto: "Documentos com associado que apareciam como Pendentes passam para Assumidos. Os Concluídos não mudam.",
    versoes: ["0.3.138"],
  },
  {
    id: "dashboard-documentos-adm-conta-unica",
    data: "2026-10-22",
    tipo: "correcao",
    titulo: "Documentos por Mês (ADM): o card e o detalhe fazem a mesma conta",
    texto:
      "O gráfico Documentos por Mês (ADM) do dashboard e a tela Ver por ADM passam a ler os mesmos dados. " +
      "O card se atualiza logo que um documento é concluído, sem esperar alguns minutos. Documento de " +
      "inspeção excluída não conta, e o mesmo nome escrito com maiúscula, acento ou espaço diferente vira " +
      "uma barra só.",
    onde: "Dashboard › Documentos por Mês (ADM) › Ver por ADM",
    impacto: "Nada a fazer.",
    versoes: ["0.3.138"],
  },
  {
    id: "inspecoes-periodo-pela-conclusao-e-filtro-tecnico",
    data: "2026-10-22",
    tipo: "correcao",
    titulo: "Lista de Inspeções e dashboard passam a dar o mesmo número",
    texto:
      "No filtro De/Até, a inspeção concluída agora entra pela data em que foi concluída " +
      "(as que ainda não foram concluídas seguem pela data da visita). Antes, uma visita de " +
      "agosto concluída em setembro não aparecia em mês nenhum. O filtro Técnico passou a " +
      "achar quem foi a campo, não só quem lançou, ignora acento (\"ledimo\" acha " +
      "\"Lédimo\") e funciona também com uma empresa escolhida. Na coluna Data aparece o dia " +
      "da conclusão e, na coluna Responsável, quem foi a campo quando é outra pessoa.",
    onde: "Inspeções",
    impacto: "Nada a fazer: vale também para as inspeções que já existem.",
    versoes: ["0.3.138"],
  },
  {
    id: "dashboard-quem-concluiu",
    data: "2026-10-22",
    tipo: "melhoria",
    titulo: "Inspeções Concluídas: cada inspeção conta para quem a lançou",
    texto:
      "O gráfico por pessoa da tela de Inspeções Concluídas conta cada inspeção concluída para " +
      "quem a lançou — o mesmo nome da coluna Responsável da lista de Inspeções —, e não mais " +
      "para quem foi a campo. Reabrir e concluir de novo não muda a contagem. Clique na barra " +
      "de uma pessoa para ver a lista das inspeções dela; quando outra pessoa clicou em " +
      "Concluir, a lista mostra quem foi.",
    onde: "Dashboard › Inspeções Concluídas (Ver detalhe)",
    impacto: "Os números por pessoa passam a bater com a lista de Inspeções.",
    versoes: ["0.3.138"],
  },
  {
    id: "tecnico-de-campo-por-selecao",
    data: "2026-10-22",
    tipo: "melhoria",
    titulo: "O técnico de campo é escolhido da lista, não digitado",
    texto:
      "Em \"Quem vai a campo?\" (Nova Inspeção) e no Técnico SST da aba Responsáveis, digite " +
      "parte do nome e escolha a pessoa na lista do cadastro. Acaba o mesmo técnico escrito de " +
      "jeitos diferentes. Sem conexão, a aba Responsáveis continua aceitando o nome digitado.",
    onde: "Inspeções › Nova Inspeção e aba Responsáveis",
    impacto:
      "Nos registros antigos digitados à mão, abrir para editar já mostra a pessoa " +
      "reconhecida; salvar padroniza o nome.",
    versoes: ["0.3.138"],
  },
  {
    id: "ficha-inspecao-seletor-secoes",
    data: "2026-10-22",
    tipo: "melhoria",
    titulo: "Ficha em Branco: veja só a parte que interessa",
    texto:
      "A Ficha em Branco da inspeção ganhou dois leques. Em Mostrar você marca as seções " +
      "que quer ver na tela (Setores, Cargos, Riscos…); o atalho só esta deixa uma sozinha. " +
      "Em Gerar PDF você escolhe o que sai na impressão, independente da tela: uma seção, " +
      "várias ou a ficha inteira. Para assinar, deixe a ficha inteira na tela e no PDF.",
    onde: "Inspeções › abrir a inspeção › Ficha em Branco",
    versoes: ["0.3.138"],
  },
  {
    id: "documentos-por-associado-diferenca",
    data: "2026-10-22",
    tipo: "melhoria",
    titulo: "Documentos por Associado explica por que as barras não somam o total",
    texto:
      "Embaixo do gráfico por mês, uma linha diz quantos documentos do total não " +
      "aparecem nas barras e por quê: foram assumidos pelo botão Assumir " +
      "elaboração, sem registro de associação (é ele que dá o mês), ou ganharam " +
      "associado antes dos últimos 12 meses. Nenhum número mudou.",
    onde: "Dashboard › Documentos por Associado",
    versoes: ["0.3.138"],
  },
  {
    id: "janelas-enter-e-esc-funcionam",
    data: "2026-10-22",
    tipo: "correcao",
    titulo: "Enter e Esc dentro das janelas fazem o que prometem",
    texto:
      "Dentro das janelas do sistema, o Enter de alguns campos era ignorado. No Editar Empresa, Enter no CNPJ " +
      "salvava a empresa em vez de buscar na Receita — agora busca. Também voltaram a funcionar: Enter em " +
      "\"Adicionar…\" adiciona o item, Enter na subtarefa da Gestão adiciona a subtarefa, Enter na senha da " +
      "assinatura assina, e Esc numa edição em linha cancela só a edição, sem fechar a janela.",
    onde: "Janelas de cadastro e edição em todo o sistema",
    impacto: "Nada muda no que já está salvo. Esc fora de um campo continua fechando a janela.",
    versoes: ["0.3.137"],
  },
  {
    id: "buscar-cnpj-http-502",
    data: "2026-10-22",
    tipo: "correcao",
    titulo: "Buscar CNPJ voltou a preencher a empresa",
    texto:
      "O botão Buscar do cadastro de empresa podia falhar com “Falha na consulta (HTTP 502)”: o serviço " +
      "principal da Receita passou a recusar consultas sem identificação, e o serviço reserva, mais lento e " +
      "limitado, nem sempre respondia. A consulta agora se identifica e volta a ser atendida na hora.",
    onde: "Empresas › Nova Empresa › CNPJ › Buscar",
    impacto: "Nada a fazer: é só buscar de novo.",
    versoes: ["0.3.137"],
  },
  {
    id: "devolucao-periferico-serie",
    data: "2026-10-22",
    tipo: "correcao",
    titulo: "Devolução de periférico guarda o número de série",
    texto:
      "Ao devolver um periférico (headset, mouse, teclado), o campo Nº de série já vem preenchido com a " +
      "série anotada na retirada, e ela sai no termo de devolução. Antes o termo saía com a série em branco.",
    onde: "Equipamentos › Movimentação › Devolução",
    impacto: "Se voltar só parte dos itens, apague do campo as séries que ficaram com a pessoa.",
    versoes: ["0.3.137"],
  },
  {
    id: "inicio-visao-geral-so-modulos-da-conta",
    data: "2026-10-22",
    tipo: "correcao",
    titulo: "Início: a Visão geral por unidade conta só os módulos que você usa",
    texto:
      "Os números de laudos e inspeções de cada unidade, no alto do Início, somavam os documentos de todos " +
      "os módulos — inclusive dos que a sua conta não abre. Agora eles contam só os módulos liberados para " +
      "você, como os outros quadros do Início já faziam.",
    onde: "Início › Visão geral por unidade",
    impacto:
      "Quem não tem todos os módulos vai ver números menores nas unidades — é o esperado. Nada foi apagado; " +
      "quem tem o módulo continua vendo tudo.",
    versoes: ["0.3.137"],
  },
  {
    id: "empresas-grupos-matriz-filial",
    data: "2026-10-07",
    tipo: "novidade",
    titulo: "Grupos de empresas: matriz e filiais juntas",
    texto:
      "Empresas com mais de um CNPJ agora podem ficar juntas num grupo, com a matriz como principal e as " +
      "demais como filiais. O grupo se escolhe (ou se cria) no cadastro da empresa, novo ou existente, e há " +
      "uma tela própria de Grupos para adicionar empresas, trocar a matriz e ver quem está em cada grupo. O " +
      "painel sugere grupos pelas empresas que dividem a mesma raiz de CNPJ. Em todo o painel, digitar o " +
      "nome do grupo na busca de empresa traz todas as empresas dele.",
    onde: "Empresas › Grupos · cadastro da empresa (campo Grupo de empresas) · buscas de empresa",
    impacto:
      "Nenhuma empresa entra em grupo sozinha. Empresa de outra unidade aparece no grupo com nome, CNPJ e " +
      "unidade, mas sem acesso aos documentos dela.",
  },
  {
    id: "inspecoes-concluir-como-renovacao",
    data: "2026-09-23",
    tipo: "novidade",
    titulo: "Inspeções: “Concluir como renovação” não conta nos gráficos",
    texto:
      "Quando o registro serve só para cadastrar a empresa ou atualizar a data " +
      "dos documentos dela, sem visita a campo, agora dá para concluí-lo como " +
      "renovação. Ele fica salvo como sempre — na lista, com o selo " +
      "“Renovação”, e na ficha da empresa —, mas não entra nos gráficos de " +
      "inspeções por mês, na contagem por técnico nem na produtividade. Também " +
      "dá para já começar assim, pelo cartão “Renovação de documento” em Nova " +
      "Inspeção.",
    onde:
      "Inspeções › abrir uma inspeção › Concluir como renovação (ou, se já " +
      "estiver concluída, Marcar como renovação)",
    impacto:
      "Marcou errado? Na própria inspeção, “Voltar a contar como inspeção” " +
      "desfaz. As inspeções já concluídas antes de hoje não foram alteradas.",
    versoes: ["0.3.648", "0.3.649"],
  },
  {
    id: "aet-observacao-ia-sem-numero",
    data: "2026-09-22",
    tipo: "melhoria",
    titulo: "A observação gerada por IA no AET não repete mais o número da média",
    texto:
      "No AET, ao gerar a observação de um fator psicossocial, o texto vinha " +
      "com a média escrita por extenso (“apresentou média de 2,00…”). Como o " +
      "laudo recalcula a média das respostas toda vez que é aberto, bastava " +
      "corrigir uma resposta depois para o parágrafo passar a contradizer a " +
      "tabela logo acima dele. Agora a IA comenta a zona de risco em palavras " +
      "e deixa o número para a tabela.",
    onde: "AET › Psicossocial e Setores › botão de gerar observação",
    impacto:
      "As observações já escritas não mudam — são seu texto. Se alguma citar " +
      "um número antigo, basta gerar de novo ou apagar o trecho.",
    versoes: ["0.3.647"],
  },
  {
    id: "aet-fator-psi-sem-resposta",
    data: "2026-09-22",
    tipo: "correcao",
    titulo: "No laudo do AET, fator sem resposta agora sai como “—”",
    texto:
      "No quadro geral dos fatores psicossociais, um fator que ninguém " +
      "respondeu ainda mostrava a última média salva, com tarja de zona e " +
      "Nível PGR — mesmo sem nenhuma resposta por trás. E como esse quadro " +
      "apresenta o pior caso entre os setores, esse número podia puxar o " +
      "laudo inteiro para um nível mais grave do que o real. Agora ele sai " +
      "como “—”, igual à tabela por setor logo acima, que já fazia isso.",
    onde: "AET › Laudo › Avaliação dos Fatores Psicossociais",
    impacto:
      "Nenhum laudo em uso muda: conferimos os 11 da base e só um rascunho de " +
      "teste era afetado. Documento já assinado não é alterado.",
    versoes: ["0.3.645"],
  },
  {
    id: "qap-menu-configuracao-sumido",
    data: "2026-09-22",
    tipo: "correcao",
    titulo: "O menu de Configuração da QAP não aparecia",
    texto:
      "Na área de Questionários Psicossociais, o bloco \"Configuração\" " +
      "(Tipos e Perguntas, Metodologia, Texto Padrão) não chegava a aparecer " +
      "na barra lateral: o menu era montado antes de o painel saber quem " +
      "estava logado e não era refeito depois. Só dava para chegar nessas " +
      "três telas digitando o endereço.",
    onde: "Questionários Psicossociais › barra lateral",
    impacto: "Nada muda no que já estava salvo. É só o menu voltando a aparecer.",
    versoes: ["0.3.638"],
  },
  {
    id: "qap-capa-metodologia-sem-plano-acao",
    data: "2026-09-22",
    tipo: "novidade",
    titulo: "O laudo da QAP ganhou capa e metodologia, e o plano de ação saiu",
    texto:
      "O laudo dos Questionários Psicossociais nascia sem capa e sem texto " +
      "nenhum de abertura. Agora ele abre com a mesma capa do DRPS (empresa, " +
      "CNPJ e data de elaboração impressos por cima da arte) e traz um " +
      "capítulo de Metodologia. Os dois são editáveis em Texto Padrão " +
      "(laudo) — o texto da Metodologia veio do DRPS e precisa ser reescrito " +
      "para a QAP. Existe também um capítulo \"Resumo\", ainda desligado, " +
      "esperando alguém escrever. O Plano de Ação 5W2H deixou de fazer parte " +
      "da QAP: saiu do laudo, do menu e dos alertas.",
    onde: "Questionários Psicossociais › Laudo / Imprimir e Configuração › Texto Padrão (laudo)",
    impacto:
      "Nenhum laudo já assinado muda — PDF congelado não recebe alteração de " +
      "modelo. As aplicações em aberto passam a sair com capa na próxima " +
      "geração. Quem precisar do plano de ação de volta, fale com o suporte " +
      "de TI: é um clique em Texto Padrão para o laudo.",
    versoes: ["0.3.637"],
  },
  {
    id: "permissoes-por-funcao",
    data: "2026-09-18",
    tipo: "novidade",
    titulo: "Cada conta passa a ter uma função, e o painel mostra só os módulos dela",
    texto:
      "As 58 contas foram classificadas em 10 funções (técnico de campo, " +
      "administrativo, psicossocial, supervisão, engenharia, gerência, TI, RH, " +
      "comercial). A tela de Módulos passa a mostrar os módulos da sua função " +
      "mais os que você já usava de fato — o que nunca foi aberto some. " +
      "Supervisores e psicólogos deixam de precisar do perfil Admin: reabrir " +
      "elaboração, trocar o técnico responsável e configurar o módulo agora " +
      "vêm do nível Aprovação.",
    onde: "Módulos (o hub) e a barra lateral de cada módulo",
    impacto:
      "Se um módulo que você usa sumiu, fale com o suporte de TI: liberar de " +
      "volta é um clique em Usuários. Nenhum documento foi alterado.",
    versoes: ["0.3.619"],
  },
  {
    id: "equipamentos-card-com-quem-esta",
    data: "2026-09-17",
    tipo: "melhoria",
    titulo: "O card de cada equipamento diz com quem ele está",
    texto:
      "Na lista de Equipamentos JCN Consultoria, cada card ganhou uma linha com o nome de " +
      "quem está com o item: quem retirou pelo termo, com a data, ou o responsável " +
      "digitado no cadastro. A busca também acha pelo nome da pessoa.",
    onde: "Equipamentos JCN Consultoria",
    impacto: "Item sem ninguém não mostra a linha — está na base.",
    versoes: ["0.3.618"],
  },
  {
    id: "presenca-relatorio-trilha-encerrar",
    data: "2026-09-16",
    tipo: "melhoria",
    titulo: "Presença ganha o relatório de uso mensal, a trilha da Auditoria e o botão de encerrar sessão",
    texto:
      "No topo da tela Presença, um gráfico com as horas ativas no painel por dia " +
      "ou por semana — da equipe inteira, ou de uma pessoa ao clicar nela. No " +
      "detalhe de cada dia, os 2 últimos registros da Auditoria (o que a pessoa " +
      "criou, editou ou excluiu) com atalho para ver tudo. E um botão para o " +
      "administrador encerrar a sessão de alguém: a pessoa é deslogada em até " +
      "1 minuto e vê o aviso na tela de login.",
    onde: "Módulos › Presença no painel (só administradores)",
    impacto:
      "Nada muda para quem usa o painel no dia a dia. O registro de presença " +
      "passa a ser guardado por 6 meses. Encerrar a sessão não impede a pessoa " +
      "de entrar de novo — para isso existe o desativar em Usuários.",
    versoes: ["0.3.607"],
  },
  {
    id: "presenca-no-painel",
    data: "2026-09-16",
    tipo: "novidade",
    titulo: "O painel passa a registrar quando você entra e enquanto está mexendo nele",
    texto:
      "Enquanto o painel está aberto e você usa o mouse ou o teclado, ele anota " +
      "que você está ativo — em blocos de 5 minutos, sem gravar o que você fez " +
      "(isso é a Auditoria). Aba parada não conta. Com isso o administrador vê, " +
      "no cartão Presença no painel da tela Módulos, quem entrou, a que horas " +
      "parou de mexer e quanto tempo ficou ativo no painel em cada dia.",
    onde: "Módulos › Presença no painel (só administradores)",
    impacto:
      "Você não precisa fazer nada. O registro mede atividade no painel, não " +
      "trabalho: quem está em campo com o app sem internet não aparece, e isso " +
      "não é falta. Só administradores veem os registros; ninguém edita.",
    versoes: ["0.3.604", "0.3.606"],
  },
  {
    id: "inspecoes-por-dia-util-por-unidade",
    data: "2026-09-16",
    tipo: "novidade",
    titulo: "Controle Mensal mostra quantas inspeções cada técnico faz por dia útil, por unidade",
    texto:
      "Um quadro novo, abaixo da tabela do mês, medido nas inspeções do painel: " +
      "as visitas do mês de cada unidade divididas pela equipe de campo cadastrada " +
      "em Unidades e Equipe e pelos dias úteis do mês (segunda a sexta, menos os " +
      "feriados e pontos facultativos da Escala de Supervisores). Ao lado, quantos " +
      "dias alguém saiu a campo e quantas visitas rendem esses dias. Unidade que " +
      "compartilha equipe aparece junto com a dona; cópia e revisão de inspeção " +
      "não contam como visita.",
    onde: "Produtividade › Controle Mensal",
    impacto:
      "Nada muda no que você digita. Se aparecer um aviso na linha, é porque mais " +
      "pessoas fizeram inspeção do que há técnicos cadastrados na unidade — " +
      "cadastrar a equipe corrige o número. Feriados municipais ainda não estão " +
      "cadastrados na Escala; até lá, os dias úteis descontam só os nacionais e " +
      "estaduais.",
    versoes: ["0.3.603"],
  },
  {
    id: "documentos-por-associado-so-o-total",
    data: "2026-09-15",
    tipo: "melhoria",
    titulo: "Documentos por Associado mostra um número só — e o dashboard bate com a tela",
    texto:
      "O donut do dashboard contava documentos entregues, somando todos os meses; " +
      "a tela Por Associado abria no mês corrente e também contava entregues, com " +
      "um balão de quatro números (entregues, está elaborando, voltou para a fila, " +
      "passou pelas mãos dela). Agora os dois mostram a mesma coisa, no mesmo " +
      "recorte: quantos documentos cada pessoa foi associada no mês corrente. A " +
      "barra, o número no fim dela e o balão do mouse são esse total. O gráfico " +
      "mensal passou a contar os documentos que ganharam associado em cada mês.",
    onde: "Dashboard › Documentos por Associado e Documentos Associados por Mês",
    impacto:
      "A regra de quem conta continua a mesma: o documento é de quem está com ele " +
      "agora. Quem quiser o acumulado de todos os meses tem o botão na tela.",
    versoes: ["0.3.601"],
  },
  {
    id: "inspecoes-mes-so-concluidas",
    data: "2026-09-15",
    tipo: "melhoria",
    titulo: "Inspeções por Mês passa a contar só as concluídas — e bate com o detalhe",
    texto:
      "O cartão do dashboard contava as visitas feitas no mês e o botão Ver " +
      "detalhe contava as inspeções finalizadas no mês — dois números certos para " +
      "duas perguntas diferentes, mas lado a lado pareciam um erro (agosto: 140 " +
      "num, 153 no outro). Agora os dois contam a mesma coisa: quantas inspeções " +
      "foram concluídas em cada mês. O balão do mouse mostra só esse número, no " +
      "cartão e na tela de detalhe. O mini-gráfico Inspeções por mês da tela " +
      "Início, que ainda contava as visitas, passou a mostrar o mesmo número.",
    onde: "Dashboard › Inspeções por Mês e Inspeções Concluídas; Início › Inspeções por mês",
    impacto:
      "Meses anteriores a agosto de 2026 aparecem menores: o painel só passou a " +
      "registrar o momento da conclusão em 04/08, e o que veio antes tem data " +
      "estimada. A linha de apoio do cartão avisa enquanto isso estiver na janela.",
    versoes: ["0.3.600", "0.3.602"],
  },
  {
    id: "dashboard-eixo-cortado-e-total-sumido",
    data: "2026-09-15",
    tipo: "correcao",
    titulo: "Números cortados no eixo dos gráficos e total que faltava por pessoa",
    texto:
      "Nos gráficos de barras do dashboard os números da escala da esquerda " +
      "apareciam pela metade. E em Inspeções Concluídas › Por pessoa o total no " +
      "fim da barra só aparecia para quem tinha cópia ou revisão no mês — os " +
      "outros ficavam sem número.",
    onde: "Dashboard e as telas de detalhe dele",
    impacto: "Só a aparência mudou — os números são os mesmos.",
    versoes: ["0.3.600"],
  },
  {
    id: "aet-plano-de-acao-para-o-pgr",
    data: "2026-09-11",
    tipo: "novidade",
    titulo: "As ações do AET agora vão para o Plano de Ação do PGR",
    texto:
      "Na tela Plano de Ação do laudo AET apareceu o botão Enviar para o Plano de " +
      "Ação do PGR. Ele copia as ações do laudo para o plano de ação central da " +
      "empresa — o mesmo que alimenta o PGR e o Portal do Cliente — como a " +
      "Apreciação NR-12 e a Inspeção já faziam. Canceladas não vão, e o que já " +
      "foi enviado não duplica: cada ação ganha a marca PGR na lista. Prazos " +
      "escritos como \"30 dias\" viram data contada do dia do envio; os outros " +
      "(\"imediato\", \"na próxima parada\") ficam registrados nas observações. " +
      "O laudo impresso também ganhou a frase de abertura do capítulo, citando " +
      "a NR-17, item 17.3.6, alínea \"b\".",
    onde: "AET › abrir um laudo › Plano de Ação",
    impacto:
      "A partir do envio as cópias vivem separadas: mudar a ação no AET não muda " +
      "a que está no plano do PGR, e vice-versa.",
    versoes: ["0.3.582"],
  },
  {
    id: "aet-plano-de-acao",
    data: "2026-09-11",
    tipo: "novidade",
    titulo: "O laudo AET ganhou Plano de Ação (5W2H)",
    texto:
      "Dentro de cada laudo AET agora existe a tela Plano de Ação: uma linha por " +
      "ação, com o quê, por quê, onde, quem, quando, como e quanto, mais " +
      "prioridade e situação. As ações ficam agrupadas pelos setores do laudo, e " +
      "as recomendações que você escreveu em cada setor ficam à mão como " +
      "referência. O botão Gerar com IA rascunha os campos vazios a partir dessa " +
      "recomendação — revise antes de usar. O prazo é texto livre, como na " +
      "Investigação de Acidente: \"imediato\", \"na próxima parada\", \"30 dias\".",
    onde: "AET › abrir um laudo › Plano de Ação",
    impacto:
      "O plano entra no laudo impresso como o capítulo \"Plano de Ação (5W2H)\", " +
      "só quando tem pelo menos uma ação — laudos sem ação saem exatamente como " +
      "antes. Posição e título do capítulo se ajustam em AET › Texto Padrão.",
    versoes: ["0.3.581"],
  },
  {
    id: "balao-grafico-desenho-unico",
    data: "2026-09-08",
    tipo: "melhoria",
    titulo: "O balão dos gráficos ficou legível",
    texto:
      "Ao parar o mouse num gráfico, o balão vinha escrito \": 16 documentos\", " +
      "com esses dois pontos soltos na frente e sem dizer do que era o número. " +
      "Agora ele mostra o mês em cima e, embaixo, uma linha por medida: uma " +
      "bolinha da cor da barra, o nome da medida e o número. É o mesmo desenho " +
      "em todos os gráficos do dashboard e das telas de detalhe.",
    onde: "Dashboard e as telas de detalhe dele",
    impacto: "Só a aparência mudou — os números são os mesmos.",
    versoes: ["0.3.572"],
  },
  {
    id: "inspecoes-mes-concluidas-e-em-aberto",
    data: "2026-09-08",
    tipo: "melhoria",
    titulo: "O gráfico de Inspeções por Mês mostra o que ficou em aberto",
    texto:
      "O cartão tinha duas barras que pareciam comparáveis e não eram: uma " +
      "contava pela data da visita e a outra pela data em que a inspeção foi " +
      "finalizada, então uma visita de maio fechada em agosto aparecia nas duas, " +
      "em meses diferentes. Agora a barra é uma só e responde direto: das visitas " +
      "feitas naquele mês, quantas já foram concluídas e quantas ainda estão em " +
      "aberto — rascunho ou em andamento.",
    onde: "Dashboard › Inspeções por Mês",
    impacto:
      "A leitura antiga não se perdeu: quantas inspeções foram finalizadas em cada " +
      "mês é o que a tela Inspeções Concluídas mostra, no botão Ver detalhe ao lado.",
    versoes: ["0.3.571"],
  },
  {
    id: "graficos-balao-numero-ilegivel",
    data: "2026-09-08",
    tipo: "correcao",
    titulo: "Números que sumiam no balão dos gráficos",
    texto:
      "Ao parar o mouse num gráfico do dashboard, algumas linhas do balão vinham " +
      "quase apagadas: o painel pintava o texto com a mesma cor da barra, e barra " +
      "clara some no fundo branco. No modo noturno era o nome do mês que sumia, " +
      "preto sobre o fundo escuro. Agora o texto do balão e os números na ponta " +
      "das barras acompanham o tema.",
    onde: "Dashboard e as telas de detalhe dele",
    impacto: "Só a cor mudou — os números são os mesmos.",
    versoes: ["0.3.571"],
  },
  {
    id: "documentos-mes-so-entregues",
    data: "2026-09-08",
    tipo: "melhoria",
    titulo: "No gráfico por mês, o balão mostra só o que foi entregue",
    texto:
      "Em Documentos por Associado, parar o mouse num mês abria quatro números " +
      "— entregues, em elaboração, sem dono e o total pego no mês — e era fácil " +
      "ler o total como se fosse produção. Agora o balão traz um número só: " +
      "quantos documentos daquele mês já foram entregues, que é o que a barra desenha.",
    onde: "Dashboard › Documentos por Associado › Por mês",
    impacto:
      "O que ainda está em elaboração não sumiu: continua no balão por pessoa, " +
      "logo abaixo, e no aviso cinza do recorte.",
    versoes: ["0.3.570"],
  },
  {
    id: "qps-participacao-e-unidade-cliente",
    data: "2026-09-04",
    tipo: "novidade",
    titulo: "Os questionários passaram a mostrar a taxa de participação",
    texto:
      "A Nova aplicação agora pergunta duas coisas: quantos trabalhadores " +
      "deveriam responder e qual a filial do cliente. Com o primeiro, o Resumo " +
      "calcula sozinho a taxa de participação — antes dava para ver quantos " +
      "responderam, mas não se isso era muito ou pouco. O segundo resolve o caso " +
      "de uma mesma empresa com várias lojas, que até agora só dava para " +
      "diferenciar escrevendo no título da aplicação.",
    onde: "Questionários Psicossociais › Nova aplicação e Resumo",
    impacto:
      "As aplicações que já existem continuam funcionando. Para elas aparecerem na " +
      "taxa, basta preencher os trabalhadores previstos na tela da aplicação, no lápis.",
    versoes: ["0.3.569"],
  },
  {
    id: "noturno-texto-ilegivel",
    data: "2026-09-03",
    tipo: "correcao",
    titulo: "Textos que sumiam no modo noturno",
    texto:
      "No escuro, alguns textos apareciam quase pretos sobre o fundo preto e " +
      "não dava para ler: o título da tela de laudos AET, a fundamentação da " +
      "insalubridade nos Químicos, os blocos coloridos do Relatório de " +
      "Conformidade e da Apreciação de Máquinas, e o texto da Ajuda do " +
      "Inventário. Agora todos clareiam junto com o tema.",
    onde: "Qualquer tela, com o modo noturno ligado",
    impacto: "Os PDFs e a impressão não mudam — eles sempre saem no tema claro.",
    versoes: ["0.3.566"],
  },
  {
    id: "menu-lateral-nao-some",
    data: "2026-09-03",
    tipo: "correcao",
    titulo: "O menu lateral parou de sumir",
    texto:
      "Em três lugares. Na Visão geral, rolar a página deixava uma faixa verde " +
      "vazia, porque o menu subia junto e saía da tela; agora ele fica parado. " +
      "Nessa mesma tela, no celular, não havia menu nenhum — apareceu o botão de " +
      "três risquinhos no canto, e com ele o Sair, que não dava para alcançar " +
      "pelo telefone. E na Gestão JCN Consultoria o menu sumia por completo em janelas " +
      "de tamanho médio, levando junto Espaços, pastas e a Caixa de entrada.",
    onde: "Visão geral e Gestão JCN Consultoria",
    versoes: ["0.3.565"],
  },
  {
    id: "voltar-tem-destino",
    data: "2026-09-03",
    tipo: "correcao",
    titulo: "O botão Voltar deixou de ficar parado",
    texto:
      "Quem abria uma tela por link, favorito ou aba nova não tinha para onde " +
      "voltar, e o botão simplesmente não fazia nada. Agora ele leva para a " +
      "tela inicial do próprio módulo — e, estando já nela, para os Módulos.",
    onde: "Menu lateral, em qualquer módulo",
    versoes: ["0.3.565"],
  },
  {
    id: "validades-em-lotes",
    data: "2026-09-03",
    tipo: "melhoria",
    titulo: "A tela de Validades abre sem travar",
    texto:
      "Ela desenhava os mais de mil laudos de uma vez e o navegador engasgava " +
      "ao rolar. Passa a mostrar 100 por vez, com um botão Mostrar mais no pé " +
      "da lista.",
    onde: "Validades de Documentos",
    impacto:
      "A busca por empresa e os filtros de tipo e de status continuam " +
      "procurando na lista inteira, e não só no que está à vista. O que muda é " +
      "o Ctrl+F do navegador, que passa a achar apenas as linhas já mostradas.",
    versoes: ["0.3.565"],
  },
  {
    id: "quadro-colunas-sem-tampao",
    data: "2026-09-03",
    tipo: "melhoria",
    titulo: "As colunas do quadro não carregam mais um tampão de vazio",
    texto:
      "Cada coluna tinha uma altura mínima fixa e ficava com um bloco de " +
      "espaço em branco embaixo dos cartões — quanto menor a janela, maior o " +
      "bloco. Agora a coluna acompanha o que tem dentro dela.",
    onde: "Gestão JCN Consultoria › Quadro",
    versoes: ["0.3.565"],
  },
  {
    id: "impressao-sem-deslocamento",
    data: "2026-09-03",
    tipo: "correcao",
    titulo: "A impressão parou de sair deslocada",
    texto:
      "Em sete telas o menu lateral desaparecia no papel, mas o espaço dele " +
      "ficava, empurrando o conteúdo para a direita. Vale para Escala, Frota, " +
      "EPI, Equipamentos, Inventário de Máquinas, Gestão Gerencial e as telas " +
      "de Sistema.",
    onde: "Ao imprimir ou gerar PDF dessas telas",
    versoes: ["0.3.565"],
  },
  {
    id: "registro-profissional-automatico",
    data: "2026-09-02",
    tipo: "atencao",
    titulo: "O registro profissional entra sozinho nos laudos",
    texto:
      "Ao escolher o profissional numa análise AEP ou AET, o registro (MTE, " +
      "CREA) passa a vir preenchido junto com o nome e o cargo. Antes só o " +
      "título vinha e o registro ficava por sua conta — em análise nova e " +
      "também na tela de dados.",
    onde: "AEP e AET › dados do profissional",
    impacto:
      "Em documento já criado com o campo em branco, o painel SUGERE o " +
      "registro do profissional. Ele só é gravado se você salvar, nunca por " +
      "cima do que já estiver preenchido, e só quando o nome bate exatamente " +
      "com o do cadastro. Confira antes de salvar laudo antigo.",
    versoes: ["0.3.562"],
  },
  {
    id: "modal-cursor-nao-pula-mais",
    data: "2026-09-02",
    tipo: "correcao",
    titulo: "O cursor não pula mais para o primeiro campo",
    texto:
      "Em qualquer janela de cadastro do painel, digitar no segundo campo " +
      "aceitava só uma letra e jogava o cursor de volta para o primeiro. " +
      "Acontecia em todas as janelas, não só nas novas — dava para contornar " +
      "digitando um campo por vez e clicando de novo. Agora o cursor fica " +
      "onde você o colocou.",
    onde: "Qualquer janela de cadastro",
    versoes: ["0.3.563"],
  },
  {
    id: "modo-noturno-lista-de-opcoes",
    data: "2026-09-02",
    tipo: "correcao",
    titulo: "As listas de opção voltaram a aparecer no modo noturno",
    texto:
      "No modo noturno, abrir uma caixa de seleção mostrava uma lista em " +
      "branco: as opções estavam lá, mas escritas em branco sobre branco. " +
      "Valia para as caixas de seleção do painel inteiro.",
    onde: "Modo noturno, em qualquer tela",
    versoes: ["0.3.563"],
  },
  {
    id: "escala-supervisores",
    data: "2026-09-01",
    tipo: "novidade",
    titulo: "A escala dos supervisores saiu da planilha",
    texto:
      "Dá para montar o padrão de cada semana uma vez e o mês inteiro nasce " +
      "pronto a partir dele — e o que você mudar à mão num dia específico não " +
      "é sobrescrito quando a grade é gerada de novo. Tem calendário do ano, " +
      "uma tela de conferência que aponta os furos antes de a escala valer, e " +
      "exportação em PDF e XLSX.",
    onde: "Gestão Gerencial › Escala de Supervisores",
    impacto:
      "A planilha antiga não foi importada: o cadastro começa vazio, com os " +
      "supervisores e as unidades que você lançar.",
    versoes: ["0.3.551", "0.3.552", "0.3.553", "0.3.554", "0.3.555", "0.3.556", "0.3.557", "0.3.558", "0.3.559"],
  },
  {
    id: "tela-de-atualizacoes",
    data: "2026-09-01",
    tipo: "novidade",
    titulo: "O painel agora conta o que mudou",
    texto:
      "Toda vez que o painel receber uma mudança que você percebe — tela nova, " +
      "campo novo, algo que mudou de lugar ou um erro corrigido — ela aparece " +
      "aqui assim que você entrar. Depois de fechar, a lista completa continua " +
      "disponível na Ajuda de qualquer módulo, na aba Atualizações.",
    onde: "Ajuda › Atualizações",
    impacto:
      "Nada muda no seu trabalho. O aviso só aparece quando existe coisa nova, " +
      "e some depois que você fecha.",
    versoes: ["0.3.560", "0.3.561", "0.3.564"],
    destaque: true,
  },
];

/**
 * O trabalho invisível, agrupado por mês. Sem detalhe e sem versão: quem lê
 * isto não ganha nada sabendo qual índice foi criado. Serve para que um mês
 * inteiro de base não pareça um mês parado.
 *
 * Só entra aqui o que NÃO cabe no catálogo: migration, refactor, ajuste de
 * infra, correção de bug que nunca chegou a produção.
 */
export const MELHORIAS_INTERNAS: MelhoriasInternas[] = [];
