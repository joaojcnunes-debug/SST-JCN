/**
 * Regras da tela "Indicadores" (Prompt 3): filtros na URL, KPIs, tabela "Situação por módulo", rodapé do card e links.
 * Módulo **puro** (sem React/Next), testado em `tela.test.ts`. Os números vêm da função `indicadores_seguranca`
 * (`tipos.ts`); aqui só se escolhe o que mostrar e como.
 *
 * Três estados que nunca viram 0:
 *  - "sem acesso": a pessoa não tem o módulo (`acesso[modulo] === false`, v397);
 *  - "sem dado": o dado não existe nas tabelas (TF/TG, índice de conformidade) ou não há registro para uma taxa;
 *  - número: inclusive 0, quando há acesso e a conta deu zero.
 */
import { escreverFiltros, FILTROS_VAZIOS } from "@/lib/inspecoes/filtros-url";
import { somarDias } from "./datas";
import { periodoPronto, variacao, type Variacao } from "./variacao";
import { ehPendente, type RegraStatus } from "./status";
import type { BlocoHoje, BlocoPeriodo, IndicadoresSeguranca, ModuloAcesso, ModuloIndicador } from "./tipos";

// ─── Filtros na URL ──────────────────────────────────────────────────────────────────────────────────────────────────

export type PresetPeriodo = "mes" | "trimestre" | "ano" | "personalizado";

export interface FiltrosTela {
  periodo: PresetPeriodo;
  inicio: string;
  fim: string;
  /** "" = todas. */
  empresa: string;
  /** "" = todas. */
  unidade: string;
}

export const ROTULO_PRESET: Record<PresetPeriodo, string> = {
  mes: "Este mês",
  trimestre: "Trimestre",
  ano: "Ano",
  personalizado: "Personalizado",
};

const DATA = /^\d{4}-\d{2}-\d{2}$/;
/** O mesmo teto da função do banco (3 anos). */
export const MAX_DIAS_PERIODO = 366 * 3;

function diasEntre(inicio: string, fim: string): number {
  const [a1, m1, d1] = inicio.split("-").map(Number);
  const [a2, m2, d2] = fim.split("-").map(Number);
  return Math.round((Date.UTC(a2, m2 - 1, d2) - Date.UTC(a1, m1 - 1, d1)) / 86_400_000);
}

/** Período personalizado válido: datas reais, início ≤ fim e no máximo 3 anos (senão o banco recusa). */
export function periodoValido(inicio: string, fim: string): boolean {
  if (!DATA.test(inicio) || !DATA.test(fim)) return false;
  if (somarDias(inicio, 0) !== inicio || somarDias(fim, 0) !== fim) return false;
  const d = diasEntre(inicio, fim);
  return d >= 0 && d <= MAX_DIAS_PERIODO;
}

/**
 * Lê `?periodo=&de=&ate=&empresa=&unidade=`. Sem `periodo` (ou inválido) = este mês. Personalizado com datas
 * inválidas também volta para este mês. Sem `unidade` na URL vale a unidade ativa do sistema (`unidadePadrao`).
 */
export function lerFiltrosTela(sp: URLSearchParams, unidadePadrao = "", agora = new Date()): FiltrosTela {
  const p = sp.get("periodo");
  const empresa = sp.get("empresa") ?? "";
  const unidade = sp.has("unidade") ? (sp.get("unidade") ?? "") : unidadePadrao;
  if (p === "personalizado") {
    const de = sp.get("de") ?? "";
    const ate = sp.get("ate") ?? "";
    if (periodoValido(de, ate)) return { periodo: "personalizado", inicio: de, fim: ate, empresa, unidade };
  }
  const tipo = p === "trimestre" || p === "ano" ? p : "mes";
  const { inicio, fim } = periodoPronto(tipo, agora);
  return { periodo: tipo, inicio, fim, empresa, unidade };
}

