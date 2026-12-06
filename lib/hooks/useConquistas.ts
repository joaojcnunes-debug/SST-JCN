"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { mensagemErro } from "@/lib/errors";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { useCurrentUser } from "@/lib/hooks/useUsuario";
import { perfilEscreveNaRls } from "@/lib/acesso/linha-por-unidade";
import type { Conquista, TipoConquista } from "@/lib/apresentacao/secoesE4";

/**
 * Conquistas manuais e próximos passos da Apresentação de Indicadores (tabela `conquistas`, banco v399).
 * Lê: quem tem o módulo Indicadores (RLS). Grava/edita/apaga: quem tem o módulo e edita (Admin ou Técnico; RLS
 * caller_pode_editar). A tela só mostra o botão para quem o banco deixa gravar.
 */
const KEY = ["apresentacao-conquistas"];

export function useConquistas() {
  return useQuery({
    queryKey: KEY,
    staleTime: 60 * 1000,
    queryFn: async (): Promise<Conquista[]> => {
      const supabase = createSupabaseBrowserClient();
      const { data, error } = await supabase
        .from("conquistas")
        .select("id, periodo_ref, unidade_id, tipo, titulo, descricao, criado_por, criado_em")
        .order("periodo_ref", { ascending: false })
        .order("criado_em", { ascending: true });
      if (error) throw error;
      return (data ?? []) as Conquista[];
    },
  });
}

export function usePodeGravarConquista() {
  const user = useCurrentUser();
  return !!user && perfilEscreveNaRls(user.perfil);
}

export interface NovaConquista {
  periodo_ref: string;
  unidade_id: string | null;
  tipo: TipoConquista;
  titulo: string;
  descricao: string | null;
}

export function useSalvarConquista() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...c }: NovaConquista & { id?: string }) => {
      const supabase = createSupabaseBrowserClient();
      const linha = { ...c, titulo: c.titulo.trim(), descricao: c.descricao?.trim() || null };
      // Tabela de shape solto em lib/supabase/types (como novidades_vistas): `as never` no corpo.
      const { error } = id ? await supabase.from("conquistas").update(linha as never).eq("id", id) : await supabase.from("conquistas").insert(linha as never);
      if (error) throw error;
    },
    onSuccess: (_d, v) => {
      toast.success(v.id ? "Registro atualizado" : v.tipo === "CONQUISTA" ? "Conquista registrada" : "Próximo passo registrado");
      void qc.invalidateQueries({ queryKey: KEY });
    },
    onError: (e) => toast.error(mensagemErro(e)),
  });
}

export function useExcluirConquista() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.from("conquistas").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Registro excluído");
      void qc.invalidateQueries({ queryKey: KEY });
    },
    onError: (e) => toast.error(mensagemErro(e)),
  });
}
