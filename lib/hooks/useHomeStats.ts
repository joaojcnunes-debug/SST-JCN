"use client";

import { useQuery } from "@tanstack/react-query";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { useUnidadeAtiva, useUserStore } from "@/lib/store";
import { useEmpresas } from "@/lib/hooks/useEmpresas";
import type {
  Inspecao,
  RelatorioConformidade,
  RelatorioNaoConformidade,
  AnaliseQuimico,
  ApreciacaoMaquina,
  ModuloPermitido,
} from "@/lib/supabase/types";
import type { DrpsRelatorio } from "@/lib/drps/types";
import { ehSemNR } from "@/lib/conformidade/checklists";
import { FILTRO_VISIVEL_NO_MODULO } from "@/lib/hooks/useAep";
import { RENOVACAO } from "@/lib/dashboard/inspecoes";
import { hojeSP } from "@/lib/inspecoes/prioridade";
import { inicioJanelaSP } from "@/lib/indicadores/datas";
import { idsDoEscopo } from "@/lib/indicadores/escopo";
import {
  STATUS_AEP,
  STATUS_AET,
  STATUS_APRECIACAO,
  STATUS_CONFORMIDADE,
  STATUS_DRPS,
  STATUS_INSPECAO,
  STATUS_NC_TRATATIVA,
  STATUS_QPS,
  type RegraStatus,
} from "@/lib/indicadores/status";

// ===================================================
// Tipos
// ===================================================

export interface ModuloStats {
  total: number;
  /** Não terminado (regra do módulo em lib/indicadores/status.ts). */
  pendente: number;
  /** Criado nos últimos 30 dias (meia-noite de São Paulo). */
  recente: number;
  /** Pendentes com prazo vencido (só NC hoje). */
  vencido?: number;
}

export interface AtividadeItem {
  modulo: ModuloPermitido;
  titulo: string;
  href: string;
  status?: string;
  data: string; // ISO
  /** Texto auxiliar (ex: nome da empresa, NR, etc.) */
  contexto?: string;
  /** Empresa do registro (id) — usado para enriquecer com nome/técnico vinculado. */
  id_empresa?: string | null;
  /** Responsável gravado no registro (quem está trabalhando no documento). */
  responsavel?: string | null;
  /** Nome da empresa (preenchido pelo consumidor via id_empresa). */
  empresaNome?: string | null;
  /** Técnico(s) vinculado(s) à empresa (empresas_vinculadas) — preenchido pelo consumidor. */
  tecnicoVinculado?: string | null;
}

export interface HomeStatsData {
  painel?: ModuloStats;
  psicossocial?: ModuloStats;
  conformidade?: ModuloStats;
  nao_conformidade?: ModuloStats;
  analise_quimicos?: ModuloStats;
  apreciacao_maquinas?: ModuloStats;
  aet?: ModuloStats;
  aep?: ModuloStats;
  questionarios_psicossociais?: ModuloStats;
  atividadeRecente: AtividadeItem[];
  isLoading: boolean;
}

// ===================================================
// Helpers
// ===================================================

const DIAS_RECENTE = 30;
/** Linhas por módulo só para a "Atividade recente" (top 8 do agregado). Os NÚMEROS vêm das contagens. */
const LINHAS_ATIVIDADE = 20;

