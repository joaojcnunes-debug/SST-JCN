/**
 * Janelas de tempo dos indicadores, sempre em America/Sao_Paulo (Prompt 1, item 3).
 * O Brasil não tem horário de verão desde 2019: São Paulo é UTC−03:00 o ano todo.
 */
import { hojeSP } from "@/lib/inspecoes/prioridade";

const OFFSET_SP = "-03:00";

/** "AAAA-MM-DD" somado de `dias` (pode ser negativo). */
export function somarDias(data: string, dias: number): string {
  const [a, m, d] = data.slice(0, 10).split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, d + dias)).toISOString().slice(0, 10);
}

/**
 * Início (00:00 em São Paulo) do dia de hoje − `dias`, como timestamp ISO com fuso.
 * Ex.: "novos (30d)" = registros com created_at >= inicioJanelaSP(30).
 */
export function inicioJanelaSP(dias: number, agora = new Date()): string {
  return `${somarDias(hojeSP(agora), -dias)}T00:00:00${OFFSET_SP}`;
}

/** "AAAA-MM" de um timestamp (ou de uma data "AAAA-MM-DD"), no calendário de São Paulo. */
export function mesSP(valor: string | Date): string {
  if (typeof valor === "string" && /^\d{4}-\d{2}-\d{2}$/.test(valor)) return valor.slice(0, 7);
  return hojeSP(typeof valor === "string" ? new Date(valor) : valor).slice(0, 7);
}
