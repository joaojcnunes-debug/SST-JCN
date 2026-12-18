/**
 * Comercial › Orçamentos (0.3.339, banco v375): os 3 modelos da Fase 1 — Plano Essencial, Treinamentos e Avulso —, os
 * textos padrão (os 20 serviços e as 3 exclusões das bases de conhecimento), as contas e a sugestão de itens a partir das
 * oportunidades do Comercial. Fase 2 (0.3.340, banco v376): grupo de empresas com desconto, valor por vida, inclusão do
 * Designado CIPA e tabela de exames (documento próprio ou anexo).
 *
 * Módulo puro, testado em `modelo.test.ts`. Nada aqui inventa valor: item sem preço no catálogo entra com R$ 0,00 e a
 * tela avisa.
 */

import type { MarcaOrcamento } from "@/lib/orcamentos/marcas";
import { HORAS_ENCONTRO_PADRAO, type Direcionadores } from "@/lib/precificacao/calcular";
import { chaveTema, rotuloModalidade, type MetodoTexto, type PlanoDoVendedor } from "@/lib/comercial/plano";

export type ModeloOrcamento = "essencial" | "grupo" | "vida" | "cipa" | "treinamentos" | "avulso" | "exames";
/** 0.3.372 (v392): "aguardando_aprovacao" = pedido de aprovação do desconto aberto (só as funções do banco põem e tiram). */
export type SituacaoOrcamento = "rascunho" | "aguardando_aprovacao" | "enviado" | "aprovado" | "recusado";
export type TipoPreco = "servico" | "treinamento" | "exame";

export const ROTULO_MODELO: Record<ModeloOrcamento, string> = {
  essencial: "Plano Essencial",
  grupo: "Grupo de empresas",
  vida: "Valor por vida",
  cipa: "Inclusão do Designado CIPA",
  treinamentos: "Treinamentos",
  avulso: "Avulso",
  exames: "Tabela de exames",
};

/** Modelos que levam a lista de serviços do Plano Essencial (0.3.340: grupo e valor por vida também). */
export const usaServicosEssencial = (m: ModeloOrcamento) => m === "essencial" || m === "grupo" || m === "vida";
/** Modelos de valor mensal (o total sai "/mês"). */
export const ehMensal = (m: ModeloOrcamento) => m === "essencial" || m === "grupo" || m === "vida" || m === "cipa";
/** Modelos que podem levar a tabela de exames como anexo. */
export const aceitaAnexoExames = (m: ModeloOrcamento) => m !== "exames" && m !== "cipa";

export const ROTULO_SITUACAO: Record<SituacaoOrcamento, string> = {
  rascunho: "Rascunho",
  aguardando_aprovacao: "Aguardando aprovação",
  enviado: "Enviado",
  aprovado: "Aprovado",
  recusado: "Recusado",
};

export const ROTULO_TIPO_PRECO: Record<TipoPreco, string> = { servico: "Serviço", treinamento: "Treinamento", exame: "Exame" };

/** Preço do catálogo (comercial_catalogo_precos). */
export interface PrecoCatalogo {
  id_preco: string;
  tipo: TipoPreco;
  nome: string;
  descricao: string | null;
  unidade: string;
  valor: number;
  ativo: boolean;
  ordem: number;
  /** 0.3.369 (banco v389): calculado = valor vem da base de custos (o `valor` guarda o preço de referência da Chabra). */
  modo?: "calculado" | "manual";
  /** 0 = avulso, 1 = mensal, 12 = anual, 24 = bienal… */
  periodicidade_meses?: number;
  /** Valor manual exige o motivo. */
  motivo_valor_manual?: string | null;
  /** 0.3.370 (v390): o serviço do Plano Essencial que este item precifica (título de SERVICOS_ESSENCIAL). */
  servico_padrao?: string | null;
  /** 0.3.416 (v424): o item do orçamento deste serviço pede os agentes a avaliar e as amostras de laboratório. */
  usa_laboratorio?: boolean;
}

/** Uma linha do orçamento (Treinamentos e Avulso). */
export interface ItemOrcamento {
  id: string;
  descricao: string;
  detalhe?: string | null;
  quantidade: number;
  /** "por participante", "por exame", "unidade"… */
  unidade: string;
  valor: number;
  /** O serviço do Comercial a que o item se refere (para registrar a venda ao aprovar). */
  produto?: string | null;
  /** Intervenção psicossocial vendida sozinha (comercial_atendimento_intervencoes.id_item). */
  idItem?: string | null;
  /**
   * 0.3.368: o grupo do item ("Setor: Produção" ou "Risco: Assédio"), quando o orçamento veio das intervenções organizadas
   * por setor ou por risco. A tela e o PDF desenham uma faixa quando o grupo muda.
   */
  grupo?: string | null;
  /** 0.3.370: o item do catálogo de onde veio (para o preço sugerido, quando o item é calculado). */
  idPreco?: string | null;
  /**
   * 0.3.371 (Fase 3): item de um TEMA (as intervenções psicossociais juntas pelo nome): a chave do tema (`chaveTema`) e TODAS
   * as linhas setor × risco dele (comercial_atendimento_intervencoes.id_item), para a venda marcar todas ao aprovar.
   */
  tema?: string | null;
  idItens?: string[];
  /** 0.3.371: a duração do encontro do tema (h), que entra no preço sugerido. Sem ela, 2 h. */
  horasEncontro?: number | null;
  /** 0.3.371: o mês do plano (1..N) em que o tema entra; só na tela (o PDF não muda nesta fase). */
  mes?: number | null;
  /**
   * 0.3.406 (pedido do usuário): as condições da intervenção psicossocial — por modalidade, a forma de realização, a avaliação
   * de aprendizado, a duração e o certificado (o método da Conciliação, o mesmo do cartão das Oportunidades). Sai na tela e no PDF.
   */
  condicoes?: CondicaoItem[] | null;
  /**
   * 0.3.416 (v424): os agentes a avaliar (análises de laboratório) e as amostras de cada um. O preço sugerido do item soma
   * amostras × (análise + meio de coleta) + 1 dia do equipamento de coleta por amostra. Sai no PDF numa linha do item.
   */
  amostras?: AmostraItem[] | null;
  /**
   * 0.3.417 (v425): o produto de revenda (comercial_produtos) — o preço sugerido vem do custo de compra + frete e dos impostos e
   * margem de produtos da Base de custos. No PDF, os produtos saem depois dos serviços, sob a faixa "Produtos".
   */
  idProduto?: string | null;
}

/** 0.3.417 (v425): um produto da lista do orçamento (comercial_produtos_lista; `custo` só para o gestor). */
export interface ProdutoDisponivel {
  idProduto: string;
  nome: string;
  categoria: string | null;
  unidade: string;
  ca: string | null;
  prazoDias: number | null;
  preco: number | null;
  piso: number | null;
  custo?: number;
}

/** 0.3.417: o detalhe do item do produto — "CA 12345 · entrega em 10 dias". */
export function detalheProduto(p: Pick<ProdutoDisponivel, "ca" | "prazoDias">): string | null {
  const partes = [p.ca?.trim() ? `CA ${p.ca.trim()}` : null, p.prazoDias != null ? `entrega em ${p.prazoDias} dia${p.prazoDias === 1 ? "" : "s"}` : null].filter(Boolean);
  return partes.length ? partes.join(" · ") : null;
}

/** 0.3.417: o orçamento tem produto de revenda? */
export const temProduto = (itens: readonly Pick<ItemOrcamento, "idProduto">[] | null | undefined) => (itens ?? []).some((i) => !!i.idProduto);

/** 0.3.417: o rótulo da faixa dos produtos no PDF. */
export const FAIXA_PRODUTOS = "Produtos";

/**
 * 0.3.417: os itens na ordem do PDF — os serviços primeiro e os produtos no fim, sob a faixa "Produtos" (o `grupo` do produto é
 * trocado só no PDF). Sem produto, devolve a mesma lista (o PDF fica igual ao de antes).
 */
export function itensParaPdf(itens: readonly ItemOrcamento[]): ItemOrcamento[] {
  if (!temProduto(itens)) return itens as ItemOrcamento[];
  return [...itens.filter((i) => !i.idProduto), ...itens.filter((i) => i.idProduto).map((i) => ({ ...i, grupo: FAIXA_PRODUTOS }))];
}

/** 0.3.417: a nota do PDF quando há produtos. */
export const NOTA_PRODUTOS = "Os produtos são faturados em nota fiscal de venda de mercadoria, à parte dos serviços.";

/** 0.3.416 (v424): uma análise de laboratório no item do orçamento. `nome` = agente (método), guardado para o PDF. */
export interface AmostraItem {
  idAnalise: string;
  nome: string;
  amostras: number;
}

/** 0.3.416 (v424): uma análise da lista do orçamento (comercial_analises_lista, sem custos). */
export interface AnaliseDisponivel {
  idAnalise: string;
  agente: string;
  metodo: string | null;
  meioColeta: string | null;
  prazoDias: number | null;
  laboratorio: string;
}

/** "Sílica cristalina (NIOSH 7500)" — igual ao nome do banco (comercial_calculo_interno). */
export const nomeDaAnalise = (a: Pick<AnaliseDisponivel, "agente" | "metodo">): string =>
  a.agente.trim() + (a.metodo?.trim() ? ` (${a.metodo.trim()})` : "");

/** As amostras que contam (com análise e quantidade > 0). */
export const amostrasDoItem = (i: Pick<ItemOrcamento, "amostras">): AmostraItem[] =>
  (i.amostras ?? []).filter((a) => a.idAnalise && (Number(a.amostras) || 0) > 0);

/** A linha do PDF: "Inclui análise laboratorial: Sílica cristalina (NIOSH 7500) – 3 amostras; Tolueno – 2 amostras." */
export function fraseLaboratorio(i: Pick<ItemOrcamento, "amostras">): string | null {
  const l = amostrasDoItem(i);
  if (!l.length) return null;
  const qtd = (n: number) => `${n.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} amostra${n === 1 ? "" : "s"}`;
  return `Inclui análise laboratorial: ${l.map((a) => `${a.nome.trim() || "análise"} – ${qtd(Number(a.amostras))}`).join("; ")}.`;
}

/** 0.3.406: o método de uma modalidade da intervenção, como vai para o orçamento. */
export interface CondicaoItem {
  modalidade: string | null;
  forma: string | null;
  avaliacao: string | null;
  duracao: string | null;
  certificado: string | null;
}

