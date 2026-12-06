/**
 * Apresentação de Indicadores › seções 13 (Evolução do Programa) e 14 (Conclusão), e a foto mensal (indicadores_snapshot,
 * banco v400). Código puro (E4b).
 *
 * Regra 4 da especificação: as mesmas funções das telas de origem:
 *   - inspeções, documentos, associados por mês → serieMensal / concluidosPorMes / empresasAssociadasPorMes (/dashboard)
 *   - horas apontadas                         → horasPorMes (/dashboard/tempo-documentos)
 *   - horas ativas, pessoas ativas, auditoria, empresas cadastradas, PDFs, ações → apresentacao_programa (v400), só contagens
 *   - Pulso e saúde para a foto               → calcularPulso / contarSaude (tela Início)
 * Linha do tempo: marcos deduzidos dos próprios dados (1º mês de cada tipo de registro) + o catálogo de Novidades.
 * A seção 13 não depende do filtro de período nem do colaborador: sempre do 1º registro até hoje (só a unidade recorta).
 */
import { conclusaoEhAproximada, mesDeConclusao, serieMensal, type InspecaoContavel, type OpcoesPorTecnico } from "@/lib/dashboard/inspecoes";
import { concluidosPorMes, dataConclusaoDoc, type DocumentoConcluido } from "@/lib/dashboard/documentos";
import { empresasAssociadasPorMes, type EventoEmpresa } from "@/lib/dashboard/associacoes-empresas";
import { horasPorMes } from "@/lib/dashboard/tempo-documentos";
import { mesAbsSP, rotuloMesAbs } from "@/lib/dashboard/mes";
import { variacao, type Variacao } from "@/lib/indicadores/variacao";
import type { DocumentosValidade } from "@/lib/visao-geral/pulso";
import type { SessaoDocumento } from "@/lib/inspecoes/sessoes";
import type { Novidade } from "@/lib/novidades/tipos";
import type { KpiApresentacao } from "./resumo";
import type { SecaoCampo, SecaoTempo } from "./secoes";
import type { SecaoAtrasos, SecaoPendencias } from "./secoesE3";
import type { SecaoRecordes } from "./secoesE4";
import { rotuloFaixa, type Faixa } from "./periodo";

const r1 = (n: number) => Math.round(n * 10) / 10;
const fmt = (n: number, casas = 0) => n.toLocaleString("pt-BR", { maximumFractionDigits: casas });
const plural = (n: number, um: string, varios: string) => `${fmt(n)} ${n === 1 ? um : varios}`;
const dias = (n: number) => `${fmt(n, 1)} ${n === 1 ? "dia" : "dias"}`;
/** Até 36 meses (o histórico de sessões carregado). */
export const MESES_PROGRAMA = 36;

// ─── Foto mensal (indicadores_snapshot, v400) ─────────────────────────────────────────────────────────────────────────

export type IndicadorSnapshot =
  | "pulso"
  | "saude_em_dia"
  | "saude_vencendo"
  | "saude_vencido"
  | "saude_sem_validade"
  | "pendencias_total"
  | "pendencias_criticas"
  | "prazo_vencido";

export interface ItemSnapshot {
  indicador: IndicadorSnapshot;
  valor: number | null;
}

/** Uma linha da tabela (mes = "AAAA-MM-01"; unidade_id "" = carteira). */
export interface LinhaSnapshot {
  mes: string;
  unidade_id: string;
  indicador: string;
  valor: number | null;
  gravado_em: string;
}

/** Pulso e saúde dos documentos: sempre a carteira toda, como no Início (Apresentação e Início gravam). */
export function itensPulsoSaude(saude: DocumentosValidade, pulso: number | null): ItemSnapshot[] {
  return [
    { indicador: "pulso", valor: pulso },
    { indicador: "saude_em_dia", valor: saude.emDia },
    { indicador: "saude_vencendo", valor: saude.vencendo },
    { indicador: "saude_vencido", valor: saude.vencido },
    { indicador: "saude_sem_validade", valor: saude.semValidade },
  ];
}

/** Pendências de hoje pela Apresentação (só sem filtro de colaborador; grava na unidade escolhida). */
export function itensPendencias(resumo: readonly KpiApresentacao[], criticas: number | null): ItemSnapshot[] | null {
  const pend = resumo.find((k) => k.chave === "pendencias")?.valor;
  const venc = resumo.find((k) => k.chave === "prazo_vencido")?.valor;
  if (pend == null || venc == null || criticas == null) return null;
  return [
    { indicador: "pendencias_total", valor: pend },
    { indicador: "pendencias_criticas", valor: criticas },
    { indicador: "prazo_vencido", valor: venc },
  ];
}

