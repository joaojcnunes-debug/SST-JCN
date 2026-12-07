/**
 * Apresentação de Indicadores › Resumo executivo (E1). Código puro.
 *
 * Regra 4 da especificação: nenhum número é recontado aqui. Cada KPI chama a MESMA função da tela de origem:
 *   - inspeções concluídas e novas × revisões → serieMensal / mesDeConclusao / tecnicosCreditados (/dashboard/inspecoes-concluidas)
 *   - documentos concluídos e enviados        → concluidosPorMes / admDoDoc (/dashboard/documentos-emitidos)
 *   - documentos associados                   → empresasAssociadasPorMes (/dashboard/por-associados)
 *   - horas em documentos e de campo          → horasPorMes (/dashboard/tempo-documentos)
 *   - pendências e prazo vencido               → situacaoPorColaborador (Situação por colaborador do /dashboard) para as
 *                                                inspeções + função indicadores_seguranca (v398) para os outros cards
 *   - documentos de todas as ferramentas       → indicadores_seguranca (v398), a mesma da tela Indicadores de Segurança
 *   - Pulso e dias sem acidente               → calcularPulso / diasSemAcidente (/inicio)
 * O que só existe "hoje" (pendências, Pulso, dias sem acidente) vem marcado como tal: não há valor de meses passados.
 */
import { ehCopiaOuRevisao, mesDeConclusao, serieMensal, tecnicosCreditados, type InspecaoContavel, type OpcoesPorTecnico } from "@/lib/dashboard/inspecoes";
import { admDoDoc, chaveNome, concluidosPorMes, type DocumentoConcluido } from "@/lib/dashboard/documentos";
import { empresasAssociadasPorMes, type EventoEmpresa } from "@/lib/dashboard/associacoes-empresas";
import { horasPorMes } from "@/lib/dashboard/tempo-documentos";
import { situacaoPorColaborador, type InspecaoColaborador } from "@/lib/dashboard/colaboradores";
import { ehRenovacao } from "@/lib/dashboard/inspecoes";
import { mesAbsSP, rotuloMesAbs } from "@/lib/dashboard/mes";
import { calcularPulso, contarAcoes, type AcaoPulso, type DocumentosValidade } from "@/lib/visao-geral/pulso";
import { diasSemAcidente } from "@/lib/visao-geral/diasSemAcidente";
import { variacao, type Variacao } from "@/lib/indicadores/variacao";
import type { SessaoDocumento } from "@/lib/inspecoes/sessoes";
import type { IndicadoresSeguranca } from "@/lib/indicadores/tipos";
import { faixaComparacao, noIntervalo, type Comparar, type Faixa } from "./periodo";
import { CHAVES_DOCUMENTO, documentosTodasFerramentas, linhasProducao, pendenciasOutrosCards, type InspecoesDashboard } from "./producao";

/** Quantos meses o mini-gráfico mostra (terminando no fim do período). */
export const MESES_SPARK = 6;

export type FormatoKpi = "int" | "horas" | "nota" | "dias";

export interface PontoSpark {
  chave: number;
  mes: string;
  valor: number;
}

export interface KpiApresentacao {
  chave: string;
  titulo: string;
  /** null = "Sem dados" (nunca 0 falso). */
  valor: number | null;
  formato: FormatoKpi;
  /** "periodo" = soma do período; "hoje" = fotografia de agora (sem variação nem mini-gráfico). */
  escopo: "periodo" | "hoje";
  anterior: number | null;
  variacao: Variacao | null;
  maiorEhMelhor: boolean;
  serie: PontoSpark[] | null;
  /** Linha de apoio ("12 novas · 3 revisões"). */
  sub?: string;
  /** Por que está "Sem dados" (tooltip). */
  semDados?: string;
  /** Nota curta (ex.: "toda a carteira, como no Início"). */
  nota?: string;
}