/** 0.3.406: os campos das condições, na ordem do cartão das Oportunidades. */
export const CAMPOS_CONDICAO: { campo: Exclude<keyof CondicaoItem, "modalidade">; rotulo: string }[] = [
  { campo: "forma", rotulo: "Forma de realização" },
  { campo: "avaliacao", rotulo: "Avaliação de aprendizado" },
  { campo: "duracao", rotulo: "Duração" },
  { campo: "certificado", rotulo: "Certificado" },
];

/** 0.3.406: as condições que têm algum texto (as vazias não aparecem na tela nem no PDF). */
export const condicoesComTexto = (i: Pick<ItemOrcamento, "condicoes">) => (i.condicoes ?? []).filter((c) => CAMPOS_CONDICAO.some((x) => c[x.campo]?.trim()));

/**
 * 0.3.406: a altura aproximada (mm) de um item na tabela do PDF — a página do orçamento tem altura fixa, então a tabela
 * longa continua na página seguinte. Conta as linhas da descrição, do detalhe e das condições (2 × 2 campos por modalidade).
 */
export function alturaItemPdf(i: Pick<ItemOrcamento, "descricao" | "detalhe" | "condicoes" | "amostras">, comFaixa = false): number {
  const linhas = (t: string | null | undefined, porLinha: number) => Math.max(1, Math.ceil((t ?? "").length / porLinha));
  // Medidas do PDF (Chromium, 17/12/2026): célula da descrição com ~118 mm; um tema com detalhe e uma condição ≈ 38 mm.
  let h = 4.8 + 4.2 * linhas(i.descricao, 72);
  if (i.detalhe) h += 0.6 + 3 * linhas(i.detalhe, 95);
  // 0.3.416: a linha das análises de laboratório (como o detalhe).
  const lab = fraseLaboratorio(i);
  if (lab) h += 0.6 + 3 * linhas(lab, 95);
  for (const c of condicoesComTexto(i)) {
    h += 3 + (c.modalidade ? 3.4 : 0);
    // 2 linhas de 2 campos; cada linha tem a altura do campo mais longo.
    for (const par of [[c.forma, c.avaliacao], [c.duracao, c.certificado]]) h += 2.8 + 3.3 * Math.max(linhas(par[0], 42), linhas(par[1], 42));
  }
  return h + (comFaixa ? 7.5 : 0);
}

/**
 * 0.3.406: os itens repartidos nas páginas do PDF. `capPrimeira` e `capDemais` são os mm livres da 1ª página e das seguintes
 * para a tabela (com o total) e o fechamento; `rodape` é o fechamento (pagamento, observações e assinaturas), que vai depois da
 * última parte ou, se não couber, sozinho numa página nova. Com tudo numa página só, sai uma parte (o PDF fica como antes).
 */
export function paginarItens(itens: readonly ItemOrcamento[], capPrimeira = 190, capDemais = 225, rodape = 85): { partes: ItemOrcamento[][]; rodapeSozinho: boolean } {
  const TOTAL = 9;
  const partes: ItemOrcamento[][] = [[]];
  let usado = 0;
  itens.forEach((i, n) => {
    const cap = partes.length === 1 ? capPrimeira : capDemais;
    const atual = partes[partes.length - 1];
    // A faixa do grupo abre na troca de grupo e, numa parte nova, de novo no primeiro item (a tabela repete o grupo).
    const comFaixa = !!i.grupo && (atual.length === 0 || !!abreFaixa(itens, n));
    const h = alturaItemPdf(i, comFaixa);
    if (atual.length > 0 && usado + h + TOTAL > cap) {
      partes.push([i]);
      usado = alturaItemPdf(i, !!i.grupo);
    } else {
      atual.push(i);
      usado += h;
    }
  });
  const capUltima = partes.length === 1 ? capPrimeira : capDemais;
  return { partes, rodapeSozinho: usado + TOTAL + rodape > capUltima };
}

/** 0.3.368: as faixas da tabela de itens — um item abre faixa quando tem grupo e o anterior não tinha o mesmo. */
export const abreFaixa = (itens: readonly Pick<ItemOrcamento, "grupo">[], n: number): string | null => {
  const g = itens[n]?.grupo?.trim();
  return g && g !== (itens[n - 1]?.grupo?.trim() ?? "") ? g : null;
};

export type OpcaoCipa = "quando" | "incluido" | "sem";

export interface DadosEssencial {
  valorMensal: number;
  /** Limite de funcionários do valor; null = sem limite (sem cláusula de excedente). */
  limiteFuncionarios: number | null;
  /** Valor por colaborador acima do limite (padrão R$ 20,00). */
  valorExcedente: number;
  cipa: OpcaoCipa;
  /** Títulos dos serviços padrão que ficam de fora. */
  servicosRemovidos: string[];
  /** Serviços a mais (ex.: visita técnica mensal). */
  servicosExtras: { titulo: string; descricao: string }[];
  /** 0.3.411 (v420): a cópia do plano cadastrado (Comercial › Planos). Ausente = o Plano Essencial fixo (orçamentos antigos). */
  plano?: PlanoDoOrcamento;
}

/** 0.3.411 (v420): o plano como fica no orçamento (cópia: mudar o cadastro depois não mexe no orçamento já feito). */
export interface PlanoDoOrcamento {
  id: string | null;
  nome: string;
  servicos: ServicoPadrao[];
  exclusoes: ServicoPadrao[];
  /** 0.3.413 (v422): exames inclusos no valor mensal (só quando há). */
  examesInclusos?: ExameIncluso[];
}

/** Uma empresa do orçamento de grupo. */
export interface EmpresaDoGrupo {
  id: string;
  idEmpresa?: string | null;
  nome: string;
  cnpj: string | null;
  funcionarios: number | null;
  /** O valor mensal que a empresa pagaria sozinha. */
  valorIndividual: number;
}

export interface DadosGrupo {
  empresas: EmpresaDoGrupo[];
  /** O valor mensal do grupo, com o desconto. */
  valorGrupo: number;
  /** Anexo com a distribuição do valor por empresa (proporcional aos funcionários). */
  anexoDistribuicao: boolean;
}

export interface FuncaoVida {
  id: string;
  funcao: string;
  colaboradores: number;
}

export interface DadosVida {
  valorPorVida: number;
  /** Mínimo de vidas cobradas (0 = sem mínimo). */
  minimoVidas: number;
  /** Distribuição por função (opcional; sem funções, vale o número de funcionários). */
  funcoes: FuncaoVida[];
}

export interface DadosCipa {
  mensalidadeAtual: number;
  /** Acréscimo do Designado CIPA (padrão R$ 15,00). */
  acrescimo: number;
}

export interface ExameTabela {
  id: string;
  nome: string;
  categoria: string;
  valor: number;
  /** Incluso no plano: sai como "Isento". */
  isento: boolean;
  /** 0.3.412 (v421): o item do catálogo (tipo exame) de onde veio; liga o exame ao preço sugerido das clínicas. */
  idPreco?: string | null;
  /** 0.3.413 (v422), projeção do PCMSO: de quantos em quantos meses o periódico (padrão 12; 0 = sem periódico). */
  periodicidadeMeses?: number;
  /** Entra no admissional (padrão: sim). */
  admissional?: boolean;
  /** Entra no demissional (padrão: só os clínicos). */
  demissional?: boolean;
}

export interface SetorExames {
  id: string;
  setor: string;
  /** Os ids dos exames (ExameTabela.id) do setor. */
  exames: string[];
  /** 0.3.413 (v422): quantos colaboradores no setor (a projeção do PCMSO). */
  colaboradores?: number;
}

export interface DadosExames {
  exames: ExameTabela[];
  setores: SetorExames[];
  /** O terceiro campo do quadro do cliente (ex.: "Plano Essencial"). */
  plano?: string;
  /** 0.3.412 (v421): quem faz os exames (comercial_prestadores.id_prestador). Vazio = a mais barata de cada exame. */
  idPrestador?: string | null;
  /** 0.3.413 (v422): rotatividade do ano (fração: 0,2 = 20% entram e 20% saem). Gera os admissionais e os demissionais. */
  rotatividadePct?: number;
  /** Como os exames são vendidos: por exame (a tabela, padrão) ou por vida (um valor mensal por colaborador que cobre a projeção). */
  cobranca?: CobrancaExames;
  /** Na venda por vida: o valor mensal por colaborador. */
  valorPorVida?: number;
}

export type CobrancaExames = "exame" | "vida";

/** 0.3.413 (v422): um exame incluso no plano (sai como "Isento"; o custo entra no preço do plano). */
export interface ExameIncluso {
  idPreco: string;
  nome: string;
}

// ── 0.3.413 (v422): projeção anual do PCMSO ──

export const periodicidadeDoExame = (e: Pick<ExameTabela, "periodicidadeMeses">): number =>
  e.periodicidadeMeses == null || Number.isNaN(Number(e.periodicidadeMeses)) ? 12 : Math.max(0, Number(e.periodicidadeMeses));
export const fazAdmissional = (e: Pick<ExameTabela, "admissional">): boolean => e.admissional ?? true;
export const fazDemissional = (e: Pick<ExameTabela, "demissional" | "categoria">): boolean => e.demissional ?? e.categoria === "Clínicos";

export interface ProjecaoExame {
  id: string;
  nome: string;
  isento: boolean;
  periodicos: number;
  admissionais: number;
  demissionais: number;
  /** Exames no ano. */
  quantidade: number;
  /** Quantidade × valor da tabela (isentos = 0). */
  valorAno: number;
}

export interface ProjecaoPcmso {
  /** Colaboradores dos setores. */
  vidas: number;
  exames: ProjecaoExame[];
  quantidade: number;
  /** O ano pelos valores da tabela (sem os isentos). */
  valorAno: number;
}

/**
 * Exames no ano por setor: periódicos = colaboradores × 12 ÷ periodicidade; admissionais e demissionais =
 * colaboradores × rotatividade (se o exame entra neles). Igual à `comercial_exames_projecao` (v422).
 */
export function projecaoPcmso(t: Pick<DadosExames, "exames" | "setores" | "rotatividadePct">): ProjecaoPcmso {
  const rot = Math.max(0, Number(t.rotatividadePct) || 0);
  const exames = t.exames.map((e): ProjecaoExame => {
    let periodicos = 0, admissionais = 0, demissionais = 0;
    const per = periodicidadeDoExame(e);
    for (const s of t.setores) {
      const n = Math.max(0, Number(s.colaboradores) || 0);
      if (!n || !s.exames.includes(e.id)) continue;
      if (per > 0) periodicos += (n * 12) / per;
      if (fazAdmissional(e)) admissionais += n * rot;
      if (fazDemissional(e)) demissionais += n * rot;
    }
    const quantidade = periodicos + admissionais + demissionais;
    return { id: e.id, nome: e.nome, isento: e.isento, periodicos, admissionais, demissionais, quantidade, valorAno: e.isento ? 0 : centavos(quantidade * (Number(e.valor) || 0)) };
  });
  return {
    vidas: t.setores.reduce((a, s) => a + Math.max(0, Number(s.colaboradores) || 0), 0),
    exames,
    quantidade: exames.reduce((a, e) => a + e.quantidade, 0),
    valorAno: centavos(exames.reduce((a, e) => a + e.valorAno, 0)),
  };
}

