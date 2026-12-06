/**
 * Apresentação de Indicadores › seções 10 (Melhor mês e recordes), 11 (Conquistas) e 12 (Indicadores técnicos). Código
 * puro (E4a).
 *
 * Regra 4 da especificação: as mesmas funções das telas de origem:
 *   - inspeções e documentos por mês     → serieMensal / concluidosPorMes (/dashboard)
 *   - técnico com mais visitas novas      → porTecnico (/dashboard/inspecoes-concluidas)
 *   - ADM com mais documentos             → concluidosPorAdm (/dashboard)
 *   - tempo por documento                 → casosTempoDocumento (seção Tempo; régua de mediasPorComplexidade)
 *   - % no prazo                          → prazosDocumentos (seção Atrasos)
 *   - documentos de cliente vencidos      → derivarVencimentos (Validades)
 *   - dias sem acidente com afastamento   → diasSemAcidente (/inicio)
 *   - indicadores técnicos                → indicadores_seguranca (v398), o mesmo recorte da tela Indicadores
 * Conquistas manuais e próximos passos: tabela `conquistas` (banco v399).
 * "Maior redução de pendências" precisa da foto mensal das pendências (E4b): até lá, "Sem dados".
 */
import { mesDeConclusao, porTecnico, serieMensal, tecnicosCreditados, type InspecaoContavel } from "@/lib/dashboard/inspecoes";
import { admDoDoc, chaveNome, concluidosPorAdm, concluidosPorMes, dataConclusaoDoc } from "@/lib/dashboard/documentos";
import { mesAbsSP, rotuloMesAbs } from "@/lib/dashboard/mes";
import { derivarVencimentos } from "@/lib/vencimentos/derivar";
import { diasSemAcidente } from "@/lib/visao-geral/diasSemAcidente";
import type { DocTempo } from "@/lib/dashboard/tempo-documentos";
import type { ModuloIndicador } from "@/lib/indicadores/tipos";
import { noIntervalo, type Faixa } from "./periodo";
import { MESES_EVOLUCAO, casosTempoDocumento } from "./secoes";
import { prazosDocumentos, type EntradaE3 } from "./secoesE3";

const mesma = (a: string, b: string) => chaveNome(a) === chaveNome(b);
const r1 = (n: number) => Math.round(n * 10) / 10;
const r2 = (n: number) => Math.round(n * 100) / 100;

/** Recordes olham no máximo os últimos 36 meses (o histórico de sessões carregado). */
export const MESES_RECORDE = 36;
/** Recorde de média ou de % só vale em mês com pelo menos 3 documentos (1 documento rápido não é recorde). */
export const MIN_CASOS_RECORDE = 3;
export const MARCOS_ANO = [500, 750, 1000, 1500, 2000, 3000] as const;
export const MARCOS_DIAS = [30, 60, 90, 180, 365, 730, 1095] as const;

export type TipoConquista = "CONQUISTA" | "PROXIMOS_PASSOS";

/** Uma linha da tabela `conquistas` (v399). `periodo_ref` = 1º dia do mês ("AAAA-MM-01"). */
export interface Conquista {
  id: string;
  periodo_ref: string;
  unidade_id: string | null;
  tipo: TipoConquista;
  titulo: string;
  descricao: string | null;
  criado_por: string | null;
  criado_em: string;
}

export interface EntradaE4 extends EntradaE3 {
  inspecoes: readonly (InspecaoContavel & { id_empresa?: string | null })[];
  docsTempo: readonly DocTempo[];
  ultimoAcidente: string | null | undefined;
  /** null = carregando (ou sem acesso ao módulo Indicadores). */
  conquistas: readonly Conquista[] | null;
  /** Filtro de unidade da página ("" = todas). */
  unidade: string;
}

/** Mês absoluto de "AAAA-MM-DD" (ou "AAAA-MM"). */
export const mesDoPeriodoRef = (ref: string) => Number(ref.slice(0, 4)) * 12 + Number(ref.slice(5, 7)) - 1;
/** "AAAA-MM-01" de um mês absoluto. */
export const periodoRefDoMes = (abs: number) => `${Math.floor(abs / 12)}-${String((abs % 12) + 1).padStart(2, "0")}-01`;