/** O mês que acabou de fechar (o único que a função do banco aceita), em "AAAA-MM-01". */
export function mesFechadoRef(mesAtual: number): string {
  const m = mesAtual - 1;
  return `${Math.floor(m / 12)}-${String((m % 12) + 1).padStart(2, "0")}-01`;
}

const mesDeRef = (ref: string) => Number(ref.slice(0, 4)) * 12 + Number(ref.slice(5, 7)) - 1;

/** Série mensal de um indicador da foto (só os meses gravados). */
export function serieSnapshot(linhas: readonly LinhaSnapshot[] | null, indicador: IndicadorSnapshot, unidade: string) {
  return (linhas ?? [])
    .filter((l) => l.indicador === indicador && l.unidade_id === unidade && l.valor != null)
    .map((l) => ({ chave: mesDeRef(l.mes), mes: rotuloMesAbs(mesDeRef(l.mes), true), valor: Number(l.valor), gravadoEm: l.gravado_em }))
    .sort((a, b) => a.chave - b.chave);
}

/** Maior queda de pendências entre dois meses seguidos da foto (para "Maior redução de pendências"). */
export function maiorReducaoPendencias(linhas: readonly LinhaSnapshot[] | null, unidade: string): { valor: number; mes: string } | null {
  const s = serieSnapshot(linhas, "pendencias_total", unidade);
  let melhor: { valor: number; mes: string } | null = null;
  for (let i = 1; i < s.length; i++) {
    if (s[i].chave !== s[i - 1].chave + 1) continue;
    const queda = s[i - 1].valor - s[i].valor;
    if (queda > 0 && (!melhor || queda > melhor.valor)) melhor = { valor: queda, mes: s[i].mes };
  }
  return melhor;
}

// ─── 13 · Evolução do Programa ────────────────────────────────────────────────────────────────────────────────────────

/** Retorno de apresentacao_programa (v400): só contagens. */
export interface ProgramaBanco {
  meses: { mes: string; horas_ativas: number; pessoas_ativas: number; eventos_pessoas: number; eventos_auto: number; empresas_novas: number; empresas_total: number }[];
  inicio: { presenca: string | null; auditoria: string | null };
  totais: { pdfs: number; acoes: number; empresas: number };
}

export interface EntradaPrograma {
  mesAtual: number;
  agora: number;
  inspecoes: readonly (InspecaoContavel & { id_empresa?: string | null })[];
  opcoes: OpcoesPorTecnico;
  documentos: readonly DocumentoConcluido[];
  eventosAssociacao: readonly EventoEmpresa[];
  sessoesDocumento: readonly SessaoDocumento[];
  sessoesCampo: readonly SessaoDocumento[];
  /** null = carregando (ou sem acesso). */
  programa: ProgramaBanco | null;
  snapshot: readonly LinhaSnapshot[] | null;
  unidade: string;
  versao: string;
  novidades: readonly Novidade[];
}

export interface MesPrograma {
  chave: number;
  mes: string;
  inspecoes: number;
  documentos: number;
  associados: number;
  horasApontadas: number;
  /** null = antes da presença existir (ou carregando). */
  horasAtivas: number | null;
  pessoasAtivas: number | null;
  eventosPessoas: number | null;
  eventosAuto: number | null;
  empresasTotal: number | null;
}

export interface MarcoPrograma {
  /** Para ordenar: "AAAA-MM-DD" (marco de mês = dia 01). */
  data: string;
  quando: string;
  titulo: string;
  evidencia: string;
}

export interface AntesAgora {
  chave: string;
  titulo: string;
  unidade: string;
  antes: { mes: string; valor: number } | null;
  agora: { mes: string; valor: number } | null;
  variacao: Variacao | null;
}

export interface SecaoPrograma {
  inicio: string | null;
  meses: MesPrograma[];
  marcos: MarcoPrograma[];
  antesAgora: AntesAgora[];
  totais: { chave: string; titulo: string; valor: number | null }[];
  pulso: { chave: number; mes: string; valor: number; gravadoEm: string }[];
  /** Presença, auditoria e empresas vêm do banco: null enquanto carrega. */
  bancoCarregado: boolean;
}