/** Venda por vida: o mensal por colaborador pela tabela digitada e o sugerido/piso (preço das clínicas). Sem vidas = null. */
export function porVidaDosExames(
  t: Pick<DadosExames, "exames" | "setores" | "rotatividadePct">,
  sugeridos: ExamesSugeridos | null | undefined,
  catalogo: readonly { id_preco: string; nome: string; tipo: string }[],
): { vidas: number; pelaTabela: number; sugerido: number | null; piso: number | null; semSugerido: string[] } | null {
  const pr = projecaoPcmso(t);
  if (!(pr.vidas > 0)) return null;
  let sug = 0, piso = 0;
  const semSugerido: string[] = [];
  for (const p of pr.exames) {
    if (p.isento || !(p.quantidade > 0)) continue;
    const e = t.exames.find((x) => x.id === p.id)!;
    const s = sugeridoDoExame(e, sugeridos, catalogo);
    if (!s) { semSugerido.push(p.nome); continue; }
    sug += p.quantidade * s.preco;
    piso += p.quantidade * s.piso;
  }
  const temSug = !!sugeridos && Object.keys(sugeridos.exames ?? {}).length > 0;
  return {
    vidas: pr.vidas,
    pelaTabela: centavos(pr.valorAno / 12 / pr.vidas),
    sugerido: temSug ? centavos(sug / 12 / pr.vidas) : null,
    piso: temSug ? centavos(piso / 12 / pr.vidas) : null,
    semSugerido,
  };
}

/** Os exames inclusos no plano entram na tabela como isentos (os que faltam são incluídos, ligados ao catálogo). */
export function marcarExamesInclusos(t: DadosExames, inclusos: readonly ExameIncluso[] | null | undefined, novoId: () => string): DadosExames {
  if (!inclusos?.length) return t;
  const exames = [...t.exames];
  for (const inc of inclusos) {
    const i = exames.findIndex((e) => (e.idPreco && e.idPreco === inc.idPreco) || normNome(e.nome) === normNome(inc.nome));
    if (i >= 0) exames[i] = { ...exames[i], isento: true, idPreco: exames[i].idPreco ?? inc.idPreco };
    else exames.push({ id: novoId(), nome: inc.nome, categoria: categoriaDoExame(inc.nome), valor: 0, isento: true, idPreco: inc.idPreco });
  }
  return { ...t, exames };
}

// ── 0.3.412 (v421): clínicas credenciadas e atendimento próprio ──

export type TipoPrestador = "credenciada" | "propria";
export const ROTULO_TIPO_PRESTADOR: Record<TipoPrestador, string> = { credenciada: "Clínica credenciada", propria: "Atendimento próprio" };

/** comercial_prestadores: quem faz os exames. */
export interface Prestador {
  id_prestador: string;
  nome: string;
  tipo: TipoPrestador;
  cidade: string | null;
  uf: string | null;
  contato: string | null;
  observacao: string | null;
  ativo: boolean;
}

/** O preço sugerido de um exame (comercial_exames_sugeridos). */
export interface ExameSugerido {
  preco: number;
  piso: number;
  idPrestador: string;
  prestador: string;
  tipoPrestador: TipoPrestador;
  /** Só o gestor de preços recebe. */
  custo?: number;
}

export interface ExamesSugeridos {
  idVersao: string | null;
  estimado: boolean;
  /** Por id_preco do catálogo. */
  exames: Record<string, ExameSugerido>;
  erro?: string;
}

const normNome = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase().replace(/\s+/g, " ");

/** O sugerido de um exame da tabela: pelo item do catálogo ligado (idPreco) ou, nos antigos, pelo nome igual ao do catálogo. */
export function sugeridoDoExame(
  e: Pick<ExameTabela, "nome" | "idPreco">,
  sugeridos: ExamesSugeridos | null | undefined,
  catalogo: readonly { id_preco: string; nome: string; tipo: string }[],
): ExameSugerido | null {
  if (!sugeridos?.exames) return null;
  if (e.idPreco && sugeridos.exames[e.idPreco]) return sugeridos.exames[e.idPreco];
  const n = normNome(e.nome);
  if (!n) return null;
  const item = catalogo.find((p) => p.tipo === "exame" && normNome(p.nome) === n && sugeridos.exames[p.id_preco]);
  return item ? sugeridos.exames[item.id_preco] : null;
}

/** "Usar os sugeridos": troca o valor de cada exame que tem sugerido (os isentos ficam como estão) e liga o idPreco. */
export function aplicarSugeridos(
  exames: readonly ExameTabela[],
  sugeridos: ExamesSugeridos | null | undefined,
  catalogo: readonly { id_preco: string; nome: string; tipo: string }[],
): ExameTabela[] {
  return exames.map((e) => {
    const s = sugeridoDoExame(e, sugeridos, catalogo);
    if (!s) return e;
    const idPreco = e.idPreco ?? catalogo.find((p) => p.tipo === "exame" && normNome(p.nome) === normNome(e.nome))?.id_preco ?? null;
    return { ...e, valor: e.isento ? e.valor : s.preco, idPreco };
  });
}

/** Exames da tabela com valor abaixo do piso do sugerido (os isentos e os sem valor, que já têm aviso próprio, não contam). */
export function examesAbaixoDoPiso(
  exames: readonly ExameTabela[],
  sugeridos: ExamesSugeridos | null | undefined,
  catalogo: readonly { id_preco: string; nome: string; tipo: string }[],
): ExameTabela[] {
  return exames.filter((e) => {
    if (e.isento || !(Number(e.valor) > 0)) return false;
    const s = sugeridoDoExame(e, sugeridos, catalogo);
    return !!s && s.piso > 0 && Number(e.valor) < s.piso - 0.005;
  });
}

/** O conteúdo do orçamento (comercial_orcamentos.dados). */
export interface DadosOrcamento {
  /** Data do documento (AAAA-MM-DD). */
  data: string;
  essencial?: DadosEssencial;
  grupo?: DadosGrupo;
  vida?: DadosVida;
  cipa?: DadosCipa;
  /** A tabela de exames: o corpo do modelo "exames", ou o anexo dos outros (com `anexarExames`). */
  tabelaExames?: DadosExames;
  anexarExames?: boolean;
  itens?: ItemOrcamento[];
  /** Forma de pagamento / faturamento (Treinamentos e Avulso). */
  pagamento?: string;
  /** Observações livres no fim do documento. */
  observacoes?: string;
  /** Funcionários: sai no quadro do cliente. 0.3.370: é também o "Trabalhadores" do preço sugerido (menos no grupo). */
  funcionarios?: number | null;
  /** 0.3.370 (precificação, Fase 2): os dados do cliente para o preço. Orçamento antigo não tem (e fica como era). */
  direcionadores?: Direcionadores;
  /** 0.3.370: gravado pelo BANCO ao salvar o rascunho (gatilho da v390) — sugerido, piso e semáforo; nunca custo nem margem. */
  precificacao?: PrecificacaoOrcamento;
  /** 0.3.371: o orçamento veio do cartão de um grupo das Oportunidades (a venda, ao aprovar, vai para as empresas do grupo). */
  idGrupoComercial?: string | null;
  /** 0.3.410 (v419): hora técnica avulsa e visita extra (fora do escopo), no fim do PDF. Ausente = não oferece. */
  foraDoEscopo?: ForaDoEscopo | null;
}

/** 0.3.410: os preços fora do escopo que o orçamento oferece (0 = não sai no PDF). */
export interface ForaDoEscopo {
  horaTecnica: number;
  visitaExtra: number;
}

/** A frase do PDF (vazia quando os dois são 0). */
export function fraseForaDoEscopo(f: ForaDoEscopo | null | undefined): string {
  if (!f) return "";
  const partes = [
    (Number(f.horaTecnica) || 0) > 0 ? `hora técnica adicional ${fmtBRL(Number(f.horaTecnica))} por hora` : "",
    (Number(f.visitaExtra) || 0) > 0 ? `visita técnica extra ${fmtBRL(Number(f.visitaExtra))} por visita, com o deslocamento` : "",
  ].filter(Boolean);
  return partes.length ? `Serviços fora do escopo desta proposta, quando solicitados: ${partes.join("; ")}.` : "";
}

// ── Preço sugerido (0.3.370, banco v390 — docs/precificacao/FASE2.md) ─────────────────────────────────────────────────────

export type Semaforo = "verde" | "amarelo" | "vermelho";

export interface PrecoDoItem {
  preco: number;
  piso: number;
  subtotal?: number;
  semaforo?: Semaforo | null;
  /** Só o gestor de preços recebe. */
  custo?: number;
  margem?: number;
}

export interface MensalSugerido {
  sugerido: number;
  piso: number;
  /** Os serviços avulsos (periodicidade 0): implantação, fora do mensal. */
  implantacao: number;
  pisoImplantacao: number;
  porVida: number | null;
  pisoPorVida: number | null;
  digitado?: number;
  semaforo?: Semaforo | null;
  custo?: number;
  margem?: number;
  /** 0.3.413 (v422): os exames inclusos no plano (só quando o plano tem). */
  examesInclusos?: {
    /** A tabela de exames está anexada (sem ela, os exames não entram na conta). */
    anexada: boolean;
    quantidadeAno: number;
    porMes: number;
    custoPorMes?: number;
    /** Exames inclusos sem custo cadastrado (Clínicas e exames). */
    semCusto: string[];
  };
}