function inspDaPessoa(e: Pick<EntradaE4, "inspecoes" | "opcoes" | "colaborador">) {
  return e.colaborador ? e.inspecoes.filter((i) => tecnicosCreditados(i, e.opcoes).nomes.some((n) => mesma(n, e.colaborador))) : e.inspecoes;
}
function docsDaPessoa(e: Pick<EntradaE4, "documentos" | "colaborador">) {
  return e.colaborador ? e.documentos.filter((d) => mesma(admDoDoc(d), e.colaborador)) : e.documentos;
}

/** 1º mês com inspeção ou documento concluído (o começo do histórico); null sem nenhum. */
export function inicioDoHistorico(e: Pick<EntradaE4, "inspecoes" | "documentos">): number | null {
  const m = Math.min(
    ...e.inspecoes.map((i) => mesDeConclusao(i) ?? Infinity),
    ...e.documentos.map((d) => (dataConclusaoDoc(d) ? mesAbsSP(dataConclusaoDoc(d)!) : Infinity)),
  );
  return Number.isFinite(m) ? m : null;
}

// ─── 10 · Melhor mês e recordes ───────────────────────────────────────────────────────────────────────────────────────

export interface MesProducao {
  chave: number;
  mes: string;
  inspecoes: number;
  documentos: number;
  total: number;
  melhor: boolean;
}

export interface Recorde {
  chave: "inspecoes" | "documentos" | "tempo_documento" | "no_prazo";
  titulo: string;
  /** null = "Sem dados". */
  valor: number | null;
  unidade: string;
  mes: string | null;
  chaveMes: number | null;
  /** Mês com o recorde caiu dentro do período escolhido. */
  noPeriodo: boolean;
  /** Recorde novo: bateu a marca anterior (havia meses antes com dado). */
  bateuAnterior: boolean;
  /** Quantos casos o mês do recorde teve (média/%). */
  casos?: number;
  semDados: string;
}

export interface SecaoRecordes {
  meses: MesProducao[];
  melhorMes: MesProducao | null;
  melhorInspecoes: MesProducao | null;
  melhorDocumentos: MesProducao | null;
  recordes: Recorde[];
  destaques: { tecnico: { nome: string; novas: number } | null; adm: { nome: string; total: number } | null };
  /** Precisa da foto mensal das pendências (E4b). */
  reducaoPendencias: { valor: number; mes: string } | null;
}

/** O maior (ou menor) valor de uma série por mês; empate = o 1º mês que chegou lá. */
function extremo(pontos: { chave: number; valor: number; casos?: number }[], menor = false) {
  let melhor: (typeof pontos)[number] | null = null;
  for (const p of pontos) if (!melhor || (menor ? p.valor < melhor.valor : p.valor > melhor.valor)) melhor = p;
  return melhor;
}