const MESES_NOMES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
const diaBR = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(2, 4)}`;
const refMes = (abs: number) => `${Math.floor(abs / 12)}-${String((abs % 12) + 1).padStart(2, "0")}-01`;

export function montarPrograma(e: EntradaPrograma): SecaoPrograma {
  const banco = e.programa;
  const mesesBanco = new Map((banco?.meses ?? []).map((m) => [mesDeRef(m.mes), m]));

  // Começo do programa: o 1º registro de qualquer tipo.
  const primeiros = {
    inspecao: Math.min(...e.inspecoes.map((i) => mesDeConclusao(i) ?? Infinity)),
    documento: Math.min(...e.documentos.map((d) => (dataConclusaoDoc(d) ? mesAbsSP(dataConclusaoDoc(d)!) : Infinity))),
    associacao: Math.min(...e.eventosAssociacao.map((ev) => ev.mes)),
    sessao: Math.min(...[...e.sessoesDocumento, ...e.sessoesCampo].map((s) => mesAbsSP(s.inicio))),
    empresa: Math.min(...(banco?.meses ?? []).filter((m) => m.empresas_novas > 0).map((m) => mesDeRef(m.mes))),
    banco: Math.min(...(banco?.meses ?? []).filter((m) => m.horas_ativas > 0 || m.eventos_pessoas + m.eventos_auto > 0).map((m) => mesDeRef(m.mes))),
  };
  const ini0 = Math.min(...Object.values(primeiros));
  const ini = Number.isFinite(ini0) ? Math.max(ini0, e.mesAtual - (MESES_PROGRAMA - 1)) : null;

  let meses: MesPrograma[] = [];
  if (ini != null) {
    const n = e.mesAtual - ini + 1;
    const sI = serieMensal([...e.inspecoes], e.mesAtual, n, String);
    const sD = concluidosPorMes(e.documentos, e.mesAtual, n, mesAbsSP);
    const sA = empresasAssociadasPorMes(e.eventosAssociacao, e.mesAtual, n);
    const hD = horasPorMes(e.sessoesDocumento, e.mesAtual, n, e.agora);
    const hC = horasPorMes(e.sessoesCampo, e.mesAtual, n, e.agora);
    meses = sI.map((m, i) => {
      const chave = ini + i;
      const b = mesesBanco.get(chave);
      return {
        chave,
        mes: rotuloMesAbs(chave, true),
        inspecoes: m.concluidas,
        documentos: sD[i]?.total ?? 0,
        associados: sA[i]?.total ?? 0,
        horasApontadas: r1(((hD[i]?.ms ?? 0) + (hC[i]?.ms ?? 0)) / 3_600_000),
        horasAtivas: banco ? (b?.horas_ativas ?? 0) : null,
        pessoasAtivas: banco ? (b?.pessoas_ativas ?? 0) : null,
        eventosPessoas: banco ? (b?.eventos_pessoas ?? 0) : null,
        eventosAuto: banco ? (b?.eventos_auto ?? 0) : null,
        empresasTotal: banco ? (b?.empresas_total ?? null) : null,
      };
    });
  }

  // ── Linha do tempo ──
  const marcos: MarcoPrograma[] = [];
  const deMes = (abs: number, titulo: string, evidencia: string) => {
    if (Number.isFinite(abs)) marcos.push({ data: refMes(abs), quando: rotuloMesAbs(abs, true), titulo, evidencia });
  };
  deMes(primeiros.empresa, "Primeira empresa cadastrada", "Data de cadastro da empresa");
  deMes(primeiros.inspecao, "Primeiras inspeções concluídas no painel", "Série de inspeções concluídas começa aqui");
  deMes(primeiros.documento, "Documentos do escritório passam a ser contados", "Série de documentos concluídos começa aqui");
  deMes(primeiros.associacao, "Associação de documentos por pessoa", "Série de documentos associados começa aqui");
  if (e.inspecoes.some(conclusaoEhAproximada))
    marcos.push({ data: "2026-08-04", quando: "04/08/26", titulo: "Data exata da conclusão da inspeção passa a ser gravada", evidencia: 'Nota "antes de 04/08/26 a data é estimada"' });
  if (banco?.inicio.auditoria) marcos.push({ data: banco.inicio.auditoria, quando: diaBR(banco.inicio.auditoria), titulo: "Auditoria completa do painel", evidencia: "1º evento da Auditoria" });
  if (banco?.inicio.presenca) marcos.push({ data: banco.inicio.presenca, quando: diaBR(banco.inicio.presenca), titulo: "Presença no painel (horas de uso)", evidencia: "1º registro da Presença" });
  deMes(primeiros.sessao, "Apontamento de horas (Iniciar/Pausar) em documentos e campo", "1ª sessão de horas apontada");
  // Novidades publicadas por mês (catálogo do sistema), com até 2 títulos de "novidade".
  const porMes = new Map<number, Novidade[]>();
  for (const nv of e.novidades) {
    const m = mesDeRef(nv.data);
    porMes.set(m, [...(porMes.get(m) ?? []), nv]);
  }
  for (const [m, lista] of porMes) {
    const destaques = lista.filter((x) => x.tipo === "novidade").slice(0, 2).map((x) => x.titulo);
    marcos.push({
      data: `${refMes(m).slice(0, 8)}32`, // depois dos marcos do mês
      quando: rotuloMesAbs(m, true),
      titulo: `${plural(lista.length, "entrega publicada", "entregas publicadas")} nas Novidades`,
      evidencia: destaques.length ? `Ex.: ${destaques.join("; ")}` : "Melhorias e correções",
    });
  }
  marcos.push({ data: `${refMes(e.mesAtual).slice(0, 8)}33`, quando: `${MESES_NOMES[e.mesAtual % 12]}/${String(Math.floor(e.mesAtual / 12)).slice(2)}`, titulo: `Versão ${e.versao} no ar`, evidencia: "Versão atual do painel" });
  marcos.sort((a, b) => a.data.localeCompare(b.data));

  // ── Antes × agora: 1º mês completo com dado × último mês completo ──
  const ultimo = e.mesAtual - 1;
  const aa = (chave: string, titulo: string, unidade: string, valorDe: (m: MesPrograma) => number | null): AntesAgora => {
    const comDado = meses.filter((m) => (valorDe(m) ?? 0) > 0);
    const primeiroCompleto = comDado.length ? comDado[0].chave + 1 : null;
    const antesM = primeiroCompleto != null && primeiroCompleto < ultimo ? meses.find((m) => m.chave === primeiroCompleto) : undefined;
    const agoraM = meses.find((m) => m.chave === ultimo);
    const antes = antesM && valorDe(antesM) != null ? { mes: antesM.mes, valor: valorDe(antesM)! } : null;
    const agora = antes && agoraM && valorDe(agoraM) != null ? { mes: agoraM.mes, valor: valorDe(agoraM)! } : null;
    return { chave, titulo, unidade, antes, agora, variacao: antes && agora ? variacao(agora.valor, antes.valor, true) : null };
  };
  const antesAgora = [
    aa("inspecoes", "Inspeções por mês", "", (m) => m.inspecoes),
    aa("documentos", "Documentos por mês", "", (m) => m.documentos),
    aa("horas_ativas", "Horas de uso do painel por mês", "h", (m) => m.horasAtivas),
    aa("pessoas_ativas", "Pessoas ativas por mês", "", (m) => m.pessoasAtivas),
    aa("horas_apontadas", "Horas apontadas por mês", "h", (m) => m.horasApontadas),
  ];

  // ── Totais desde o início ──
  const atendidas = new Set(e.inspecoes.filter((i) => mesDeConclusao(i) != null && i.id_empresa).map((i) => i.id_empresa!));
  const totais = [
    { chave: "inspecoes", titulo: "Inspeções concluídas", valor: e.inspecoes.filter((i) => mesDeConclusao(i) != null).length },
    { chave: "documentos", titulo: "Documentos concluídos", valor: e.documentos.filter((d) => !!dataConclusaoDoc(d)).length },
    { chave: "pdfs", titulo: "PDFs gerados", valor: banco ? banco.totais.pdfs : null },
    { chave: "acoes", titulo: "Ações 5W2H", valor: banco ? banco.totais.acoes : null },
    { chave: "empresas", titulo: "Empresas atendidas", valor: atendidas.size },
  ];

  return {
    inicio: ini != null ? rotuloMesAbs(ini, true) : null,
    meses,
    marcos,
    antesAgora,
    totais,
    pulso: serieSnapshot(e.snapshot, "pulso", ""),
    bancoCarregado: !!banco,
  };
}

// ─── 14 · Conclusão ───────────────────────────────────────────────────────────────────────────────────────────────────

export interface EntradaConclusao {
  faixa: Faixa;
  rotuloComparacao: string | null;
  resumo: readonly KpiApresentacao[];
  campo: SecaoCampo;
  tempo: SecaoTempo;
  pendencias: SecaoPendencias;
  atrasos: SecaoAtrasos;
  recordes: SecaoRecordes;
}

export interface PontoAtencao {
  chave: string;
  titulo: string;
  texto: string;
}

export interface SecaoConclusao {
  frases: string[];
  atencao: PontoAtencao[];
}

const kpi = (r: readonly KpiApresentacao[], chave: string) => r.find((k) => k.chave === chave);
const horas = (h: number) => (h < 1 && h > 0 ? `${Math.round(h * 60)} min` : `${fmt(h, 1)} h`);

function variacaoTexto(k: KpiApresentacao | undefined, rotuloComp: string | null) {
  const v = k?.variacao;
  if (!rotuloComp || !v || v.pct == null || !v.sentido) return "";
  const seta = v.sentido === "subiu" ? "▲" : v.sentido === "caiu" ? "▼" : "=";
  return v.sentido === "igual" ? ` (igual a ${rotuloComp})` : ` (${seta} ${fmt(Math.abs(v.pct), 1)}% vs. ${rotuloComp})`;
}

export function montarConclusao(e: EntradaConclusao): SecaoConclusao {
  const frases: string[] = [];
  const periodo = rotuloFaixa(e.faixa);
  const ins = kpi(e.resumo, "inspecoes");
  const nov = kpi(e.resumo, "visitas_novas");
  const doc = kpi(e.resumo, "documentos");
  if (ins?.valor != null) {
    let f = `Em ${periodo} a equipe concluiu ${plural(ins.valor, "inspeção", "inspeções")}${variacaoTexto(ins, e.rotuloComparacao)}`;
    if (nov?.valor != null && ins.valor > 0) f += `, sendo ${plural(nov.valor, "visita nova", "visitas novas")}`;
    if (doc?.valor != null) f += `, e o escritório concluiu e enviou ${plural(doc.valor, "documento", "documentos")}${variacaoTexto(doc, e.rotuloComparacao)}`;
    frases.push(f + ".");
  }
  const hc = kpi(e.resumo, "horas_campo")?.valor;
  const hd = kpi(e.resumo, "horas_documentos")?.valor;
  if (hc != null && hd != null && hc + hd > 0) frases.push(`Foram ${horas(hc)} de campo e ${horas(hd)} em documentos.`);
  const pend = kpi(e.resumo, "pendencias")?.valor;
  if (pend != null) frases.push(pend > 0 ? `Restam ${plural(pend, "pendência", "pendências")}, das quais ${plural(e.pendencias.kpis.criticas, "crítica/urgente", "críticas/urgentes")}.` : "Não há pendências abertas hoje.");
  const c = e.tempo.ciclo;
  if (c && c.filaDias != null && c.elaboracaoDias != null) {
    const fila = c.filaDias >= c.elaboracaoDias;
    frases.push(`O principal gargalo está ${fila ? "na espera até começar o documento" : "na elaboração do documento"}, com média de ${dias(fila ? c.filaDias : c.elaboracaoDias)}.`);
  }
  if (e.atrasos.noPrazo.pct != null) frases.push(`${fmt(e.atrasos.noPrazo.pct, 1)}% dos documentos com prazo foram entregues no prazo.`);
  if (e.recordes.melhorMes) frases.push(`O melhor mês dos últimos 12 ${e.recordes.melhorMes.chave === e.faixa.fim ? "é" : "continua sendo"} ${e.recordes.melhorMes.mes}.`);

  // 3 pontos de atenção: maior estoque parado, maior atraso, ferramenta com mais pendências.
  const atencao: PontoAtencao[] = [];
  const antigas = e.pendencias.faixas.slice(3).reduce((s, f) => s + f.total, 0);
  if (antigas > 0 || e.pendencias.kpis.parados > 0) {
    const maisAntiga = [...e.pendencias.faixas].reverse().find((f) => f.total > 0);
    atencao.push({
      chave: "parado",
      titulo: "Estoque parado",
      texto: `${plural(antigas, "item aberto", "itens abertos")} há mais de 30 dias${maisAntiga ? ` (${plural(maisAntiga.total, "item", "itens")} em "${maisAntiga.faixa}")` : ""}; ${plural(e.pendencias.kpis.parados, "inspeção parada", "inspeções paradas")} em campo.`,
    });
  }
  const pior = [...e.atrasos.porModulo].sort((a, b) => b.vencidos - a.vencidos)[0];
  if (pior && pior.vencidos > 0)
    atencao.push({
      chave: "atraso",
      titulo: "Maior atraso",
      texto: `${pior.modulo}: ${plural(pior.vencidos, "item com prazo vencido", "itens com prazo vencido")} hoje${e.atrasos.noPrazo.atrasoMedioDias != null ? `; documentos atrasados levaram em média ${dias(e.atrasos.noPrazo.atrasoMedioDias)} além do prazo` : ""}.`,
    });
  const mod = [...(e.pendencias.modulos ?? [])].filter((m) => (m.pendentes ?? 0) > 0).sort((a, b) => (b.pendentes ?? 0) - (a.pendentes ?? 0))[0];
  if (mod) atencao.push({ chave: "modulo", titulo: "Ferramenta com mais pendências", texto: `${mod.rotulo}: ${plural(mod.pendentes!, "pendente", "pendentes")} hoje.` });

  return { frases, atencao };
}