/** O resultado da conta (comercial_precificar / dados.precificacao). */
export interface PrecificacaoOrcamento {
  erro?: string;
  idVersao?: string;
  estimado?: boolean;
  calculadoEm?: string;
  direcionadores?: Direcionadores;
  /** Modelos mensais (Essencial, Grupo, Valor por vida). */
  mensal?: MensalSugerido | null;
  /** Treinamentos e Avulso: por id do item. */
  itens?: Record<string, PrecoDoItem>;
  sugerido?: number;
  piso?: number;
  /** 0.3.371 (v391): a soma dos itens calculados (no Grupo de empresas, a seção dos treinamentos; o sugerido é o do mês). */
  sugeridoItens?: number;
  pisoItens?: number;
  custoItens?: number;
  margemItens?: number;
  /** Serviços do plano sem item calculado no catálogo (ficam fora do sugerido). */
  semPreco?: string[];
  erros?: string[];
  semaforo?: Semaforo | null;
  custo?: number;
  margem?: number;
  /** 0.3.372 (v392): no vermelho, o desconto aprovado pelo gestor para este mesmo conteúdo (gravado pelo banco). */
  aprovacao?: AprovacaoDesconto | null;
  /** 0.3.409 (v418): o resumo do deslocamento (no mensal, por mês dos serviços periódicos). O custo só o gestor recebe. */
  deslocamento?: DeslocamentoOrcamento | null;
  /** 0.3.410 (v419): os preços sugeridos de hora técnica e visita extra (null = a base não tem quem faz a hora técnica). */
  foraDoEscopo?: { funcao: string; horaTecnica: number; visitaExtra: number; horasVisitaExtra: number } | null;
}

export interface DeslocamentoOrcamento {
  porMes: boolean;
  visitas: number;
  /** Antes do ajuste das "visitas no orçamento". */
  visitasCalculadas: number;
  km: number;
  horasViagem: number;
  /** O que o deslocamento soma ao sugerido. */
  preco?: number;
  custo?: number;
}

export interface AprovacaoDesconto {
  id: string;
  /** Nome de quem aprovou. */
  por: string;
  em: string;
}

/**
 * 0.3.372 (v392): o PDF e o envio ficam bloqueados abaixo do piso, menos com o desconto aprovado (a aprovação vale para o
 * conteúdo aprovado: mudou o valor, os itens ou os dados do cliente, o banco tira a aprovação).
 */
export const bloqueadoPeloPiso = (p: PrecificacaoOrcamento | null | undefined): boolean => p?.semaforo === "vermelho" && !p.aprovacao;

/** Um pedido de aprovação de desconto (comercial_orcamento_aprovacoes, v392). */
export interface PedidoAprovacao {
  id_aprovacao: string;
  id_orcamento: string;
  pedido_por: string;
  pedido_por_nome: string | null;
  pedido_em: string;
  justificativa: string;
  valor: number;
  sugerido: number | null;
  piso: number | null;
  decisao: "aprovado" | "recusado" | "cancelado" | null;
  decidido_por: string | null;
  decidido_por_nome: string | null;
  decidido_em: string | null;
  comentario: string | null;
}

/** Os modelos que têm preço sugerido (CIPA e Tabela de exames não têm). */
export const temPrecoSugerido = (m: ModeloOrcamento) => m === "essencial" || m === "grupo" || m === "vida" || m === "treinamentos" || m === "avulso";

/** Igual a comercial_semaforo (v390): sem valor ou sem sugerido, sem cor. */
export function semaforo(valor: number | null | undefined, sugerido: number | null | undefined, piso: number | null | undefined): Semaforo | null {
  const v = centavos(Number(valor) || 0);
  const s = centavos(Number(sugerido) || 0);
  if (v <= 0 || s <= 0) return null;
  if (v >= s) return "verde";
  return v >= centavos(Number(piso) || 0) ? "amarelo" : "vermelho";
}

const PESO: Record<Semaforo, number> = { verde: 1, amarelo: 2, vermelho: 3 };
export const piorSemaforo = (lista: readonly (Semaforo | null | undefined)[]): Semaforo | null =>
  lista.reduce<Semaforo | null>((pior, s) => (s && (!pior || PESO[s] > PESO[pior]) ? s : pior), null);

/** O valor que o mensal compara: o mensal do Essencial, o do grupo, ou o valor por vida. */
export function valorComparado(modelo: ModeloOrcamento, d: DadosOrcamento): number {
  if (modelo === "essencial") return d.essencial?.valorMensal ?? 0;
  if (modelo === "grupo") return d.grupo?.valorGrupo ?? 0;
  if (modelo === "vida") return d.vida?.valorPorVida ?? 0;
  return 0;
}

/**
 * O semáforo com os valores da tela (a conta do banco pode estar uns instantes atrás do que se digita). No mensal, compara o
 * valor digitado com o sugerido e o piso (no Valor por vida, os de cada vida); nos itens, o subtotal de cada item calculado.
 */
export function semaforosDaTela(modelo: ModeloOrcamento, d: DadosOrcamento, p: PrecificacaoOrcamento | null | undefined) {
  const itens: Record<string, Semaforo | null> = {};
  let mensal: Semaforo | null = null;
  if (p && !p.erro) {
    if (p.mensal && (modelo === "essencial" || modelo === "grupo" || modelo === "vida")) {
      mensal = modelo === "vida"
        ? semaforo(valorComparado(modelo, d), p.mensal.porVida, p.mensal.pisoPorVida)
        : semaforo(valorComparado(modelo, d), p.mensal.sugerido, p.mensal.piso);
    }
    // 0.3.371: os itens do Grupo de empresas (a seção dos treinamentos psicossociais) também.
    if (modelo === "treinamentos" || modelo === "avulso" || modelo === "grupo") {
      for (const i of d.itens ?? []) {
        const x = p.itens?.[i.id];
        if (x) itens[i.id] = semaforo(subtotalItem(i), x.preco, x.piso);
      }
    }
  }
  return { mensal, itens, pior: piorSemaforo([mensal, ...Object.values(itens)]) };
}

/**
 * Os dados do cliente sugeridos a partir das oportunidades (os setores com os expostos, da AEP/inspeção): trabalhadores = soma
 * dos expostos de cada setor (o mesmo setor em vários serviços conta uma vez, pelo maior número), setores = quantos, unidades =
 * 1 (ou as empresas do grupo), 30 km e complexidade média. O cadastro da empresa não tem o número de funcionários.
 */
export function direcionadoresSugeridos(setoresDasOportunidades: readonly (readonly { nome: string; expostos: number }[])[], unidades = 1): Direcionadores {
  const porSetor = new Map<string, number>();
  for (const lista of setoresDasOportunidades) {
    for (const s of lista) {
      const k = norm(s.nome);
      if (!k) continue;
      porSetor.set(k, Math.max(porSetor.get(k) ?? 0, Number(s.expostos) || 0));
    }
  }
  return {
    trabalhadores: [...porSetor.values()].reduce((a, b) => a + b, 0),
    setores: porSetor.size,
    unidades: Math.max(1, unidades),
    km_por_unidade: 30,
    complexidade: "media",
  };
}

export interface Orcamento {
  id_orcamento: string;
  numero: number;
  versao: number;
  id_orcamento_origem: string | null;
  id_empresa: string | null;
  cliente_nome: string;
  cliente_cnpj: string | null;
  cidade: string | null;
  marca: MarcaOrcamento;
  modelo: ModeloOrcamento;
  situacao: SituacaoOrcamento;
  dados: DadosOrcamento;
  total: number;
  criado_por: string | null;
  criado_em: string;
  atualizado_em: string;
  enviado_em: string | null;
  decidido_em: string | null;
}

// ── Textos padrão (bases de conhecimento) ─────────────────────────────────────────────────────────────────────────────

export interface ServicoPadrao {
  titulo: string;
  descricao: string;
}

/** Os 20 serviços do Plano Essencial. O "Designado CIPA" muda conforme a opção (ver `servicosDoEssencial`). */
export const SERVICOS_ESSENCIAL: ServicoPadrao[] = [
  { titulo: "PGR", descricao: "Elaboração e implantação do Programa de Gerenciamento de Riscos" },
  { titulo: "Riscos Psicossociais – NR-1", descricao: "Diagnóstico e avaliação (exceto medidas de controle e execução das ações do Plano de Ação)" },
  { titulo: "PCMSO", descricao: "Elaboração, implantação e coordenação" },
  { titulo: "Relatório Analítico do PCMSO", descricao: "Elaboração do Relatório Analítico" },
  { titulo: "LTCAT", descricao: "Laudo Técnico das Condições Ambientais do Trabalho" },
  { titulo: "PPP", descricao: "Perfil Profissiográfico Previdenciário" },
  { titulo: "Laudo de Insalubridade", descricao: "Elaboração do laudo" },
  { titulo: "Laudo de Periculosidade", descricao: "Elaboração do laudo" },
  { titulo: "AEP", descricao: "Avaliação Ergonômica Preliminar" },
  { titulo: "PAE", descricao: "Plano de Atendimento a Emergências" },
  { titulo: "Avaliações de Ruído e Calor", descricao: "Avaliações ocupacionais" },
  { titulo: "Exames Clínicos Ocupacionais", descricao: "Admissional, periódico, mudança de risco, demissional e retorno ao trabalho" },
  { titulo: "Gestão de Exames", descricao: "Gestão e convocação de exames ocupacionais" },
  { titulo: "Exames Toxicológicos", descricao: "Exclusivamente o sorteio randômico, quando aplicável. O exame é faturado à parte" },
  { titulo: "Designado CIPA – NR-5", descricao: "Designado da CIPA, quando aplicável" },
  { titulo: "CAT", descricao: "Emissão da Comunicação de Acidente de Trabalho" },
  { titulo: "eSocial", descricao: "Suporte e envio dos eventos S-2210, S-2220, S-2221 e S-2240" },
  { titulo: "Portal do Cliente", descricao: "Disponibilização do Portal do Cliente" },
  { titulo: "Credenciamento", descricao: "Gestão de credenciamento para atendimentos ocupacionais" },
  { titulo: "Suporte Multidisciplinar", descricao: "Engenharia, Psicologia e Medicina do Trabalho" },
];

export const TITULO_CIPA = "Designado CIPA – NR-5";

/** As 3 exclusões da página de investimento do Plano Essencial. */
export const EXCLUSOES_ESSENCIAL: ServicoPadrao[] = [
  {
    titulo: "Exames complementares",
    descricao:
      "São exames ocupacionais solicitados pelo Médico do Trabalho conforme o PCMSO, de acordo com os riscos específicos de cada função. " +
      "Por dependerem da necessidade individual, serão cobrados separadamente, assim como o exame toxicológico.",
  },
  {
    titulo: "Avaliações ambientais",
    descricao:
      "Exceto as avaliações de ruído e calor, já inclusas no plano, as demais medições técnicas (agentes químicos, vibração, entre outros " +
      "riscos ocupacionais) são identificadas durante a inspeção do ambiente pelo Técnico de Segurança do Trabalho e faturadas à parte.",
  },
  {
    titulo: "Intervenções psicossociais",
    descricao:
      "O plano contempla apenas o diagnóstico e a avaliação dos riscos psicossociais, integrados ao PGR. Intervenções psicossociais, medidas " +
      "de controle e a execução das ações previstas no Plano de Ação não estão inclusas no valor mensal.",
  },
];

