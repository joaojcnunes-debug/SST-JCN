"use client";

/**
 * Brigada de Incêndio, Etapa 2 (0.3.386, banco v403): ler e gravar `brigada_calculos`.
 * Quem pode o quê está na RLS (ver supabase/historico/v403_brigada_incendio_calculos.sql).
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type { EntradaBrigada } from "./calculo";
import { fotografar, proximaRevisao, type BrigadaCalculo, type StatusBrigada } from "./registro";

const CHAVE = ["brigada-calculos"] as const;
const db = () => createSupabaseBrowserClient();

export function useBrigadaCalculos() {
  return useQuery({
    queryKey: CHAVE,
    queryFn: async (): Promise<BrigadaCalculo[]> => {
      const { data, error } = await db()
        .from("brigada_calculos")
        .select("*")
        .order("atualizado_em", { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as BrigadaCalculo[];
    },
  });
}

export function useBrigadaCalculo(id: string | null | undefined) {
  return useQuery({
    queryKey: [...CHAVE, id],
    enabled: !!id,
    queryFn: async (): Promise<BrigadaCalculo | null> => {
      const { data, error } = await db().from("brigada_calculos").select("*").eq("id", id!).maybeSingle();
      if (error) throw error;
      return (data ?? null) as unknown as BrigadaCalculo | null;
    },
  });
}

export interface DadosSalvar {
  id?: string | null;
  empresaId: string;
  edificacao: string;
  entrada: EntradaBrigada;
  responsavel: string;
  observacoes: string;
  dataCalculo: string;
  status: StatusBrigada;
}

/** Grava (cria ou atualiza). Na criação, a revisão é a próxima da mesma edificação da empresa. */
export function useSalvarBrigada() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (d: DadosSalvar): Promise<BrigadaCalculo> => {
      const sb = db();
      const linha = {
        empresa_id: d.empresaId,
        edificacao: d.edificacao.trim().replace(/\s+/g, " "),
        entrada: d.entrada,
        ...fotografar(d.entrada),
        responsavel_tecnico: d.responsavel.trim() || null,
        observacoes: d.observacoes.trim() || null,
        data_calculo: d.dataCalculo,
        status: d.status,
      };
      if (d.id) {
        const { data, error } = await sb.from("brigada_calculos").update(linha as never).eq("id", d.id).select("*").single();
        if (error) throw error;
        return data as unknown as BrigadaCalculo;
      }
      const { data: irmas, error: e1 } = await sb.from("brigada_calculos").select("empresa_id, edificacao, revisao").eq("empresa_id", d.empresaId);
      if (e1) throw e1;
      const revisao = proximaRevisao((irmas ?? []) as unknown as BrigadaCalculo[], d.empresaId, linha.edificacao);
      const { data, error } = await sb.from("brigada_calculos").insert({ ...linha, revisao } as never).select("*").single();
      if (error) throw error;
      return data as unknown as BrigadaCalculo;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: CHAVE }),
  });
}

/** Admin reabre um finalizado (volta a rascunho, mantendo os dados). */
export function useReabrirBrigada() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await db().from("brigada_calculos").update({ status: "rascunho" } as never).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: CHAVE }),
  });
}

/** Nova revisão: copia um cálculo como rascunho com a próxima revisão da mesma edificação. */
export function useNovaRevisaoBrigada() {
  const salvar = useSalvarBrigada();
  return useMutation({
    mutationFn: (c: BrigadaCalculo) =>
      salvar.mutateAsync({
        empresaId: c.empresa_id,
        edificacao: c.edificacao,
        entrada: c.entrada,
        responsavel: c.responsavel_tecnico ?? "",
        observacoes: "",
        dataCalculo: new Date().toISOString().slice(0, 10),
        status: "rascunho",
      }),
  });
}

export function useApagarBrigada() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data, error } = await db().from("brigada_calculos").delete().eq("id", id).select("id");
      if (error) throw error;
      if (!data || data.length === 0) throw new Error("Sem permissão para apagar (só o Admin apaga).");
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: CHAVE }),
  });
}
