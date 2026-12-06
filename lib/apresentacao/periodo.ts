/**
 * Apresentação de Indicadores (E1): período, comparação e filtros na URL. Código puro.
 *
 * O período anda em MESES INTEIROS (mês absoluto = ano*12 + mês, lib/dashboard/mes), porque todas as réguas que a
 * apresentação reaproveita (inspeções, documentos, associados, horas) contam por mês. Assim o número de um mês aqui é
 * exatamente o número daquele mês no /dashboard.
 */
import { rotuloMesAbs } from "@/lib/dashboard/mes";

export type PresetApresentacao = "mes" | "trimestre" | "semestre" | "ano" | "personalizado";
export type Comparar = "anterior" | "ano_anterior" | "nenhum";

export const ROTULO_PRESET_APRESENTACAO: Record<PresetApresentacao, string> = {
  mes: "Mês",
  trimestre: "Trimestre",
  semestre: "Semestre",
  ano: "Ano",
  personalizado: "Personalizado",
};

export const ROTULO_COMPARAR: Record<Comparar, string> = {
  anterior: "Período anterior",
  ano_anterior: "Mesmo período do ano anterior",
  nenhum: "Sem comparação",
};

/** O maior período personalizado (a comparação com o ano anterior pede o dobro de histórico). */
export const MAX_MESES = 24;

/** Intervalo fechado de meses absolutos. */
export interface Faixa {
  ini: number;
  fim: number;
}

export interface FiltrosApresentacao {
  periodo: PresetApresentacao;
  /** Mês absoluto de início e de fim (inclusive). */
  ini: number;
  fim: number;
  comparar: Comparar;
  /** "" = todas. */
  unidade: string;
  /** "" = todos (nome, como o dashboard mostra). */
  colaborador: string;
  /** "" = título automático. */
  titulo: string;
}

const NOMES_MES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

/** O período pronto, sempre FECHADO (o mês corrente ainda não acabou), exceto "Ano", que é o ano corrente até agora. */
export function faixaDoPreset(p: Exclude<PresetApresentacao, "personalizado">, mesAtual: number): Faixa {
  const anterior = mesAtual - 1;
  if (p === "mes") return { ini: anterior, fim: anterior };
  if (p === "trimestre") {
    // Último trimestre civil inteiro antes do mês corrente.
    const fim = Math.floor(mesAtual / 3) * 3 - 1;
    return { ini: fim - 2, fim };
  }
  if (p === "semestre") {
    const fim = Math.floor(mesAtual / 6) * 6 - 1;
    return { ini: fim - 5, fim };
  }
  return { ini: Math.floor(mesAtual / 12) * 12, fim: mesAtual };
}

export function nMeses(f: Faixa): number {
  return f.fim - f.ini + 1;
}

/** A faixa de comparação; null em "Sem comparação". */
export function faixaComparacao(f: Faixa, comparar: Comparar): Faixa | null {
  if (comparar === "nenhum") return null;
  if (comparar === "ano_anterior") return { ini: f.ini - 12, fim: f.fim - 12 };
  const n = nMeses(f);
  return { ini: f.ini - n, fim: f.fim - n };
}

export function faixaValida(f: Faixa, mesAtual: number): boolean {
  return Number.isInteger(f.ini) && Number.isInteger(f.fim) && f.ini <= f.fim && f.fim <= mesAtual && nMeses(f) <= MAX_MESES;
}

/** "AAAA-MM" ⇄ mês absoluto. */
export function mesParaTexto(abs: number): string {
  return `${Math.floor(abs / 12)}-${String((abs % 12) + 1).padStart(2, "0")}`;
}
export function textoParaMes(s: string | null | undefined): number | null {
  const m = /^(\d{4})-(\d{2})$/.exec((s ?? "").trim());
  if (!m) return null;
  const mes = Number(m[2]);
  if (mes < 1 || mes > 12) return null;
  return Number(m[1]) * 12 + mes - 1;
}

/** "novembro/2026", "2026" (ano inteiro), "setembro a novembro/2026", "nov/25 a fev/26". */
export function rotuloFaixa(f: Faixa): string {
  const ano = Math.floor(f.ini / 12);
  if (f.ini === f.fim) return `${NOMES_MES[f.ini % 12]}/${ano}`;
  if (Math.floor(f.fim / 12) === ano) {
    if (f.ini % 12 === 0 && f.fim % 12 === 11) return String(ano);
    return `${NOMES_MES[f.ini % 12]} a ${NOMES_MES[f.fim % 12]}/${ano}`;
  }
  return `${rotuloMesAbs(f.ini, true).toLowerCase()} a ${rotuloMesAbs(f.fim, true).toLowerCase()}`;
}

/** Título padrão: "Resultados SST – Novembro/2026". */
export function tituloPadrao(f: Faixa): string {
  const r = rotuloFaixa(f);
  return `Resultados SST – ${r.charAt(0).toUpperCase()}${r.slice(1)}`;
}

const PRESETS: readonly PresetApresentacao[] = ["mes", "trimestre", "semestre", "ano", "personalizado"];
const COMPARACOES: readonly Comparar[] = ["anterior", "ano_anterior", "nenhum"];

/**
 * Lê os filtros da URL: `?periodo=&de=AAAA-MM&ate=AAAA-MM&comparar=&unidade=&colaborador=&titulo=`.
 * Padrão (especificação): mês anterior fechado, comparando com o período anterior. Personalizado inválido volta ao padrão.
 */
export function lerFiltrosApresentacao(sp: URLSearchParams, mesAtual: number, unidadePadrao: string): FiltrosApresentacao {
  const p = sp.get("periodo") as PresetApresentacao | null;
  const periodo: PresetApresentacao = p && PRESETS.includes(p) ? p : "mes";
  const c = sp.get("comparar") as Comparar | null;
  const comparar: Comparar = c && COMPARACOES.includes(c) ? c : "anterior";
  let faixa: Faixa;
  let preset = periodo;
  if (periodo === "personalizado") {
    const ini = textoParaMes(sp.get("de"));
    const fim = textoParaMes(sp.get("ate"));
    if (ini != null && fim != null && faixaValida({ ini, fim }, mesAtual)) faixa = { ini, fim };
    else {
      preset = "mes";
      faixa = faixaDoPreset("mes", mesAtual);
    }
  } else faixa = faixaDoPreset(periodo, mesAtual);
  return {
    periodo: preset,
    ...faixa,
    comparar,
    unidade: sp.has("unidade") ? (sp.get("unidade") ?? "") : unidadePadrao,
    colaborador: sp.get("colaborador") ?? "",
    titulo: (sp.get("titulo") ?? "").slice(0, 120),
  };
}

export function escreverFiltrosApresentacao(f: FiltrosApresentacao): URLSearchParams {
  const sp = new URLSearchParams();
  sp.set("periodo", f.periodo);
  if (f.periodo === "personalizado") {
    sp.set("de", mesParaTexto(f.ini));
    sp.set("ate", mesParaTexto(f.fim));
  }
  if (f.comparar !== "anterior") sp.set("comparar", f.comparar);
  // Sempre grava a unidade (vazia = todas), para quem recebe o link ver o mesmo recorte.
  sp.set("unidade", f.unidade);
  if (f.colaborador) sp.set("colaborador", f.colaborador);
  if (f.titulo) sp.set("titulo", f.titulo);
  return sp;
}

export function noIntervalo(mes: number | null | undefined, f: Faixa): boolean {
  return mes != null && mes >= f.ini && mes <= f.fim;
}
