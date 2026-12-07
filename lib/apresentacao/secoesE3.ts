/**
 * Apresentação de Indicadores › seções 7 (Pendências), 8 (Atrasos e vencimentos) e 9 (Evolução). Código puro (E3).
 *
 * Regra 4 da especificação: as mesmas funções das telas de origem:
 *   - pendências por pessoa, paradas, críticas  → situacaoPorColaborador / LIMITE_PARADA (Situação por colaborador do /dashboard)
 *   - pendentes por módulo                      → indicadores_seguranca (v398) hoje.modulos, régua única de status (/modulos)
 *   - ações 5W2H abertas/vencidas               → STATUS_ACAO_5W2H / noRecorte (lista de Ações com ?status=)
 *   - saúde dos documentos                      → contarSaude (tela Início)
 *   - radar de vencimentos                      → derivarVencimentos (Validades)
 *   - evolução                                  → serieMensal / concluidosPorMes / empresasAssociadasPorMes / horasPorMes
 * Novo (puro, dos mesmos dados): faixas de tempo em aberto, % no prazo dos documentos, média móvel de 3 meses.
 */
import { conclusaoEhAproximada, ehRenovacao, mesDeConclusao, serieMensal, tecnicosCreditados, type InspecaoContavel, type OpcoesPorTecnico } from "@/lib/dashboard/inspecoes";
import { admDoDoc, chaveNome, concluidosPorMes, dataConclusaoDoc, type DocumentoConcluido } from "@/lib/dashboard/documentos";
import { LIMITE_PARADA, situacaoPorColaborador, type InspecaoColaborador } from "@/lib/dashboard/colaboradores";
import { empresasAssociadasPorMes, type EventoEmpresa } from "@/lib/dashboard/associacoes-empresas";
import { horasPorMes } from "@/lib/dashboard/tempo-documentos";
import { mesAbsDataSP, mesAbsSP, rotuloMesAbs } from "@/lib/dashboard/mes";
import { noRecorte } from "@/lib/indicadores/tela";
import { STATUS_ACAO_5W2H, ehPendente } from "@/lib/indicadores/status";
import { variacao, type Variacao } from "@/lib/indicadores/variacao";
import { contarSaude, type SaudeDocumentos } from "@/lib/visao-geral/saude";
import { derivarVencimentos } from "@/lib/vencimentos/derivar";
import type { LaudoValidadeItem } from "@/lib/hooks/useLaudosValidade";
import type { IndicadoresSeguranca, ModuloIndicador } from "@/lib/indicadores/tipos";
import type { SessaoDocumento } from "@/lib/inspecoes/sessoes";
import { faixaComparacao, noIntervalo, type Comparar, type Faixa } from "./periodo";
import { MESES_EVOLUCAO, type LinhaCiclo } from "./secoes";

const mesma = (a: string, b: string) => chaveNome(a) === chaveNome(b);
const r1 = (n: number) => Math.round(n * 10) / 10;
const ABERTA = new Set(["RASCUNHO", "EM_ANDAMENTO"]);
/** Quantas pessoas a tabela executiva mostra; o resto vai em "Outros". */
export const TOP_PESSOAS = 10;

export interface AcaoApresentacao {
  status: string | null;
  prioridade: string | null;
  when_prazo: string | null;
  who_responsavel: string | null;
}

export interface EntradaE3 {
  faixa: Faixa;
  comparar: Comparar;
  colaborador: string;
  hoje: string;
  mesAtual: number;
  agora: number;
  inspecoes: readonly InspecaoContavel[];
  opcoes: OpcoesPorTecnico;
  documentos: readonly DocumentoConcluido[];
  eventosAssociacao: readonly EventoEmpresa[];
  sessoesDocumento: readonly SessaoDocumento[];
  sessoesCampo: readonly SessaoDocumento[];
  painel: readonly InspecaoColaborador[];
  associados: ReadonlyMap<string, readonly string[]>;
  /** A função indicadores_seguranca (período), com o mesmo recorte; null = carregando. */
  ferramentas: IndicadoresSeguranca | null;
  /** null = carregando. Já recortadas pela unidade. */
  acoes: readonly AcaoApresentacao[] | null;
  ciclo: readonly LinhaCiclo[] | null;
  /** Toda a carteira, como a tela Início. null = carregando. */
  laudos: readonly LaudoValidadeItem[] | null;
}

// ─── 7 · Pendências ───────────────────────────────────────────────────────────────────────────────────────────────────