/** Escreve só o necessário: período (se não for o mês), datas (se personalizado), empresa e unidade (se ≠ padrão). */
export function escreverFiltrosTela(f: FiltrosTela, unidadePadrao = ""): URLSearchParams {
  const sp = new URLSearchParams();
  if (f.periodo !== "mes") sp.set("periodo", f.periodo);
  if (f.periodo === "personalizado") {
    sp.set("de", f.inicio);
    sp.set("ate", f.fim);
  }
  if (f.empresa) sp.set("empresa", f.empresa);
  if (f.unidade !== unidadePadrao) sp.set("unidade", f.unidade);
  return sp;
}

// ─── Módulos da tabela ───────────────────────────────────────────────────────────────────────────────────────────────

export interface ModuloTabela {
  chave: ModuloIndicador;
  rotulo: string;
  /** O módulo do sistema (para "sem acesso"). */
  modulo: ModuloAcesso;
  href: string;
}

export const MODULOS_TABELA: readonly ModuloTabela[] = [
  { chave: "inspecoes", rotulo: "Inspeções", modulo: "painel", href: "/inspecoes" },
  { chave: "conformidade", rotulo: "Relatório de Conformidade", modulo: "conformidade", href: "/relatorio-conformidade" },
  { chave: "nao_conformidade", rotulo: "Não Conformidades (itens)", modulo: "nao_conformidade", href: "/relatorio-nao-conformidade" },
  { chave: "aep", rotulo: "AEP", modulo: "aep", href: "/aep" },
  { chave: "aet", rotulo: "AET", modulo: "aet", href: "/aet" },
  { chave: "apreciacao_maquinas", rotulo: "Apreciação de Máquinas", modulo: "apreciacao_maquinas", href: "/apreciacao-maquinas" },
  { chave: "investigacao_acidente", rotulo: "Investigação de Acidente", modulo: "investigacao_acidente", href: "/investigacao-acidente" },
  { chave: "acoes_5w2h", rotulo: "Ações 5W2H", modulo: "painel", href: "/acoes" },
  // v398: cards de Psicossocial
  { chave: "drps", rotulo: "DRPS", modulo: "psicossocial", href: "/psicossocial" },
  { chave: "qps", rotulo: "Questionários Psicossociais", modulo: "questionarios_psicossociais", href: "/questionarios-psicossociais" },
];

export interface LinhaSituacao extends ModuloTabela {
  acesso: boolean;
  total: number | null;
  concluidos: number | null;
  /** De hoje (decisão H). */
  pendentes: number | null;
  /** null = o módulo não tem prazo (ou sem acesso). */
  atrasados: number | null;
  taxa: number | null;
}

export function temAcesso(d: Pick<IndicadoresSeguranca, "acesso">, modulo: ModuloAcesso): boolean {
  // Resposta antiga (sem `acesso`, antes da v397): trata como tendo acesso.
  return d.acesso ? d.acesso[modulo] !== false : true;
}

/** 0.3.384 (v401): a ferramenta não foi escondida na configuração (Personalizar). */
export function mostra(d: Pick<IndicadoresSeguranca, "ocultas">, ferramenta: string): boolean {
  return !d.ocultas?.includes(ferramenta);
}

export function linhasSituacao(d: IndicadoresSeguranca): LinhaSituacao[] {
  return MODULOS_TABELA.filter((m) => mostra(d, m.chave)).map((m) => {
    const acesso = temAcesso(d, m.modulo);
    const per = acesso ? d.atual.modulos?.[m.chave] ?? null : null;
    const hoje = acesso ? d.hoje.modulos?.[m.chave] ?? null : null;
    return {
      ...m,
      acesso,
      total: per?.total ?? (acesso ? 0 : null),
      concluidos: per?.concluidos ?? (acesso ? 0 : null),
      pendentes: hoje?.pendentes ?? (acesso ? 0 : null),
      atrasados: hoje?.atrasados ?? null,
      taxa: per?.taxa_conclusao ?? null,
    };
  });
}

