/**
 * Apresentação de Indicadores › seções 4 (Campo), 5 (Escritório) e 6 (Tempo). Código puro (E2).
 *
 * Regra 4 da especificação: cada número chama a MESMA função da tela de origem do /dashboard:
 *   - técnicos, novas × revisões, 12 meses     → porTecnico / tecnicosCreditados / serieMensal (/dashboard/inspecoes-concluidas)
 *   - horas de campo, deslocamento, sessões    → campoPorPessoa (Tempo de campo por técnico)
 *   - reabertas                                → RPC dashboard_reaberturas('inspecao') (aviso "X inspeções foram reabertas")
 *   - associados × concluídos, por ADM         → empresasAssociadasPorMes / concluidosPorMes / concluidosPorAdm
 *   - documentos por situação                  → porSituacao (rosca do /dashboard)
 *   - horas por mês, média por complexidade    → horasPorMes / mediasPorComplexidade (/dashboard/tempo-documentos)
 *   - aguardando cliente                       → resumirSessoes (aguardandoClienteMs)
 * Novo (puro, dos mesmos dados): mediana, horas por inspeção e o ciclo do documento em etapas.
 * Sessões contam no mês em que começaram (régua de horasPorMes).
 */
import { mesDeConclusao, porTecnico, serieMensal, tecnicosCreditados, conclusaoEhAproximada, type InspecaoContavel, type OpcoesPorTecnico } from "@/lib/dashboard/inspecoes";
import {
  admDoDoc,
  chaveNome,
  concluidosPorAdm,
  concluidosPorMes,
  dataConclusaoDoc,
  porSituacao,
  type AssociacaoDoc,
  type DocumentoConcluido,
  type DocumentoContavel,
} from "@/lib/dashboard/documentos";
import { empresasAssociadasPorMes, type EventoEmpresa } from "@/lib/dashboard/associacoes-empresas";
import { agruparPorDoc, horasPorMes, mediasPorComplexidade, type DocTempo } from "@/lib/dashboard/tempo-documentos";
import { campoPorPessoa } from "@/lib/inspecoes/campo";
import { duracao, resumirSessoes, type SessaoDocumento } from "@/lib/inspecoes/sessoes";
import { mesAbsSP, rotuloMesAbs } from "@/lib/dashboard/mes";
import { noIntervalo, type Faixa } from "./periodo";

/** Meses dos gráficos de evolução (terminando no fim do período). */
export const MESES_EVOLUCAO = 12;

const H = 3_600_000;
const DIA = 86_400_000;
const mesma = (a: string, b: string) => chaveNome(a) === chaveNome(b);
const r1 = (n: number) => Math.round(n * 10) / 10;
const r2 = (n: number) => Math.round(n * 100) / 100;

export function mediana(v: readonly number[]): number | null {
  if (!v.length) return null;
  const o = [...v].sort((a, b) => a - b);
  const m = Math.floor(o.length / 2);
  return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2;
}
const media = (v: readonly number[]) => (v.length ? v.reduce((s, x) => s + x, 0) / v.length : null);

function mesesAte(fim: number) {
  return Array.from({ length: MESES_EVOLUCAO }, (_, i) => fim - (MESES_EVOLUCAO - 1) + i);
}

// ─── Entrada ──────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Uma reabertura (RPC dashboard_reaberturas). */
export interface ReaberturaInsp {
  id_inspecao: string;
  reaberta_em: string;
  reconcluida_em: string | null;
}

/** Uma inspeção com documento concluído, para o ciclo (consulta só de leitura em `inspecoes`). */
export interface LinhaCiclo extends DocumentoConcluido {
  id_inspecao: string;
  id_empresa: string | null;
  primeira_conclusao_em: string | null;
  /** v309: quando a elaboração começou de verdade (botão ou 1ª edição). Antes disso: nulo. */
  elaboracao_iniciada_em: string | null;
  /** E3: prazo do documento (manual e opcional), para o % no prazo. */
  prazo?: string | null;
}