export const PAGAMENTO_PADRAO: Record<"treinamentos" | "avulso", string> = {
  treinamentos: "Os valores são por participante e serão faturados junto à mensalidade, no mês subsequente à realização.",
  avulso: "O valor será faturado junto à cobrança mensal contratual.",
};

/** 0.3.371: o pagamento dos treinamentos por tema (um tema por mês). */
export const PAGAMENTO_TEMAS = "Cada tema é realizado em um mês do cronograma e faturado junto à mensalidade, no mês seguinte ao encontro.";

/** 0.3.371 (banco v391): o item "Treinamento psicossocial – encontro" do catálogo (preço de cada tema). */
export const ID_PRECO_ENCONTRO = "PRC-ENCONTRO-PSICO";

export function essencialVazio(): DadosEssencial {
  return { valorMensal: 0, limiteFuncionarios: null, valorExcedente: 20, cipa: "quando", servicosRemovidos: [], servicosExtras: [] };
}

export const ACRESCIMO_CIPA_PADRAO = 15;

export const grupoVazio = (): DadosGrupo => ({ empresas: [], valorGrupo: 0, anexoDistribuicao: false });
export const vidaVazia = (): DadosVida => ({ valorPorVida: 0, minimoVidas: 0, funcoes: [] });
export const cipaVazia = (): DadosCipa => ({ mensalidadeAtual: 0, acrescimo: ACRESCIMO_CIPA_PADRAO });
export const examesVazios = (): DadosExames => ({ exames: [], setores: [], plano: "" });

/** Os serviços que saem no Plano Essencial: os padrão (menos os removidos; o CIPA conforme a opção) e os extras. */
export function servicosDoEssencial(e: DadosEssencial): ServicoPadrao[] {
  const out: ServicoPadrao[] = [];
  for (const s of servicosBaseDoPlano(e)) {
    if (e.servicosRemovidos.includes(s.titulo)) continue;
    if (s.titulo === TITULO_CIPA) {
      if (e.cipa === "sem") continue;
      out.push({ titulo: s.titulo, descricao: e.cipa === "incluido" ? "Incluído no plano" : s.descricao });
      continue;
    }
    out.push(s);
  }
  for (const x of e.servicosExtras) if (x.titulo.trim()) out.push({ titulo: x.titulo.trim(), descricao: x.descricao.trim() });
  return out;
}

// ── Planos cadastrados (0.3.411, banco v420) ──

export const NOME_PLANO_PADRAO = "Plano Essencial";

/** Um plano do cadastro (comercial_planos_orcamento). */
export interface PlanoCadastrado {
  id_plano: string;
  nome: string;
  descricao: string | null;
  servicos: ServicoPadrao[];
  exclusoes: ServicoPadrao[];
  limite_funcionarios: number | null;
  valor_excedente: number;
  /** 0.3.413 (v422): exames inclusos no valor mensal. */
  exames_inclusos?: ExameIncluso[];
  padrao: boolean;
  ativo: boolean;
  ordem: number;
  atualizado_em?: string;
  atualizado_por?: string | null;
}

/** Os serviços do plano antes de tirar os removidos: os da cópia do plano ou, sem ela, os 20 fixos. */
export const servicosBaseDoPlano = (e: Pick<DadosEssencial, "plano"> | undefined): ServicoPadrao[] => e?.plano?.servicos ?? SERVICOS_ESSENCIAL;
/** As exclusões da página de investimento. */
export const exclusoesDoPlano = (e: Pick<DadosEssencial, "plano"> | undefined): ServicoPadrao[] => e?.plano?.exclusoes ?? EXCLUSOES_ESSENCIAL;
/** O nome que sai no PDF ("Plano Essencial" nos orçamentos antigos). */
export const nomeDoPlano = (e: Pick<DadosEssencial, "plano"> | undefined): string => e?.plano?.nome?.trim() || NOME_PLANO_PADRAO;
/** O rótulo do tipo do orçamento: no plano mensal, o nome do plano (ex.: "Plano Essencial"). */
export const rotuloDoModelo = (modelo: ModeloOrcamento, dados?: Pick<DadosOrcamento, "essencial"> | null): string =>
  modelo === "essencial" ? nomeDoPlano(dados?.essencial) : ROTULO_MODELO[modelo];
/** O plano tem o Designado CIPA (a opção do CIPA só aparece quando tem). */
export const planoTemCipa = (e: Pick<DadosEssencial, "plano"> | undefined) => servicosBaseDoPlano(e).some((s) => s.titulo === TITULO_CIPA);

/** "a", "a e b", "a, b e c". */
const juntarE = (l: string[]) => (l.length <= 1 ? l.join("") : `${l.slice(0, -1).join(", ")} e ${l[l.length - 1]}`);
const minuscula = (t: string) => t.charAt(0).toLocaleLowerCase("pt-BR") + t.slice(1);

/**
 * A frase do aviso das exclusões, feita dos títulos (com as 3 do Essencial, a mesma frase de antes):
 * "O valor mensal não inclui exames complementares, avaliações ambientais e intervenções psicossociais." No grupo,
 * "O valor mensal do grupo não inclui … de cada empresa." Sem exclusões, vazia.
 */
export function fraseExclusoes(exclusoes: readonly ServicoPadrao[], grupo = false): string {
  const t = exclusoes.map((x) => x.titulo.trim()).filter(Boolean).map(minuscula);
  if (!t.length) return "";
  return `O valor mensal${grupo ? " do grupo" : ""} não inclui ${juntarE(t)}${grupo ? " de cada empresa" : ""}.`;
}

/** A cópia que vai para o orçamento. */
export const planoParaOrcamento = (p: PlanoCadastrado): PlanoDoOrcamento => ({
  id: p.id_plano,
  nome: p.nome.trim(),
  servicos: limparLista(p.servicos),
  exclusoes: limparLista(p.exclusoes),
  // 0.3.413 (v422): só entra quando há (a cópia dos planos sem exames fica igual à de antes)
  ...(limparInclusos(p.exames_inclusos).length ? { examesInclusos: limparInclusos(p.exames_inclusos) } : {}),
});

/** Tira os exames inclusos sem item do catálogo e os repetidos. */
export const limparInclusos = (l: readonly ExameIncluso[] | null | undefined): ExameIncluso[] => {
  const vistos = new Set<string>();
  return (Array.isArray(l) ? l : []).filter((x) => x && typeof x.idPreco === "string" && x.idPreco && !vistos.has(x.idPreco) && vistos.add(x.idPreco))
    .map((x) => ({ idPreco: x.idPreco, nome: String(x.nome ?? "").trim() }));
};

/** Escolher o plano no orçamento: traz os serviços (todos marcados), as exclusões, o limite e o excedente do cadastro. */
export function aplicarPlano(e: DadosEssencial, p: PlanoCadastrado): DadosEssencial {
  return {
    ...e,
    plano: planoParaOrcamento(p),
    servicosRemovidos: [],
    limiteFuncionarios: p.limite_funcionarios ?? null,
    valorExcedente: Number(p.valor_excedente) || 0,
  };
}

/** Tira linhas sem título e os espaços das pontas. */
export const limparLista = (l: readonly ServicoPadrao[] | null | undefined): ServicoPadrao[] =>
  (l ?? []).map((x) => ({ titulo: (x.titulo ?? "").trim(), descricao: (x.descricao ?? "").trim() })).filter((x) => x.titulo);

/** O que impede de gravar o plano (vazio = pode). */
export function errosDoPlano(p: Pick<PlanoCadastrado, "nome" | "servicos" | "exclusoes" | "limite_funcionarios" | "valor_excedente">, outros: readonly Pick<PlanoCadastrado, "nome">[] = []): string[] {
  const erros: string[] = [];
  if (!p.nome.trim()) erros.push("Dê um nome ao plano.");
  else if (outros.some((o) => norm(o.nome) === norm(p.nome))) erros.push("Já existe um plano com esse nome.");
  const servicos = limparLista(p.servicos);
  if (!servicos.length) erros.push("O plano precisa de ao menos um serviço.");
  const vistos = new Set<string>();
  for (const s of servicos) {
    const k = norm(s.titulo);
    if (vistos.has(k)) erros.push(`O serviço "${s.titulo}" está repetido.`);
    vistos.add(k);
  }
  if (p.limite_funcionarios != null && !(p.limite_funcionarios > 0)) erros.push("O limite de funcionários precisa ser maior que zero (ou vazio, sem limite).");
  if (!(Number(p.valor_excedente) >= 0)) erros.push("O valor do excedente não pode ser negativo.");
  return erros;
}

/** Os títulos de serviço de todos os planos (para ligar um item do Catálogo de preços a um serviço do plano). */
export function servicosDosPlanos(planos: readonly Pick<PlanoCadastrado, "servicos">[]): string[] {
  const out: string[] = [];
  for (const p of planos) for (const s of limparLista(p.servicos)) if (!out.includes(s.titulo)) out.push(s.titulo);
  for (const s of SERVICOS_ESSENCIAL) if (!out.includes(s.titulo)) out.push(s.titulo);
  return out;
}

// ── Contas e formatos ─────────────────────────────────────────────────────────────────────────────────────────────────

/** Arredonda para centavos. */
export const centavos = (v: number) => Math.round((Number.isFinite(v) ? v : 0) * 100) / 100;

export const subtotalItem = (i: Pick<ItemOrcamento, "quantidade" | "valor">) => centavos((i.quantidade || 0) * (i.valor || 0));

/** A soma dos itens (no Grupo de empresas, o total da seção dos treinamentos, fora do valor mensal). */
export const totalItens = (itens: readonly ItemOrcamento[] | undefined) => centavos((itens ?? []).reduce((s, i) => s + subtotalItem(i), 0));

/** 0.3.371: os itens são todos de tema (um tema por mês): o PDF não fala em "por participante". */
export const soTemas = (itens: readonly ItemOrcamento[] | undefined) => !!itens?.length && itens.every((i) => !!i.tema);

// ── Grupo de empresas ──

/** A soma dos valores individuais (o "de" do desconto). */
export const somaIndividual = (g: DadosGrupo) => centavos(g.empresas.reduce((s, e) => s + (e.valorIndividual || 0), 0));

/** O desconto do grupo: por mês e no ano (×12). Sem percentual (as bases pedem para não mostrar). */
export function descontoGrupo(g: DadosGrupo): { mensal: number; anual: number } {
  const mensal = centavos(Math.max(0, somaIndividual(g) - (g.valorGrupo || 0)));
  return { mensal, anual: centavos(mensal * 12) };
}