export interface ItemAberto {
  id: string;
  campo: boolean;
  naoIniciado: boolean;
  emElaboracao: boolean;
  parado: boolean;
  critica: boolean;
  vencido: boolean;
  dias: number;
  /** Quem está com o item (técnicos do campo e/ou pessoas do documento). */
  pessoas: string[];
}

/** Os itens abertos de hoje com as categorias da Situação por colaborador (uma linha por inspeção). */
export function itensAbertos(e: Pick<EntradaE3, "painel" | "associados" | "opcoes" | "hoje">): ItemAberto[] {
  const out: ItemAberto[] = [];
  for (const i of e.painel) {
    if (i.status === "DELETADA") continue;
    const campo = ABERTA.has(i.status) && !ehRenovacao(i.tipo_criacao);
    const nomesDoc = e.associados.get(i.id_inspecao) ?? [];
    const naoIniciado = i.situacao_documento === "ATRIBUIDO" && i.status === "CONCLUIDA" && nomesDoc.length > 0;
    const emElaboracao = i.situacao_documento === "EM_ELABORACAO";
    if (!campo && !naoIniciado && !emElaboracao) continue;
    const pessoas = [
      ...(campo ? tecnicosCreditados(i, e.opcoes).nomes : []),
      ...(naoIniciado ? nomesDoc : []),
      ...(emElaboracao ? ((i.elaboracao_responsavel ?? "").trim() ? [i.elaboracao_responsavel!.trim()] : nomesDoc) : []),
    ];
    out.push({
      id: i.id_inspecao,
      campo,
      naoIniciado,
      emElaboracao,
      parado: campo && (i.dias_espera ?? 0) > LIMITE_PARADA,
      critica: i.prioridade_efetiva === "CRITICA" || i.prioridade_efetiva === "GRAVE",
      vencido: !!i.prazo && i.prazo < e.hoje,
      dias: Math.max(0, i.dias_espera ?? 0),
      pessoas,
    });
  }
  return out;
}

export const FAIXAS_ABERTO = [
  { rotulo: "0–7 dias", ate: 7 },
  { rotulo: "8–15 dias", ate: 15 },
  { rotulo: "16–30 dias", ate: 30 },
  { rotulo: "31–60 dias", ate: 60 },
  { rotulo: "mais de 60 dias", ate: Infinity },
] as const;

export interface SecaoPendencias {
  kpis: { campo: number; parados: number; naoIniciados: number; emElaboracao: number; criticas: number };
  faixas: { faixa: string; total: number }[];
  pessoas: { pessoa: string; campo: number; naoIniciados: number; emElaboracao: number; total: number; criticas: number }[];
  /** Pendentes de hoje por card (null = sem acesso). */
  modulos: { rotulo: string; pendentes: number | null }[] | null;
  acoes: { porStatus: { status: string; total: number }[]; porPrioridade: { prioridade: string; abertas: number; vencidas: number }[]; abertas: number; vencidas: number } | null;
}

const ROTULO_MODULO: [ModuloIndicador, string][] = [
  ["inspecoes", "Inspeções"],
  ["conformidade", "Rel. de Conformidade"],
  ["nao_conformidade", "Não Conformidades"],
  ["apreciacao_maquinas", "Apreciação de Máquinas"],
  ["aet", "AET"],
  ["aep", "AEP"],
  ["investigacao_acidente", "Investigação"],
  ["drps", "DRPS"],
  ["qps", "Questionários"],
  ["acoes_5w2h", "Ações 5W2H"],
];

const PRIORIDADES = ["Critica", "Alta", "Media", "Baixa"] as const;
const ROTULO_PRIORIDADE: Record<string, string> = { Critica: "Crítica", Alta: "Alta", Media: "Média", Baixa: "Baixa" };

function acoesDaPessoa(e: Pick<EntradaE3, "acoes" | "colaborador">) {
  if (!e.acoes) return null;
  return e.colaborador ? e.acoes.filter((a) => !!a.who_responsavel && mesma(a.who_responsavel, e.colaborador)) : e.acoes;
}

