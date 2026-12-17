/**
 * CATEGORIA DE AÇÃO DO MÉTODO OWAS (AET Etapa 3, 0.3.405).
 *
 * O OWAS (Ovako Working Posture Analysing System — Karhu, Kansi e Kuorinka, 1977) dá um código a cada parte do corpo:
 * costas 1–4, braços 1–3, pernas 1–7 e carga/esforço 1–3. A combinação dos quatro códigos cai numa das 4 categorias
 * de ação. A tabela abaixo foi conferida célula por célula na reprodução da Ergonautas (Diego-Mas, Universidad
 * Politécnica de Valencia, "Método OWAS", Tabla 6) em 17/12/2026.
 *
 * O setor marca VÁRIAS posturas em cada categoria (as que foram observadas na tarefa). Por isso a categoria do setor
 * é a PIOR combinação possível entre as posturas marcadas ("pior caso"): é o que o laudo pode afirmar sem saber a
 * frequência de cada postura. Sem carga marcada, vale o código 1 (≤ 10 kg), como no próprio método.
 *
 * A categoria NÃO muda o nível P × S do risco ergonômico: é fundamento técnico para quem escolhe P e S.
 */

/** Linhas da Tabla 6: [costas][braços] → 21 valores (pernas 1..7, cada uma com carga 1, 2, 3). */
const TABELA: Record<number, Record<number, string>> = {
  1: {
    1: "111 111 111 222 222 111 111",
    2: "111 111 111 222 222 111 111",
    3: "111 111 111 223 223 111 112",
  },
  2: {
    1: "223 223 223 333 333 222 233",
    2: "223 223 233 344 344 334 234",
    3: "334 223 333 344 444 444 234",
  },
  3: {
    1: "111 111 112 333 444 111 111",
    2: "223 111 112 444 444 333 111",
    3: "223 111 233 444 444 444 111",
  },
  4: {
    1: "233 223 223 444 444 444 234",
    2: "334 234 334 444 444 444 234",
    3: "444 234 334 444 444 444 234",
  },
};

export type CategoriaOwas = 1 | 2 | 3 | 4;

/** Categoria de uma combinação. `null` se algum código estiver fora da faixa do método. */
export function categoriaOwas(costas: number, bracos: number, pernas: number, carga: number): CategoriaOwas | null {
  const linha = TABELA[costas]?.[bracos];
  if (!linha || !Number.isInteger(pernas) || pernas < 1 || pernas > 7 || !Number.isInteger(carga) || carga < 1 || carga > 3) return null;
  const grupos = linha.split(" ");
  return Number(grupos[pernas - 1][carga - 1]) as CategoriaOwas;
}

/** O que a fonte diz de cada categoria (efeito da postura e ação exigida). */
export const ACAO_OWAS: Record<CategoriaOwas, { efeito: string; acao: string }> = {
  1: { efeito: "Postura normal, sem efeitos danosos ao sistema musculoesquelético.", acao: "Não requer medidas." },
  2: { efeito: "Postura com possibilidade de causar dano ao sistema musculoesquelético.", acao: "Medidas corretivas em futuro próximo." },
  3: { efeito: "Postura com efeitos danosos ao sistema musculoesquelético.", acao: "Medidas corretivas assim que possível." },
  4: { efeito: "Postura com efeitos extremamente danosos ao sistema musculoesquelético.", acao: "Medidas corretivas imediatas." },
};

/** Cores das categorias (mesma lógica do semáforo: verde, amarelo, laranja, vermelho). */
export const COR_OWAS: Record<CategoriaOwas, { fundo: string; texto: string }> = {
  1: { fundo: "#dcfce7", texto: "#166534" },
  2: { fundo: "#fef9c3", texto: "#854d0e" },
  3: { fundo: "#ffedd5", texto: "#9a3412" },
  4: { fundo: "#fee2e2", texto: "#991b1b" },
};

export interface OwasDoSetor {
  posturas_costas?: number[] | null;
  posturas_bracos?: number[] | null;
  posturas_pernas?: number[] | null;
  esforco?: number[] | null;
}

export interface ResultadoOwas {
  categoria: CategoriaOwas;
  /** A combinação que deu a categoria (a primeira encontrada com o pior resultado). */
  combinacao: { costas: number; bracos: number; pernas: number; carga: number };
  /** Quantas combinações as posturas marcadas formam (1 = uma postura de cada; mais = "pior caso"). */
  combinacoes: number;
  /** Nenhuma carga marcada: considerou-se código 1. */
  cargaPresumida: boolean;
}

const validos = (v: number[] | null | undefined, max: number) =>
  [...new Set((v ?? []).filter((n) => Number.isInteger(n) && n >= 1 && n <= max))].sort((a, b) => a - b);

/**
 * Categoria do setor: a pior entre todas as combinações das posturas marcadas. `null` quando falta costas, braços ou
 * pernas (sem as três, o método não se aplica).
 */
export function categoriaDoSetor(owas: OwasDoSetor | null | undefined): ResultadoOwas | null {
  const costas = validos(owas?.posturas_costas, 4);
  const bracos = validos(owas?.posturas_bracos, 3);
  const pernas = validos(owas?.posturas_pernas, 7);
  const marcadas = validos(owas?.esforco, 3);
  if (!costas.length || !bracos.length || !pernas.length) return null;
  const cargas = marcadas.length ? marcadas : [1];
  let melhor: ResultadoOwas | null = null;
  for (const c of costas) for (const b of bracos) for (const p of pernas) for (const k of cargas) {
    const cat = categoriaOwas(c, b, p, k);
    if (cat && (!melhor || cat > melhor.categoria)) {
      melhor = { categoria: cat, combinacao: { costas: c, bracos: b, pernas: p, carga: k }, combinacoes: 0, cargaPresumida: !marcadas.length };
    }
  }
  if (!melhor) return null;
  melhor.combinacoes = costas.length * bracos.length * pernas.length * cargas.length;
  return melhor;
}

/** Código OWAS de 4 dígitos (costas, braços, pernas, carga), como o método escreve: "2141". */
export const codigoOwas = (c: ResultadoOwas["combinacao"]) => `${c.costas}${c.bracos}${c.pernas}${c.carga}`;

/** Frase curta para IA e textos: "Categoria de ação OWAS 3 (código 2141): medidas corretivas assim que possível." */
export function resumoOwas(r: ResultadoOwas | null): string | null {
  if (!r) return null;
  const pior = r.combinacoes > 1 ? `, pior caso entre ${r.combinacoes} combinações observadas` : "";
  return `Categoria de ação OWAS ${r.categoria} (código ${codigoOwas(r.combinacao)}${pior}): ${ACAO_OWAS[r.categoria].acao.toLowerCase()}`;
}
