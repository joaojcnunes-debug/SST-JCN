"use client";

import { useQuery } from "@tanstack/react-query";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { fetchAllRows } from "@/lib/supabase/fetchAllRows";

/**
 * Uma inspeção como o Dashboard a lê — com a empresa (recorte por unidade, 28/10) e as colunas
 * calculadas do banco (v306/v309): situação do documento, espera, prioridade efetiva.
 *
 * Saiu de app/(app)/dashboard/page.tsx (0.3.379) para a Apresentação de Indicadores usar a MESMA consulta
 * (mesma chave de cache) na Situação por colaborador e nas pendências.
 */
export interface InspecaoPainel {
  id_inspecao: string;
  id_empresa: string | null;
  status: string;
  tipo_criacao: string | null;
  data_inspecao: string | null;
  concluida_em: string | null;
  primeira_conclusao_em?: string | null;
  primeira_conclusao_tecnicos?: { digitado: string; idUsuario: string | null }[] | null;
  created_at: string;
  updated_at: string | null;
  responsavel: string | null;
  elaboracao_status: string | null;
  elaboracao_responsavel: string | null;
  prazo: string | null;
  tecnicos_campo: string | null;
  situacao_documento: string | null;
  dias_espera: number | null;
  prioridade_efetiva: string | null;
  empresas?: { nome_empresa: string | null } | { nome_empresa: string | null }[] | null;
  inspecao_associados?: { nome: string | null }[] | null;
}

/**
 * Todas as inspeções (exceto excluídas) com o que os cartões precisam — UMA consulta para os KPIs, o
 * donut de documentos, a Atividade recente e a Situação por colaborador. Antes eram contagens
 * separadas no banco, que não davam para recortar pela unidade (28/10).
 */
export async function fetchInspecoesPainel(): Promise<InspecaoPainel[]> {
  const supabase = createSupabaseBrowserClient();
  return fetchAllRows<InspecaoPainel>((de, ate) =>
    supabase
      .from("inspecoes")
      .select(
        "id_inspecao, id_empresa, status, tipo_criacao, data_inspecao, concluida_em, primeira_conclusao_em, primeira_conclusao_tecnicos, created_at, updated_at, responsavel, " +
          "elaboracao_status, elaboracao_responsavel, prazo, tecnicos_campo, situacao_documento, dias_espera, prioridade_efetiva, " +
          "empresas(nome_empresa), inspecao_associados(nome)",
      )
      .neq("status", "DELETADA")
      .order("id_inspecao")
      .range(de, ate),
  );
}

export function useInspecoesPainel() {
  return useQuery({ queryKey: ["dashboard-stats", "inspecoes"], queryFn: fetchInspecoesPainel });
}
