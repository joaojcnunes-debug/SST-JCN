/**
 * Retorno da função `indicadores_seguranca` (banco v396 + v397 + v398). `null` = "sem dado" (o dado não existe nas tabelas, ou
 * não há registro para calcular uma taxa) — a tela mostra "sem dado", nunca 0.
 *
 * v397: número de módulo que a pessoa NÃO tem também vem `null`; `acesso[modulo] === false` diz que é "sem acesso".
 * v398: cards DRPS e Questionários Psicossociais (`drps`, `qps`) e filtro opcional por responsável (colaborador):
 * com ele, os blocos que não têm responsável (químicos, catálogo de EPI, psicossocial) vêm `null`.
 */

export type ModuloIndicador =
  | "inspecoes"
  | "conformidade"
  | "nao_conformidade"
  | "aep"
  | "aet"
  | "apreciacao_maquinas"
  | "investigacao_acidente"
  | "acoes_5w2h"
  | "drps"
  | "qps";

/** Módulos do sistema que entram nos indicadores (chaves de `acesso`, v397). */
export type ModuloAcesso =
  | "painel"
  | "conformidade"
  | "nao_conformidade"
  | "aep"
  | "aet"
  | "apreciacao_maquinas"
  | "analise_quimicos"
  | "investigacao_acidente"
  | "epi"
  | "psicossocial"
  | "questionarios_psicossociais"
  | "consolidacao_psicossocial";

export interface NumerosModulo {
  total: number;
  concluidos: number;
  /** % de concluídos no período; null sem registro. */
  taxa_conclusao: number | null;
}

/** Números DO PERÍODO (pela data do documento). */
export interface BlocoPeriodo {
  /** null no módulo sem acesso (v397). */
  modulos: Record<ModuloIndicador, NumerosModulo | null>;
  analise_quimicos: { analisados: number; pedem_medicao_aprox: number } | null;
  empresas_atendidas: number;
  /** Só no período atual. */
  empresas_ativas?: number;
  empresas_sem_atividade?: number;
  acoes_5w2h: {
    criadas: number;
    concluidas: number;
    pct_no_prazo: number | null;
    dias_medio_fechamento: number | null;
  } | null;
  top_riscos: { agente: string; qtd: number }[] | null;
  conformidade: {
    itens: number;
    avaliados: number;
    pct_avaliados: number | null;
    /** Sempre null: o relatório não tem "não conforme" (decisão E). */
    indice_conformidade: null;
  } | null;
  nao_conformidade: {
    ncs: number;
    tratadas: number;
    por_criticidade: Record<string, number>;
    /** Sempre null: a NC não guarda a data de encerramento. */
    dias_medio_tratativa: null;
    top_nrs: { nr: string; qtd: number }[];
  } | null;
  /** Campos da AEP null sem o módulo AEP; os da AET, sem o módulo AET (v397). */
  ergonomia: {
    aep: number | null;
    setores_avaliados: number | null;
    aeps_com_indicacao_aet: number | null;
    aiha: Record<string, number> | null;
    aet_concluidas: number | null;
    aet_pendentes: number | null;
  };
  apreciacao: {
    laudos: number;
    maquinas: number;
    nao_conformes_por_categoria: Record<string, number>;
  } | null;
  acidentes: {
    acidentes: number;
    com_afastamento: number;
    sem_afastamento: number;
    cats: number;
    dias_perdidos: number;
    /** Sempre null até existir HHT (decisão I). */
    taxa_frequencia: null;
    taxa_gravidade: null;
    causas_ishikawa: Record<string, number>;
  } | null;
  epi: {
    entregas: number;
    assinadas: number;
    sem_assinatura: number;
    /** Sempre null: não há vida útil/troca cadastrada. */
    trocas_previstas_vencidas: null;
  } | null;
  psicossocial: { empresas_drps_qps_aep_concluido: number | null };
}

/** Situação de HOJE (não depende do período; decisão H). */
export interface BlocoHoje {
  data: string;
  /** `atrasados` é null nos módulos sem prazo. O módulo inteiro é null sem acesso (v397: os 8 sempre vêm). */
  modulos: Partial<Record<ModuloIndicador, { pendentes: number; atrasados: number | null } | null>> | null;
  /** Só dos módulos que a pessoa tem (v397). */
  pendencias_total: number;
  atrasados_total: number;
  nc_abertas: number | null;
  nc_vencidas: number | null;
  acoes_abertas: number | null;
  acoes_vencidas: number | null;
  investigacoes_abertas: number | null;
  ultimo_acidente_com_afastamento: string | null;
  dias_sem_acidente_com_afastamento: number | null;
  epi: {
    ca_vencidos: number;
    ca_vence_30: number;
    ca_vence_60: number;
    ca_vence_90: number;
    abaixo_minimo: number;
  } | null;
  psicossocial: {
    grupos: number;
    itens_enviados_pgr: number;
    fatores_mais_confirmados: { fator: string; qtd: number }[];
  } | null;
  atencao: {
    empresas_mais_pendencias: { id_empresa: string; nome: string | null; pendencias: number; atrasados: number }[];
    empresas_mais_nc_abertas: { id_empresa: string; nome: string | null; qtd: number }[] | null;
    nc_vencidas_mais_antigas: {
      id_item: string;
      id_relatorio: string;
      id_empresa: string;
      nome: string | null;
      descricao: string;
      criticidade: string;
      prazo: string;
      dias_vencida: number;
    }[] | null;
    ca_vencidos: {
      id: string;
      nome: string;
      ca: string | null;
      validade: string;
      id_empresa: string;
      empresa: string | null;
    }[] | null;
  };
}

/** Cada série vem null sem o módulo dela (v397). */
export interface PontoSerie {
  mes: string; // "AAAA-MM"
  inspecoes: number | null;
  ncs: number | null;
  ncs_tratadas: number | null;
  acidentes: number | null;
  acidentes_com_afastamento: number | null;
}

export interface Periodo {
  inicio: string; // "AAAA-MM-DD"
  fim: string;
  dias: number;
}

export interface IndicadoresSeguranca {
  periodo: Periodo;
  periodo_anterior: Periodo;
  filtros: { empresa: string | null; unidade: string | null; responsavel?: string | null };
  /** v397: true = tem o módulo; false = os números dele vêm null ("sem acesso"). */
  acesso: Record<ModuloAcesso, boolean>;
  atual: BlocoPeriodo;
  anterior: BlocoPeriodo;
  hoje: BlocoHoje;
  series: PontoSerie[];
  gerado_em: string;
  /** 0.3.384 (v401): ferramentas escondidas pela configuração (preenchido na tela por `aplicarFerramentas`). */
  ocultas?: string[];
}

export interface FiltrosIndicadores {
  inicio: string;
  fim: string;
  empresa?: string | null;
  unidade?: string | null;
  /** v398: nome do colaborador (sem acento/caixa); vazio = todos. */
  responsavel?: string | null;
}