export interface EntradaResumo {
  faixa: Faixa;
  comparar: Comparar;
  /** Nome do colaborador ("" = todos). */
  colaborador: string;
  /** Já recortados pela unidade (como o /dashboard faz com naUnidade). */
  inspecoes: readonly InspecaoContavel[];
  opcoes: OpcoesPorTecnico;
  documentos: readonly DocumentoConcluido[];
  eventosAssociacao: readonly EventoEmpresa[];
  sessoesDocumento: readonly SessaoDocumento[];
  sessoesCampo: readonly SessaoDocumento[];
  /** A consulta do /dashboard (situação do documento, espera, prazo), recortada pela unidade. */
  painel: readonly InspecaoColaborador[];
  associados: ReadonlyMap<string, readonly string[]>;
  /** Toda a carteira, como o Início (sem recorte de unidade). null = ainda não carregou. */
  saude: DocumentosValidade | null;
  acoesPulso: readonly AcaoPulso[] | null;
  ultimoAcidente: string | null | undefined;
  /**
   * v398: a função indicadores_seguranca no período (`atual`) e no período de comparação (`comp`), com o mesmo recorte
   * de unidade e colaborador. null/ausente = ainda carregando (os KPIs que dependem dela ficam "Sem dados").
   */
  ferramentas?: { atual: IndicadoresSeguranca | null; comp: IndicadoresSeguranca | null } | null;
  mesAtual: number;
  hoje: string;
  agora: number;
}

const mesmaPessoa = (a: string, b: string) => chaveNome(a) === chaveNome(b);

/** O intervalo de meses que precisa ser calculado: comparação, período e os 6 meses do mini-gráfico. */
function janela(faixa: Faixa, comparar: Comparar): Faixa {
  const comp = faixaComparacao(faixa, comparar);
  const ini = Math.min(faixa.ini, faixa.fim - (MESES_SPARK - 1), comp?.ini ?? faixa.ini);
  return { ini, fim: faixa.fim };
}

/** Soma de uma série mensal { chave, valor } dentro da faixa. */
function somar(serie: ReadonlyMap<number, number>, f: Faixa | null): number | null {
  if (!f) return null;
  let t = 0;
  for (let m = f.ini; m <= f.fim; m++) t += serie.get(m) ?? 0;
  return t;
}

function spark(serie: ReadonlyMap<number, number>, fim: number): PontoSpark[] {
  return Array.from({ length: MESES_SPARK }, (_, i) => {
    const chave = fim - (MESES_SPARK - 1) + i;
    return { chave, mes: rotuloMesAbs(chave, true), valor: serie.get(chave) ?? 0 };
  });
}

function kpiPeriodo(
  base: Pick<KpiApresentacao, "chave" | "titulo" | "formato" | "maiorEhMelhor" | "sub" | "nota">,
  serie: ReadonlyMap<number, number>,
  faixa: Faixa,
  comparar: Comparar,
): KpiApresentacao {
  const valor = somar(serie, faixa);
  const anterior = somar(serie, faixaComparacao(faixa, comparar));
  return {
    ...base,
    escopo: "periodo",
    valor,
    anterior,
    variacao: comparar === "nenhum" ? null : variacao(valor, anterior, base.maiorEhMelhor),
    serie: spark(serie, faixa.fim),
  };
}

const paraMapa = (linhas: readonly { chave: number; total?: number; ms?: number; concluidas?: number }[], campo: "total" | "ms" | "concluidas") =>
  new Map(linhas.map((l) => [l.chave, (l[campo] as number | undefined) ?? 0]));