export interface EntradaSecoes {
  faixa: Faixa;
  colaborador: string;
  agora: number;
  /** Já recortados pela unidade. */
  inspecoes: readonly InspecaoContavel[];
  opcoes: OpcoesPorTecnico;
  documentos: readonly DocumentoConcluido[];
  eventosAssociacao: readonly EventoEmpresa[];
  sessoesDocumento: readonly SessaoDocumento[];
  sessoesCampo: readonly SessaoDocumento[];
  docsTempo: readonly DocTempo[];
  /** Situação de hoje (rosca): a consulta do /dashboard e as associações. */
  painel: readonly (Pick<DocumentoContavel, "id_inspecao" | "status"> & { elaboracao_responsavel?: string | null; elaboracao_status?: string | null })[];
  associacoesDoc: readonly AssociacaoDoc[];
  /** null = ainda carregando. */
  reaberturas: readonly ReaberturaInsp[] | null;
  ciclo: readonly LinhaCiclo[] | null;
}

// ─── 4 · Campo ────────────────────────────────────────────────────────────────────────────────────────────────────────

export interface LinhaTecnico {
  tecnico: string;
  inspecoes: number;
  novas: number;
  revisoes: number;
  /** null = sem sessão de campo apontada no período. */
  horasCampo: number | null;
  horasPorInspecao: number | null;
  deslocamento: number | null;
  sessoes: number | null;
}

export interface PontoMes {
  chave: number;
  mes: string;
  valor: number;
}

export interface SecaoCampo {
  tecnicos: LinhaTecnico[];
  meses: (PontoMes & { melhor: boolean })[];
  melhorMes: PontoMes | null;
  reabertas: { total: number; reconcluidas: number } | null;
  estimadas: number;
}

function inspDaPessoa(e: Pick<EntradaSecoes, "inspecoes" | "opcoes" | "colaborador">) {
  return e.colaborador ? e.inspecoes.filter((i) => tecnicosCreditados(i, e.opcoes).nomes.some((n) => mesma(n, e.colaborador))) : e.inspecoes;
}

const sessoesNoPeriodo = (ss: readonly SessaoDocumento[], f: Faixa, colaborador: string) =>
  ss.filter((s) => noIntervalo(mesAbsSP(s.inicio), f) && (!colaborador || mesma(s.nome, colaborador)));

export function montarCampo(e: EntradaSecoes): SecaoCampo {
  const minhas = inspDaPessoa(e);
  const noPeriodo = minhas.filter((i) => noIntervalo(mesDeConclusao(i), e.faixa));

  let por = porTecnico([...noPeriodo], e.opcoes);
  if (e.colaborador) por = por.filter((t) => mesma(t.tecnico, e.colaborador));
  const campo = campoPorPessoa(sessoesNoPeriodo(e.sessoesCampo, e.faixa, e.colaborador), e.agora, 0);

  const linhas = new Map<string, LinhaTecnico>();
  for (const t of por) linhas.set(chaveNome(t.tecnico), { tecnico: t.tecnico, inspecoes: t.total, novas: t.novas, revisoes: t.copias, horasCampo: null, horasPorInspecao: null, deslocamento: null, sessoes: null });
  for (const c of campo) {
    const k = chaveNome(c.nome);
    const l = linhas.get(k) ?? { tecnico: c.nome, inspecoes: 0, novas: 0, revisoes: 0, horasCampo: null, horasPorInspecao: null, deslocamento: null, sessoes: null };
    l.horasCampo = r1(c.trabalhadoMs / H);
    l.horasPorInspecao = c.inspecoes ? r1(c.trabalhadoMs / H / c.inspecoes) : null;
    l.deslocamento = r1(c.deslocamentoMs / H);
    l.sessoes = c.sessoes;
    linhas.set(k, l);
  }
  const tecnicos = [...linhas.values()].sort((a, b) => b.inspecoes - a.inspecoes || (b.horasCampo ?? 0) - (a.horasCampo ?? 0) || a.tecnico.localeCompare(b.tecnico, "pt-BR"));

  const serie = serieMensal([...minhas], e.faixa.fim, MESES_EVOLUCAO, (a) => rotuloMesAbs(a, true));
  const maior = Math.max(0, ...serie.map((m) => m.concluidas));
  const meses = serie.map((m) => ({ chave: m.chave, mes: m.mes, valor: m.concluidas, melhor: maior > 0 && m.concluidas === maior }));
  const melhor = maior > 0 ? [...meses].reverse().find((m) => m.melhor)! : null;

  let reabertas: SecaoCampo["reabertas"] = null;
  if (e.reaberturas) {
    const ids = new Set(minhas.map((i) => i.id_inspecao));
    const doPeriodo = e.reaberturas.filter((r) => ids.has(r.id_inspecao) && noIntervalo(mesAbsSP(r.reaberta_em), e.faixa));
    reabertas = { total: doPeriodo.length, reconcluidas: doPeriodo.filter((r) => !!r.reconcluida_em).length };
  }

  return {
    tecnicos,
    meses,
    melhorMes: melhor ? { chave: melhor.chave, mes: melhor.mes, valor: melhor.valor } : null,
    reabertas,
    estimadas: noPeriodo.filter((i) => conclusaoEhAproximada(i)).length,
  };
}

