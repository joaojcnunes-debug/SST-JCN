"use client";

// Comercial › Orçamentos › Produtos (0.3.417, banco v425 — Etapa 5 do orçamento): os produtos de revenda (EPI, extintores,
// sinalização, kits…) com o custo de compra, e a lista para o item do orçamento com o preço sugerido. RLS: só o gestor de preços
// lê e grava o cadastro; a vendedora recebe a lista SEM o custo pela comercial_produtos_lista.

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { mensagemErro } from "@/lib/errors";
import { useUserStore } from "@/lib/store";
import type { ProdutoDisponivel } from "@/lib/orcamentos/modelo";

// A tabela da v425 ainda não está no tipo `Database`.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const sb = () => createSupabaseBrowserClient() as any;

const CHAVE_PRODUTOS = ["comercial-produtos"];
const CHAVE_LISTA = ["comercial-produtos-lista"];

/** Erro com o texto já escrito para o usuário (mensagemErro repassa o `code` "mensagem_usuario"). */
const paraUsuario = (msg: string) => Object.assign(new Error(msg), { code: "mensagem_usuario" });

/** As categorias sugeridas (o campo aceita outra). */
export const CATEGORIAS_PRODUTO = ["EPI", "Extintor e recarga", "Placa de sinalização", "Kit de primeiros socorros", "Material de treinamento", "Outros"];

export interface ProdutoRevenda {
  id_produto: string;
  nome: string;
  categoria: string | null;
  unidade: string;
  ca_numero: string | null;
  fornecedor: string | null;
  custo_compra: number;
  frete_unidade: number;
  prazo_dias: number | null;
  observacao: string | null;
  ativo: boolean;
}

export type ProdutoParaGravar = Omit<ProdutoRevenda, "id_produto"> & { id_produto?: string | null };

const invalidar = (qc: ReturnType<typeof useQueryClient>) => {
  qc.invalidateQueries({ queryKey: CHAVE_PRODUTOS });
  qc.invalidateQueries({ queryKey: CHAVE_LISTA });
  // O preço sugerido dos itens com produto muda junto.
  qc.invalidateQueries({ queryKey: ["comercial-precificar"] });
};

export function useProdutosRevenda(habilitado = true) {
  return useQuery({
    queryKey: CHAVE_PRODUTOS,
    enabled: habilitado,
    queryFn: async (): Promise<ProdutoRevenda[]> => {
      const { data, error } = await sb().from("comercial_produtos").select("*").order("categoria").order("nome");
      if (error) throw error;
      return ((data ?? []) as ProdutoRevenda[]).map((p) => ({
        ...p,
        custo_compra: Number(p.custo_compra) || 0,
        frete_unidade: Number(p.frete_unidade) || 0,
        prazo_dias: p.prazo_dias == null ? null : Number(p.prazo_dias),
      }));
    },
  });
}

export function useSalvarProdutoRevenda() {
  const qc = useQueryClient();
  const nome = useUserStore((s) => s.user?.nome ?? null);
  return useMutation({
    mutationFn: async (p: ProdutoParaGravar) => {
      const r2 = (x: unknown) => Math.max(0, Math.round(Number(x || 0) * 100) / 100);
      const campos = {
        nome: p.nome.trim(),
        categoria: p.categoria?.trim() || null,
        unidade: p.unidade?.trim() || "unidade",
        ca_numero: p.ca_numero?.trim() || null,
        fornecedor: p.fornecedor?.trim() || null,
        custo_compra: r2(p.custo_compra),
        frete_unidade: r2(p.frete_unidade),
        prazo_dias: p.prazo_dias == null || Number.isNaN(Number(p.prazo_dias)) ? null : Math.max(0, Math.round(Number(p.prazo_dias))),
        observacao: p.observacao?.trim() || null,
        ativo: p.ativo,
        atualizado_por: nome,
      };
      const r = p.id_produto
        ? await sb().from("comercial_produtos").update(campos).eq("id_produto", p.id_produto)
        : await sb().from("comercial_produtos").insert({ ...campos, criado_por: nome });
      if (r.error) {
        if (String(r.error.message).includes("ux_comercial_produtos_nome")) throw paraUsuario("Já existe um produto com esse nome.");
        throw r.error;
      }
    },
    onSuccess: () => {
      invalidar(qc);
      toast.success("Produto salvo");
    },
    onError: (e: Error) => toast.error(mensagemErro(e, "Falha ao salvar o produto")),
  });
}

export function useExcluirProdutoRevenda() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await sb().from("comercial_produtos").delete().eq("id_produto", id);
      if (error) throw error;
    },
    onSuccess: () => {
      invalidar(qc);
      toast.success("Produto excluído");
    },
    onError: (e: Error) => toast.error(mensagemErro(e, "Falha ao excluir o produto")),
  });
}

/** A lista dos produtos ativos para o item do orçamento, com o preço sugerido de 1 unidade (todo o Comercial; o custo só o gestor). */
export function useProdutosLista(marca: string, habilitado = true) {
  return useQuery({
    queryKey: [...CHAVE_LISTA, marca],
    enabled: habilitado && !!marca,
    staleTime: 60_000,
    queryFn: async (): Promise<{ aviso: string | null; produtos: ProdutoDisponivel[] }> => {
      const { data, error } = await sb().rpc("comercial_produtos_lista", { p_marca: marca });
      if (error) throw error;
      const d = (data ?? {}) as { aviso?: string | null; produtos?: ProdutoDisponivel[] };
      return {
        aviso: d.aviso ?? null,
        produtos: (d.produtos ?? []).map((p) => ({ ...p, preco: p.preco == null ? null : Number(p.preco), piso: p.piso == null ? null : Number(p.piso) })),
      };
    },
  });
}