/** Os 10 KPIs do Resumo executivo, na ordem da especificação. */
export function montarResumo(e: EntradaResumo): KpiApresentacao[] {
  const { faixa, comparar, colaborador } = e;
  const j = janela(faixa, comparar);
  const span = j.fim - j.ini + 1;

  // ── Inspeções concluídas (régua de /dashboard/inspecoes-concluidas: mês e técnico da 1ª conclusão) ──
  const inspDaPessoa = colaborador
    ? e.inspecoes.filter((i) => tecnicosCreditados(i, e.opcoes).nomes.some((n) => mesmaPessoa(n, colaborador)))
    : e.inspecoes;
  const serieInsp = paraMapa(serieMensal([...inspDaPessoa], j.fim, span, (a) => String(a)), "concluidas");
  const noPeriodo = inspDaPessoa.filter((i) => noIntervalo(mesDeConclusao(i), faixa));
  const revisoes = noPeriodo.filter((i) => ehCopiaOuRevisao(i.tipo_criacao)).length;
  const novas = noPeriodo.length - revisoes;
  const serieNovas = new Map<number, number>();
  for (const i of inspDaPessoa) {
    const m = mesDeConclusao(i);
    if (m == null || ehCopiaOuRevisao(i.tipo_criacao)) continue;
    serieNovas.set(m, (serieNovas.get(m) ?? 0) + 1);
  }

  // ── Documentos concluídos e enviados (régua de /dashboard/documentos-emitidos) ──
  const docsDaPessoa = colaborador ? e.documentos.filter((d) => mesmaPessoa(admDoDoc(d), colaborador)) : e.documentos;
  const serieDocs = paraMapa(concluidosPorMes(docsDaPessoa, j.fim, span, mesAbsSP), "total");

  // ── Documentos associados (régua de /dashboard/por-associados) ──
  const eventos = colaborador ? e.eventosAssociacao.filter((ev) => mesmaPessoa(ev.pessoa, colaborador)) : e.eventosAssociacao;
  const serieAssoc = paraMapa(empresasAssociadasPorMes(eventos, j.fim, span), "total");

  // ── Horas (régua de /dashboard/tempo-documentos: a sessão entra no mês em que começou) ──
  const daPessoa = (s: SessaoDocumento) => !colaborador || mesmaPessoa(s.nome, colaborador);
  const horas = (ms: Map<number, number>) => new Map([...ms].map(([k, v]) => [k, Math.round((v / 3_600_000) * 10) / 10]));
  const serieHorasDoc = horas(paraMapa(horasPorMes(e.sessoesDocumento.filter(daPessoa), j.fim, span, e.agora), "ms"));
  const serieHorasCampo = horas(paraMapa(horasPorMes(e.sessoesCampo.filter(daPessoa), j.fim, span, e.agora), "ms"));

  const kpis: KpiApresentacao[] = [
    kpiPeriodo({ chave: "inspecoes", titulo: "Inspeções concluídas", formato: "int", maiorEhMelhor: true, sub: `${novas} visitas novas · ${revisoes} cópias/revisões` }, serieInsp, faixa, comparar),
    kpiPeriodo({ chave: "visitas_novas", titulo: "Visitas novas", formato: "int", maiorEhMelhor: true, sub: `${revisoes} cópias/revisões no período` }, serieNovas, faixa, comparar),
    kpiPeriodo({ chave: "documentos", titulo: "Documentos concluídos e enviados", formato: "int", maiorEhMelhor: true, nota: "Concluído no SGG = elaborado e enviado ao cliente" }, serieDocs, faixa, comparar),
    documentosTodas(e, inspecoesDashboard(e, serieInsp)),
    kpiPeriodo({ chave: "associados", titulo: "Documentos associados", formato: "int", maiorEhMelhor: true, sub: "Entrada no escritório (empresas por pessoa, no mês)" }, serieAssoc, faixa, comparar),
    kpiPeriodo({ chave: "horas_campo", titulo: "Horas de campo", formato: "horas", maiorEhMelhor: true, sub: "Apontadas na tela da inspeção" }, serieHorasCampo, faixa, comparar),
    kpiPeriodo({ chave: "horas_documentos", titulo: "Horas em documentos", formato: "horas", maiorEhMelhor: true, sub: "Iniciar/Pausar; \"Aguardando cliente\" fica fora" }, serieHorasDoc, faixa, comparar),
  ];

  // ── Pendências e prazo vencido: hoje (régua da Situação por colaborador) ──
  // v398: + os outros cards (função indicadores_seguranca, com o mesmo colaborador): todas as ferramentas.
  // 0.3.384 (v401): Inspeções escondidas em Personalizar não entram nas pendências nem no prazo vencido.
  const semInsp = !!e.ferramentas?.atual?.ocultas?.includes("inspecoes");
  const p0 = pendenciasHoje(e);
  const pend = semInsp ? { ...p0, total: 0, prazoVencido: 0 } : p0;
  const outros = pendenciasOutrosCards(e.ferramentas?.atual ?? null);
  kpis.push(
    {
      ...hoje(
        "pendencias",
        "Pendências abertas (todas as ferramentas)",
        pend.total + (outros?.pendentes ?? 0),
        false,
        [...(semInsp ? [] : [`${pl(pend.total, "inspeção", "inspeções")}`]), ...(outros?.partes ?? [])].join(" · "),
      ),
      nota: !outros ? "Carregando os outros cards…" : semInsp ? undefined : `Inspeções: ${pend.sub}`,
    },
    {
      ...hoje("prazo_vencido", "Prazo vencido", pend.prazoVencido + (outros?.atrasados ?? 0), false, "Inspeções, NCs e Ações 5W2H (só elas têm prazo)"),
      nota: pend.semPrazo,
    },
  );

  // ── Pulso e dias sem acidente: toda a carteira, como o Início ──
  const carteira = "Toda a carteira, como na tela Início";
  if (e.saude && e.acoesPulso) {
    const p = calcularPulso(e.saude, contarAcoes(e.acoesPulso, e.hoje));
    kpis.push({
      ...hoje("pulso", "Pulso de Segurança", p.nota, true, `Documentos válidos ${p.docsPct ?? "—"}% (peso 70) · ações no prazo ${p.acoesPct}% (peso 30)`),
      formato: "nota",
      nota: carteira,
      semDados: p.nota == null ? "Nenhum documento com data de validade cadastrada." : undefined,
    });
  } else kpis.push({ ...hoje("pulso", "Pulso de Segurança", null, true), formato: "nota", nota: carteira, semDados: "Carregando…" });
  const dias = diasSemAcidente(e.ultimoAcidente, e.hoje);
  kpis.push({
    ...hoje("dias_sem_acidente", "Dias sem acidente com afastamento", dias, true),
    formato: "dias",
    nota: carteira,
    semDados: dias == null ? "Nenhum acidente com afastamento registrado na Investigação de Acidente." : undefined,
  });
  return kpis;
}

