"use client";

// Documento (SGG): corrigir a data de conclusão (supervisor) e pedir a correção (ADM). 0.3.387, banco v404.
// As regras puras estão em lib/inspecoes/correcao-conclusao.ts; o banco confere de novo.

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type { CorrecaoConclusao, SolicitacaoConclusao } from "@/lib/inspecoes/correcao-conclusao";

export const CHAVE_CORRECAO_CONCLUSAO = "documento-correcao-conclusao";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const sb = () => createSupabaseBrowserClient() as any;

/** O banco fala sem acento; a tela mostra a frase certa. */
const FRASES: Record<string, string> = {
  "so supervisor ou administrador corrige a data de conclusao": "Só o supervisor corrige a data de conclusão.",
  "so supervisor ou administrador recusa": "Só o supervisor recusa o pedido.",
  "so quem pediu cancela": "Só quem pediu cancela.",
  "o documento nao esta concluido": "O documento não está concluído.",
  "a data nao pode estar no futuro": "A data não pode estar no futuro.",
  "a data nao pode ser antes da data da inspecao": "A data não pode ser antes da data da inspeção.",
  "ja existe uma solicitacao pendente para este documento": "Já existe um pedido de correção aguardando o supervisor.",
  "esta solicitacao ja foi respondida": "Este pedido já foi respondido.",
  "justificativa obrigatoria": "Escreva a justificativa.",
  "escreva o motivo": "Escreva o motivo.",
  "escreva o motivo da recusa": "Escreva o motivo da recusa.",
  "sem acesso a esta empresa": "Você não tem acesso a esta empresa.",
};
function erro(e: unknown): Error {
  const msg = (e as { message?: string } | null)?.message ?? String(e);
  return new Error(FRASES[msg] ?? msg);
}

/** Pedidos e correções de um documento (o card do relatório). */
export function useCorrecaoConclusao(idInspecao: string | null | undefined) {
  return useQuery({
    queryKey: [CHAVE_CORRECAO_CONCLUSAO, idInspecao],
    enabled: !!idInspecao,
    queryFn: async (): Promise<{ solicitacoes: SolicitacaoConclusao[]; correcoes: CorrecaoConclusao[] }> => {
      const [s, c] = await Promise.all([
        sb().from("documento_conclusao_solicitacoes").select("*").eq("id_inspecao", idInspecao).order("solicitado_em", { ascending: false }),
        sb().from("documento_conclusao_correcoes").select("*").eq("id_inspecao", idInspecao).order("corrigido_em", { ascending: false }),
      ]);
      if (s.error) throw s.error;
      if (c.error) throw c.error;
      return { solicitacoes: s.data ?? [], correcoes: c.data ?? [] };
    },
  });
}

export interface PedidoPendente extends SolicitacaoConclusao {
  empresa: string | null;
  responsavel: string | null;
}

/** Pedidos aguardando o supervisor (o aviso na lista de Inspeções). */
export function usePedidosCorrecaoPendentes(ativo: boolean) {
  return useQuery({
    queryKey: [CHAVE_CORRECAO_CONCLUSAO, "pendentes"],
    enabled: ativo,
    refetchInterval: 120_000,
    queryFn: async (): Promise<PedidoPendente[]> => {
      const { data, error } = await sb()
        .from("documento_conclusao_solicitacoes")
        .select("*, inspecoes(elaboracao_responsavel, empresas(nome_empresa))")
        .eq("status", "PENDENTE")
        .order("solicitado_em", { ascending: true });
      if (error) throw error;
      return (data ?? []).map((r: SolicitacaoConclusao & { inspecoes?: { elaboracao_responsavel?: string | null; empresas?: { nome_empresa?: string } | null } | null }) => ({
        ...r,
        empresa: r.inspecoes?.empresas?.nome_empresa ?? null,
        responsavel: r.inspecoes?.elaboracao_responsavel ?? null,
      }));
    },
  });
}

function useInvalidar() {
  const qc = useQueryClient();
  // A data de conclusão alimenta muitos painéis (documentos por mês, produção, Apresentação, Comercial):
  // recarrega tudo o que estiver na tela.
  return () => qc.invalidateQueries();
}

export function useCorrigirConclusao() {
  const invalidar = useInvalidar();
  return useMutation({
    mutationFn: async (d: { idInspecao: string; novaIso: string; justificativa: string; idSolicitacao?: string | null }) => {
      const { error } = await sb().rpc("documento_corrigir_conclusao", {
        p_id_inspecao: d.idInspecao,
        p_nova: d.novaIso,
        p_justificativa: d.justificativa,
        p_id_solicitacao: d.idSolicitacao ?? null,
      });
      if (error) throw erro(error);
    },
    onSuccess: invalidar,
  });
}

export function useSolicitarCorrecaoConclusao() {
  const invalidar = useInvalidar();
  return useMutation({
    mutationFn: async (d: { idInspecao: string; sugeridaIso: string; motivo: string }) => {
      const { error } = await sb().rpc("documento_solicitar_correcao_conclusao", {
        p_id_inspecao: d.idInspecao,
        p_data_sugerida: d.sugeridaIso,
        p_motivo: d.motivo,
      });
      if (error) throw erro(error);
    },
    onSuccess: invalidar,
  });
}

export function useResponderPedidoCorrecao() {
  const invalidar = useInvalidar();
  return useMutation({
    mutationFn: async (d: { idSolicitacao: string; acao: "RECUSAR" | "CANCELAR"; resposta?: string }) => {
      const { error } = await sb().rpc("documento_responder_solicitacao", {
        p_id_solicitacao: d.idSolicitacao,
        p_acao: d.acao,
        p_resposta: d.resposta ?? null,
      });
      if (error) throw erro(error);
    },
    onSuccess: invalidar,
  });
}
