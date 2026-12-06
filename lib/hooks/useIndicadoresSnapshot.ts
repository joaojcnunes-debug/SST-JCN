"use client";

import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { mesAbsAgoraSP } from "@/lib/dashboard/mes";
import { useIsAdmin } from "@/lib/hooks/useUsuario";
import { mesFechadoRef, type ItemSnapshot, type LinhaSnapshot } from "@/lib/apresentacao/secoesE4b";

/**
 * Grava a foto do mês que acabou de fechar (banco v400), uma vez: a 1ª pessoa que abre a Apresentação ou o Início num mês
 * novo (só Admin: quem enxerga a carteira inteira; o banco também confere) grava Pulso, saúde dos documentos e pendências com as MESMAS funções da tela. O banco só aceita o mês que fechou e
 * não sobrescreve quem gravou antes (on conflict do nothing); o navegador guarda que já tentou neste mês para não chamar
 * de novo a cada visita. `itens` null = ainda carregando (não grava).
 */
export function useGravarSnapshot(itens: ItemSnapshot[] | null, unidade: string, grupo: "pulso_saude" | "pendencias") {
  const qc = useQueryClient();
  const admin = useIsAdmin();
  const pronto = admin && !!itens && itens.length > 0;
  const chaveItens = pronto ? JSON.stringify(itens) : "";
  useEffect(() => {
    if (!pronto) return;
    const mes = mesFechadoRef(mesAbsAgoraSP());
    const marca = `indicadores-snapshot:${mes}:${unidade || "carteira"}:${grupo}`;
    try {
      if (localStorage.getItem(marca)) return;
      localStorage.setItem(marca, new Date().toISOString());
    } catch {
      // Sem localStorage (modo privado): tenta assim mesmo; o banco não duplica.
    }
    const supabase = createSupabaseBrowserClient();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    void (supabase as any)
      .rpc("indicadores_snapshot_gravar", { p_mes: mes, p_unidade: unidade, p_itens: JSON.parse(chaveItens) })
      .then(({ data, error }: { data: number | null; error: unknown }) => {
        if (error) {
          // Falhou: libera para tentar de novo na próxima visita (sem incomodar a pessoa).
          try {
            localStorage.removeItem(marca);
          } catch {}
          return;
        }
        if (data) void qc.invalidateQueries({ queryKey: ["apresentacao-snapshot"] });
      });
  }, [pronto, chaveItens, unidade, grupo, qc]);
}

/** Fotos mensais já gravadas (tabela `indicadores_snapshot`, v400). Lê quem tem o módulo Indicadores. */
export function useIndicadoresSnapshot() {
  return useQuery({
    queryKey: ["apresentacao-snapshot"],
    staleTime: 10 * 60 * 1000,
    queryFn: async (): Promise<LinhaSnapshot[]> => {
      const supabase = createSupabaseBrowserClient();
      const { data, error } = await supabase
        .from("indicadores_snapshot")
        .select("mes, unidade_id, indicador, valor, gravado_em")
        .order("mes", { ascending: true });
      if (error) throw error;
      return ((data ?? []) as LinhaSnapshot[]).map((l) => ({ ...l, valor: l.valor == null ? null : Number(l.valor) }));
    },
  });
}