function dataRow(r: { updated_at?: string | null; created_at?: string | null }): string {
  return r.updated_at || r.created_at || new Date().toISOString();
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Consulta = any;

interface CfgContagem {
  tabela: string;
  /** Colunas do select (head: true não traz linhas; serve para o embed do filtro de empresa). */
  select?: string;
  /** Regra de pendente. Sem regra (Químicos, que não tem status): pendente = 0. */
  regra?: RegraStatus;
  campoStatus?: string;
  campoCriacao?: string;
  campoEmpresa?: string;
  /** Filtros fixos do módulo (exclusão lógica, visibilidade, renovação). */
  base?: (q: Consulta) => Consulta;
  /** Análises sem empresa ("gerais") também contam para o Técnico (Químicos), quando não há unidade ativa. */
  incluiSemEmpresa?: boolean;
  /** Campo de prazo: conta os pendentes vencidos (antes de hoje em SP). */
  campoPrazo?: string;
}

/**
 * Conta total, pendentes, recentes (e vencidos) NO BANCO (`count: 'exact', head: true`).
 * Antes o Início trazia até 200 linhas e usava o tamanho da lista como total (AUDITORIA.md, item a).
 */
async function contarModulo(
  cfg: CfgContagem,
  vinculadas: readonly string[] | null,
  daUnidade: readonly string[] | null,
): Promise<ModuloStats> {
  const ids = idsDoEscopo(vinculadas, daUnidade);
  if (ids && ids.length === 0) return { total: 0, pendente: 0, recente: 0, vencido: cfg.campoPrazo ? 0 : undefined };

  const supabase = createSupabaseBrowserClient() as Consulta;
  const campoEmpresa = cfg.campoEmpresa ?? "id_empresa";
  const campoStatus = cfg.campoStatus ?? "status";

  const nova = (): Consulta => {
    let q = supabase.from(cfg.tabela).select(cfg.select ?? campoEmpresa, { count: "exact", head: true });
    if (cfg.base) q = cfg.base(q);
    if (cfg.incluiSemEmpresa && !daUnidade && vinculadas) {
      q = q.or(`${campoEmpresa}.in.(${vinculadas.join(",")}),${campoEmpresa}.is.null`);
    } else if (ids) {
      q = q.in(campoEmpresa, ids);
    }
    return q;
  };
  const contar = async (q: Consulta): Promise<number> => {
    const { count, error } = await q;
    if (error) throw error;
    return count ?? 0;
  };

  const desde = inicioJanelaSP(DIAS_RECENTE);
  const [total, pendente, recente, vencido] = await Promise.all([
    contar(nova()),
    cfg.regra ? contar(nova().in(campoStatus, [...cfg.regra.pendente])) : Promise.resolve(0),
    contar(nova().gte(cfg.campoCriacao ?? "created_at", desde)),
    cfg.campoPrazo && cfg.regra
      ? contar(nova().in(campoStatus, [...cfg.regra.pendente]).lt(cfg.campoPrazo, hojeSP()))
      : Promise.resolve(undefined),
  ]);
  return { total, pendente, recente, vencido };
}

/** Renovação de documento não é inspeção (mesma regra do dashboard de Inspeções; decisão C). */
const semRenovacao = (q: Consulta) => q.or(`tipo_criacao.is.null,tipo_criacao.neq.${RENOVACAO}`);

const CONTAGENS: Record<string, CfgContagem> = {
  painel: {
    tabela: "inspecoes",
    regra: STATUS_INSPECAO,
    base: (q) => semRenovacao(q.neq("status", STATUS_INSPECAO.excluido)),
  },
  conformidade: { tabela: "relatorios_conformidade", regra: STATUS_CONFORMIDADE },
  // Decisão B: o card conta as NCs (itens), não os relatórios. Empresa vem do relatório (embed !inner).
  nao_conformidade: {
    tabela: "relatorios_nao_conformidade_itens",
    select: "id_item, relatorios_nao_conformidade!inner(id_empresa)",
    campoEmpresa: "relatorios_nao_conformidade.id_empresa",
    campoStatus: "status_tratativa",
    regra: STATUS_NC_TRATATIVA,
    campoPrazo: "prazo",
  },
  analise_quimicos: { tabela: "analises_quimicos", incluiSemEmpresa: true },
  psicossocial: {
    tabela: "drps_relatorios",
    regra: STATUS_DRPS,
    base: (q) => q.neq("status", STATUS_DRPS.excluido),
  },
  aet: { tabela: "aet_relatorios", regra: STATUS_AET, base: (q) => q.or(FILTRO_VISIVEL_NO_MODULO) },
  aep: { tabela: "aep_relatorios", regra: STATUS_AEP, base: (q) => q.or(FILTRO_VISIVEL_NO_MODULO) },
  questionarios_psicossociais: {
    tabela: "qps_aplicacoes",
    regra: STATUS_QPS,
    campoCriacao: "criado_em",
    base: (q) => q.neq("status", STATUS_QPS.excluido),
  },
  apreciacao_maquinas: { tabela: "apreciacoes_maquinas", regra: STATUS_APRECIACAO },
};

// ===================================================
// Hook principal
// ===================================================

/**
 * Números dos cards (Início, Módulos, Visão geral) + "Atividade recente" (últimos 8 registros).
 *
 * - Números: contagem no banco por módulo, com a regra única de status (lib/indicadores/status.ts), o filtro do
 *   Técnico (empresas_vinculadas) e a unidade ativa (como as listas dos módulos). Chave ["home-stats", módulo, …]:
 *   o MutationCache (lib/providers.tsx) invalida ["home-stats"] depois de qualquer gravação, e as contagens
 *   recarregam sempre que a tela abre (refetchOnMount: "always").
 * - Atividade recente: até 20 linhas por módulo, sem unidade (como antes).
 */
export function useHomeStats(): HomeStatsData {
  const user = useUserStore((s) => s.user);
  const empresasVinculadas =
    user?.perfil === "Tecnico" &&
    user.empresas_vinculadas &&
    user.empresas_vinculadas.length > 0
      ? user.empresas_vinculadas
      : null;

  // Unidade ativa (mesma regra do useUnidadeFiltro das listas): só as empresas da unidade.
  const unidadeId = useUnidadeAtiva((s) => s.id);
  const empresasQ = useEmpresas();
  const daUnidade = unidadeId
    ? (empresasQ.data ?? []).filter((e) => e.id_unidade === unidadeId).map((e) => e.id_empresa)
    : null;
  const unidadePronta = !unidadeId || !!empresasQ.data;

  // v0.3.634: só pergunta pelos módulos que a conta TEM. Antes as 9 consultas
  // saíam para todo mundo: o administrativo (2 módulos) abria o Início e lia
  // DRPS, AET, AEP, QPS… — 100 % do que a trava da v236 anotou em modo LOG
  // (175 tentativas de 11 contas em 1 dia) veio daqui e da página da Empresa.
  // A régua é a MESMA do hub de Módulos (`modulos_permitidos`, sem exceção
  // para Admin) — ver app/(hub)/modulos/page.tsx.
  const temModulo = (m: ModuloPermitido) =>
    !!user && (user.modulos_permitidos ?? []).includes(m);

  const useContagem = (modulo: ModuloPermitido) =>
    useQuery({
      queryKey: ["home-stats", modulo, empresasVinculadas, unidadeId, daUnidade?.length ?? null],
      enabled: temModulo(modulo) && unidadePronta,
      refetchOnMount: "always",
      queryFn: () => contarModulo(CONTAGENS[modulo], empresasVinculadas, daUnidade),
    });

  const painelC = useContagem("painel");
  const conformidadeC = useContagem("conformidade");
  const ncC = useContagem("nao_conformidade");
  const quimicosC = useContagem("analise_quimicos");
  const psicoC = useContagem("psicossocial");
  const aetC = useContagem("aet");
  const aepC = useContagem("aep");
  const qpsC = useContagem("questionarios_psicossociais");
  const apreciacoesC = useContagem("apreciacao_maquinas");

  // ── Linhas para a "Atividade recente" ────────────────────────────────────────────────────────────
  const inspecoesQ = useQuery({
    queryKey: ["home-stats", "lista", "inspecoes", empresasVinculadas],
    enabled: temModulo("painel"),
    queryFn: async () => {
      const supabase = createSupabaseBrowserClient();
      let q = supabase
        .from("inspecoes")
        .select("id_inspecao, id_empresa, status, created_at, updated_at, revisao, responsavel")
        .neq("status", STATUS_INSPECAO.excluido)
        .order("updated_at", { ascending: false, nullsFirst: false })
        .limit(LINHAS_ATIVIDADE);
      if (empresasVinculadas) q = q.in("id_empresa", empresasVinculadas);
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as unknown as Inspecao[];
    },
  });

  const conformidadeQ = useQuery({
    queryKey: ["home-stats", "lista", "conformidade", empresasVinculadas],
    enabled: temModulo("conformidade"),
    queryFn: async () => {
      const supabase = createSupabaseBrowserClient();
      let q = supabase
        .from("relatorios_conformidade")
        .select("id_relatorio, id_empresa, status, nr_codigo, nr_titulo, created_at, updated_at, responsavel")
        .order("updated_at", { ascending: false, nullsFirst: false })
        .limit(LINHAS_ATIVIDADE);
      if (empresasVinculadas) q = q.in("id_empresa", empresasVinculadas);
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as unknown as RelatorioConformidade[];
    },
  });

  const ncQ = useQuery({
    queryKey: ["home-stats", "lista", "rnc", empresasVinculadas],
    enabled: temModulo("nao_conformidade"),
    queryFn: async () => {
      const supabase = createSupabaseBrowserClient();
      let q = supabase
        .from("relatorios_nao_conformidade")
        .select("id_relatorio, id_empresa, status, titulo, created_at, updated_at, responsavel")
        .order("updated_at", { ascending: false, nullsFirst: false })
        .limit(LINHAS_ATIVIDADE);
      if (empresasVinculadas) q = q.in("id_empresa", empresasVinculadas);
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as unknown as RelatorioNaoConformidade[];
    },
  });

  const quimicosQ = useQuery({
    queryKey: ["home-stats", "lista", "quimicos", empresasVinculadas],
    enabled: temModulo("analise_quimicos"),
    queryFn: async () => {
      const supabase = createSupabaseBrowserClient();
      let q = supabase
        .from("analises_quimicos")
        .select("id_analise, id_empresa, titulo, nome_quimico, created_at, updated_at")
        .order("updated_at", { ascending: false, nullsFirst: false })
        .limit(LINHAS_ATIVIDADE);
      if (empresasVinculadas) {
        // Análises sem empresa também aparecem (são "gerais")
        q = q.or(`id_empresa.in.(${empresasVinculadas.join(",")}),id_empresa.is.null`);
      }
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as unknown as AnaliseQuimico[];
    },
  });

  const psicoQ = useQuery({
    queryKey: ["home-stats", "lista", "psicossocial", empresasVinculadas],
    enabled: temModulo("psicossocial"),
    queryFn: async () => {
      const supabase = createSupabaseBrowserClient();
      let q = supabase
        .from("drps_relatorios")
        .select("id_relatorio, id_empresa, status, revisao, created_at, updated_at, responsavel_tecnico")
        .neq("status", STATUS_DRPS.excluido)
        .order("updated_at", { ascending: false, nullsFirst: false })
        .limit(LINHAS_ATIVIDADE);
      if (empresasVinculadas) q = q.in("id_empresa", empresasVinculadas);
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as unknown as DrpsRelatorio[];
    },
  });

  const apreciacoesQ = useQuery({
    queryKey: ["home-stats", "lista", "apreciacao-maquinas", empresasVinculadas],
    enabled: temModulo("apreciacao_maquinas"),
    queryFn: async () => {
      const supabase = createSupabaseBrowserClient();
      let q = supabase
        .from("apreciacoes_maquinas")
        .select("id_apreciacao, id_empresa, titulo, maquina_descricao, status, created_at, updated_at")
        .order("updated_at", { ascending: false, nullsFirst: false })
        .limit(LINHAS_ATIVIDADE);
      if (empresasVinculadas) q = q.in("id_empresa", empresasVinculadas);
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as unknown as ApreciacaoMaquina[];
    },
  });

  const contagens = [painelC, conformidadeC, ncC, quimicosC, psicoC, aetC, aepC, qpsC, apreciacoesC];
  const isLoading =
    contagens.some((c) => c.isLoading) ||
    inspecoesQ.isLoading ||
    conformidadeQ.isLoading ||
    ncQ.isLoading ||
    quimicosQ.isLoading ||
    psicoQ.isLoading ||
    apreciacoesQ.isLoading;

  // === Stats por módulo ===
  const painel = painelC.data;
  const conformidade = conformidadeC.data;
  const nao_conformidade = ncC.data;
  const analise_quimicos = quimicosC.data;
  const psicossocial = psicoC.data;
  const apreciacao_maquinas = apreciacoesC.data;
  const aet = aetC.data;
  const aep = aepC.data;
  const questionarios_psicossociais = qpsC.data;

  // === Atividade Recente (top 8 do agregado) ===
  const atividade: AtividadeItem[] = [];

  for (const r of inspecoesQ.data ?? []) {
    atividade.push({
      modulo: "painel",
      titulo: `Inspeção${r.revisao ? ` (rev. ${r.revisao})` : ""}`,
      href: `/inspecoes/${r.id_inspecao}`,
      status: r.status,
      data: dataRow(r),
      id_empresa: r.id_empresa,
      responsavel: r.responsavel,
    });
  }
  for (const r of conformidadeQ.data ?? []) {
    atividade.push({
      modulo: "conformidade",
      // Sem NR o relatório se identifica pelo título livre, não pelo sentinela.
      titulo: ehSemNR(r.nr_codigo)
        ? r.nr_titulo || "Conformidade"
        : `${r.nr_codigo}${r.nr_titulo ? ` — ${r.nr_titulo}` : ""}`,
      href: `/relatorio-conformidade/${r.id_relatorio}`,
      status: r.status,
      data: dataRow(r),
      contexto: ehSemNR(r.nr_codigo) ? undefined : r.nr_codigo,
      id_empresa: r.id_empresa,
      responsavel: r.responsavel,
    });
  }
  for (const r of ncQ.data ?? []) {
    atividade.push({
      modulo: "nao_conformidade",
      titulo: r.titulo || "Não conformidade",
      href: `/relatorio-nao-conformidade/${r.id_relatorio}`,
      status: r.status,
      data: dataRow(r),
      id_empresa: r.id_empresa,
      responsavel: r.responsavel,
    });
  }
  for (const r of quimicosQ.data ?? []) {
    atividade.push({
      modulo: "analise_quimicos",
      titulo: r.titulo || r.nome_quimico || "Análise química",
      href: `/analise-quimicos/${r.id_analise}`,
      data: dataRow(r),
      id_empresa: r.id_empresa,
    });
  }
  for (const r of psicoQ.data ?? []) {
    atividade.push({
      modulo: "psicossocial",
      titulo: `DRPS rev. ${r.revisao}`,
      href: `/psicossocial/${r.id_relatorio}/analise`,
      status: r.status,
      data: dataRow(r),
      id_empresa: r.id_empresa,
      responsavel: r.responsavel_tecnico,
    });
  }
  for (const r of apreciacoesQ.data ?? []) {
    atividade.push({
      modulo: "apreciacao_maquinas",
      titulo: r.titulo || r.maquina_descricao || "Apreciação NR-12",
      href: `/apreciacao-maquinas/${r.id_apreciacao}`,
      status: r.status,
      data: dataRow(r),
      id_empresa: r.id_empresa,
    });
  }

  atividade.sort((a, b) => b.data.localeCompare(a.data));
  const atividadeRecente = atividade.slice(0, 8);

  return {
    painel,
    psicossocial,
    conformidade,
    nao_conformidade,
    analise_quimicos,
    apreciacao_maquinas,
    aet,
    aep,
    questionarios_psicossociais,
    atividadeRecente,
    isLoading,
  };
}