export function montarPendencias(e: EntradaE3): SecaoPendencias {
  const todos = itensAbertos(e);
  const itens = e.colaborador ? todos.filter((i) => i.pessoas.some((p) => mesma(p, e.colaborador))) : todos;

  const linhas = situacaoPorColaborador({ inspecoes: e.painel, associados: e.associados, documentos: e.documentos, opcoes: e.opcoes, mesAtual: e.mesAtual, mesDe: mesAbsSP, hoje: e.hoje })
    .map((l) => ({ pessoa: l.pessoa, campo: l.campoAbertas, naoIniciados: l.docAtribuidos, emElaboracao: l.docEmElaboracao, total: l.campoAbertas + l.docAtribuidos + l.docEmElaboracao, criticas: l.criticas }))
    .filter((l) => l.total > 0 && (!e.colaborador || mesma(l.pessoa, e.colaborador)))
    .sort((a, b) => b.total - a.total || a.pessoa.localeCompare(b.pessoa, "pt-BR"));
  const pessoas = linhas.slice(0, TOP_PESSOAS);
  const resto = linhas.slice(TOP_PESSOAS);
  if (resto.length)
    pessoas.push(
      resto.reduce((o, l) => ({ ...o, campo: o.campo + l.campo, naoIniciados: o.naoIniciados + l.naoIniciados, emElaboracao: o.emElaboracao + l.emElaboracao, total: o.total + l.total, criticas: o.criticas + l.criticas }), {
        pessoa: `Outros (${resto.length})`,
        campo: 0,
        naoIniciados: 0,
        emElaboracao: 0,
        total: 0,
        criticas: 0,
      }),
    );

  const faixas = FAIXAS_ABERTO.map((f, k) => ({
    faixa: f.rotulo,
    total: itens.filter((i) => i.dias <= f.ate && (k === 0 || i.dias > FAIXAS_ABERTO[k - 1].ate)).length,
  }));

  const hj = e.ferramentas?.hoje.modulos ?? null;
  const modulos = hj ? ROTULO_MODULO.filter(([m]) => m in hj && !e.ferramentas?.ocultas?.includes(m)).map(([m, rotulo]) => ({ rotulo, pendentes: hj[m]?.pendentes ?? null })) : null;

  const ac = acoesDaPessoa(e);
  let acoes: SecaoPendencias["acoes"] = null;
  if (ac) {
    const st = new Map<string, number>();
    for (const a of ac) st.set(a.status ?? "Sem status", (st.get(a.status ?? "Sem status") ?? 0) + 1);
    const abertas = ac.filter((a) => ehPendente(STATUS_ACAO_5W2H, a.status));
    const vencida = (a: AcaoApresentacao) => noRecorte({ status: a.status, prazo: a.when_prazo }, STATUS_ACAO_5W2H, "vencidas", e.hoje);
    acoes = {
      porStatus: [...st].map(([status, total]) => ({ status, total })).sort((a, b) => b.total - a.total),
      porPrioridade: PRIORIDADES.map((p) => ({
        prioridade: ROTULO_PRIORIDADE[p],
        abertas: abertas.filter((a) => a.prioridade === p).length,
        vencidas: abertas.filter((a) => a.prioridade === p && vencida(a)).length,
      })),
      abertas: abertas.length,
      vencidas: abertas.filter(vencida).length,
    };
  }

  return {
    kpis: {
      campo: itens.filter((i) => i.campo).length,
      parados: itens.filter((i) => i.parado).length,
      naoIniciados: itens.filter((i) => i.naoIniciado).length,
      emElaboracao: itens.filter((i) => i.emElaboracao).length,
      criticas: itens.filter((i) => i.critica).length,
    },
    faixas,
    pessoas,
    modulos,
    acoes,
  };
}

// ─── 8 · Atrasos e vencimentos ────────────────────────────────────────────────────────────────────────────────────────

export interface SecaoAtrasos {
  /** Documentos concluídos no período com prazo: % no prazo e atraso médio (só os atrasados). */
  noPrazo: { pct: number | null; comPrazo: number; total: number; atrasoMedioDias: number | null };
  meses: { chave: number; mes: string; noPrazo: number | null; atrasado: number | null }[];
  /** Itens com prazo vencido hoje (Inspeções + NCs + Ações), por módulo e por pessoa. */
  vencidosHoje: number;
  porModulo: { modulo: string; vencidos: number }[];
  porPessoa: { pessoa: string; vencidos: number }[];
  acoesVencidas: number | null;
  saude: SaudeDocumentos | null;
  radar: { vencidos: number; ate30: number; de31a60: number } | null;
}

/** Data pura "AAAA-MM-DD" (São Paulo) de um instante. */
function diaSP(iso: string): string {
  return new Date(iso).toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
}
const diasEntre = (de: string, ate: string) => Math.round((Date.parse(ate + "T00:00:00Z") - Date.parse(de + "T00:00:00Z")) / 86_400_000);

