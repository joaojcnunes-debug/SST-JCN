"use client";

// Comercial › Orçamentos › Planos (0.3.411, banco v420): o cadastro dos planos do orçamento (Plano Essencial e os que a
// equipe criar). RLS = comercial_pode_usar(); o plano padrão não pode ser excluído (a política de delete barra).

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { mensagemErro } from "@/lib/errors";
import { useUserStore } from "@/lib/store";
import { limparInclusos, limparLista, type PlanoCadastrado } from "@/lib/orcamentos/modelo";

// A tabela da v420 ainda não está no tipo `Database`.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const sb = () => createSupabaseBrowserClient() as any;

const CHAVE_PLANOS = ["comercial-planos-orcamento"];

export function usePlanos() {
  return useQuery({
    queryKey: CHAVE_PLANOS,
    queryFn: async (): Promise<PlanoCadastrado[]> => {
      const { data, error } = await sb().from("comercial_planos_orcamento").select("*").order("ordem").order("nome");
      if (error) throw error;
      return ((data ?? []) as PlanoCadastrado[]).map((p) => ({
        ...p,
        servicos: limparLista(p.servicos),
        exclusoes: limparLista(p.exclusoes),
        exames_inclusos: limparInclusos(p.exames_inclusos),
        valor_excedente: Number(p.valor_excedente) || 0,
      }));
    },
  });
}

export type PlanoParaGravar = Omit<PlanoCadastrado, "id_plano" | "atualizado_em" | "atualizado_por"> & { id_plano?: string | null };

export function useSalvarPlano() {
  const qc = useQueryClient();
  const nome = useUserStore((s) => s.user?.nome ?? null);
  return useMutation({
    mutationFn: async (p: PlanoParaGravar) => {
      const campos = {
        nome: p.nome.trim(),
        descricao: p.descricao?.trim() || null,
        servicos: limparLista(p.servicos),
        exclusoes: limparLista(p.exclusoes),
        // 0.3.413 (v422): os exames inclusos no valor mensal
        exames_inclusos: limparInclusos(p.exames_inclusos),
        limite_funcionarios: p.limite_funcionarios && p.limite_funcionarios > 0 ? Math.round(p.limite_funcionarios) : null,
        valor_excedente: Math.max(0, Number(p.valor_excedente) || 0),
        // O padrão fica sempre ativo (o banco exige).
        padrao: p.padrao,
        ativo: p.padrao ? true : p.ativo,
        ordem: p.ordem,
        atualizado_por: nome,
      };
      const r = p.id_plano
        ? await sb().from("comercial_planos_orcamento").update(campos).eq("id_plano", p.id_plano)
        : await sb().from("comercial_planos_orcamento").insert({ ...campos, criado_por: nome });
      if (r.error) {
        if (String(r.error.message).includes("ux_comercial_planos_orcamento_nome")) throw new Error("Já existe um plano com esse nome.");
        throw r.error;
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: CHAVE_PLANOS }),
    onError: (e: Error) => toast.error(mensagemErro(e, "Falha ao gravar o plano")),
  });
}

export function useExcluirPlano() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data, error } = await sb().from("comercial_planos_orcamento").delete().eq("id_plano", id).select("id_plano");
      if (error) throw error;
      if (!data?.length) throw new Error("O plano padrão não pode ser excluído: marque outro como padrão antes.");
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: CHAVE_PLANOS }),
    onError: (e: Error) => toast.error(mensagemErro(e, "Falha ao excluir o plano")),
  });
}
