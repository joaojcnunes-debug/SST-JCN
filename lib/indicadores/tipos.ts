/**
 * Retorno da função `indicadores_seguranca` (banco v396). `null` = "sem dado" (o dado não existe nas tabelas, ou não há
 * registro para calcular uma taxa) — a tela mostra "sem dado", nunca 0.
 */

export type ModuloIndicador =
  | "inspecoes"
  | "conformidade"
  | "nao_conformidade"
  | "aep"
  | "aet"
  | "apreciacao_maquinas"
  | "investigacao_acidente"
  | "acoes_5w2h";

export interface NumerosModulo {
  total: number;
  concluidos: number;
  /** % de concluídos no período; null sem registro. */
  taxa_conclusao: number | null;
}

/** Números DO PERÍODO (pela data do documento). */
export interface BlocoPeriodo {
  modulos: Record<ModuloIndicador, NumerosModulo>;
  analise_quimicos: { analisados: number; pedem_medicao_aprox: number };
  empresas_atendidas: number;
  /** Só no período atual. */
  empresas_ativas?: number;
  empresas_sem_atividade?: number;
  acoes_5w2h: {
    criadas: number;
    concluidas: number;
    pct_no_prazo: number | null;
    dias_medio_fechamento: number | null;
  };
  top_riscos: { agente: string; qtd: number }[];
  conformidade: {
    itens: number;
    avaliados: number;
    pct_avaliados: number | null;
    /** Sempre null: o relatório não tem "não conforme" (decisão E). */
    indice_conformidade: null;
  };
  nao_conformidade: {
    ncs: number;
    tratadas: number;
    por_criticidade: Record<string, number>;
    /** Sempre null: a NC não guarda a data de encerramento. */
    dias_medio_tratativa: null;
    top_nrs: { nr: string; qtd: number }[];
  };
  ergonomia: {
    aep: number;
    setores_avaliados: number;
    aeps_com_indicacao_aet: number;
    aiha: Record<string, number>;
    aet_concluidas: number;
    aet_pendentes: number;
  };
  apreciacao: {
    laudos: number;
    maquinas: number;
    nao_conformes_por_categoria: Record<string, number>;
  };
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
  };
  epi: {
    entregas: number;
    assinadas: number;
    sem_assinatura: number;
    /** Sempre null: não há vida útil/troca cadastrada. */
    trocas_previstas_vencidas: null;
  };
  psicossocial: { empresas_drps_qps_aep_concluido: number };
}

/** Situação de HOJE (não depende do período; decisão H). */
export interface BlocoHoje {
  data: string;
  /** `atrasados` é null nos módulos sem prazo. */
  modulos: Partial<Record<ModuloIndicador, { pendentes: number; atrasados: number | null }>> | null;
  pendencias_total: number;
  atrasados_total: number;
  nc_abertas: number;
  nc_vencidas: number;
  acoes_abertas: number;
  acoes_vencidas: number;
  investigacoes_abertas: number;
  ultimo_acidente_com_afastamento: string | null;
  dias_sem_acidente_com_afastamento: number | null;
  epi: {
    ca_vencidos: number;
    ca_vence_30: number;
    ca_vence_60: number;
    ca_vence_90: number;
    abaixo_minimo: number;
  };
  psicossocial: {
    grupos: number;
    itens_enviados_pgr: number;
    fatores_mais_confirmados: { fator: string; qtd: number }[];
  };
  atencao: {
    empresas_mais_pendencias: { id_empresa: string; nome: string | null; pendencias: number; atrasados: number }[];
    empresas_mais_nc_abertas: { id_empresa: string; nome: string | null; qtd: number }[];
    nc_vencidas_mais_antigas: {
      id_item: string;
      id_relatorio: string;
      id_empresa: string;
      nome: string | null;
      descricao: string;
      criticidade: string;
      prazo: string;
      dias_vencida: number;
    }[];
    ca_vencidos: {
      id: string;
      nome: string;
      ca: string | null;
      validade: string;
      id_empresa: string;
      empresa: string | null;
    }[];
  };
}

export interface PontoSerie {
  mes: string; // "AAAA-MM"
  inspecoes: number;
  ncs: number;
  ncs_tratadas: number;
  acidentes: number;
  acidentes_com_afastamento: number;
}

export interface Periodo {
  inicio: string; // "AAAA-MM-DD"
  fim: string;
  dias: number;
}

export interface IndicadoresSeguranca {
  periodo: Periodo;
  periodo_anterior: Periodo;
  filtros: { empresa: string | null; unidade: string | null };
  atual: BlocoPeriodo;
  anterior: BlocoPeriodo;
  hoje: BlocoHoje;
  series: PontoSerie[];
  gerado_em: string;
}

export interface FiltrosIndicadores {
  inicio: string;
  fim: string;
  empresa?: string | null;
  unidade?: string | null;
}