// ─── 5 · Escritório ───────────────────────────────────────────────────────────────────────────────────────────────────

export interface SecaoEscritorio {
  meses: { chave: number; mes: string; associados: number; concluidos: number }[];
  /** Entraram (associados) e saíram (concluídos) no período; saldo > 0 = o estoque cresceu. */
  entradas: number;
  saidas: number;
  porAdm: { adm: string; total: number }[];
  /** De hoje, da equipe toda (a contagem não tem versão por pessoa). */
  situacao: { nome: string; valor: number }[];
}

export function montarEscritorio(e: EntradaSecoes): SecaoEscritorio {
  const docs = e.colaborador ? e.documentos.filter((d) => mesma(admDoDoc(d), e.colaborador)) : e.documentos;
  const eventos = e.colaborador ? e.eventosAssociacao.filter((ev) => mesma(ev.pessoa, e.colaborador)) : e.eventosAssociacao;
  const n = Math.max(MESES_EVOLUCAO, e.faixa.fim - e.faixa.ini + 1);
  const assoc = empresasAssociadasPorMes(eventos, e.faixa.fim, n);
  const concl = concluidosPorMes(docs, e.faixa.fim, n, mesAbsSP);
  const soma = (l: { chave: number; total: number }[]) => l.filter((m) => noIntervalo(m.chave, e.faixa)).reduce((s, m) => s + m.total, 0);
  const ult = (l: { chave: number; total: number }[]) => l.slice(-MESES_EVOLUCAO);
  const a12 = ult(assoc);
  const c12 = ult(concl);

  const ids = new Set(e.painel.map((d) => d.id_inspecao));
  const docsHoje: DocumentoContavel[] = e.painel.map((d) => ({ id_inspecao: d.id_inspecao, status: d.status, elaboracao_responsavel: d.elaboracao_responsavel ?? null, elaboracao_status: d.elaboracao_status ?? null }));
  const s = porSituacao(e.associacoesDoc.filter((a) => ids.has(a.id_inspecao)), docsHoje);

  return {
    meses: a12.map((m, i) => ({ chave: m.chave, mes: rotuloMesAbs(m.chave, true), associados: m.total, concluidos: c12[i]?.total ?? 0 })),
    entradas: soma(assoc),
    saidas: soma(concl),
    porAdm: concluidosPorAdm(
      docs.filter((d) => {
        const dt = dataConclusaoDoc(d);
        return !!dt && noIntervalo(mesAbsSP(dt), e.faixa);
      }),
      null,
      mesAbsSP,
    ),
    // Ordem fixa, a mesma da rosca do /dashboard (o caminho do documento).
    situacao: [
      { nome: "Aguardando campo", valor: s.aguardandoCampo },
      { nome: "Pendentes", valor: s.pendentes },
      { nome: "Atribuídos", valor: s.atribuidos },
      { nome: "Em elaboração", valor: s.assumidos },
      { nome: "Concluídos", valor: s.concluidos },
    ],
  };
}

