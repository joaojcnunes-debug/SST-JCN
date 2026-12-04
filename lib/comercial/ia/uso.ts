/**
 * Comercial › assistente IA (0.3.373): o quadro "Uso da IA" do Painel do comercial (só o gestor). Soma as linhas de
 * comercial_ia_uso_painel (mês × pessoa) por pessoa no ano, com os meses em colunas. Módulo puro (testado).
 */

export interface LinhaUso {
  mes: number;
  usuario: string;
  nome: string;
  geracoes: number;
  erros: number;
  tokens_entrada: number;
  tokens_saida: number;
}

export interface UsoPessoa {
  usuario: string;
  nome: string;
  porMes: Record<number, number>;
  geracoes: number;
  erros: number;
  tokens: number;
}

export function resumirUsoIa(linhas: readonly LinhaUso[]): { pessoas: UsoPessoa[]; meses: number[]; total: UsoPessoa } {
  const mapa = new Map<string, UsoPessoa>();
  const meses = new Set<number>();
  const total: UsoPessoa = { usuario: "", nome: "Total", porMes: {}, geracoes: 0, erros: 0, tokens: 0 };
  for (const l of linhas) {
    meses.add(l.mes);
    const p = mapa.get(l.usuario) ?? { usuario: l.usuario, nome: l.nome || l.usuario, porMes: {}, geracoes: 0, erros: 0, tokens: 0 };
    const tokens = (Number(l.tokens_entrada) || 0) + (Number(l.tokens_saida) || 0);
    for (const alvo of [p, total]) {
      alvo.porMes[l.mes] = (alvo.porMes[l.mes] ?? 0) + l.geracoes;
      alvo.geracoes += l.geracoes;
      alvo.erros += l.erros;
      alvo.tokens += tokens;
    }
    mapa.set(l.usuario, p);
  }
  const pessoas = [...mapa.values()].sort((a, b) => b.geracoes - a.geracoes || a.nome.localeCompare(b.nome, "pt-BR"));
  return { pessoas, meses: [...meses].sort((a, b) => a - b), total };
}

/** "12,3 mil" / "1,2 mi" (tokens). */
export function fmtTokens(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mi`;
  if (n >= 1_000) return `${(n / 1_000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil`;
  return String(n);
}
