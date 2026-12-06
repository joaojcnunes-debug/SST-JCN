"use client";

import { useQuery } from "@tanstack/react-query";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type { FiltrosIndicadores, IndicadoresSeguranca } from "@/lib/indicadores/tipos";

/**
 * Indicadores de Segurança do Trabalho (função `indicadores_seguranca`, banco v396 + v397 + v398).
 *
 * Chave dentro de ["home-stats", …]: o MutationCache (lib/providers.tsx) invalida depois de qualquer gravação,
 * como os cards da página de Módulos. A RLS e o vínculo do Técnico são aplicados no banco.
 */
export function useIndicadoresSeguranca(filtros: FiltrosIndicadores, enabled = true) {
  const { inicio, fim, empresa = null, unidade = null } = filtros;
  const responsavel = filtros.responsavel?.trim() || null;
  return useQuery({
    queryKey: ["home-stats", "indicadores", inicio, fim, empresa, unidade, responsavel],
    enabled: enabled && !!inicio && !!fim,
    queryFn: async (): Promise<IndicadoresSeguranca> => {
      const supabase = createSupabaseBrowserClient();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data, error } = await (supabase as any).rpc("indicadores_seguranca", {
        p_inicio: inicio,
        p_fim: fim,
        p_empresa_id: empresa,
        p_unidade_id: unidade,
        // v398: só manda quando há colaborador (o banco antigo não conhece o parâmetro)
        ...(responsavel ? { p_responsavel: responsavel } : {}),
      });
      if (error) throw error;
      return data as IndicadoresSeguranca;
    },
  });
}
