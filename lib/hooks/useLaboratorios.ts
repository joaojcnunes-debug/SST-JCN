"use client";

// Comercial › Orçamentos › Laboratórios e análises (0.3.416, banco v424 — Etapa 4b do orçamento): os laboratórios, as análises
// de cada um (custo da análise e do meio de coleta, prazo e o equipamento de coleta) e a lista das análises para o item do
// orçamento. RLS: só o gestor de preços lê e grava laboratórios e análises; a vendedora recebe a lista SEM custos pela
// comercial_analises_lista.

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { mensagemErro } from "@/lib/errors";
import { useUserStore } from "@/lib/store";
import type { AnaliseDisponivel } from "@/lib/orcamentos/modelo";

// As tabelas da v424 ainda não estão no tipo `Database`.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const sb = () => createSupabaseBrowserClient() as any;

const CHAVE_LABS = ["comercial-laboratorios"];
const CHAVE_ANALISES = ["comercial-lab-analises"];
const CHAVE_LISTA = ["comercial-analises-lista"];

/** Erro com o texto já escrito para o usuário (mensagemErro repassa o `code` "mensagem_usuario"). */
const paraUsuario = (msg: string) => Object.assign(new Error(msg), { code: "mensagem_usuario" });

export interface Laboratorio {
  id_laboratorio: string;
  nome: string;
  cidade: string | null;
  uf: string | null;
  contato: string | null;
  observacao: string | null;
  ativo: boolean;
}

export interface AnaliseLab {
  id_analise: string;
  id_laboratorio: string;
  agente: string;
  metodo: string | null;
  meio_coleta: string | null;
  custo_analise: number;
  custo_meio: number;
  prazo_dias: number | null;
  id_equipamento: string | null;
  ativo: boolean;
}

const invalidar = (qc: ReturnType<typeof useQueryClient>) => {
  qc.invalidateQueries({ queryKey: CHAVE_LABS });
  qc.invalidateQueries({ queryKey: CHAVE_ANALISES });
  qc.invalidateQueries({ queryKey: CHAVE_LISTA });
  // O preço sugerido dos itens com amostras muda junto.
  qc.invalidateQueries({ queryKey: ["comercial-precificar"] });
};

export function useLaboratorios(habilitado = true) {
  return useQuery({
    queryKey: CHAVE_LABS,
    enabled: habilitado,
    queryFn: async (): Promise<Laboratorio[]> => {
      const { data, error } = await sb().from("comercial_laboratorios").select("*").order("nome");
      if (error) throw error;
      return (data ?? []) as Laboratorio[];
    },
  });
}

export type LaboratorioParaGravar = Omit<Laboratorio, "id_laboratorio"> & { id_laboratorio?: string | null };

export function useSalvarLaboratorio() {
  const qc = useQueryClient();
  const nome = useUserStore((s) => s.user?.nome ?? null);
  return useMutation({
    mutationFn: async (l: LaboratorioParaGravar) => {
      const campos = {
        nome: l.nome.trim(),
        cidade: l.cidade?.trim() || null,
        uf: l.uf?.trim().toUpperCase() || null,
        contato: l.contato?.trim() || null,
        observacao: l.observacao?.trim() || null,
        ativo: l.ativo,
        atualizado_por: nome,
      };
      const r = l.id_laboratorio
        ? await sb().from("comercial_laboratorios").update(campos).eq("id_laboratorio", l.id_laboratorio)
        : await sb().from("comercial_laboratorios").insert({ ...campos, criado_por: nome });
      if (r.error) {
        if (String(r.error.message).includes("ux_comercial_laboratorios_nome")) throw paraUsuario("Já existe um laboratório com esse nome.");
        if (String(r.error.message).includes("comercial_laboratorios_uf")) throw paraUsuario("UF com 2 letras (ex.: RJ).");
        throw r.error;
      }
    },
    onSuccess: () => {
      invalidar(qc);
      toast.success("Laboratório salvo");
    },
    onError: (e: Error) => toast.error(mensagemErro(e, "Falha ao salvar o laboratório")),
  });
}

export function useExcluirLaboratorio() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await sb().from("comercial_laboratorios").delete().eq("id_laboratorio", id);
      if (error) throw error;
    },
    onSuccess: () => {
      invalidar(qc);
      toast.success("Laboratório excluído");
    },
    onError: (e: Error) => toast.error(mensagemErro(e, "Falha ao excluir o laboratório")),
  });
}

/** As análises com os custos (só o gestor de preços lê). */
export function useAnalisesLab(habilitado = true) {
  return useQuery({
    queryKey: CHAVE_ANALISES,
    enabled: habilitado,
    queryFn: async (): Promise<AnaliseLab[]> => {
      const { data, error } = await sb().from("comercial_lab_analises").select("*").order("agente").order("metodo");
      if (error) throw error;
      return ((data ?? []) as AnaliseLab[]).map((a) => ({
        ...a,
        custo_analise: Number(a.custo_analise) || 0,
        custo_meio: Number(a.custo_meio) || 0,
        prazo_dias: a.prazo_dias == null ? null : Number(a.prazo_dias),
      }));
    },
  });
}

export type AnaliseParaGravar = Omit<AnaliseLab, "id_analise"> & { id_analise?: string | null };

export function useSalvarAnalise() {
  const qc = useQueryClient();
  const nome = useUserStore((s) => s.user?.nome ?? null);
  return useMutation({
    mutationFn: async (a: AnaliseParaGravar) => {
      const prazo = a.prazo_dias == null || Number.isNaN(Number(a.prazo_dias)) ? null : Math.max(0, Math.round(Number(a.prazo_dias)));
      const campos = {
        id_laboratorio: a.id_laboratorio,
        agente: a.agente.trim(),
        metodo: a.metodo?.trim() || null,
        meio_coleta: a.meio_coleta?.trim() || null,
        custo_analise: Math.max(0, Math.round(Number(a.custo_analise || 0) * 100) / 100),
        custo_meio: Math.max(0, Math.round(Number(a.custo_meio || 0) * 100) / 100),
        prazo_dias: prazo,
        id_equipamento: a.id_equipamento || null,
        ativo: a.ativo,
        atualizado_por: nome,
      };
      const r = a.id_analise
        ? await sb().from("comercial_lab_analises").update(campos).eq("id_analise", a.id_analise)
        : await sb().from("comercial_lab_analises").insert(campos);
      if (r.error) {
        if (String(r.error.message).includes("ux_comercial_lab_analises")) throw paraUsuario("Este laboratório já tem essa análise (mesmo agente e método).");
        throw r.error;
      }
    },
    onSuccess: () => {
      invalidar(qc);
      toast.success("Análise salva");
    },
    onError: (e: Error) => toast.error(mensagemErro(e, "Falha ao salvar a análise")),
  });
}

export function useExcluirAnalise() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await sb().from("comercial_lab_analises").delete().eq("id_analise", id);
      if (error) throw error;
    },
    onSuccess: () => {
      invalidar(qc);
      toast.success("Análise excluída");
    },
    onError: (e: Error) => toast.error(mensagemErro(e, "Falha ao excluir a análise")),
  });
}

/** A lista das análises para o item do orçamento (todo o Comercial; sem custos). */
export function useAnalisesLista(habilitado = true) {
  return useQuery({
    queryKey: CHAVE_LISTA,
    enabled: habilitado,
    staleTime: 60_000,
    queryFn: async (): Promise<AnaliseDisponivel[]> => {
      const { data, error } = await sb().rpc("comercial_analises_lista");
      if (error) throw error;
      return (data ?? []) as AnaliseDisponivel[];
    },
  });
}
