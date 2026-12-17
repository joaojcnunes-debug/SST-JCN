/**
 * AET, Etapa 2 (0.3.402): nível de risco pela matriz Probabilidade × Severidade (decisão do usuário, 16/12/2026).
 *
 * A AET passa a usar a MESMA escala da AEP / matriz AIHA: Trivial, Baixo, Moderado, Alto, Muito Alto. O nível de cada
 * risco sai da matriz ativa do sistema (public.matrizes_risco, via calcularNivelComMatriz) e continua gravado em
 * `classificacao_risco` — assim lista, painel, inventário e PDF leem o mesmo valor sem precisar da matriz.
 *
 * Laudos antigos guardam "De Atenção" e "Crítico" (a escala antiga, escolhida à mão). Eles continuam valendo e
 * aparecendo até alguém preencher a Probabilidade e a Severidade do risco.
 */
import { calcularNivelComMatriz } from "@/lib/calc";
import type { ClassificacaoRiscoAET, MatrizRisco } from "@/lib/supabase/types";

/** A escala dos laudos novos (a da AEP / AIHA), do menor para o maior. */
export const NIVEIS_AET: ClassificacaoRiscoAET[] = ["Trivial", "Baixo", "Moderado", "Alto", "Muito Alto"];

/** Valores da escala antiga, que só existem em laudos feitos antes da 0.3.402. */
export const NIVEIS_ANTIGOS: ClassificacaoRiscoAET[] = ["De Atenção", "Crítico"];

/** Todos, do menor para o maior (para achar o maior de um laudo com valores das duas escalas). */
export const ORDEM_NIVEIS: ClassificacaoRiscoAET[] = ["Trivial", "Baixo", "De Atenção", "Moderado", "Alto", "Muito Alto", "Crítico"];

export function pesoNivel(n: string | null | undefined): number {
  return ORDEM_NIVEIS.indexOf((n ?? "") as ClassificacaoRiscoAET);
}

/** O maior nível de uma lista (ignora vazios e valores desconhecidos). */
export function nivelMaximo(niveis: (string | null | undefined)[]): ClassificacaoRiscoAET | null {
  let max: ClassificacaoRiscoAET | null = null;
  for (const n of niveis) {
    if (pesoNivel(n) < 0) continue;
    if (!max || pesoNivel(n) > pesoNivel(max)) max = n as ClassificacaoRiscoAET;
  }
  return max;
}

export function ehNivelAntigo(n: string | null | undefined): boolean {
  return NIVEIS_ANTIGOS.includes((n ?? "") as ClassificacaoRiscoAET);
}

/** Risco avaliado antes da matriz (0.3.1156): tem nível escolhido à mão e não tem Probabilidade e Severidade. */
export function semPxS(r: RiscoComMatriz): boolean {
  return !r.probabilidade || !r.severidade;
}

/** Classes de cor (Tailwind) do selo do nível; o texto sempre acompanha a cor. */
export const COR_NIVEL: Record<ClassificacaoRiscoAET, string> = {
  Trivial: "bg-green-100 text-green-800 border-green-200",
  Baixo: "bg-lime-100 text-lime-800 border-lime-200",
  "De Atenção": "bg-yellow-100 text-yellow-800 border-yellow-200",
  Moderado: "bg-amber-100 text-amber-800 border-amber-200",
  Alto: "bg-red-100 text-red-800 border-red-200",
  "Muito Alto": "bg-pink-100 text-pink-900 border-pink-200",
  Crítico: "bg-red-200 text-red-900 border-red-300",
};

/** Bolinha do nível (listas e painel). */
export const PONTO_NIVEL: Record<ClassificacaoRiscoAET, string> = {
  Trivial: "bg-green-500",
  Baixo: "bg-lime-500",
  "De Atenção": "bg-yellow-400",
  Moderado: "bg-amber-500",
  Alto: "bg-red-500",
  "Muito Alto": "bg-pink-600",
  Crítico: "bg-red-700",
};

/** Cores do PDF (sem Tailwind), as mesmas da matriz AIHA do laudo da AEP. */
export const COR_NIVEL_PDF: Record<ClassificacaoRiscoAET, { fundo: string; texto: string }> = {
  Trivial: { fundo: "#dcfce7", texto: "#166534" },
  Baixo: { fundo: "#ecfccb", texto: "#3f6212" },
  "De Atenção": { fundo: "#fef9c3", texto: "#854d0e" },
  Moderado: { fundo: "#fef3c7", texto: "#92400e" },
  Alto: { fundo: "#fee2e2", texto: "#991b1b" },
  "Muito Alto": { fundo: "#fce7f3", texto: "#9d174d" },
  Crítico: { fundo: "#fecaca", texto: "#7f1d1d" },
};

export interface RiscoComMatriz {
  probabilidade?: string | null;
  severidade?: string | null;
  classificacao_risco?: string | null;
}

/** O risco tem Probabilidade e Severidade que a matriz reconhece? */
export function temPxS(r: RiscoComMatriz, matriz: MatrizRisco | null | undefined): boolean {
  return !!matriz && !!r.probabilidade && !!r.severidade
    && matriz.probabilidades.includes(r.probabilidade) && matriz.severidades.includes(r.severidade);
}

/** Peso × peso (o número da célula da matriz), ou null sem P×S. */
export function pontuacao(r: RiscoComMatriz, matriz: MatrizRisco | null | undefined): number | null {
  if (!matriz || !temPxS(r, matriz) || !matriz.pesos_prob || !matriz.pesos_sev) return null;
  return matriz.pesos_prob[matriz.probabilidades.indexOf(r.probabilidade!)] * matriz.pesos_sev[matriz.severidades.indexOf(r.severidade!)];
}

/**
 * O nível do risco: calculado pela matriz quando há Probabilidade e Severidade; senão o que estava gravado
 * (laudo antigo). Sem nada, null.
 */
export function nivelDoRisco(r: RiscoComMatriz, matriz: MatrizRisco | null | undefined): ClassificacaoRiscoAET | null {
  if (temPxS(r, matriz)) return calcularNivelComMatriz(r.probabilidade, r.severidade, matriz) as ClassificacaoRiscoAET;
  return pesoNivel(r.classificacao_risco) >= 0 ? (r.classificacao_risco as ClassificacaoRiscoAET) : null;
}

/** Probabilidade e severidade padrão de um risco novo (o meio da matriz: dá "Moderado" na AIHA, o padrão de antes). */
export function pxsPadrao(matriz: MatrizRisco | null | undefined): { probabilidade: string | null; severidade: string | null } {
  if (!matriz) return { probabilidade: null, severidade: null };
  return {
    probabilidade: matriz.probabilidades[Math.floor((matriz.probabilidades.length - 1) / 2)] ?? null,
    severidade: matriz.severidades[Math.floor((matriz.severidades.length - 1) / 2)] ?? null,
  };
}

/**
 * Fatores psicossociais (QPS): a zona da média vira um nível da mesma escala.
 * Verde = Trivial, amarela = Moderado, laranja = Alto, vermelha = Muito Alto (antes saía "Crítico").
 */
export const NIVEL_DA_ZONA: Record<"verde" | "amarela" | "laranja" | "vermelha", ClassificacaoRiscoAET> = {
  verde: "Trivial",
  amarela: "Moderado",
  laranja: "Alto",
  vermelha: "Muito Alto",
};
