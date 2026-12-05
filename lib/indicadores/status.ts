/**
 * Definição ÚNICA dos status por módulo (card "Indicadores", Prompt 1; docs/indicadores/AUDITORIA.md).
 *
 * A mesma constante vale no card da página de Módulos (useHomeStats), nos painéis internos de cada módulo e,
 * depois, no card Indicadores. Antes, o Início usava uma lista genérica e cada painel comparava texto na mão.
 *
 * Regras (decididas em 05/12/2026):
 *  - status vazio (null) NÃO é pendente nem concluído;
 *  - a comparação é exata (os valores gravados têm CHECK no banco, menos a AET, que só grava RASCUNHO/CONCLUIDO);
 *  - `excluido` é a exclusão lógica: some de TODAS as contagens. Módulo sem `excluido` apaga a linha de verdade
 *    (a cópia vai para registros_excluidos).
 */

export interface RegraStatus {
  /** Não terminado: entra no "em aberto / em rascunho" do card. */
  pendente: readonly string[];
  /** Terminado. */
  concluido: readonly string[];
  /** Encerrado sem conclusão (não é pendente nem concluído). */
  cancelado: readonly string[];
  /** Status da exclusão lógica, quando o módulo tem. */
  excluido?: string;
}

export const STATUS_INSPECAO = {
  pendente: ["RASCUNHO", "EM_ANDAMENTO"],
  concluido: ["CONCLUIDA"],
  cancelado: [],
  excluido: "DELETADA",
} as const satisfies RegraStatus;

export const STATUS_CONFORMIDADE = {
  pendente: ["RASCUNHO"],
  concluido: ["FINALIZADO"],
  cancelado: [],
} as const satisfies RegraStatus;

export const STATUS_NAO_CONFORMIDADE = {
  pendente: ["RASCUNHO"],
  concluido: ["FINALIZADO"],
  cancelado: [],
} as const satisfies RegraStatus;

/** Tratativa de cada NC (relatorios_nao_conformidade_itens.status_tratativa). */
export const STATUS_NC_TRATATIVA = {
  pendente: ["ABERTA", "EM_TRATAMENTO"],
  concluido: ["ENCERRADA"],
  cancelado: [],
} as const satisfies RegraStatus;

/** Apreciação NR-12: só o botão Finalizar conclui. Assinar o PDF não muda o status (decisão A). */
export const STATUS_APRECIACAO = {
  pendente: ["RASCUNHO"],
  concluido: ["FINALIZADO"],
  cancelado: [],
} as const satisfies RegraStatus;

export const STATUS_AEP = {
  pendente: ["RASCUNHO", "EM_ANDAMENTO"],
  concluido: ["CONCLUIDO"],
  cancelado: [],
} as const satisfies RegraStatus;

/** AET: a coluna não tem CHECK; EM_ANDAMENTO fica na lista por segurança (o Início antigo já contava). */
export const STATUS_AET = {
  pendente: ["RASCUNHO", "EM_ANDAMENTO"],
  concluido: ["CONCLUIDO"],
  cancelado: [],
} as const satisfies RegraStatus;

export const STATUS_DRPS = {
  pendente: ["RASCUNHO", "EM_ANDAMENTO"],
  concluido: ["CONCLUIDO", "ENVIADO_CLIENTE"],
  cancelado: [],
  excluido: "DELETADO",
} as const satisfies RegraStatus;

export const STATUS_QPS = {
  pendente: ["RASCUNHO", "EM_ANDAMENTO"],
  concluido: ["CONCLUIDO", "ENVIADO_CLIENTE"],
  cancelado: [],
  excluido: "DELETADO",
} as const satisfies RegraStatus;

export const STATUS_INVESTIGACAO = {
  pendente: ["RASCUNHO"],
  concluido: ["CONCLUIDA"],
  cancelado: [],
  excluido: "DELETADA",
} as const satisfies RegraStatus;

/** Ações 5W2H (acoes_5w2h, investigacao_acoes, apreciacao_acoes): grafia com caixa mista. */
export const STATUS_ACAO_5W2H = {
  pendente: ["Pendente", "Em Andamento"],
  concluido: ["Concluida"],
  cancelado: ["Cancelada"],
} as const satisfies RegraStatus;

export function ehPendente(regra: RegraStatus, status: string | null | undefined): boolean {
  return status != null && regra.pendente.includes(status);
}

export function ehConcluido(regra: RegraStatus, status: string | null | undefined): boolean {
  return status != null && regra.concluido.includes(status);
}

export function ehExcluido(regra: RegraStatus, status: string | null | undefined): boolean {
  return regra.excluido != null && status === regra.excluido;
}

// ── Textos do contador nos cards da página de Módulos ──────────────────────────────────────────────

export interface RotuloContador {
  /** Dica (title) do selo com o total. */
  selo: string;
  /** "N <texto>" quando há pendentes: [singular, plural]. */
  pendente: readonly [string, string];
  /** "N <texto>" quando não há pendente e há registros recentes: [singular, plural]. */
  recente: readonly [string, string];
  /** "· N <texto>" ao lado dos pendentes (só NC hoje): [singular, plural]. */
  vencido?: readonly [string, string];
}

export const ROTULO_PADRAO: RotuloContador = {
  selo: "Total de registros",
  pendente: ["pendente", "pendentes"],
  recente: ["novo (30d)", "novos (30d)"],
};

const EM_ABERTO: RotuloContador = { ...ROTULO_PADRAO, pendente: ["em aberto", "em aberto"] };
const EM_RASCUNHO: RotuloContador = { ...ROTULO_PADRAO, pendente: ["em rascunho", "em rascunho"] };

/** Por módulo do card (ModuloPermitido). Módulo fora da lista usa ROTULO_PADRAO. */
export const ROTULO_CARD: Record<string, RotuloContador> = {
  painel: { ...EM_ABERTO, selo: "Total de inspeções (sem renovação de documento)" },
  aep: EM_ABERTO,
  aet: EM_ABERTO,
  conformidade: EM_RASCUNHO,
  apreciacao_maquinas: EM_RASCUNHO,
  nao_conformidade: {
    selo: "Total de NCs (itens de não conformidade)",
    pendente: ["NC aberta", "NCs abertas"],
    recente: ["NC nova (30d)", "NCs novas (30d)"],
    vencido: ["vencida", "vencidas"],
  },
  analise_quimicos: {
    selo: "Total de análises",
    pendente: ["pendente", "pendentes"],
    recente: ["analisado (30d)", "analisados (30d)"],
  },
};

export function rotuloDoCard(modulo: string): RotuloContador {
  return ROTULO_CARD[modulo] ?? ROTULO_PADRAO;
}

export function plural(n: number, [um, varios]: readonly [string, string]): string {
  return `${n} ${n === 1 ? um : varios}`;
}
