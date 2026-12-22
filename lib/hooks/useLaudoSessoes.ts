"use client";

// Tempo de trabalho e conclusão da AEP/AET (0.3.346, banco v378): lê as sessões do laudo, avisa a atividade, diz se a
// pessoa aponta tempo e se a edição está travada (sem o play). Iniciar/Pausar/Corrigir são os do painel de tempo
// (useDocumentoSessoes, fontes "aep"/"aet"). Regras em lib/laudos/tempo.ts.

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { minhaSessaoAberta, type SessaoDocumento } from "@/lib/inspecoes/sessoes";
import { travaEdicaoCampo } from "@/lib/inspecoes/campo";
import { useAgora, useAtividadeSessao } from "@/lib/hooks/useDocumentoSessoes";
import { apontaTempoNoLaudo, statusReaberto, type ModuloLaudo } from "@/lib/laudos/tempo";
import { comemorar } from "@/components/ui/Comemoracao";

export const CHAVE_LAUDO_SESSOES = "laudo-sessoes";
// `id_inspecao` é o nome do campo em SessaoDocumento; aqui ele guarda o laudo.
const CAMPOS = "id_sessao, id_inspecao:id_relatorio, id_usuario, nome, inicio, ultima_atividade, fim, motivo_fim, fechada_auto, corrigida";

// laudo_sessoes (v378) ainda não está no tipo `Database`.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const sb = () => createSupabaseBrowserClient() as any;

/** Sessões de trabalho de um laudo. */
export function useSessoesLaudo(modulo: ModuloLaudo | "relacao_maquinas", idRelatorio: string) {
  return useQuery({
    queryKey: [CHAVE_LAUDO_SESSOES, modulo, idRelatorio],
    enabled: !!idRelatorio,
    refetchInterval: 60_000,
    queryFn: async () => {
      const { data, error } = await sb().from("laudo_sessoes").select(CAMPOS).eq("modulo", modulo).eq("id_relatorio", idRelatorio).order("inicio");
      if (error) throw error;
      return (data ?? []) as SessaoDocumento[];
    },
  });
}

/** O id do login (auth.uid), para reconhecer quem criou o laudo (`usuario`). */
export function useAuthUid() {
  return useQuery({
    queryKey: ["auth-uid"],
    staleTime: Infinity,
    queryFn: async () => (await sb().auth.getUser()).data?.user?.id ?? null,
  });
}

export interface TempoDoLaudo {
  carregando: boolean;
  sessoes: SessaoDocumento[];
  /** A pessoa aponta tempo neste laudo (responsável pela elaboração ou quem criou). */
  aponta: boolean;
  concluido: boolean;
  correndo: boolean;
  /** Sem o play, quem aponta e não é supervisor não inclui, edita nem exclui (TravaCampo). */
  trava: boolean;
}

export function useTempoDoLaudo(p: {
  modulo: ModuloLaudo;
  idRelatorio: string;
  rel: { status?: string | null; responsavel_elaboracao?: string | null; usuario?: string | null } | null | undefined;
  usuario: { id_usuario?: string | null; nome?: string | null } | null | undefined;
  supervisor: boolean;
  podeEditar: boolean;
}): TempoDoLaudo {
  const { data: sessoes = [], isLoading } = useSessoesLaudo(p.modulo, p.idRelatorio);
  const { data: authUid, isLoading: carregandoUid } = useAuthUid();
  const agora = useAgora();
  const aponta = !!p.rel && apontaTempoNoLaudo(p.rel, p.usuario, authUid);
  const concluido = p.rel?.status === "CONCLUIDO";
  const correndo = !!minhaSessaoAberta(sessoes, p.usuario?.id_usuario, agora);
  useAtividadeSessao(p.idRelatorio, correndo, p.modulo);
  const carregando = isLoading || carregandoUid || !p.rel;
  return {
    carregando,
    sessoes,
    aponta,
    concluido,
    correndo,
    trava: travaEdicaoCampo({ carregando, tecnico: aponta, supervisor: p.supervisor, podeEditar: p.podeEditar, concluida: concluido, sessaoAberta: correndo }),
  };
}

const tabela = (m: ModuloLaudo) => (m === "aep" ? "aep_relatorios" : "aet_relatorios");
const nome = (m: ModuloLaudo) => (m === "aep" ? "AEP" : "AET");

function useInvalidarLaudo() {
  const qc = useQueryClient();
  return (m: ModuloLaudo, id: string) => {
    for (const k of [[`${m}-relatorio`, id], [`${m}-relatorios`], [CHAVE_LAUDO_SESSOES], [`${m}-situacao-sinalizacao`, id], ["aep-entregues"], ["comercial-dados"]]) {
      void qc.invalidateQueries({ queryKey: k });
    }
  };
}

/** Concluir (status CONCLUIDO; o banco carimba quando e quem e fecha as sessões) ou Reabrir (supervisor). */
export function useMudarStatusLaudo(modulo: ModuloLaudo) {
  const invalidar = useInvalidarLaudo();
  return useMutation({
    mutationFn: async ({ id, acao }: { id: string; acao: "concluir" | "reabrir" }) => {
      const status = acao === "concluir" ? "CONCLUIDO" : statusReaberto(modulo);
      const { error } = await sb().from(tabela(modulo)).update({ status, updated_at: new Date().toISOString() }).eq("id_relatorio", id);
      if (error) throw error;
      return acao;
    },
    onSuccess: (acao, { id }) => {
      invalidar(modulo, id);
      toast.success(acao === "concluir" ? `${nome(modulo)} concluída` : `${nome(modulo)} reaberta`);
      if (acao === "concluir") comemorar();
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

/** Quem concluiu desfaz em até 10 min (laudo_desfazer_conclusao): o laudo volta e a sessão reabre. */
export function useDesfazerConclusaoLaudo(modulo: ModuloLaudo) {
  const invalidar = useInvalidarLaudo();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await sb().rpc("laudo_desfazer_conclusao", { p_modulo: modulo, p_id_relatorio: id });
      if (error) throw error;
    },
    onSuccess: (_r, id) => {
      invalidar(modulo, id);
      toast.success(`Conclusão desfeita: a ${nome(modulo)} voltou para edição`);
    },
    onError: (e: Error) => toast.error(e.message),
  });
}
