"use client";

import { useQuery } from "@tanstack/react-query";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { fetchAllRows } from "@/lib/supabase/fetchAllRows";
import type { LinhaCiclo } from "@/lib/apresentacao/secoes";

/**
 * Apresentação › Tempo e Atrasos: o ciclo do documento (campo concluído → início da elaboração → documento concluído)
 * e o prazo (% entregue no prazo).
 * Só leitura em `inspecoes`, das que já tiveram o documento concluído. Chave em ["home-stats", …]: o MutationCache
 * invalida depois de qualquer gravação e o botão Atualizar da Apresentação também.
 */
export function useCicloDocumentos() {
  return useQuery({
    queryKey: ["home-stats", "apresentacao-ciclo"],
    queryFn: async (): Promise<LinhaCiclo[]> => {
      const sb = createSupabaseBrowserClient();
      return fetchAllRows<LinhaCiclo>((de, ate) =>
        sb
          .from("inspecoes")
          .select(
            "id_inspecao, id_empresa, status, prazo, primeira_conclusao_em, elaboracao_iniciada_em, elaboracao_concluida_em, elaboracao_responsavel, primeira_elaboracao_em, primeira_elaboracao_por",
          )
          .or("elaboracao_status.eq.CONCLUIDO,primeira_elaboracao_em.not.is.null")
          .neq("status", "DELETADA")
          .order("id_inspecao")
          .range(de, ate) as unknown as PromiseLike<{ data: LinhaCiclo[] | null; error: { message: string } | null }>,
      );
    },
  });
}