export function montarRecordes(e: EntradaE4): SecaoRecordes {
  const insp = inspDaPessoa(e);
  const docs = docsDaPessoa(e);

  // Últimos 12 meses até o fim do período: inspeções + documentos (a "produção" do mês).
  const sI = serieMensal([...insp], e.faixa.fim, MESES_EVOLUCAO, String).map((m) => m.concluidas);
  const sD = concluidosPorMes(docs, e.faixa.fim, MESES_EVOLUCAO, mesAbsSP).map((m) => m.total);
  const base = e.faixa.fim - (MESES_EVOLUCAO - 1);
  const linhas = sI.map((v, i) => ({ chave: base + i, mes: rotuloMesAbs(base + i, true), inspecoes: v, documentos: sD[i] ?? 0, total: v + (sD[i] ?? 0), melhor: false }));
  const pega = (campo: "inspecoes" | "documentos" | "total") => {
    const m = extremo(linhas.map((l) => ({ chave: l.chave, valor: l[campo] })));
    return m && m.valor > 0 ? linhas.find((l) => l.chave === m.chave)! : null;
  };
  const melhorMes = pega("total");
  const meses = linhas.map((l) => ({ ...l, melhor: !!melhorMes && l.chave === melhorMes.chave }));

  // Recordes: de todo o histórico (máx. 36 meses) até o mês atual.
  const inicio = inicioDoHistorico(e);
  const recordes: Recorde[] = [];
  const n = inicio == null ? 0 : Math.min(MESES_RECORDE, e.mesAtual - inicio + 1);
  const ini = e.mesAtual - (n - 1);
  const montar = (chave: Recorde["chave"], titulo: string, unidade: string, semDados: string, pontos: { chave: number; valor: number; casos?: number }[], menor = false): Recorde => {
    const m = extremo(pontos, menor);
    const valido = !!m && (menor || m.valor > 0);
    const antes = valido ? pontos.filter((p) => p.chave < m!.chave) : [];
    return {
      chave,
      titulo,
      unidade,
      semDados,
      valor: valido ? m!.valor : null,
      mes: valido ? rotuloMesAbs(m!.chave, true) : null,
      chaveMes: valido ? m!.chave : null,
      noPeriodo: valido && noIntervalo(m!.chave, e.faixa),
      bateuAnterior: valido && antes.length > 0 && antes.some((p) => (menor ? true : p.valor > 0)),
      casos: m?.casos,
    };
  };
  if (n > 0) {
    const hI = serieMensal([...insp], e.mesAtual, n, String).map((m, i) => ({ chave: ini + i, valor: m.concluidas }));
    const hD = concluidosPorMes(docs, e.mesAtual, n, mesAbsSP).map((m, i) => ({ chave: ini + i, valor: m.total }));
    recordes.push(montar("inspecoes", "Mais inspeções em um mês", "", "Nenhuma inspeção concluída", hI));
    recordes.push(montar("documentos", "Mais documentos em um mês", "", "Nenhum documento concluído", hD));
  } else {
    recordes.push(montar("inspecoes", "Mais inspeções em um mês", "", "Nenhuma inspeção concluída", []));
    recordes.push(montar("documentos", "Mais documentos em um mês", "", "Nenhum documento concluído", []));
  }

  const porMes = <T,>(lista: readonly T[], mesDe: (x: T) => number) => {
    const m = new Map<number, T[]>();
    for (const x of lista) {
      const k = mesDe(x);
      if (k >= ini && k <= e.mesAtual) m.set(k, [...(m.get(k) ?? []), x]);
    }
    return m;
  };
  const tempo = [...porMes(casosTempoDocumento(e).casos, (c) => c.mes)]
    .filter(([, v]) => v.length >= MIN_CASOS_RECORDE)
    .map(([chave, v]) => ({ chave, valor: r2(v.reduce((s, c) => s + c.horas, 0) / v.length), casos: v.length }))
    .sort((a, b) => a.chave - b.chave);
  recordes.push(montar("tempo_documento", "Menor tempo médio por documento", "h", `Nenhum mês com ${MIN_CASOS_RECORDE}+ documentos com horas apontadas`, n > 0 ? tempo : [], true));
  const prazo = [...porMes(prazosDocumentos(e).filter((d) => d.atraso != null), (d) => d.mes)]
    .filter(([, v]) => v.length >= MIN_CASOS_RECORDE)
    .map(([chave, v]) => ({ chave, valor: r1((100 * v.filter((d) => d.atraso! <= 0).length) / v.length), casos: v.length }))
    .sort((a, b) => a.chave - b.chave);
  recordes.push(montar("no_prazo", "Maior % de documentos no prazo", "%", `Nenhum mês com ${MIN_CASOS_RECORDE}+ documentos com prazo`, n > 0 ? prazo : []));

  // Destaques do período.
  const noPeriodo = insp.filter((i) => noIntervalo(mesDeConclusao(i), e.faixa));
  let tecs = porTecnico([...noPeriodo], e.opcoes);
  if (e.colaborador) tecs = tecs.filter((t) => mesma(t.tecnico, e.colaborador));
  const t = [...tecs].sort((a, b) => b.novas - a.novas || a.tecnico.localeCompare(b.tecnico, "pt-BR"))[0];
  const docsPeriodo = docs.filter((d) => dataConclusaoDoc(d) && noIntervalo(mesAbsSP(dataConclusaoDoc(d)!), e.faixa));
  const a = concluidosPorAdm(docsPeriodo, null, mesAbsSP)[0];

  return {
    meses,
    melhorMes,
    melhorInspecoes: pega("inspecoes"),
    melhorDocumentos: pega("documentos"),
    recordes,
    destaques: {
      tecnico: t && t.novas > 0 ? { nome: t.tecnico, novas: t.novas } : null,
      adm: a && a.total > 0 ? { nome: a.adm, total: a.total } : null,
    },
    reducaoPendencias: null,
  };
}

// ─── 11 · Conquistas ──────────────────────────────────────────────────────────────────────────────────────────────────

export interface ConquistaAuto {
  chave: string;
  titulo: string;
  detalhe: string;
}

export interface SecaoConquistas {
  automaticas: ConquistaAuto[];
  /** Manuais do período (tipo CONQUISTA), da unidade escolhida ou de todas. null = carregando. */
  manuais: Conquista[] | null;
}