/**
 * Cada documento concluído com o mês da conclusão e o atraso em dias contra o prazo (null sem prazo). No prazo = concluído
 * até o dia do prazo (data de São Paulo). Usado no % no prazo (Atrasos) e no recorde de maior % no prazo.
 */
export function prazosDocumentos(e: Pick<EntradaE3, "ciclo" | "colaborador">) {
  return (e.ciclo ?? [])
    .filter((c) => c.status !== "DELETADA" && !!dataConclusaoDoc(c) && (!e.colaborador || mesma(admDoDoc(c), e.colaborador)))
    .map((c) => {
      const dia = diaSP(dataConclusaoDoc(c)!);
      return { mes: mesAbsDataSP(dia)!, prazo: c.prazo ?? null, atraso: c.prazo ? diasEntre(c.prazo, dia) : null };
    });
}

export function montarAtrasos(e: EntradaE3): SecaoAtrasos {
  // % no prazo: documento concluído (1ª conclusão) até o dia do prazo, só onde existe prazo.
  const docs = prazosDocumentos(e);
  const doPeriodo = docs.filter((d) => noIntervalo(d.mes, e.faixa));
  const comPrazo = doPeriodo.filter((d) => d.atraso != null);
  const atrasados = comPrazo.filter((d) => d.atraso! > 0);
  const pct = (a: number, b: number) => (b ? r1((100 * a) / b) : null);

  const meses = Array.from({ length: MESES_EVOLUCAO }, (_, i) => e.faixa.fim - (MESES_EVOLUCAO - 1) + i).map((m) => {
    const c = docs.filter((d) => d.mes === m && d.atraso != null);
    const at = c.filter((d) => d.atraso! > 0).length;
    return { chave: m, mes: rotuloMesAbs(m, true), noPrazo: pct(c.length - at, c.length), atrasado: pct(at, c.length) };
  });

  // Vencidos hoje: inspeções pela Situação por colaborador; NCs e Ações pela função do banco.
  const itens = itensAbertos(e).filter((i) => !e.colaborador || i.pessoas.some((p) => mesma(p, e.colaborador)));
  const inspVencidas = itens.filter((i) => i.vencido).length;
  const hj = e.ferramentas?.hoje.modulos ?? {};
  const porModulo = [
    ...(e.ferramentas?.ocultas?.includes("inspecoes") ? [] : [{ modulo: "Inspeções", vencidos: inspVencidas }]),
    ...(hj.nao_conformidade ? [{ modulo: "Não Conformidades", vencidos: hj.nao_conformidade.atrasados ?? 0 }] : []),
    ...(hj.acoes_5w2h ? [{ modulo: "Ações 5W2H", vencidos: hj.acoes_5w2h.atrasados ?? 0 }] : []),
  ];
  const porPessoa = situacaoPorColaborador({ inspecoes: e.painel, associados: e.associados, documentos: e.documentos, opcoes: e.opcoes, mesAtual: e.mesAtual, mesDe: mesAbsSP, hoje: e.hoje })
    .filter((l) => l.prazoVencido > 0 && (!e.colaborador || mesma(l.pessoa, e.colaborador)))
    .map((l) => ({ pessoa: l.pessoa, vencidos: l.prazoVencido }))
    .sort((a, b) => b.vencidos - a.vencidos)
    .slice(0, TOP_PESSOAS);

  const ac = acoesDaPessoa(e);
  let radar: SecaoAtrasos["radar"] = null;
  if (e.laudos) {
    const v = derivarVencimentos([...e.laudos], new Date(e.hoje + "T12:00:00"));
    radar = { vencidos: v.vencidos.length, ate30: v.vencendo.filter((x) => x.dias <= 30).length, de31a60: v.vencendo.filter((x) => x.dias > 30).length };
  }

  return {
    noPrazo: {
      pct: pct(comPrazo.length - atrasados.length, comPrazo.length),
      comPrazo: comPrazo.length,
      total: doPeriodo.length,
      atrasoMedioDias: atrasados.length ? r1(atrasados.reduce((s, d) => s + d.atraso!, 0) / atrasados.length) : null,
    },
    meses,
    vencidosHoje: porModulo.reduce((s, m) => s + m.vencidos, 0),
    porModulo,
    porPessoa,
    acoesVencidas: ac ? ac.filter((a) => noRecorte({ status: a.status, prazo: a.when_prazo }, STATUS_ACAO_5W2H, "vencidas", e.hoje)).length : null,
    saude: e.laudos ? contarSaude(e.laudos, new Date(e.hoje + "T12:00:00")) : null,
    radar,
  };
}

