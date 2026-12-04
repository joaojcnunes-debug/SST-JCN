"use client";

// Comercial › assistente IA (0.3.373, banco v393): gerar (rota do servidor), histórico dos textos, saldo do dia e o quadro
// de uso do gestor.

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { mensagemErro } from "@/lib/errors";
import type { AcaoIa, TextoGerado } from "@/lib/comercial/ia/prompts";
import type { LinhaUso } from "@/lib/comercial/ia/uso";

// As tabelas e funções da v393 ainda não estão no tipo `Database`.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const sb = () => createSupabaseBrowserClient() as any;

export interface TextoIa {
  id_texto: string;
  id_orcamento: string | null;
  acao: AcaoIa;
  gerado: TextoGerado;
  final: TextoGerado | null;
  usado_em: string | null;
  criado_por: string;
  criado_por_nome: string | null;
  criado_em: string;
}

export interface SaldoIa {
  usadas: number;
  limite: number;
  ilimitado: boolean;
}

type LinhaUsoIa = LinhaUso;

const CHAVE_SALDO = ["comercial-ia-saldo"];
const chaveTextos = (id: string) => ["comercial-ia-textos", id];

export function useSaldoIa() {
  return useQuery({
    queryKey: CHAVE_SALDO,
    queryFn: async (): Promise<SaldoIa> => {
      const { data, error } = await sb().rpc("comercial_ia_saldo");
      if (error) throw error;
      return data as SaldoIa;
    },
  });
}

export function useTextosIa(idOrcamento: string | null | undefined) {
  return useQuery({
    queryKey: chaveTextos(idOrcamento ?? ""),
    enabled: !!idOrcamento,
    queryFn: async (): Promise<TextoIa[]> => {
      const { data, error } = await sb().from("comercial_ia_textos").select("*").eq("id_orcamento", idOrcamento).order("criado_em", { ascending: false }).limit(30);
      if (error) throw error;
      return (data ?? []) as TextoIa[];
    },
  });
}

export interface ResultadoIa {
  id_texto: string;
  acao: AcaoIa;
  texto: TextoGerado;
  estimado: boolean;
}

export function useGerarIa() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ acao, idOrcamento }: { acao: AcaoIa; idOrcamento: string }): Promise<ResultadoIa> => {
      const res = await fetch("/api/comercial/ia", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ acao, id_orcamento: idOrcamento }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(typeof j?.error === "string" ? j.error : "A IA não respondeu agora. Tente de novo.");
      return j.data as ResultadoIa;
    },
    onSuccess: (_r, v) => {
      qc.invalidateQueries({ queryKey: chaveTextos(v.idOrcamento) });
      qc.invalidateQueries({ queryKey: CHAVE_SALDO });
    },
    onError: (e) => {
      toast.error(e instanceof Error && e.message ? e.message : "A IA não respondeu agora.");
      qc.invalidateQueries({ queryKey: CHAVE_SALDO });
    },
  });
}

/** Grava o texto editado que a pessoa usou ou copiou (o histórico guarda o gerado e o final). */
export function useUsarTextoIa() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ idTexto, final }: { idTexto: string; final: TextoGerado; idOrcamento: string }) => {
      const { error } = await sb().rpc("comercial_ia_usar_texto", { p_id_texto: idTexto, p_final: final });
      if (error) throw error;
    },
    onSuccess: (_r, v) => qc.invalidateQueries({ queryKey: chaveTextos(v.idOrcamento) }),
    onError: (e) => toast.error(mensagemErro(e, "Não foi possível guardar o texto no histórico.")),
  });
}

export function useUsoIaPainel(ano: number, habilitado: boolean) {
  return useQuery({
    queryKey: ["comercial-ia-uso-painel", ano],
    enabled: habilitado,
    queryFn: async (): Promise<LinhaUsoIa[]> => {
      const { data, error } = await sb().rpc("comercial_ia_uso_painel", { p_ano: ano });
      if (error) throw error;
      return ((data ?? []) as LinhaUsoIa[]).map((l) => ({ ...l, tokens_entrada: Number(l.tokens_entrada) || 0, tokens_saida: Number(l.tokens_saida) || 0 }));
    },
  });
}