/** Taxa de conclusão geral = Σ concluídos ÷ Σ total dos módulos com acesso; null sem registro. */
export function taxaGeral(b: BlocoPeriodo | null | undefined): number | null {
  if (!b?.modulos) return null;
  let total = 0;
  let concl = 0;
  for (const n of Object.values(b.modulos)) {
    if (!n) continue;
    total += n.total;
    concl += n.concluidos;
  }
  return total > 0 ? Math.round((1000 * concl) / total) / 10 : null;
}

/** O período não tem nenhum registro em nenhum módulo com acesso ("sem dados no período"). */
export function periodoVazio(d: IndicadoresSeguranca): boolean {
  const mods = Object.values(d.atual.modulos ?? {}).filter(Boolean);
  const totalMods = mods.reduce((s, n) => s + (n?.total ?? 0), 0);
  return totalMods === 0 && (d.atual.analise_quimicos?.analisados ?? 0) === 0 && (d.atual.epi?.entregas ?? 0) === 0;
}

// ─── KPIs ────────────────────────────────────────────────────────────────────────────────────────────────────────────

export type FormatoKpi = "numero" | "pct" | "dias";

export interface Kpi {
  id: string;
  titulo: string;
  /** null = "sem dado" (com acesso) ou "sem acesso" (ver `acesso`). */
  valor: number | null;
  formato: FormatoKpi;
  acesso: boolean;
  /** Contra o período anterior; null = sem comparação. */
  variacao: Variacao | null;
  /** O valor do período anterior (para a diferença em pontos nas taxas). */
  anterior?: number | null;
  /** Número de HOJE (decisão H): etiqueta "hoje", não depende do período. */
  hoje: boolean;
  /** Linha de apoio ("3 vencidas"). */
  detalhe?: string;
  /** Por que vem "sem dado". */
  semDado?: string;
  /** Destaque vermelho quando > 0 (ações vencidas, C.A. vencendo). */
  alerta?: boolean;
  href?: string;
}

const pl = (n: number, um: string, varios: string) => `${n.toLocaleString("pt-BR")} ${n === 1 ? um : varios}`;