const pl = (n: number, um: string, varios: string) => `${n.toLocaleString("pt-BR")} ${n === 1 ? um : varios}`;

/** v398: documentos concluídos de todas as ferramentas que produzem documento, pela data do documento. */
function documentosTodas(e: EntradaResumo, insp: InspecoesDashboard): KpiApresentacao {
  const f = e.ferramentas;
  const linhas = f?.atual ? linhasProducao(f.atual, f.comp, e.comparar, !!e.colaborador, insp) : [];
  const valor = f?.atual ? documentosTodasFerramentas(linhas, "concluidos") : null;
  const anterior = f?.atual && e.comparar !== "nenhum" && f.comp ? documentosTodasFerramentas(linhas, "anterior") : null;
  return {
    chave: "documentos_todas",
    titulo: "Documentos concluídos (todas as ferramentas)",
    valor,
    formato: "int",
    escopo: "periodo",
    anterior,
    variacao: e.comparar === "nenhum" ? null : variacao(valor, anterior, true),
    maiorEhMelhor: true,
    serie: null,
    sub: `${CHAVES_DOCUMENTO.length} ferramentas: Inspeções, RC, Apreciação, Químicos, AET, AEP, Investigação, DRPS e Questionários`,
    nota: "Pela data do documento, como nos Indicadores de Segurança",
    semDados: valor != null ? undefined : f?.atual ? "Nenhuma dessas ferramentas está liberada para você." : "Carregando…",
  };
}

