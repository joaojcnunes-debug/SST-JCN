"use client";

// Comercial › Orçamentos › Clínicas e exames (0.3.412, banco v421): quem faz os exames (clínicas credenciadas e o
// atendimento próprio), o custo de cada exame em cada um e o preço sugerido do exame por marca.
// RLS: todos do comercial veem os prestadores; só o gestor de preços grava e vê os custos.

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { mensagemErro } from "@/lib/errors";
import type { MarcaOrcamento } from "@/lib/orcamentos/marcas";
import type { ExamesSugeridos, Prestador } from "@/lib/orcamentos/modelo";

// As tabelas da v421 ainda não estão no tipo `Database`.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const sb = () => createSupabaseBrowserClient() as any;

const CHAVE_PRESTADORES = ["comercial-prestadores"];
const CHAVE_CUSTOS = ["comercial-prestador-exames"];
const CHAVE_SUGERIDOS = ["comercial-exames-sugeridos"];

/** O custo de um exame num prestador. Com `funcao` (atendimento próprio), o custo sai da Base de custos. */
export interface CustoExame {
  id_prestador: string;
  id_preco: string;
  custo: number;
  funcao: string | null;
}

export function usePrestadores() {
  return useQuery({
    queryKey: CHAVE_PRESTADORES,
    queryFn: async (): Promise<Prestador[]> => {
      const { data, error } = await sb().from("comercial_prestadores").select("*").order("tipo", { ascending: false }).order("nome");
      if (error) throw error;
      return (data ?? []) as Prestador[];
    },
  });
}

const invalidar = (qc: ReturnType<typeof useQueryClient>) => {
  qc.invalidateQueries({ queryKey: CHAVE_PRESTADORES });
  qc.invalidateQueries({ queryKey: CHAVE_CUSTOS });
  qc.invalidateQueries({ queryKey: CHAVE_SUGERIDOS });
};

export type PrestadorParaGravar = Omit<Prestador, "id_prestador"> & { id_prestador?: string | null };

export function useSalvarPrestador() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (p: PrestadorParaGravar) => {
      const campos = {
        nome: p.nome.trim(),
        tipo: p.tipo,
        cidade: p.cidade?.trim() || null,
        uf: p.uf?.trim().toUpperCase() || null,
        contato: p.contato?.trim() || null,
        observacao: p.observacao?.trim() || null,
        ativo: p.ativo,
      };
      const r = p.id_prestador
        ? await sb().from("comercial_prestadores").update(campos).eq("id_prestador", p.id_prestador)
        : await sb().from("comercial_prestadores").insert(campos);
      if (r.error) {
        if (String(r.error.message).includes("ux_comercial_prestadores_nome")) throw new Error("Já existe um prestador com esse nome.");
        if (String(r.error.message).includes("comercial_prestadores_uf")) throw new Error("UF com 2 letras (ex.: RJ).");
        throw r.error;
      }
    },
    onSuccess: () => {
      invalidar(qc);
      toast.success("Prestador salvo");
    },
    onError: (e: Error) => toast.error(mensagemErro(e, "Falha ao salvar o prestador")),
  });
}

export function useExcluirPrestador() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await sb().from("comercial_prestadores").delete().eq("id_prestador", id);
      if (error) throw error;
    },
    onSuccess: () => {
      invalidar(qc);
      toast.success("Prestador excluído");
    },
    onError: (e: Error) => toast.error(mensagemErro(e, "Falha ao excluir o prestador")),
  });
}

/** Os custos (só o gestor de preços lê; para os outros a RLS devolve vazio). */
export function useCustosExames(habilitado = true) {
  return useQuery({
    queryKey: CHAVE_CUSTOS,
    enabled: habilitado,
    queryFn: async (): Promise<CustoExame[]> => {
      const { data, error } = await sb().from("comercial_prestador_exames").select("id_prestador, id_preco, custo, funcao");
      if (error) throw error;
      return ((data ?? []) as CustoExame[]).map((c) => ({ ...c, custo: Number(c.custo) || 0, funcao: c.funcao || null }));
    },
  });
}

/** Grava o custo de um exame num prestador. Sem custo e sem função = tira (o prestador não faz o exame). */
export function useSalvarCustoExame() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (c: CustoExame) => {
      const funcao = c.funcao?.trim() || null;
      const custo = Math.max(0, Math.round(Number(c.custo || 0) * 100) / 100);
      const r = !funcao && !(custo > 0)
        ? await sb().from("comercial_prestador_exames").delete().eq("id_prestador", c.id_prestador).eq("id_preco", c.id_preco)
        : await sb().from("comercial_prestador_exames").upsert({ id_prestador: c.id_prestador, id_preco: c.id_preco, custo, funcao }, { onConflict: "id_prestador,id_preco" });
      if (r.error) throw r.error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: CHAVE_CUSTOS });
      qc.invalidateQueries({ queryKey: CHAVE_SUGERIDOS });
    },
    onError: (e: Error) => toast.error(mensagemErro(e, "Falha ao gravar o custo do exame")),
  });
}

/** O preço sugerido e o piso de cada exame na marca: pelo prestador escolhido ou o mais barato de cada exame. */
export function useExamesSugeridos(marca: MarcaOrcamento, idPrestador: string | null | undefined, habilitado = true) {
  return useQuery({
    queryKey: [...CHAVE_SUGERIDOS, marca, idPrestador ?? ""],
    enabled: habilitado,
    staleTime: 60_000,
    queryFn: async (): Promise<ExamesSugeridos> => {
      const { data, error } = await sb().rpc("comercial_exames_sugeridos", { p_marca: marca, p_id_prestador: idPrestador || null });
      if (error) throw error;
      const r = (data ?? {}) as ExamesSugeridos;
      const exames: ExamesSugeridos["exames"] = {};
      for (const [id, s] of Object.entries(r.exames ?? {})) {
        exames[id] = { ...s, preco: Number(s.preco) || 0, piso: Number(s.piso) || 0, ...(s.custo != null ? { custo: Number(s.custo) } : {}) };
      }
      return { idVersao: r.idVersao ?? null, estimado: !!r.estimado, exames, ...(r.erro ? { erro: r.erro } : {}) };
    },
  });
}