// ─── 6 · Tempo ────────────────────────────────────────────────────────────────────────────────────────────────────────

export interface MedidaHoras {
  /** Em horas; null sem nenhum caso no período. */
  media: number | null;
  mediana: number | null;
  casos: number;
  /** Média de cada mês (12 meses), null no mês sem caso. */
  serie: { chave: number; mes: string; valor: number | null }[];
}

export interface SecaoTempo {
  meses: { chave: number; mes: string; documentos: number; campo: number }[];
  complexidade: { complexidade: string; documentos: number; horas: number; aguardandoDias: number; calendarioDias: number }[];
  porDocumento: MedidaHoras;
  porInspecao: MedidaHoras;
  ciclo: {
    /** Média em dias de cada etapa, nos documentos que têm o início da elaboração. */
    filaDias: number | null;
    elaboracaoDias: number | null;
    /** Média do total (campo concluído → documento concluído), em todos. */
    totalDias: number | null;
    comInicio: number;
    total: number;
    meses: { chave: number; mes: string; fila: number | null; elaboracao: number | null }[];
  } | null;
  aguardando: { documentos: number; comEspera: number; totalDias: number; mediaDias: number | null };
}

function medida(casos: { mes: number; horas: number }[], f: Faixa): MedidaHoras {
  const doPeriodo = casos.filter((c) => noIntervalo(c.mes, f)).map((c) => c.horas);
  return {
    media: doPeriodo.length ? r2(media(doPeriodo)!) : null,
    mediana: doPeriodo.length ? r2(mediana(doPeriodo)!) : null,
    casos: doPeriodo.length,
    serie: mesesAte(f.fim).map((m) => {
      const v = casos.filter((c) => c.mes === m).map((c) => c.horas);
      return { chave: m, mes: rotuloMesAbs(m, true), valor: v.length ? r1(media(v)!) : null };
    }),
  };
}

/**
 * Horas trabalhadas por documento entregue (mês de elaboracao_concluida_em, régua de mediasPorComplexidade), só os que
 * têm sessão apontada. Usado no Tempo (média/mediana) e nos Recordes (menor tempo médio por documento).
 */
export function casosTempoDocumento(e: Pick<EntradaSecoes, "sessoesDocumento" | "docsTempo" | "colaborador" | "agora">) {
  const sDoc = e.sessoesDocumento.filter((s) => !e.colaborador || mesma(s.nome, e.colaborador));
  const porDoc = agruparPorDoc(sDoc);
  const entregues = e.docsTempo.filter((d) => d.elaboracao_status === "CONCLUIDO" && !!d.elaboracao_concluida_em && porDoc.has(d.id_inspecao));
  const casos = entregues.map((d) => {
    const ate = new Date(d.elaboracao_concluida_em!).getTime();
    const r = resumirSessoes(porDoc.get(d.id_inspecao)!, e.agora, ate);
    return { mes: mesAbsSP(d.elaboracao_concluida_em!), horas: r.trabalhadoMs / H, espera: r.aguardandoClienteMs };
  });
  return { sDoc, porDoc, entregues, casos };
}

