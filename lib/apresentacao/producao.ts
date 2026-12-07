/**
 * Apresentação de Indicadores › Produção por ferramenta (todos os cards de Segurança e Psicossocial). Código puro.
 *
 * Regra 4 da especificação: nada é recontado aqui. Os números vêm da função `indicadores_seguranca` (banco v396-v398),
 * a mesma da tela Indicadores de Segurança, chamada duas vezes: no período e no período de comparação.
 * - "Concluídos" = pela data do documento (régua dos Indicadores); pendentes e atrasados = situação de HOJE.
 * - Card sem acesso → "sem acesso" (nunca 0). Card sem responsável cadastrado, com colaborador escolhido → "sem dados
 *   por colaborador" (o banco devolve null nesses blocos).
 */
import { variacao, type Variacao } from "@/lib/indicadores/variacao";
import { temAcesso } from "@/lib/indicadores/tela";
import type { IndicadoresSeguranca, ModuloAcesso, ModuloIndicador } from "@/lib/indicadores/tipos";
import type { Comparar, Faixa } from "./periodo";

/** Primeiro e último dia ("AAAA-MM-DD") de uma faixa de meses absolutos (ano*12 + mês 0-11); o fim nunca passa de hoje. */
export function faixaParaDatas(f: Faixa, hoje: string): { inicio: string; fim: string } {
  const dia = (abs: number, d: number) => `${Math.floor(abs / 12)}-${String((abs % 12) + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  const ultimo = (abs: number) => new Date(Date.UTC(Math.floor(abs / 12), (abs % 12) + 1, 0)).getUTCDate();
  const inicio = dia(f.ini, 1);
  const fim = dia(f.fim, ultimo(f.fim));
  return { inicio, fim: fim > hoje ? hoje : fim };
}

export type GrupoFerramenta = "Segurança" | "Psicossocial";

export interface LinhaProducao {
  chave: string;
  rotulo: string;
  grupo: GrupoFerramenta;
  /** O que "concluídos" conta nesta ferramenta ("documentos", "itens tratados", "entregas"…). */
  medida: string;
  acesso: boolean;
  /** Sem dado por colaborador (a ferramenta não tem responsável cadastrado). */
  semColaborador: boolean;
  concluidos: number | null;
  anterior: number | null;
  variacao: Variacao | null;
  /** Hoje. null = a ferramenta não tem "pendente" (ou sem acesso). */
  pendentes: number | null;
  /** Hoje. null = a ferramenta não tem prazo. */
  atrasados: number | null;
  /** % de concluídos sobre os registros do período. */
  taxa: number | null;
  /** Linha de apoio ("2 sem assinatura · 1 C.A. vencido"). */
  detalhe?: string;
}

interface Def {
  chave: string;
  rotulo: string;
  grupo: GrupoFerramenta;
  modulo: ModuloAcesso;
  /** Cards que são um módulo da função (total/concluídos/pendentes). */
  mod?: ModuloIndicador;
  medida: string;
}

/** Os 12 cards, na ordem da página de Módulos. */
export const FERRAMENTAS: readonly Def[] = [
  { chave: "inspecoes", rotulo: "Inspeções", grupo: "Segurança", modulo: "painel", mod: "inspecoes", medida: "inspeções" },
  { chave: "conformidade", rotulo: "Relatório de Conformidade", grupo: "Segurança", modulo: "conformidade", mod: "conformidade", medida: "relatórios" },
  { chave: "nao_conformidade", rotulo: "Relatório de Não Conformidade", grupo: "Segurança", modulo: "nao_conformidade", mod: "nao_conformidade", medida: "itens tratados" },
  { chave: "apreciacao_maquinas", rotulo: "Apreciação de Máquinas", grupo: "Segurança", modulo: "apreciacao_maquinas", mod: "apreciacao_maquinas", medida: "laudos" },
  { chave: "analise_quimicos", rotulo: "Análise de Químicos", grupo: "Segurança", modulo: "analise_quimicos", medida: "produtos analisados" },
  { chave: "aet", rotulo: "AET", grupo: "Segurança", modulo: "aet", mod: "aet", medida: "relatórios" },
  { chave: "aep", rotulo: "AEP", grupo: "Segurança", modulo: "aep", mod: "aep", medida: "relatórios" },
  { chave: "investigacao_acidente", rotulo: "Investigação de Acidente", grupo: "Segurança", modulo: "investigacao_acidente", mod: "investigacao_acidente", medida: "investigações" },
  { chave: "epi", rotulo: "EPI", grupo: "Segurança", modulo: "epi", medida: "entregas" },
  { chave: "drps", rotulo: "DRPS", grupo: "Psicossocial", modulo: "psicossocial", mod: "drps", medida: "relatórios" },
  { chave: "qps", rotulo: "Questionários Psicossociais", grupo: "Psicossocial", modulo: "questionarios_psicossociais", mod: "qps", medida: "aplicações" },
  { chave: "sinalizacao", rotulo: "Sinalização (consolidação)", grupo: "Psicossocial", modulo: "consolidacao_psicossocial", medida: "itens enviados ao PGR" },
];

/**
 * Cards que entram em "Documentos concluídos (todas as ferramentas)": os que produzem documento. Ficam fora os itens
 * de NC tratados, as entregas de EPI e a Sinalização (não é documento do período).
 */
export const CHAVES_DOCUMENTO = ["inspecoes", "conformidade", "apreciacao_maquinas", "analise_quimicos", "aet", "aep", "investigacao_acidente", "drps", "qps"] as const;

const pl = (n: number, um: string, varios: string) => `${n.toLocaleString("pt-BR")} ${n === 1 ? um : varios}`;

/** Concluídos de um card num retorno da função (null = sem acesso ou sem dado). */
function concluidosDe(d: IndicadoresSeguranca | null, def: Def): number | null {
  if (!d || !temAcesso(d, def.modulo)) return null;
  if (def.mod) return d.atual.modulos?.[def.mod]?.concluidos ?? 0;
  if (def.chave === "analise_quimicos") return d.atual.analise_quimicos?.analisados ?? null;
  if (def.chave === "epi") return d.atual.epi?.entregas ?? null;
  return null; // Sinalização: só existe "hoje"
}

/**
 * Números de Inspeções pela régua do /dashboard (mês da 1ª conclusão; pendências da Situação por colaborador), para a
 * linha bater com o Resumo executivo. Sem eles, a linha usa a função do banco (data da inspeção).
 */
export interface InspecoesDashboard {
  concluidos: number | null;
  anterior: number | null;
  pendentes: number;
  atrasados: number;
}

export function linhasProducao(
  atual: IndicadoresSeguranca | null,
  comp: IndicadoresSeguranca | null,
  comparar: Comparar,
  colaborador: boolean,
  inspecoes?: InspecoesDashboard | null,
): LinhaProducao[] {
  // 0.3.384 (v401): as ferramentas escondidas em Personalizar não entram (nem na soma dos documentos).
  return FERRAMENTAS.filter((def) => !atual?.ocultas?.includes(def.chave)).map((def): LinhaProducao => {
    const linha = montarLinha(def, atual, comp, comparar, colaborador);
    if (def.chave !== "inspecoes" || !inspecoes || !linha.acesso) return linha;
    const anterior = comparar === "nenhum" ? null : inspecoes.anterior;
    return {
      ...linha,
      concluidos: inspecoes.concluidos,
      anterior,
      variacao: anterior == null || inspecoes.concluidos == null ? null : variacao(inspecoes.concluidos, anterior, true),
      pendentes: inspecoes.pendentes,
      atrasados: inspecoes.atrasados,
      // a % da função conta pela data da inspeção: misturar as duas réguas confundiria
      taxa: null,
      detalhe: "Régua do Dashboard: mês da 1ª conclusão",
    };
  });
}

function montarLinha(def: Def, atual: IndicadoresSeguranca | null, comp: IndicadoresSeguranca | null, comparar: Comparar, colaborador: boolean): LinhaProducao {
  const acesso = atual ? temAcesso(atual, def.modulo) : false;
  const semMod = !def.mod;
  // Químicos, EPI e Sinalização não têm responsável: com colaborador o banco devolve null.
  const semColaborador = acesso && colaborador && semMod;
  const concluidos = semColaborador ? null : concluidosDe(atual, def);
  const anterior = semColaborador || comparar === "nenhum" ? null : concluidosDe(comp, def);
  const per = def.mod && acesso ? atual?.atual.modulos?.[def.mod] : null;
  const hj = def.mod && acesso ? atual?.hoje.modulos?.[def.mod] : null;
  let detalhe: string | undefined;
  let atrasados: number | null = hj?.atrasados ?? null;
  if (acesso && !semColaborador && atual) {
    if (def.chave === "analise_quimicos" && atual.atual.analise_quimicos) detalhe = `${pl(atual.atual.analise_quimicos.pedem_medicao_aprox, "pede", "pedem")} medição`;
    if (def.chave === "epi" && atual.atual.epi) {
      detalhe = `${pl(atual.atual.epi.sem_assinatura, "entrega sem assinatura", "entregas sem assinatura")}`;
      if (atual.hoje.epi) {
        atrasados = atual.hoje.epi.ca_vencidos;
        detalhe += " · atrasado = C.A. vencido";
      }
    }
    if (def.chave === "sinalizacao" && atual.hoje.psicossocial)
      detalhe = `${pl(atual.hoje.psicossocial.grupos, "grupo", "grupos")} · ${pl(atual.hoje.psicossocial.itens_enviados_pgr, "item enviado", "itens enviados")} ao PGR (hoje)`;
    if (def.chave === "nao_conformidade" && per) detalhe = `de ${pl(per.total, "item", "itens")} no período`;
  }
  return {
    chave: def.chave,
    rotulo: def.rotulo,
    grupo: def.grupo,
    medida: def.medida,
    acesso,
    semColaborador,
    concluidos,
    anterior,
    variacao: anterior == null || concluidos == null ? null : variacao(concluidos, anterior, true),
    pendentes: def.mod && acesso ? (hj?.pendentes ?? 0) : null,
    atrasados: acesso ? atrasados : null,
    taxa: per?.taxa_conclusao ?? null,
    detalhe,
  };
}

/** Soma dos documentos concluídos (cards de CHAVES_DOCUMENTO com acesso); null se nenhum tem dado. */
export function documentosTodasFerramentas(linhas: readonly LinhaProducao[], campo: "concluidos" | "anterior"): number | null {
  const v = linhas.filter((l) => (CHAVES_DOCUMENTO as readonly string[]).includes(l.chave)).map((l) => l[campo]);
  return v.some((x) => x != null) ? v.reduce<number>((s, x) => s + (x ?? 0), 0) : null;
}

/**
 * Pendências de hoje dos cards que NÃO são Inspeções (as de Inspeções vêm da Situação por colaborador do /dashboard).
 * Inclui as Ações 5W2H. null = a função ainda não respondeu.
 */
export function pendenciasOutrosCards(d: IndicadoresSeguranca | null): { pendentes: number; atrasados: number; partes: string[] } | null {
  if (!d?.hoje.modulos) return null;
  const rot: Partial<Record<ModuloIndicador, [string, string]>> = {
    conformidade: ["RC", "RC"],
    nao_conformidade: ["NC", "NCs"],
    aep: ["AEP", "AEPs"],
    aet: ["AET", "AETs"],
    apreciacao_maquinas: ["apreciação", "apreciações"],
    investigacao_acidente: ["investigação", "investigações"],
    acoes_5w2h: ["ação 5W2H", "ações 5W2H"],
    drps: ["DRPS", "DRPS"],
    qps: ["questionário", "questionários"],
  };
  let pendentes = 0;
  let atrasados = 0;
  const partes: string[] = [];
  for (const [m, v] of Object.entries(d.hoje.modulos) as [ModuloIndicador, { pendentes: number; atrasados: number | null } | null][]) {
    if (m === "inspecoes" || !v) continue;
    pendentes += v.pendentes;
    atrasados += v.atrasados ?? 0;
    const r = rot[m];
    if (v.pendentes > 0 && r) partes.push(pl(v.pendentes, r[0], r[1]));
  }
  return { pendentes, atrasados, partes };
}