export const funcionariosDoGrupo = (g: DadosGrupo) => g.empresas.reduce((s, e) => s + (e.funcionarios || 0), 0);

/**
 * A distribuição do valor do grupo por empresa: valor do grupo ÷ total de funcionários × funcionários da empresa. Os
 * centavos que sobram do arredondamento ficam na última empresa, para a soma bater. Null se faltar funcionário.
 */
export function distribuicaoGrupo(g: DadosGrupo): { id: string; valor: number }[] | null {
  const total = funcionariosDoGrupo(g);
  if (!total || g.empresas.some((e) => !(e.funcionarios && e.funcionarios > 0))) return null;
  const out = g.empresas.map((e) => ({ id: e.id, valor: centavos(((g.valorGrupo || 0) * (e.funcionarios || 0)) / total) }));
  const resto = centavos((g.valorGrupo || 0) - out.reduce((s, x) => s + x.valor, 0));
  if (out.length) out[out.length - 1].valor = centavos(out[out.length - 1].valor + resto);
  return out;
}

// ── Valor por vida ──

/** As vidas informadas: a soma das funções, ou (sem funções) o número de funcionários. */
export function vidasInformadas(v: DadosVida, funcionarios?: number | null): number {
  return v.funcoes.length ? v.funcoes.reduce((s, f) => s + (f.colaboradores || 0), 0) : Math.max(0, funcionarios ?? 0);
}

/** As vidas cobradas: as informadas, nunca abaixo do mínimo. */
export const vidasCobradas = (v: DadosVida, funcionarios?: number | null) => Math.max(vidasInformadas(v, funcionarios), v.minimoVidas || 0);

export const faturamentoMinimo = (v: DadosVida) => centavos((v.minimoVidas || 0) * (v.valorPorVida || 0));

export const mensalPorVida = (v: DadosVida, funcionarios?: number | null) => centavos(vidasCobradas(v, funcionarios) * (v.valorPorVida || 0));

// ── Inclusão do Designado CIPA ──

export const novaMensalidadeCipa = (c: DadosCipa) => centavos((c.mensalidadeAtual || 0) + (c.acrescimo || 0));

/** As 4 condições comerciais da proposta de inclusão (bases de conhecimento). */
export function condicoesCipa(c: DadosCipa): string[] {
  return [
    "O Designado da CIPA (NR-5) será incorporado ao contrato mediante a aprovação desta proposta.",
    `A mensalidade passa de R$ ${fmtValor(c.mensalidadeAtual)} para R$ ${fmtValor(novaMensalidadeCipa(c))}.`,
    "A alteração será formalizada e comunicada ao financeiro para o faturamento.",
    "As demais condições do contrato permanecem inalteradas.",
  ];
}

// ── Tabela de exames ──

export const CATEGORIAS_EXAME = ["Clínicos", "Complementares", "Laboratoriais", "Imagem", "Outros"] as const;

/** A categoria provável do exame pelo nome (dá para trocar na tela). */
export function categoriaDoExame(nome: string): string {
  const n = norm(nome);
  if (/clinic|\baso\b/.test(n)) return "Clínicos";
  if (/raio|\brx\b|tomograf|ultrass|ressonanc|radiograf/.test(n)) return "Imagem";
  if (/audiom|espirom|eletro|\becg\b|\beeg\b|acuidade|snellen|ishihara|psicoss|psicolog|romberg|ergometr/.test(n)) return "Complementares";
  return "Laboratoriais";
}

/** O valor por colaborador do setor: a soma dos exames do setor que não são isentos. */
export function valorPorColaborador(s: SetorExames, exames: readonly ExameTabela[]): number {
  const porId = new Map(exames.map((e) => [e.id, e]));
  return centavos(s.exames.reduce((t, id) => { const e = porId.get(id); return t + (e && !e.isento ? e.valor || 0 : 0); }, 0));
}

/** Os exames agrupados por categoria, na ordem de CATEGORIAS_EXAME (as outras depois, por nome). */
export function examesPorCategoria(exames: readonly ExameTabela[]): { categoria: string; exames: ExameTabela[] }[] {
  const m = new Map<string, ExameTabela[]>();
  for (const e of exames) {
    const c = e.categoria?.trim() || "Outros";
    m.set(c, [...(m.get(c) ?? []), e]);
  }
  const ordem = (c: string) => { const i = (CATEGORIAS_EXAME as readonly string[]).indexOf(c); return i < 0 ? 99 : i; };
  return [...m].sort(([a], [b]) => ordem(a) - ordem(b) || a.localeCompare(b, "pt-BR")).map(([categoria, exames]) => ({ categoria, exames }));
}

/**
 * Divide os valores unitários em páginas de 2 colunas. Cada categoria ocupa 1,5 linha de título + 1 por exame; a
 * primeira página tem `capPrimeira` linhas por coluna (o resto do espaço é do quadro por setor), as demais `capDemais`.
 * Categoria que não cabe continua na coluna seguinte (com o título repetido). Quando o que resta cabe na página, as
 * duas colunas ficam equilibradas (lista curta não fica toda na coluna da esquerda).
 */
export function paginarExames(
  grupos: readonly { categoria: string; exames: ExameTabela[] }[],
  capPrimeira: number,
  capDemais: number,
): { categoria: string; exames: ExameTabela[] }[][][] {
  type Col = { categoria: string; exames: ExameTabela[] }[];
  const paginas: Col[][] = [];
  let pagina: Col[] = [[]];
  let usado = 0;
  let restante = grupos.reduce((t, g) => t + (g.exames.length ? 1.5 + g.exames.length : 0), 0);
  const cap = () => (paginas.length === 0 ? capPrimeira : capDemais);
  const limiteDaColuna = () => (pagina.length === 1 && restante <= 2 * cap() - 3 ? Math.min(cap(), Math.ceil(restante / 2) + 1.5) : cap());
  let limite = limiteDaColuna();
  const proximaColuna = () => {
    if (pagina.length === 2) { paginas.push(pagina); pagina = [[]]; } else pagina.push([]);
    usado = 0;
    limite = limiteDaColuna();
  };
  for (const g of grupos) {
    // Categoria que não cabe aqui, mas cabe inteira numa coluna nova, não é partida.
    if (usado > 0 && usado + 1.5 + g.exames.length > limite && 1.5 + g.exames.length <= cap()) proximaColuna();
    let resto = [...g.exames];
    while (resto.length) {
      if (usado + 2.5 > limite && usado > 0) proximaColuna();
      const cabem = Math.max(1, Math.floor(limite - usado - 1.5));
      const parte = resto.slice(0, cabem);
      pagina[pagina.length - 1].push({ categoria: g.categoria, exames: parte });
      usado += 1.5 + parte.length;
      restante -= parte.length + (resto.length === g.exames.length ? 1.5 : 0);
      resto = resto.slice(parte.length);
      if (resto.length) proximaColuna();
    }
  }
  if (pagina.some((c) => c.length) || paginas.length === 0) paginas.push(pagina);
  return paginas;
}

/** O total do orçamento: nos mensais, o valor do mês; nos de itens, a soma; na tabela de exames, 0 (não tem total). */
export function totalOrcamento(modelo: ModeloOrcamento, d: DadosOrcamento): number {
  switch (modelo) {
    case "essencial": return centavos(d.essencial?.valorMensal ?? 0);
    case "grupo": return centavos(d.grupo?.valorGrupo ?? 0);
    case "vida": return d.vida ? mensalPorVida(d.vida, d.funcionarios) : 0;
    case "cipa": return d.cipa ? novaMensalidadeCipa(d.cipa) : 0;
    case "exames": return 0;
    default: return totalItens(d.itens);
  }
}