const fmt = (n: number) => n.toLocaleString("pt-BR");
const plural = (n: number, um: string, varios: string) => `${fmt(n)} ${n === 1 ? um : varios}`;

/** Conquistas manuais de um tipo, no período e na unidade (as sem unidade valem para todas). */
export function conquistasDoPeriodo(lista: readonly Conquista[] | null, tipo: TipoConquista, faixa: Faixa, unidade: string): Conquista[] | null {
  if (!lista) return null;
  return lista
    .filter((c) => c.tipo === tipo && noIntervalo(mesDoPeriodoRef(c.periodo_ref), faixa) && (!unidade || !c.unidade_id || c.unidade_id === unidade))
    .sort((a, b) => b.periodo_ref.localeCompare(a.periodo_ref) || a.criado_em.localeCompare(b.criado_em));
}

export function montarConquistas(e: EntradaE4, recordes: SecaoRecordes): SecaoConquistas {
  const out: ConquistaAuto[] = [];
  const insp = inspDaPessoa(e);
  const docs = docsDaPessoa(e);

  // Marcos do ano (ano do fim do período, até o fim do período).
  const ano = Math.floor(e.faixa.fim / 12);
  const doAno: Faixa = { ini: ano * 12, fim: e.faixa.fim };
  const nI = insp.filter((i) => noIntervalo(mesDeConclusao(i), doAno)).length;
  const nD = docs.filter((d) => dataConclusaoDoc(d) && noIntervalo(mesAbsSP(dataConclusaoDoc(d)!), doAno)).length;
  for (const [chave, qtd, nome] of [["marco_inspecoes", nI, "inspeções concluídas"], ["marco_documentos", nD, "documentos concluídos"]] as const) {
    const marco = [...MARCOS_ANO].reverse().find((m) => qtd >= m);
    if (marco) out.push({ chave, titulo: `Mais de ${fmt(marco)} ${nome} em ${ano}`, detalhe: `${fmt(qtd)} até ${rotuloMesAbs(e.faixa.fim, true)}` });
  }

  // Recorde mensal batido dentro do período.
  for (const r of recordes.recordes)
    if (r.noPeriodo && r.bateuAnterior && r.valor != null)
      out.push({
        chave: `recorde_${r.chave}`,
        titulo: `Recorde: ${r.titulo.charAt(0).toLowerCase()}${r.titulo.slice(1)}`,
        detalhe: `${fmt(r.valor)}${r.unidade ? (r.unidade === "%" ? "%" : ` ${r.unidade}`) : ""} em ${r.mes}${r.casos ? ` (${plural(r.casos, "documento", "documentos")})` : ""}`,
      });

  // 100% no prazo no período (com pelo menos 3 documentos com prazo).
  const comPrazo = prazosDocumentos(e).filter((d) => d.atraso != null && noIntervalo(d.mes, e.faixa));
  if (comPrazo.length >= MIN_CASOS_RECORDE && comPrazo.every((d) => d.atraso! <= 0))
    out.push({ chave: "prazo_100", titulo: "100% dos documentos entregues no prazo", detalhe: `${plural(comPrazo.length, "documento", "documentos")} com prazo no período` });

  // Nenhum documento de cliente vencido hoje (carteira toda, como a tela Início).
  if (!e.colaborador && e.laudos) {
    const comValidade = e.laudos.filter((l) => !!l.data_validade).length;
    const v = derivarVencimentos([...e.laudos], new Date(e.hoje + "T12:00:00"));
    if (comValidade > 0 && v.vencidos.length === 0)
      out.push({ chave: "sem_vencidos", titulo: "Nenhum documento de cliente vencido", detalhe: `${plural(comValidade, "documento", "documentos")} com validade em dia hoje` });
  }

  // Dias sem acidente com afastamento (sem acidente registrado: não inventa data de início).
  if (!e.colaborador) {
    const dias = diasSemAcidente(e.ultimoAcidente, e.hoje);
    const marco = dias == null ? undefined : [...MARCOS_DIAS].reverse().find((m) => dias >= m);
    if (dias != null && marco) out.push({ chave: "dias_sem_acidente", titulo: `Mais de ${fmt(marco)} dias sem acidente com afastamento`, detalhe: `${plural(dias, "dia", "dias")} hoje` });
  }

  // Empresas atendidas pela 1ª vez no período (1ª inspeção concluída), só se o histórico começa antes.
  const inicio = inicioDoHistorico(e);
  if (inicio != null && inicio < e.faixa.ini) {
    const primeira = new Map<string, number>();
    for (const i of e.inspecoes) {
      const m = mesDeConclusao(i);
      if (!i.id_empresa || m == null) continue;
      primeira.set(i.id_empresa, Math.min(primeira.get(i.id_empresa) ?? Infinity, m));
    }
    const minhas = new Set(insp.filter((i) => noIntervalo(mesDeConclusao(i), e.faixa)).map((i) => i.id_empresa).filter(Boolean));
    const novas = [...primeira].filter(([id, m]) => noIntervalo(m, e.faixa) && minhas.has(id)).length;
    if (novas > 0) out.push({ chave: "empresas_novas", titulo: plural(novas, "empresa nova atendida", "empresas novas atendidas"), detalhe: "1ª inspeção concluída no período" });
  }

  return { automaticas: out, manuais: conquistasDoPeriodo(e.conquistas, "CONQUISTA", e.faixa, e.unidade) };
}