export function kpis(d: IndicadoresSeguranca, f: FiltrosTela): Kpi[] {
  const h: BlocoHoje = d.hoje;
  const tem = (m: ModuloAcesso) => temAcesso(d, m);
  const algum = MODULOS_TABELA.some((m) => tem(m.modulo));
  const taxaAtual = taxaGeral(d.atual);
  const conf = d.atual.conformidade;
  const acid = d.atual.acidentes;

  return [
    {
      id: "taxa_conclusao",
      hoje: false,
      titulo: "Taxa de conclusão geral",
      valor: taxaAtual,
      formato: "pct",
      acesso: algum,
      variacao: variacao(taxaAtual, taxaGeral(d.anterior), true),
      anterior: taxaGeral(d.anterior),
      semDado: "Nenhum registro no período.",
    },
    {
      id: "pendencias",
      hoje: true,
      titulo: "Pendências totais",
      valor: algum ? h.pendencias_total : null,
      formato: "numero",
      acesso: algum,
      variacao: null,
      detalhe: algum && h.atrasados_total > 0 ? pl(h.atrasados_total, "atrasada", "atrasadas") : undefined,
    },
    {
      id: "acoes_vencidas",
      hoje: true,
      titulo: "Ações 5W2H vencidas",
      valor: tem("painel") ? h.acoes_vencidas : null,
      formato: "numero",
      acesso: tem("painel"),
      variacao: null,
      detalhe: h.acoes_abertas != null ? pl(h.acoes_abertas, "aberta", "abertas") : undefined,
      alerta: (h.acoes_vencidas ?? 0) > 0,
      href: linkAcoes(f, "vencidas"),
    },
    {
      id: "nc_abertas",
      hoje: true,
      titulo: "NCs abertas",
      valor: tem("nao_conformidade") ? h.nc_abertas : null,
      formato: "numero",
      acesso: tem("nao_conformidade"),
      variacao: null,
      detalhe: h.nc_vencidas != null && h.nc_vencidas > 0 ? pl(h.nc_vencidas, "vencida", "vencidas") : undefined,
      href: linkNc(f, "abertas"),
    },
    {
      id: "acidentes",
      hoje: false,
      titulo: "Acidentes no período",
      valor: acid?.acidentes ?? null,
      formato: "numero",
      acesso: tem("investigacao_acidente"),
      // Subir é ruim.
      variacao: variacao(acid?.acidentes, d.anterior.acidentes?.acidentes, false),
      detalhe: acid ? pl(acid.com_afastamento, "com afastamento", "com afastamento") : undefined,
      href: tem("investigacao_acidente") ? "/investigacao-acidente" : undefined,
    },
    {
      id: "dias_sem_acidente",
      hoje: true,
      titulo: "Dias sem acidente com afastamento",
      valor: tem("investigacao_acidente") ? h.dias_sem_acidente_com_afastamento : null,
      formato: "dias",
      acesso: tem("investigacao_acidente"),
      variacao: null,
      semDado: "Nenhum acidente com afastamento registrado.",
    },
    {
      id: "ca_30",
      hoje: true,
      titulo: "C.A. vencendo em 30 dias",
      valor: h.epi?.ca_vence_30 ?? null,
      formato: "numero",
      acesso: tem("epi"),
      variacao: null,
      detalhe: h.epi && h.epi.ca_vencidos > 0 ? pl(h.epi.ca_vencidos, "já vencido", "já vencidos") : undefined,
      alerta: (h.epi?.ca_vence_30 ?? 0) > 0,
      href: tem("epi") ? "/epi" : undefined,
    },
    {
      id: "indice_conformidade",
      hoje: false,
      titulo: "Índice de conformidade",
      // Sempre sem dado (decisão E): o relatório não tem "não conforme".
      valor: null,
      formato: "pct",
      acesso: tem("conformidade"),
      variacao: null,
      detalhe: conf?.pct_avaliados != null ? `${fmtPct(conf.pct_avaliados)} dos itens avaliados` : undefined,
      semDado: "O Relatório de Conformidade não tem a opção \"não conforme\": não dá para calcular o índice.",
      href: tem("conformidade") ? "/relatorio-conformidade" : undefined,
    },
  ];
}

/**
 * Texto da variação. Taxa (%) compara em PONTOS ("+1,5 p.p."): "+9 %" de uma taxa confunde (é 9 % da taxa, não 9 pontos).
 * Contagem compara em %; anterior 0 não divide ("antes era 0").
 */
export function textoVariacao(k: Pick<Kpi, "variacao" | "formato" | "valor" | "anterior">): string | null {
  const v = k.variacao;
  if (!v || v.sentido == null) return null;
  if (v.sentido === "igual") return "igual ao período anterior";
  if (k.formato === "pct" && k.valor != null && k.anterior != null) {
    const pp = Math.round((k.valor - k.anterior) * 10) / 10;
    return `${pp > 0 ? "+" : ""}${pp.toLocaleString("pt-BR")} p.p. vs. período anterior`;
  }
  if (v.pct == null) return `${v.sentido} (antes era 0)`;
  return `${v.pct > 0 ? "+" : ""}${v.pct.toLocaleString("pt-BR")}% vs. período anterior`;
}

