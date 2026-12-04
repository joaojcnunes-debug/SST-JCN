/**
 * Comercial › Orçamentos › Painel do comercial (0.3.372, precificação Fase 4 — docs/precificacao/FASE4.md). As linhas vêm
 * do banco (comercial_painel, v392: por mês da criação e por vendedora, contando cada NÚMERO de orçamento uma vez); aqui
 * elas são somadas por mês (todas as vendedoras ou uma) e no total do ano.
 *
 * Módulo puro, testado em `painel.test.ts`.
 */

export interface LinhaPainel {
  mes: number;
  vendedora: string;
  orcamentos: number;
  enviados: number;
  aprovados: number;
  recusados: number;
  total_aprovado: number;
  com_preco: number;
  desconto_medio: number | null;
  margem: number | null;
  total_com_custo: number;
  pedidos_aprovados: number;
  pedidos_recusados: number;
}

export interface ResumoPainel {
  /** 1–12; 0 = o ano todo. */
  mes: number;
  orcamentos: number;
  enviados: number;
  aprovados: number;
  recusados: number;
  /** aprovados ÷ enviados (null sem enviados). */
  conversao: number | null;
  totalAprovado: number;
  /** Média de (1 − valor ÷ sugerido) dos orçamentos com preço sugerido (ponderada pelo número deles). */
  descontoMedio: number | null;
  comPreco: number;
  /** Valor − custo − impostos − comissão, em R$ (só dos que têm o retrato de custo). */
  margem: number | null;
  /** margem ÷ valor dos que têm custo. */
  margemPct: number | null;
  pedidosAprovados: number;
  pedidosRecusados: number;
}

export const MESES_CURTOS = ["", "Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

function somar(mes: number, ls: LinhaPainel[]): ResumoPainel {
  const s = (f: (l: LinhaPainel) => number) => ls.reduce((t, l) => t + (f(l) || 0), 0);
  const enviados = s((l) => l.enviados);
  const aprovados = s((l) => l.aprovados);
  const comPreco = s((l) => l.com_preco);
  const comDesconto = ls.filter((l) => l.desconto_medio != null && l.com_preco > 0);
  const pesoDesconto = comDesconto.reduce((t, l) => t + l.com_preco, 0);
  const comMargem = ls.filter((l) => l.margem != null);
  const margem = comMargem.length ? comMargem.reduce((t, l) => t + (l.margem ?? 0), 0) : null;
  const totalComCusto = s((l) => l.total_com_custo);
  return {
    mes,
    orcamentos: s((l) => l.orcamentos),
    enviados,
    aprovados,
    recusados: s((l) => l.recusados),
    conversao: enviados > 0 ? aprovados / enviados : null,
    totalAprovado: s((l) => l.total_aprovado),
    descontoMedio: pesoDesconto > 0 ? comDesconto.reduce((t, l) => t + (l.desconto_medio ?? 0) * l.com_preco, 0) / pesoDesconto : null,
    comPreco,
    margem,
    margemPct: margem != null && totalComCusto > 0 ? margem / totalComCusto : null,
    pedidosAprovados: s((l) => l.pedidos_aprovados),
    pedidosRecusados: s((l) => l.pedidos_recusados),
  };
}

/** Por mês (só os meses com orçamento) e o total do ano; `vendedora` vazia = todas. */
export function resumirPainel(linhas: readonly LinhaPainel[], vendedora = ""): { meses: ResumoPainel[]; total: ResumoPainel } {
  const ls = vendedora ? linhas.filter((l) => l.vendedora === vendedora) : [...linhas];
  const meses = [...new Set(ls.map((l) => l.mes))].sort((a, b) => a - b).map((m) => somar(m, ls.filter((l) => l.mes === m)));
  return { meses, total: somar(0, ls) };
}

export const vendedorasDoPainel = (linhas: readonly LinhaPainel[]) => [...new Set(linhas.map((l) => l.vendedora))].sort((a, b) => a.localeCompare(b, "pt-BR"));