export function montarTempo(e: EntradaSecoes): SecaoTempo {
  const daPessoa = (s: SessaoDocumento) => !e.colaborador || mesma(s.nome, e.colaborador);
  const { sDoc, porDoc, entregues, casos: casosDoc } = casosTempoDocumento(e);
  const sCampo = e.sessoesCampo.filter(daPessoa);
  const hDoc = horasPorMes(sDoc, e.faixa.fim, MESES_EVOLUCAO, e.agora);
  const hCampo = horasPorMes(sCampo, e.faixa.fim, MESES_EVOLUCAO, e.agora);

  // Documentos entregues: mês de elaboracao_concluida_em (régua de mediasPorComplexidade).
  const entreguesPeriodo = entregues.filter((d) => noIntervalo(mesAbsSP(d.elaboracao_concluida_em!), e.faixa));
  const complexidade = mediasPorComplexidade(entreguesPeriodo, porDoc, e.agora)
    .map((m) => ({
      complexidade: m.complexidade ?? "Sem complexidade",
      documentos: m.documentos,
      horas: r2(m.trabalhadoMs / H),
      aguardandoDias: r1(m.aguardandoClienteMs / DIA),
      calendarioDias: r1(m.calendarioMs / DIA),
    }))
    .sort((a, b) => b.documentos - a.documentos);

  // Horas de campo por inspeção concluída (mês da 1ª conclusão), só as que têm sessão de campo.
  const campoPorInsp = new Map<string, number>();
  for (const s of sCampo) campoPorInsp.set(s.id_inspecao, (campoPorInsp.get(s.id_inspecao) ?? 0) + duracao(s, e.agora));
  const casosInsp: { mes: number; horas: number }[] = [];
  for (const i of inspDaPessoa(e)) {
    const m = mesDeConclusao(i);
    const ms = i.id_inspecao ? campoPorInsp.get(i.id_inspecao) : undefined;
    if (m != null && ms != null) casosInsp.push({ mes: m, horas: ms / H });
  }

  // Ciclo: campo concluído → início da elaboração (fila) → documento concluído (elaboração). Dias corridos.
  let ciclo: SecaoTempo["ciclo"] = null;
  if (e.ciclo) {
    const linhas = (e.colaborador ? e.ciclo.filter((c) => mesma(admDoDoc(c), e.colaborador)) : e.ciclo).flatMap((c) => {
      const fimDoc = dataConclusaoDoc(c);
      if (c.status === "DELETADA" || !fimDoc || !c.primeira_conclusao_em) return [];
      const campo = Date.parse(c.primeira_conclusao_em);
      const fim = Date.parse(fimDoc);
      const ini = c.elaboracao_iniciada_em ? Date.parse(c.elaboracao_iniciada_em) : null;
      const comInicio = ini != null && ini >= campo && ini <= fim;
      return [{
        mes: mesAbsSP(fimDoc),
        total: Math.max(0, fim - campo) / DIA,
        fila: comInicio ? (ini! - campo) / DIA : null,
        elab: comInicio ? (fim - ini!) / DIA : null,
      }];
    });
    const doPeriodo = linhas.filter((l) => noIntervalo(l.mes, e.faixa));
    const comIni = doPeriodo.filter((l) => l.fila != null);
    const m = (v: number[]) => (v.length ? r1(media(v)!) : null);
    ciclo = {
      filaDias: m(comIni.map((l) => l.fila!)),
      elaboracaoDias: m(comIni.map((l) => l.elab!)),
      totalDias: m(doPeriodo.map((l) => l.total)),
      comInicio: comIni.length,
      total: doPeriodo.length,
      meses: mesesAte(e.faixa.fim).map((k) => {
        const v = linhas.filter((l) => l.mes === k && l.fila != null);
        return { chave: k, mes: rotuloMesAbs(k, true), fila: m(v.map((l) => l.fila!)), elaboracao: m(v.map((l) => l.elab!)) };
      }),
    };
  }

  const esperas = casosDoc.filter((c) => noIntervalo(c.mes, e.faixa));
  const comEspera = esperas.filter((c) => c.espera > 0);
  const totalEspera = esperas.reduce((s, c) => s + c.espera, 0);

  return {
    meses: hDoc.map((m, i) => ({ chave: m.chave, mes: rotuloMesAbs(m.chave, true), documentos: r1(m.ms / H), campo: r1((hCampo[i]?.ms ?? 0) / H) })),
    complexidade,
    porDocumento: medida(casosDoc, e.faixa),
    porInspecao: medida(casosInsp, e.faixa),
    ciclo,
    aguardando: {
      documentos: esperas.length,
      comEspera: comEspera.length,
      totalDias: r1(totalEspera / DIA),
      mediaDias: comEspera.length ? r1(totalEspera / DIA / comEspera.length) : null,
    },
  };
}