// ─── 9 · Evolução ─────────────────────────────────────────────────────────────────────────────────────────────────────

export interface SerieEvolucao {
  chave: string;
  titulo: string;
  unidade: string;
  /** Soma do período e da comparação, com a variação. */
  periodo: number;
  anterior: number | null;
  variacao: Variacao | null;
  pontos: { chave: number; mes: string; valor: number; media3: number | null; anoAnterior: number | null; melhor: boolean }[];
}

export interface SecaoEvolucao {
  series: SerieEvolucao[];
  temAnoAnterior: boolean;
  estimadas: number;
}

export function montarEvolucao(e: EntradaE3): SecaoEvolucao {
  const n = MESES_EVOLUCAO + 12; // 12 meses + o ano anterior inteiro (comparativo e média móvel)
  const fim = e.faixa.fim;
  const pessoa = (nome: string) => !e.colaborador || mesma(nome, e.colaborador);

  const insp = e.colaborador ? e.inspecoes.filter((i) => tecnicosCreditados(i, e.opcoes).nomes.some(pessoa)) : e.inspecoes;
  const sInsp = serieMensal([...insp], fim, n, String).map((m) => m.concluidas);
  const sDocs = concluidosPorMes(e.colaborador ? e.documentos.filter((d) => pessoa(admDoDoc(d))) : e.documentos, fim, n, mesAbsSP).map((m) => m.total);
  const sAssoc = empresasAssociadasPorMes(e.colaborador ? e.eventosAssociacao.filter((ev) => pessoa(ev.pessoa)) : e.eventosAssociacao, fim, n).map((m) => m.total);
  const hDoc = horasPorMes(e.sessoesDocumento.filter((s) => pessoa(s.nome)), fim, n, e.agora);
  const hCampo = horasPorMes(e.sessoesCampo.filter((s) => pessoa(s.nome)), fim, n, e.agora);
  const sHoras = hDoc.map((m, i) => r1((m.ms + (hCampo[i]?.ms ?? 0)) / 3_600_000));

  // O histórico do sistema: antes da 1ª inspeção concluída não há "ano anterior" (evita comparar com zeros vazios).
  const primeiro = Math.min(...e.inspecoes.map((i) => mesDeConclusao(i) ?? Infinity), ...e.documentos.map((d) => (dataConclusaoDoc(d) ? mesAbsSP(dataConclusaoDoc(d)!) : Infinity)));
  const comp = faixaComparacao(e.faixa, e.comparar);
  const somaFaixa = (s: number[], f: Faixa | null) => {
    if (!f) return null;
    let t = 0;
    for (let m = f.ini; m <= f.fim; m++) {
      const i = m - (fim - (n - 1));
      if (i >= 0 && i < s.length) t += s[i];
    }
    return r1(t);
  };

  const montar = (chave: string, titulo: string, unidade: string, s: number[]): SerieEvolucao => {
    const base = fim - (n - 1);
    const ult = s.slice(-MESES_EVOLUCAO);
    const maior = Math.max(0, ...ult);
    const periodo = somaFaixa(s, e.faixa)!;
    const anterior = somaFaixa(s, comp);
    return {
      chave,
      titulo,
      unidade,
      periodo,
      anterior,
      variacao: anterior == null ? null : variacao(periodo, anterior, true),
      pontos: ult.map((valor, k) => {
        const i = s.length - MESES_EVOLUCAO + k;
        const chaveMes = base + i;
        return {
          chave: chaveMes,
          mes: rotuloMesAbs(chaveMes, true),
          valor,
          media3: i >= 2 ? r1((s[i] + s[i - 1] + s[i - 2]) / 3) : null,
          anoAnterior: chaveMes - 12 >= primeiro ? s[i - 12] : null,
          melhor: maior > 0 && valor === maior,
        };
      }),
    };
  };

  const series = [
    montar("inspecoes", "Inspeções concluídas", "", sInsp),
    montar("documentos", "Documentos concluídos e enviados", "", sDocs),
    montar("associados", "Documentos associados", "", sAssoc),
    montar("horas", "Horas apontadas (documentos + campo)", "h", sHoras),
  ];
  return {
    series,
    temAnoAnterior: series.some((s) => s.pontos.some((p) => p.anoAnterior != null)),
    estimadas: insp.filter((i) => noIntervalo(mesDeConclusao(i), { ini: fim - (MESES_EVOLUCAO - 1), fim }) && conclusaoEhAproximada(i)).length,
  };
}
