/**
 * Documento (SGG): corrigir a data de conclusão e pedir a correção (0.3.387, banco v404).
 * Puro (sem Supabase), testado em correcao-conclusao.test.ts. O banco repete estas regras
 * (documento_corrigir_conclusao / documento_solicitar_correcao_conclusao).
 */

export type StatusSolicitacao = "PENDENTE" | "ATENDIDA" | "RECUSADA" | "CANCELADA";

export interface SolicitacaoConclusao {
  id_solicitacao: string;
  id_inspecao: string;
  data_atual: string | null;
  data_sugerida: string;
  motivo: string;
  status: StatusSolicitacao;
  solicitado_por: string;
  solicitado_por_nome: string | null;
  solicitado_em: string;
  resolvido_por: string | null;
  resolvido_em: string | null;
  resposta: string | null;
}

export interface CorrecaoConclusao {
  id_correcao: string;
  id_inspecao: string;
  antes: { concluida_em: string | null; primeira_elaboracao_em: string | null };
  depois: { concluida_em: string | null; primeira_elaboracao_em: string | null };
  justificativa: string;
  id_solicitacao: string | null;
  corrigido_por: string;
  corrigido_em: string;
}

/** ISO → valor do <input type="datetime-local"> no horário local ("2026-10-23T14:00"). */
export function paraInputLocal(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** Valor do datetime-local → ISO (UTC). Vazio/ inválido → "". */
export function doInputLocal(v: string): string {
  if (!v) return "";
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? "" : d.toISOString();
}

/** Data (yyyy-mm-dd) no fuso de São Paulo, para comparar com data_inspecao. */
export function diaSP(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
}

/**
 * O que impede usar `novaIso` como data de conclusão (null = pode).
 * Regras: informada, não no futuro, não antes da data da inspeção, diferente da atual, texto com 5+ letras.
 */
export function erroNovaData(d: {
  novaIso: string;
  atualIso?: string | null;
  dataInspecao?: string | null;
  texto: string;
  rotuloTexto?: string;
  agora?: number;
}): string | null {
  const agora = d.agora ?? Date.now();
  if (!d.novaIso) return "Informe a data e a hora.";
  const t = new Date(d.novaIso).getTime();
  if (Number.isNaN(t)) return "Data inválida.";
  if (t > agora + 60_000) return "A data não pode estar no futuro.";
  if (d.dataInspecao && diaSP(d.novaIso) < d.dataInspecao.slice(0, 10)) return "A data não pode ser antes da data da inspeção.";
  if (d.atualIso && Math.abs(new Date(d.atualIso).getTime() - t) < 60_000) return "É a mesma data de hoje.";
  if (d.texto.trim().length < 5) return `Escreva ${d.rotuloTexto ?? "a justificativa"} (5 letras ou mais).`;
  return null;
}

/** A solicitação pendente do documento (no máximo uma, garantido pelo banco). */
export function pendente(lista: readonly SolicitacaoConclusao[]): SolicitacaoConclusao | null {
  return lista.find((s) => s.status === "PENDENTE") ?? null;
}

/** A última resposta (recusa) que quem pediu ainda deve ver: a solicitação mais recente, se recusada. */
export function ultimaRecusa(lista: readonly SolicitacaoConclusao[]): SolicitacaoConclusao | null {
  const ult = [...lista].sort((a, b) => b.solicitado_em.localeCompare(a.solicitado_em))[0];
  return ult?.status === "RECUSADA" ? ult : null;
}

export const fmtDataHoraBR = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";
