/**
 * Variação contra o período anterior e períodos prontos (este mês, trimestre, ano), em São Paulo.
 * Indicadores, Prompt 2.
 */
import { hojeSP } from "@/lib/inspecoes/prioridade";
import { somarDias } from "./datas";

export type Sentido = "subiu" | "caiu" | "igual";

export interface Variacao {
  /** Variação %; null quando o anterior é 0 ou não há dado (não dá para dividir: "sem dado", nunca 0 falso). */
  pct: number | null;
  sentido: Sentido | null;
  /**
   * true = melhorou, false = piorou, null = igual ou sem dado.
   * Depende do indicador: para acidentes e pendências, SUBIR é ruim (maiorEhMelhor = false).
   */
  melhorou: boolean | null;
}

export function variacao(
  atual: number | null | undefined,
  anterior: number | null | undefined,
  maiorEhMelhor: boolean,
): Variacao {
  if (atual == null || anterior == null) return { pct: null, sentido: null, melhorou: null };
  const sentido: Sentido = atual > anterior ? "subiu" : atual < anterior ? "caiu" : "igual";
  const melhorou = sentido === "igual" ? null : (sentido === "subiu") === maiorEhMelhor;
  const pct = anterior === 0 ? null : Math.round(((atual - anterior) / anterior) * 1000) / 10;
  return { pct, sentido, melhorou };
}

export type PeriodoPronto = "mes" | "trimestre" | "ano";

/** Início e fim ("AAAA-MM-DD") do período corrente que contém hoje (em São Paulo), até hoje. */
export function periodoPronto(tipo: PeriodoPronto, agora = new Date()): { inicio: string; fim: string } {
  const hoje = hojeSP(agora);
  const [a, m] = hoje.split("-").map(Number);
  if (tipo === "mes") return { inicio: `${a}-${String(m).padStart(2, "0")}-01`, fim: hoje };
  if (tipo === "trimestre") {
    const mi = Math.floor((m - 1) / 3) * 3 + 1;
    return { inicio: `${a}-${String(mi).padStart(2, "0")}-01`, fim: hoje };
  }
  return { inicio: `${a}-01-01`, fim: hoje };
}

/** O período anterior de mesmo tamanho (mesma regra da função do banco). */
export function periodoAnterior(inicio: string, fim: string): { inicio: string; fim: string; dias: number } {
  const [a1, m1, d1] = inicio.split("-").map(Number);
  const [a2, m2, d2] = fim.split("-").map(Number);
  const dias = Math.round((Date.UTC(a2, m2 - 1, d2) - Date.UTC(a1, m1 - 1, d1)) / 86_400_000) + 1;
  return { inicio: somarDias(inicio, -dias), fim: somarDias(inicio, -1), dias };
}
