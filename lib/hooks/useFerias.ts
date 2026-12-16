"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { mensagemErro } from "@/lib/errors";
import { useUserStore } from "@/lib/store";
import type { ColaboradorChabra } from "@/lib/supabase/types";
import type { RhResponsavel, RhSetor } from "@/lib/ferias/tipos";

/**
 * Férias e Escala (0.3.397, banco v410), Etapa 1: setores por unidade, responsáveis e colaboradores.
 *
 * QUEM VÊ O QUÊ é decidido no banco (RLS), não aqui:
 *  - RH (usuarios.pode_rh) e Admin: todas as unidades, setores e colaboradores; criam e editam setores;
 *  - responsável de um setor: só os setores dele e os colaboradores desses setores; altera, mas não cria nem
 *    muda a pessoa de setor.
 * O roster é o mesmo `colaboradores_chabra` dos Equipamentos (v166): aqui só entram id_setor e data_admissao.
 */

const KEY_SETORES = ["rh-setores"] as const;
const KEY_RESP = ["rh-responsaveis"] as const;
const KEY_COLAB = ["rh-colaboradores"] as const;
/** Os Equipamentos usam esta chave para o mesmo roster: invalidar as duas. */
const KEY_COLAB_EQUIP = ["colaboradores-chabra"] as const;
const STALE = 60_000;

/** Admin ou RH: vê tudo e configura. Espelha `rh_eh_rh()` (o banco decide de verdade). */
export function useSouRh(): boolean {
  const user = useUserStore((s) => s.user);
  return !!user && (user.perfil === "Admin" || user.pode_rh === true);
}

export function useRhSetores() {
  return useQuery({
    queryKey: KEY_SETORES,
    staleTime: STALE,
    queryFn: async (): Promise<RhSetor[]> => {
      const sb = createSupabaseBrowserClient();
      const { data, error } = await sb.from("rh_setores").select("*").order("ordem").order("nome");
      if (error) throw error;
      return (data ?? []) as unknown as RhSetor[];
    },
  });
}

export function useRhResponsaveis() {
  return useQuery({
    queryKey: KEY_RESP,
    staleTime: STALE,
    queryFn: async (): Promise<RhResponsavel[]> => {
      const sb = createSupabaseBrowserClient();
      const { data, error } = await sb.from("rh_setor_responsaveis").select("*");
      if (error) throw error;
      return (data ?? []) as unknown as RhResponsavel[];
    },
  });
}

/** Colaboradores que a pessoa alcança (RLS), ativos e inativos; a tela filtra. */
export function useRhColaboradores() {
  return useQuery({
    queryKey: KEY_COLAB,
    staleTime: STALE,
    queryFn: async (): Promise<ColaboradorChabra[]> => {
      const sb = createSupabaseBrowserClient();
      const { data, error } = await sb.from("colaboradores_chabra").select("*").order("nome");
      if (error) throw error;
      return (data ?? []) as unknown as ColaboradorChabra[];
    },
  });
}

function useInvalidar() {
  const qc = useQueryClient();
  return () => {
    for (const k of [KEY_SETORES, KEY_RESP, KEY_COLAB, KEY_COLAB_EQUIP]) qc.invalidateQueries({ queryKey: k });
  };
}

export function useSalvarSetor() {
  const invalidar = useInvalidar();
  const email = useUserStore((s) => s.user?.email ?? null);
  return useMutation({
    mutationFn: async (p: { id_setor?: string; id_unidade: string; nome: string; ordem?: number; ativo?: boolean }) => {
      const sb = createSupabaseBrowserClient();
      const linha = { id_unidade: p.id_unidade, nome: p.nome.trim(), ordem: p.ordem ?? 0, ativo: p.ativo ?? true };
      const { error } = p.id_setor
        ? await sb.from("rh_setores").update(linha as never).eq("id_setor", p.id_setor)
        : await sb.from("rh_setores").insert({ ...linha, criado_por: email } as never);
      if (error) {
        if (error.code === "23505") throw new Error("Já existe um setor com esse nome nesta unidade.");
        throw error;
      }
    },
    onSuccess: () => { invalidar(); toast.success("Setor salvo."); },
    onError: (e: Error) => toast.error(mensagemErro(e, "Não foi possível salvar o setor.")),
  });
}

export function useAlterarResponsavel() {
  const invalidar = useInvalidar();
  const email = useUserStore((s) => s.user?.email ?? null);
  return useMutation({
    mutationFn: async (p: { id_setor: string; usuario_email: string; tirar?: boolean }) => {
      const sb = createSupabaseBrowserClient();
      const alvo = p.usuario_email.trim().toLowerCase();
      const { error } = p.tirar
        ? await sb.from("rh_setor_responsaveis").delete().eq("id_setor", p.id_setor).eq("usuario_email", alvo)
        : await sb.from("rh_setor_responsaveis").insert({ id_setor: p.id_setor, usuario_email: alvo, criado_por: email } as never);
      if (error && error.code !== "23505") throw error;
    },
    onSuccess: (_d, p) => { invalidar(); toast.success(p.tirar ? "Responsável retirado." : "Responsável adicionado."); },
    onError: (e: Error) => toast.error(mensagemErro(e, "Não foi possível alterar o responsável.")),
  });
}

export type ColaboradorRhInput = {
  id_unidade: string;
  id_setor: string | null;
  nome: string;
  cpf?: string | null;
  matricula?: string | null;
  cargo?: string | null;
  email?: string | null;
  data_admissao?: string | null;
  ativo?: boolean;
};

export function useSalvarColaboradorRh() {
  const invalidar = useInvalidar();
  const email = useUserStore((s) => s.user?.email ?? null);
  return useMutation({
    mutationFn: async (p: { id_colaborador?: string; dados: ColaboradorRhInput; nomeSetor?: string | null }) => {
      const sb = createSupabaseBrowserClient();
      // O texto `setor` (usado pelos Equipamentos) acompanha o setor escolhido, para as duas telas dizerem o mesmo.
      const linha = { ...p.dados, nome: p.dados.nome.trim(), setor: p.nomeSetor ?? null };
      const { error } = p.id_colaborador
        ? await sb.from("colaboradores_chabra").update({ ...linha, updated_at: new Date().toISOString() } as never).eq("id_colaborador", p.id_colaborador)
        : await sb.from("colaboradores_chabra").insert({ ...linha, criado_por: email } as never);
      if (error) {
        if (error.code === "23505") throw new Error("Já existe um colaborador com esse CPF.");
        throw error;
      }
    },
    onSuccess: (_d, p) => { invalidar(); toast.success(p.id_colaborador ? "Colaborador atualizado." : "Colaborador cadastrado."); },
    onError: (e: Error) => toast.error(mensagemErro(e, "Não foi possível salvar o colaborador.")),
  });
}