// ─── 12 · Indicadores técnicos ────────────────────────────────────────────────────────────────────────────────────────

export interface Par {
  rotulo: string;
  valor: number;
}

export interface BlocoTecnico {
  chave: string;
  titulo: string;
  leitura: string;
  /** Números lado a lado (cartões). */
  numeros: Par[];
  /** Barras por categoria (da maior para a menor). */
  barras?: Par[];
}

export interface SecaoTecnicos {
  /** Documentos do período por ferramenta: concluídos × em andamento. */
  status: { ferramenta: string; concluidos: number; andamento: number }[];
  blocos: BlocoTecnico[];
  /** Com filtro de colaborador, a análise de químicos vem sem dado (não tem responsável). */
  semResponsavel: boolean;
}

const ROTULO_STATUS: [ModuloIndicador, string][] = [
  ["conformidade", "Rel. de Conformidade"],
  ["nao_conformidade", "Não Conformidades"],
  ["apreciacao_maquinas", "Apreciação de Máquinas"],
  ["aep", "AEP"],
  ["aet", "AET"],
  ["investigacao_acidente", "Investigação de Acidente"],
  ["drps", "DRPS"],
  ["qps", "Questionários Psicossociais"],
  ["acoes_5w2h", "Ações 5W2H"],
];

const barrasDe = (r: Record<string, number> | null | undefined) =>
  Object.entries(r ?? {})
    .filter(([, v]) => v > 0)
    .map(([rotulo, valor]) => ({ rotulo: rotulo || "Sem categoria", valor }))
    .sort((a, b) => b.valor - a.valor || a.rotulo.localeCompare(b.rotulo, "pt-BR"));