export function fmtPct(v: number): string {
  return `${v.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
}

export function fmtValorKpi(k: Pick<Kpi, "valor" | "formato">): string {
  if (k.valor == null) return "";
  if (k.formato === "pct") return fmtPct(k.valor);
  return k.valor.toLocaleString("pt-BR");
}

// ─── Rodapé do card ──────────────────────────────────────────────────────────────────────────────────────────────────

/** "X pendências em Y módulos" (de hoje, só dos módulos que a pessoa tem). */
export function rodapeCard(h: BlocoHoje | null | undefined): { pendencias: number; modulos: number; texto: string } | null {
  if (!h) return null;
  const mods = Object.values(h.modulos ?? {}).filter((m): m is NonNullable<typeof m> => !!m && m.pendentes > 0);
  const pendencias = h.pendencias_total ?? 0;
  if (pendencias === 0) return { pendencias: 0, modulos: 0, texto: "Tudo em dia" };
  return {
    pendencias,
    modulos: mods.length,
    texto: `${pl(pendencias, "pendência", "pendências")} em ${pl(mods.length, "módulo", "módulos")}`,
  };
}

// ─── Links para a lista do módulo ────────────────────────────────────────────────────────────────────────────────────

/** Inspeções: a lista já lê os filtros da URL (lib/inspecoes/filtros-url). */
export function linkInspecoes(f: FiltrosTela, modo: "periodo" | "pendentes"): string {
  const sp = escreverFiltros(
    {
      ...FILTROS_VAZIOS,
      empresa: f.empresa,
      unidade: f.unidade,
      ...(modo === "periodo"
        ? { periodo: "personalizado" as const, de: f.inicio, ate: f.fim }
        : { pilulas: ["RASCUNHO", "EM_ANDAMENTO"] as const }),
    } as typeof FILTROS_VAZIOS,
    "",
  );
  const q = sp.toString();
  return q ? `/inspecoes?${q}` : "/inspecoes";
}

function comEmpresa(base: string, f: FiltrosTela, extra: Record<string, string>): string {
  const sp = new URLSearchParams(extra);
  if (f.empresa) sp.set("empresa", f.empresa);
  const q = sp.toString();
  return q ? `${base}?${q}` : base;
}

/** NC: a lista lê `?empresa=&status=abertas|vencidas` (Prompt 3). */
export function linkNc(f: FiltrosTela, status: "abertas" | "vencidas"): string {
  return comEmpresa("/relatorio-nao-conformidade", f, { status });
}

/** Ações 5W2H: a lista lê `?empresa=&status=abertas|vencidas` (Prompt 3). */
export function linkAcoes(f: FiltrosTela, status: "abertas" | "vencidas"): string {
  return comEmpresa("/acoes", f, { status });
}

/** Link de uma linha da tabela: Inspeções filtrada; NC e Ações pelas abertas; o resto, a lista do módulo. */
export function linkLinha(l: Pick<LinhaSituacao, "chave" | "href">, f: FiltrosTela): string {
  if (l.chave === "inspecoes") return linkInspecoes(f, "periodo");
  if (l.chave === "nao_conformidade") return linkNc(f, "abertas");
  if (l.chave === "acoes_5w2h") return linkAcoes(f, "abertas");
  return l.href;
}

// ─── Recorte vindo dos Indicadores (listas de NC e de Ações) ─────────────────────────────────────────────────────────

export type Recorte = "abertas" | "vencidas";

/** Lê `?status=abertas|vencidas&empresa=` da lista do módulo (link dos Indicadores). */
export function lerRecorte(search: string): { recorte: Recorte | null; empresa: string } {
  const sp = new URLSearchParams(search);
  const s = sp.get("status");
  return { recorte: s === "abertas" || s === "vencidas" ? s : null, empresa: sp.get("empresa") ?? "" };
}

/** O item entra no recorte? Abertas = status pendente da regra; vencidas = abertas com prazo antes de hoje. */
export function noRecorte(
  item: { status: string | null | undefined; prazo: string | null | undefined },
  regra: RegraStatus,
  recorte: Recorte,
  hoje: string,
): boolean {
  if (!ehPendente(regra, item.status)) return false;
  return recorte === "abertas" || (!!item.prazo && item.prazo.slice(0, 10) < hoje);
}

export const ROTULO_RECORTE: Record<Recorte, string> = { abertas: "abertas", vencidas: "vencidas (prazo antes de hoje)" };
