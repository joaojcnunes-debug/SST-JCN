"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { mensagemErro } from "@/lib/errors";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { CONFIG_VAZIA, normalizarConfig, type ConfigIndicadores } from "@/lib/indicadores/config";

/**
 * Personalizar os Indicadores (tabela `indicadores_config`, banco v401): o que fica escondido, igual para todos que
 * têm o módulo Indicadores. Lê quem tem o módulo; grava quem tem o módulo e edita (Admin ou Técnico, RLS
 * caller_pode_editar). Sem linha (ou sem a tabela ainda) = tudo aparece.
 */
const KEY = ["indicadores-config"];

export function useIndicadoresConfig() {
  const q = useQuery({
    queryKey: KEY,
    staleTime: 5 * 60 * 1000,
    queryFn: async (): Promise<ConfigIndicadores> => {
      const supabase = createSupabaseBrowserClient();
      const { data, error } = await supabase.from("indicadores_config").select("ocultos").eq("id", "padrao").maybeSingle();
      // Banco ainda sem a v401: segue com tudo visível em vez de quebrar a tela.
      if (error) return CONFIG_VAZIA;
      return normalizarConfig((data as { ocultos?: unknown } | null)?.ocultos);
    },
  });
  return { config: q.data ?? CONFIG_VAZIA, carregando: q.isLoading };
}

export function useSalvarIndicadoresConfig() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (cfg: ConfigIndicadores) => {
      const supabase = createSupabaseBrowserClient();
      // Tabela de shape solto em lib/supabase/types: `as never` no corpo, como as conquistas.
      const { error } = await supabase.from("indicadores_config").upsert({ id: "padrao", ocultos: cfg } as never, { onConflict: "id" });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Personalização salva para todos que veem os Indicadores");
      void qc.invalidateQueries({ queryKey: KEY });
    },
    onError: (e) => toast.error(mensagemErro(e)),
  });
}