/** "R$ 1.234,56". */
export function fmtBRL(v: number): string {
  return `R$ ${centavos(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** "1.234,56" (sem o R$). */
export function fmtValor(v: number): string {
  return centavos(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

/** "Teresópolis, 27 de novembro de 2026." (data AAAA-MM-DD). */
export function dataPorExtenso(cidade: string | null | undefined, data: string): string {
  const [a, m, d] = data.slice(0, 10).split("-").map(Number);
  const corpo = a && m && d ? `${d} de ${MESES[m - 1]} de ${a}` : data;
  const c = (cidade ?? "").trim();
  return `${c ? `${c}, ` : ""}${corpo}.`;
}

/** "27/11/2026". */
export function dataCurta(data: string): string {
  const [a, m, d] = data.slice(0, 10).split("-");
  return a && m && d ? `${d}/${m}/${a}` : data;
}

/** Quantidade com 2 dígitos ("04 funcionários"). */
export const doisDigitos = (n: number) => String(Math.max(0, Math.floor(n))).padStart(2, "0");

/** "Nº 0012" (versão 2+: "Nº 0012 · v2"). */
export function rotuloNumero(o: Pick<Orcamento, "numero" | "versao">): string {
  return `Nº ${String(o.numero).padStart(4, "0")}${o.versao > 1 ? ` · v${o.versao}` : ""}`;
}

/** O que falta para o orçamento sair (vazio = pode gerar). */
export function pendencias(modelo: ModeloOrcamento, cliente: string, d: DadosOrcamento): string[] {
  const p: string[] = [];
  if (!cliente.trim()) p.push(modelo === "grupo" ? "Informe o nome do grupo." : "Informe o cliente.");
  const conferirItens = (itens: readonly ItemOrcamento[]) => {
    if (itens.some((i) => !i.descricao.trim())) p.push("Há item sem descrição.");
    const semValor = itens.filter((i) => !(i.valor > 0)).length;
    if (semValor) p.push(`${semValor === 1 ? "1 item está" : `${semValor} itens estão`} sem valor.`);
  };
  const exames = (t: DadosExames | undefined) => {
    const l = t?.exames ?? [];
    if (l.length === 0) p.push("Inclua ao menos um exame na tabela.");
    if (l.some((e) => !e.nome.trim())) p.push("Há exame sem nome.");
    const semValor = l.filter((e) => !e.isento && !(e.valor > 0)).length;
    if (semValor) p.push(`${semValor === 1 ? "1 exame está" : `${semValor} exames estão`} sem valor (ou marque como isento).`);
    if ((t?.setores ?? []).some((s) => !s.setor.trim())) p.push("Há setor sem nome na tabela de exames.");
    // 0.3.413 (v422): venda por vida precisa do valor e dos colaboradores
    if (t?.cobranca === "vida") {
      if (!(Number(t.valorPorVida) > 0)) p.push("Informe o valor por vida dos exames.");
      if (!(projecaoPcmso(t).vidas > 0)) p.push("Informe os colaboradores dos setores (venda dos exames por vida).");
    }
  };
  if (modelo === "essencial") {
    if (!(d.essencial?.valorMensal && d.essencial.valorMensal > 0)) p.push("Informe o valor mensal.");
  } else if (modelo === "grupo") {
    const g = d.grupo ?? grupoVazio();
    if (g.empresas.length < 2) p.push("Inclua ao menos duas empresas no grupo.");
    if (g.empresas.some((e) => !e.nome.trim())) p.push("Há empresa sem nome.");
    if (g.empresas.some((e) => !(e.valorIndividual > 0))) p.push("Informe o valor individual de cada empresa.");
    if (!(g.valorGrupo > 0)) p.push("Informe o valor do grupo.");
    else if (g.empresas.length && g.valorGrupo >= somaIndividual(g)) p.push("O valor do grupo precisa ser menor que a soma dos valores individuais (é o desconto).");
    if (g.anexoDistribuicao && !distribuicaoGrupo(g)) p.push("Para o anexo de distribuição, informe os funcionários de cada empresa.");
  } else if (modelo === "vida") {
    const v = d.vida ?? vidaVazia();
    if (!(v.valorPorVida > 0)) p.push("Informe o valor por vida.");
    if (v.funcoes.some((f) => !f.funcao.trim())) p.push("Há função sem nome.");
    if (vidasCobradas(v, d.funcionarios) === 0) p.push("Informe as funções (ou os funcionários) ou o mínimo de vidas.");
  } else if (modelo === "cipa") {
    if (!(d.cipa?.mensalidadeAtual && d.cipa.mensalidadeAtual > 0)) p.push("Informe a mensalidade atual.");
    if (!(d.cipa?.acrescimo && d.cipa.acrescimo > 0)) p.push("Informe o acréscimo do Designado CIPA.");
  } else if (modelo === "exames") {
    exames(d.tabelaExames);
  } else {
    const itens = d.itens ?? [];
    if (itens.length === 0) p.push("Inclua ao menos um item.");
    conferirItens(itens);
    if (modelo === "treinamentos" && itens.some((i) => !(i.quantidade > 0))) p.push("Há treinamento sem número de participantes.");
  }
  // 0.3.371: a seção dos treinamentos do Grupo de empresas, quando tem itens.
  if (modelo === "grupo" && d.itens?.length) conferirItens(d.itens);
  if (aceitaAnexoExames(modelo) && d.anexarExames) exames(d.tabelaExames);
  return p;
}

// ── Sugestão a partir das oportunidades do Comercial ──────────────────────────────────────────────────────────────────

/** O mínimo de uma oportunidade que a sugestão usa (lib/comercial/oportunidades.ts → Oportunidade). */
export interface OportunidadeSugestao {
  produto: string;
  nomeProduto: string;
  detalhes: string[];
  setores: { nome: string; expostos: number }[];
  intervencoes?: { idItem: string; setor: string; risco: string; intervencao: string; modalidade: string | null; idIntervencao?: string | null; metodo?: MetodoTexto | null }[];
  /** 0.3.371: o Plano de intervenções (meses e o mês de cada tema). */
  plano?: PlanoDoVendedor | null;
}

export type OrganizarItens = "setor" | "risco" | "tema";

/** Nota interna da equipe nos detalhes da oportunidade (a mesma regra da tela do Comercial): não vai para o cliente. */
export const ehNotaInterna = (d: string) => /antes da indicação|não conta como|^Há \d/.test(d);

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

/** O preço do catálogo cujo nome casa com o texto (igual, ou um contido no outro), do tipo pedido. */
export function precoDoCatalogo(catalogo: readonly PrecoCatalogo[], texto: string, tipo?: TipoPreco): PrecoCatalogo | undefined {
  const t = norm(texto);
  if (!t) return undefined;
  const lista = catalogo.filter((p) => p.ativo && (!tipo || p.tipo === tipo));
  return lista.find((p) => norm(p.nome) === t) ?? lista.find((p) => norm(p.nome).length >= 4 && (t.includes(norm(p.nome)) || norm(p.nome).includes(t)));
}

let seq = 0;
export const novoIdItem = () => `IT${Date.now().toString(36)}${(seq++).toString(36)}`;

/**
 * Itens sugeridos a partir das oportunidades a vender: treinamentos NR (um por treinamento indicado), AET (com os
 * setores e os expostos), intervenções psicossociais (uma por intervenção) e os demais serviços (um por serviço). O
 * valor vem do catálogo quando o nome casa; senão, R$ 0,00 (a tela avisa).
 */
export function sugerirItens(oportunidades: readonly OportunidadeSugestao[], catalogo: readonly PrecoCatalogo[], por: OrganizarItens = "setor"): ItemOrcamento[] {
  const out: ItemOrcamento[] = [];
  for (const bruta of oportunidades) {
    const o = { ...bruta, detalhes: bruta.detalhes.filter((d) => !ehNotaInterna(d)) };
    if (o.produto === "Treinamentos NR") {
      const nomes = o.detalhes.length ? o.detalhes : [o.nomeProduto];
      for (const d of nomes) {
        const p = precoDoCatalogo(catalogo, d, "treinamento");
        out.push({ id: novoIdItem(), descricao: p?.nome ?? d, quantidade: 1, unidade: "por participante", valor: p?.valor ?? 0, produto: o.produto, idPreco: p?.id_preco ?? null });
      }
    } else if (o.produto === "Intervenção psicossocial" && o.intervencoes?.length && por === "tema") {
      out.push(...itensPorTema(o, catalogo));
    } else if (o.produto === "Intervenção psicossocial" && o.intervencoes?.length) {
      // 0.3.368 (pedido do usuário): organizadas por setor (faixa do setor, risco no detalhe) ou por risco (o contrário).
      const risco = por === "risco";
      const lado = (i: { setor: string; risco: string }) => (risco ? [i.risco, i.setor] : [i.setor, i.risco]);
      const ordenadas = [...o.intervencoes].sort((a, b) => {
        const [g1, o1] = lado(a);
        const [g2, o2] = lado(b);
        return g1.localeCompare(g2, "pt-BR") || o1.localeCompare(o2, "pt-BR") || a.intervencao.localeCompare(b.intervencao, "pt-BR");
      });
      for (const i of ordenadas) {
        const p = precoDoCatalogo(catalogo, i.intervencao);
        const [g, outro] = lado(i);
        out.push({
          id: novoIdItem(),
          descricao: i.intervencao,
          grupo: g ? `${risco ? "Risco" : "Setor"}: ${g}` : null,
          detalhe: [outro ? `${risco ? "Setor" : "Risco"}: ${outro}` : "", i.modalidade].filter(Boolean).join(" · "),
          quantidade: 1,
          unidade: p?.unidade ?? "unidade",
          valor: p?.valor ?? 0,
          produto: o.produto,
          idItem: i.idItem,
          idPreco: p?.id_preco ?? null,
          // 0.3.406: o método da intervenção (forma, avaliação, duração e certificado) também por setor e por risco.
          ...(condicaoDaLinha(i) ? { condicoes: [condicaoDaLinha(i)!] } : {}),
        });
      }
    } else if (o.produto === "AET" && o.setores.length) {
      const p = precoDoCatalogo(catalogo, "AET", "servico") ?? precoDoCatalogo(catalogo, o.nomeProduto, "servico");
      const expostos = o.setores.reduce((s, x) => s + (x.expostos || 0), 0);
      out.push({
        id: novoIdItem(),
        descricao: o.nomeProduto,
        detalhe: `${o.setores.map((s) => s.nome).join(", ")}${expostos ? ` · ${expostos} trabalhadores expostos` : ""}`,
        quantidade: o.setores.length,
        unidade: "por setor",
        valor: p?.valor ?? 0,
        produto: o.produto,
        idPreco: p?.id_preco ?? null,
      });
    } else {
      const p = precoDoCatalogo(catalogo, o.nomeProduto, "servico") ?? precoDoCatalogo(catalogo, o.produto, "servico");
      out.push({
        id: novoIdItem(),
        descricao: o.nomeProduto,
        detalhe: o.detalhes.slice(0, 6).join(", ") || null,
        quantidade: 1,
        unidade: p?.unidade ?? "unidade",
        valor: p?.valor ?? 0,
        produto: o.produto,
        idPreco: p?.id_preco ?? null,
      });
    }
  }
  return out;
}

// ── Catálogo de modelos prontos (0.3.342, banco v377) ──

/** Um modelo pronto (comercial_modelos_orcamento): um orçamento preenchido que a equipe reaproveita. */
export interface ModeloPronto {
  id_modelo: string;
  nome: string;
  descricao: string | null;
  marca: MarcaOrcamento;
  modelo: ModeloOrcamento;
  dados: DadosOrcamento;
  ativo: boolean;
  ordem: number;
  criado_por: string | null;
  atualizado_em: string;
}

/**
 * O que o modelo pronto guarda: o conteúdo do orçamento sem a data e sem o que é de um cliente — as empresas (e o
 * valor) do grupo e o vínculo dos itens com as intervenções de uma empresa (`idItem`).
 */
export function dadosParaModelo(d: DadosOrcamento): DadosOrcamento {
  const out: DadosOrcamento = { ...d, data: "" };
  // 0.3.370: os dados do cliente e o preço calculado para ele também não vão para o modelo.
  delete out.direcionadores;
  delete out.precificacao;
  delete out.idGrupoComercial;
  if (out.grupo) out.grupo = { ...out.grupo, empresas: [], valorGrupo: 0 };
  // 0.3.371: as linhas do tema e o mês são do plano daquele cliente.
  if (out.itens) out.itens = out.itens.map((i) => { const c = { ...i }; delete c.idItem; delete c.idItens; delete c.mes; return c; });
  return out;
}

/** O conteúdo de um orçamento novo a partir do modelo pronto: a data de hoje e ids novos nos itens. */
export function dadosDoModelo(m: Pick<ModeloPronto, "dados">, hoje: string): DadosOrcamento {
  const d = m.dados ?? { data: hoje };
  return { ...d, data: hoje, ...(d.itens ? { itens: d.itens.map((i) => ({ ...i, id: novoIdItem() })) } : {}) };
}

/** O modelo pronto com o mesmo nome (sem diferença de maiúsculas e espaços), para substituir em vez de duplicar. */
export const modeloComNome = (lista: readonly ModeloPronto[], nome: string) => lista.find((m) => norm(m.nome) === norm(nome));

/**
 * O modelo que combina com as oportunidades: só treinamentos → Treinamentos; senão, Avulso. 0.3.371 (Fase 3): por tema, as
 * intervenções psicossociais contam como treinamento; do cartão de um grupo, havendo serviço de documento (o resto), vai para o
 * Grupo de empresas (os temas entram na seção dos treinamentos).
 */
export function modeloSugerido(
  oportunidades: readonly Pick<OportunidadeSugestao, "produto">[],
  opcoes: { porTema?: boolean; grupo?: boolean } = {},
): "treinamentos" | "avulso" | "grupo" {
  const treino = (o: Pick<OportunidadeSugestao, "produto">) => o.produto === "Treinamentos NR" || (!!opcoes.porTema && o.produto === "Intervenção psicossocial");
  const soTreino = oportunidades.length > 0 && oportunidades.every(treino);
  if (opcoes.grupo && opcoes.porTema) return soTreino ? "treinamentos" : "grupo";
  return soTreino ? "treinamentos" : "avulso";
}

/** Os serviços do Comercial nos itens (para oferecer "registrar venda" ao aprovar), sem repetir. */
export function produtosDosItens(itens: readonly ItemOrcamento[]): { produto: string; idItens: string[] }[] {
  const m = new Map<string, string[]>();
  for (const i of itens) {
    if (!i.produto) continue;
    const l = m.get(i.produto) ?? [];
    // 0.3.371: o item de um tema traz todas as linhas setor × risco dele.
    for (const id of [...(i.idItem ? [i.idItem] : []), ...(i.idItens ?? [])]) if (!l.includes(id)) l.push(id);
    m.set(i.produto, l);
  }
  return [...m].map(([produto, idItens]) => ({ produto, idItens }));
}

// ── 0.3.371 (precificação, Fase 3 — docs/precificacao/FASE3.md): orçamento por tema ─────────────────────────────────────────

const juntar = (lista: string[], v: string | null | undefined) => {
  const x = v?.trim();
  if (x && !lista.some((y) => norm(y) === norm(x))) lista.push(x);
};

/** O mês (1..N) do tema no plano: o primeiro mês em que a intervenção aparece no cronograma. */
export function mesDoTemaNoPlano(plano: PlanoDoVendedor | null | undefined, nome: string): number | null {
  if (!plano) return null;
  const rotulos = plano.cronograma.map((m) => m.rotulo);
  let menor: number | null = null;
  for (const l of plano.linhas) {
    if (norm(l.intervencao) !== norm(nome)) continue;
    const n = rotulos.indexOf(l.mes) + 1;
    if (n > 0 && (menor == null || n < menor)) menor = n;
  }
  return menor;
}

export interface TemaDaOportunidade {
  chave: string;
  nome: string;
  setores: string[];
  riscos: string[];
  modalidades: string[];
  idItens: string[];
  /** 0.3.406: o método de cada modalidade do tema (o primeiro texto encontrado em cada campo). */
  condicoes: CondicaoItem[];
}

/** 0.3.406: a condição (método) de uma linha da oportunidade, ou null quando a equipe não descreveu nada. */
function condicaoDaLinha(i: { modalidade: string | null; metodo?: MetodoTexto | null }): CondicaoItem | null {
  const t = (v: string | null | undefined) => v?.trim() || null;
  const c: CondicaoItem = { modalidade: t(i.modalidade), forma: t(i.metodo?.forma), avaliacao: t(i.metodo?.avaliacao), duracao: t(i.metodo?.duracao), certificado: t(i.metodo?.certificado) };
  return CAMPOS_CONDICAO.some((x) => c[x.campo]) ? c : null;
}

/** Os temas (intervenções juntas pela chave do tema) das linhas a vender, na ordem do nome. */
export function temasDaOportunidade(o: Pick<OportunidadeSugestao, "intervencoes">): TemaDaOportunidade[] {
  const m = new Map<string, TemaDaOportunidade>();
  for (const i of o.intervencoes ?? []) {
    if (!i.intervencao.trim()) continue;
    const chave = chaveTema({ id_intervencao: i.idIntervencao ?? null, nome: i.intervencao });
    const t = m.get(chave) ?? { chave, nome: i.intervencao.trim(), setores: [], riscos: [], modalidades: [], idItens: [], condicoes: [] };
    juntar(t.setores, i.setor);
    juntar(t.riscos, i.risco);
    juntar(t.modalidades, i.modalidade);
    if (!t.idItens.includes(i.idItem)) t.idItens.push(i.idItem);
    // 0.3.406: uma condição por modalidade; um campo vazio é completado pela próxima linha que o tiver.
    const c = condicaoDaLinha(i);
    if (c) {
      const igual = t.condicoes.find((x) => norm(x.modalidade ?? "") === norm(c.modalidade ?? ""));
      if (!igual) t.condicoes.push(c);
      else for (const x of CAMPOS_CONDICAO) igual[x.campo] ??= c[x.campo];
    }
    m.set(chave, t);
  }
  return [...m.values()].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}

/** O item de um tema: preço do encontro psicossocial (catálogo), 1 encontro por mês, com todas as linhas do tema. */
export function itemDoTema(t: TemaDaOportunidade, catalogo: readonly PrecoCatalogo[], produto: string, plano?: PlanoDoVendedor | null): ItemOrcamento {
  const p = catalogo.find((x) => x.id_preco === ID_PRECO_ENCONTRO && x.ativo);
  return {
    id: novoIdItem(),
    descricao: t.nome,
    detalhe: [
      t.setores.length ? `Setores: ${t.setores.join(", ")}` : "",
      t.riscos.length ? `Riscos: ${t.riscos.join(", ")}` : "",
      t.modalidades.map(rotuloModalidade).join(" + "),
    ].filter(Boolean).join(" · "),
    quantidade: 1,
    unidade: p?.unidade ?? "por mês",
    valor: p?.valor ?? 0,
    produto,
    idPreco: p?.id_preco ?? null,
    tema: t.chave,
    idItens: [...t.idItens],
    horasEncontro: HORAS_ENCONTRO_PADRAO,
    mes: mesDoTemaNoPlano(plano, t.nome),
    ...(t.condicoes.length ? { condicoes: t.condicoes.map((c) => ({ ...c })) } : {}),
  };
}

/** 0.3.406: o item veio das intervenções psicossociais das oportunidades (por setor, por risco ou por tema). */
export const ehItemDeIntervencao = (i: Pick<ItemOrcamento, "produto" | "idItem" | "tema" | "idItens">) =>
  i.produto === "Intervenção psicossocial" && (!!i.idItem || !!i.tema || !!i.idItens?.length);

/**
 * 0.3.406 (pedido do usuário): trocar "Intervenções por tema / setor / risco" refaz os itens de intervenção que vieram das
 * oportunidades, no lugar do primeiro deles; os outros itens ficam. O valor digitado volta quando a mesma linha (por setor ou
 * risco) ou o mesmo tema já estava no orçamento; o tema novo fica com o preço do encontro (e a tela pede o sugerido).
 */
export function reorganizarIntervencoes(
  itens: readonly ItemOrcamento[],
  oportunidades: readonly OportunidadeSugestao[],
  catalogo: readonly PrecoCatalogo[],
  por: OrganizarItens,
): { itens: ItemOrcamento[]; novos: ItemOrcamento[] } {
  const primeiro = itens.findIndex(ehItemDeIntervencao);
  if (primeiro < 0) return { itens: [...itens], novos: [] };
  const antigos = itens.filter(ehItemDeIntervencao);
  const valorDe = (n: ItemOrcamento) =>
    antigos.find((a) => (n.tema ? a.tema === n.tema : !!n.idItem && a.idItem === n.idItem))?.valor;
  const gerados = sugerirItens(oportunidades.filter((o) => o.produto === "Intervenção psicossocial"), catalogo, por);
  const mantidos: ItemOrcamento[] = [];
  const novos: ItemOrcamento[] = [];
  for (const n of gerados) {
    const v = valorDe(n);
    if (v != null) mantidos.push({ ...n, valor: v });
    else {
      mantidos.push(n);
      novos.push(n);
    }
  }
  const antes = itens.slice(0, primeiro).filter((i) => !ehItemDeIntervencao(i));
  const depois = itens.slice(primeiro).filter((i) => !ehItemDeIntervencao(i));
  return { itens: [...antes, ...mantidos, ...depois], novos };
}

/** Um item por TEMA (no Gênesis, 71 linhas setor × risco viram 8 itens). */
function itensPorTema(o: OportunidadeSugestao, catalogo: readonly PrecoCatalogo[]): ItemOrcamento[] {
  return temasDaOportunidade(o).map((t) => itemDoTema(t, catalogo, o.produto, o.plano));
}

/** Os temas indicados (a vender) que não estão nos itens do orçamento. */
export function temasDeFora(oportunidades: readonly OportunidadeSugestao[], itens: readonly ItemOrcamento[]): (TemaDaOportunidade & { produto: string; plano: PlanoDoVendedor | null })[] {
  const noOrcamento = new Set(itens.map((i) => i.tema).filter(Boolean));
  const nomes = new Set(itens.map((i) => norm(i.descricao)));
  return oportunidades
    .filter((o) => o.produto === "Intervenção psicossocial")
    .flatMap((o) => temasDaOportunidade(o).map((t) => ({ ...t, produto: o.produto, plano: o.plano ?? null })))
    .filter((t) => !noOrcamento.has(t.chave) && !nomes.has(norm(t.nome)));
}

export interface MesDoOrcamento {
  n: number;
  rotulo: string;
  itens: ItemOrcamento[];
}

/**
 * Os meses do plano com os temas do orçamento (pelo `mes` de cada item): os meses sem tema ficam vazios (a tela destaca e
 * sugere os temas de fora). Os itens de tema sem mês (ou com mês fora do plano) vão para `semMes`.
 */
export function mesesDoOrcamento(plano: PlanoDoVendedor | null | undefined, itens: readonly ItemOrcamento[]): { meses: MesDoOrcamento[]; vazios: number[]; semMes: ItemOrcamento[] } {
  const total = plano ? Math.max(plano.meses, plano.cronograma.length) : 0;
  const meses: MesDoOrcamento[] = Array.from({ length: total }, (_, k) => ({ n: k + 1, rotulo: plano?.cronograma[k]?.rotulo ?? `Mês ${k + 1}`, itens: [] }));
  const semMes: ItemOrcamento[] = [];
  for (const i of itens) {
    if (!i.tema) continue;
    if (i.mes && i.mes >= 1 && i.mes <= total) meses[i.mes - 1].itens.push(i);
    else semMes.push(i);
  }
  return { meses, vazios: meses.filter((m) => m.itens.length === 0).map((m) => m.n), semMes };
}

