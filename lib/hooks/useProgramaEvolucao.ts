"use client";

import { useQuery } from "@tanstack/react-query";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type { ProgramaBanco } from "@/lib/apresentacao/secoesE4b";

/**
 * "Evolução do Programa" da Apresentação: contagens por mês de presença, auditoria, empresas, PDFs e ações (função
 * `apresentacao_programa`, banco v400 — só números agregados; exige o módulo Indicadores). null = sem acesso.
 */
export function useProgramaEvolucao(unidade: string) {
  return useQuery({
    queryKey: ["home-stats", "apresentacao-programa", unidade],
    staleTime: 5 * 60 * 1000,
    queryFn: async (): Promise<ProgramaBanco | null> => {
      const supabase = createSupabaseBrowserClient();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data, error } = await (supabase as any).rpc("apresentacao_programa", { p_unidade: unidade || null });
      if (error) throw error;
      return (data ?? null) as ProgramaBanco | null;
    },
  });
}