/** Só os indicadores que têm dado no período (nada de quadro vazio). null = carregando. */
export function montarTecnicos(e: Pick<EntradaE4, "ferramentas" | "colaborador">): SecaoTecnicos | null {
  const f = e.ferramentas;
  if (!f) return null;
  const a = f.atual;
  const blocos: BlocoTecnico[] = [];

  const status = ROTULO_STATUS.flatMap(([m, ferramenta]) => {
    const n = a.modulos[m];
    return n && n.total > 0 ? [{ ferramenta, concluidos: n.concluidos, andamento: n.total - n.concluidos }] : [];
  });

  if (a.top_riscos?.length)
    blocos.push({ chave: "riscos", titulo: "Quais agentes de risco mais aparecem?", leitura: "Agentes de risco mais citados nas inspeções do período (até 5).", numeros: [], barras: a.top_riscos.map((r) => ({ rotulo: r.agente, valor: r.qtd })) });

  const nc = a.nao_conformidade;
  if (nc && nc.ncs > 0)
    blocos.push({
      chave: "nc",
      titulo: "As não conformidades estão sendo tratadas?",
      leitura: `${plural(nc.tratadas, "tratada", "tratadas")} de ${plural(nc.ncs, "não conformidade", "não conformidades")} do período${f.hoje.nc_vencidas ? `; ${plural(f.hoje.nc_vencidas, "vencida", "vencidas")} hoje` : ""}.`,
      numeros: [
        { rotulo: "Abertas", valor: nc.ncs - nc.tratadas },
        { rotulo: "Tratadas", valor: nc.tratadas },
      ],
      barras: barrasDe(nc.por_criticidade),
    });

  const er = a.ergonomia;
  if ((er.aep ?? 0) > 0 || (er.aet_concluidas ?? 0) + (er.aet_pendentes ?? 0) > 0)
    blocos.push({
      chave: "ergonomia",
      titulo: "Quantos setores a AEP triou e quantos precisam de AET?",
      leitura: er.aep ? `${plural(er.setores_avaliados ?? 0, "setor avaliado", "setores avaliados")} em ${plural(er.aep, "AEP", "AEPs")}; ${plural(er.aeps_com_indicacao_aet ?? 0, "AEP indica", "AEPs indicam")} AET.` : "AETs do período.",
      numeros: [
        ...(er.setores_avaliados != null ? [{ rotulo: "Setores triados (AEP)", valor: er.setores_avaliados }] : []),
        ...(er.aeps_com_indicacao_aet != null ? [{ rotulo: "AEPs que indicam AET", valor: er.aeps_com_indicacao_aet }] : []),
        ...(er.aet_concluidas != null ? [{ rotulo: "AETs concluídas", valor: er.aet_concluidas }] : []),
        ...(er.aet_pendentes != null ? [{ rotulo: "AETs pendentes", valor: er.aet_pendentes }] : []),
      ],
      barras: barrasDe(er.aiha),
    });

  const ap = a.apreciacao;
  if (ap && ap.laudos > 0)
    blocos.push({
      chave: "apreciacao",
      titulo: "O que as apreciações de máquinas encontraram?",
      leitura: `${plural(ap.maquinas, "máquina apreciada", "máquinas apreciadas")} em ${plural(ap.laudos, "laudo", "laudos")}.`,
      numeros: [
        { rotulo: "Laudos", valor: ap.laudos },
        { rotulo: "Máquinas", valor: ap.maquinas },
      ],
      barras: barrasDe(ap.nao_conformes_por_categoria),
    });

  const q = a.analise_quimicos;
  if (q && q.analisados > 0)
    blocos.push({
      chave: "quimicos",
      titulo: "Quantos produtos químicos foram analisados?",
      leitura: `${plural(q.pedem_medicao_aprox, "produto pede", "produtos pedem")} medição (aproximado).`,
      numeros: [
        { rotulo: "Analisados", valor: q.analisados },
        { rotulo: "Pedem medição", valor: q.pedem_medicao_aprox },
      ],
    });

  const psico = (["drps", "qps"] as const).flatMap((m) => {
    const n = a.modulos[m];
    return n && n.total > 0 ? [{ m, n }] : [];
  });
  if (psico.length)
    blocos.push({
      chave: "psicossocial",
      titulo: "Como andam DRPS e questionários psicossociais?",
      leitura: psico.map(({ m, n }) => `${m === "drps" ? "DRPS" : "Questionários"}: ${fmt(n.concluidos)} de ${fmt(n.total)} concluídos`).join("; ") + ".",
      numeros: psico.flatMap(({ m, n }) => [
        { rotulo: `${m === "drps" ? "DRPS" : "Questionários"} concluídos`, valor: n.concluidos },
        { rotulo: `${m === "drps" ? "DRPS" : "Questionários"} em andamento`, valor: n.total - n.concluidos },
      ]),
    });

  const epi = a.epi;
  if (epi && epi.entregas > 0)
    blocos.push({
      chave: "epi",
      titulo: "As entregas de EPI estão assinadas?",
      leitura: `${plural(epi.assinadas, "assinada", "assinadas")} de ${plural(epi.entregas, "entrega", "entregas")}.`,
      numeros: [
        { rotulo: "Entregas", valor: epi.entregas },
        { rotulo: "Assinadas", valor: epi.assinadas },
        { rotulo: "Sem assinatura", valor: epi.sem_assinatura },
      ],
    });

  const inv = a.modulos.investigacao_acidente;
  const ac = a.acidentes;
  if ((inv && inv.total > 0) || (ac && ac.acidentes > 0))
    blocos.push({
      chave: "investigacoes",
      titulo: "Os acidentes estão sendo investigados?",
      leitura: inv && inv.total > 0 ? `${plural(inv.concluidos, "investigação concluída", "investigações concluídas")} de ${fmt(inv.total)}.` : "Acidentes do período.",
      numeros: [
        ...(inv ? [{ rotulo: "Investigações concluídas", valor: inv.concluidos }, { rotulo: "Em andamento", valor: inv.total - inv.concluidos }] : []),
        ...(ac ? [{ rotulo: "Com afastamento", valor: ac.com_afastamento }, { rotulo: "Sem afastamento", valor: ac.sem_afastamento }] : []),
      ],
      barras: barrasDe(ac?.causas_ishikawa),
    });

  return { status, blocos, semResponsavel: !!e.colaborador };
}