/** Inspeções pela régua do /dashboard, para a linha da Produção por ferramenta bater com este Resumo. */
function inspecoesDashboard(e: EntradaResumo, serieInsp: ReadonlyMap<number, number>): InspecoesDashboard {
  const p = pendenciasHoje(e);
  return { concluidos: somar(serieInsp, e.faixa), anterior: somar(serieInsp, faixaComparacao(e.faixa, e.comparar)), pendentes: p.total, atrasados: p.prazoVencido };
}

/** O mesmo, para a página montar a tabela (sem recalcular as outras séries do Resumo). */
export function inspecoesParaProducao(e: EntradaResumo): InspecoesDashboard {
  const j = janela(e.faixa, e.comparar);
  const insp = e.colaborador
    ? e.inspecoes.filter((i) => tecnicosCreditados(i, e.opcoes).nomes.some((n) => mesmaPessoa(n, e.colaborador)))
    : e.inspecoes;
  return inspecoesDashboard(e, paraMapa(serieMensal([...insp], j.fim, j.fim - j.ini + 1, (a) => String(a)), "concluidas"));
}

function hoje(chave: string, titulo: string, valor: number | null, maiorEhMelhor: boolean, sub?: string): KpiApresentacao {
  return { chave, titulo, valor, formato: "int", escopo: "hoje", anterior: null, variacao: null, maiorEhMelhor, serie: null, sub };
}

/**
 * Pendências de HOJE, com as categorias da Situação por colaborador: campo aberto + documento não iniciado (atribuído,
 * campo concluído) + documento em elaboração. Com colaborador: a linha dele. Sem colaborador: inspeções DISTINTAS
 * (somar as linhas contaria duas vezes a visita em dupla).
 */
export function pendenciasHoje(e: Pick<EntradaResumo, "painel" | "associados" | "documentos" | "opcoes" | "mesAtual" | "hoje" | "colaborador">): {
  total: number;
  prazoVencido: number;
  sub: string;
  semPrazo: string;
} {
  const linhas = situacaoPorColaborador({
    inspecoes: e.painel,
    associados: e.associados,
    documentos: e.documentos,
    opcoes: e.opcoes,
    mesAtual: e.mesAtual,
    mesDe: mesAbsSP,
    hoje: e.hoje,
  });
  const comPrazo = e.painel.filter((i) => i.status !== "DELETADA" && !!i.prazo).length;
  const semPrazo = `${comPrazo} de ${e.painel.filter((i) => i.status !== "DELETADA").length} inspeções têm prazo cadastrado`;
  if (e.colaborador) {
    const l = linhas.find((x) => mesmaPessoa(x.pessoa, e.colaborador));
    const campo = l?.campoAbertas ?? 0;
    const naoIni = l?.docAtribuidos ?? 0;
    const elab = l?.docEmElaboracao ?? 0;
    return { total: campo + naoIni + elab, prazoVencido: l?.prazoVencido ?? 0, sub: `${campo} campo aberto · ${naoIni} doc. não iniciado · ${elab} em elaboração`, semPrazo };
  }
  let campo = 0;
  let naoIni = 0;
  let elab = 0;
  let vencido = 0;
  for (const i of e.painel) {
    if (i.status === "DELETADA") continue;
    const campoAberto = (i.status === "RASCUNHO" || i.status === "EM_ANDAMENTO") && !ehRenovacao(i.tipo_criacao);
    const docNaoIniciado = i.situacao_documento === "ATRIBUIDO" && i.status === "CONCLUIDA" && (e.associados.get(i.id_inspecao)?.length ?? 0) > 0;
    const docEmElab = i.situacao_documento === "EM_ELABORACAO";
    if (campoAberto) campo++;
    if (docNaoIniciado) naoIni++;
    if (docEmElab) elab++;
    if ((campoAberto || docNaoIniciado || docEmElab) && i.prazo && i.prazo < e.hoje) vencido++;
  }
  return { total: campo + naoIni + elab, prazoVencido: vencido, sub: `${campo} campo aberto · ${naoIni} doc. não iniciado · ${elab} em elaboração`, semPrazo };
}
