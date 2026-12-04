"use client";

// Comercial › Orçamentos (0.3.339, banco v375): catálogo de preços e orçamentos com versões. A RLS
// (comercial_pode_usar) recorta quem lê e grava; as regras dos modelos estão em lib/orcamentos/modelo.ts.

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { mensagemErro } from "@/lib/errors";
import { useUserStore } from "@/lib/store";
import type { MarcaOrcamento } from "@/lib/orcamentos/marcas";
import type { LinhaPainel } from "@/lib/orcamentos/painel";
import {
  dadosParaModelo,
  totalOrcamento,
  type DadosOrcamento,
  type ModeloPronto,
  type ModeloOrcamento,
  type Orcamento,
  type PedidoAprovacao,
  type PrecoCatalogo,
  type SituacaoOrcamento,
} from "@/lib/orcamentos/modelo";

// As tabelas da v375 ainda não estão no tipo `Database`.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const sb = () => createSupabaseBrowserClient() as any;

const CHAVE_CATALOGO = ["comercial-catalogo-precos"];
const CHAVE_ORCAMENTOS = ["comercial-orcamentos"];
const CHAVE_MODELOS = ["comercial-modelos-orcamento"];

// ── Catálogo de modelos prontos (0.3.342, banco v377) ──

export function useModelosProntos() {
  return useQuery({
    queryKey: CHAVE_MODELOS,
    queryFn: async (): Promise<ModeloPronto[]> => {
      const { data, error } = await sb().from("comercial_modelos_orcamento").select("*").order("ordem").order("nome");
      if (error) throw error;
      return ((data ?? []) as ModeloPronto[]).map((m) => ({ ...m, dados: (m.dados ?? { data: "" }) as DadosOrcamento }));
    },
  });
}

export interface ModeloParaGravar {
  /** Com id, substitui o modelo (mesmo nome ou edição); sem id, cria. */
  id_modelo?: string | null;
  nome: string;
  descricao?: string | null;
  /** Só o nome, a descrição e o ativo (edição no catálogo): o conteúdo fica como está. */
  soCabecalho?: boolean;
  marca?: MarcaOrcamento;
  modelo?: ModeloOrcamento;
  dados?: DadosOrcamento;
  ativo?: boolean;
}

export function useSalvarModeloPronto() {
  const qc = useQueryClient();
  const nome = useUserStore((s) => s.user?.nome ?? null);
  return useMutation({
    mutationFn: async (m: ModeloParaGravar) => {
      const cabecalho = { nome: m.nome.trim(), descricao: m.descricao?.trim() || null, ativo: m.ativo ?? true, atualizado_por: nome };
      const campos = m.soCabecalho
        ? cabecalho
        : { ...cabecalho, marca: m.marca, modelo: m.modelo, dados: dadosParaModelo(m.dados ?? { data: "" }) };
      const r = m.id_modelo
        ? await sb().from("comercial_modelos_orcamento").update(campos).eq("id_modelo", m.id_modelo)
        : await sb().from("comercial_modelos_orcamento").insert({ ...campos, criado_por: nome });
      if (r.error) {
        if (String(r.error.message).includes("ux_comercial_modelos_orcamento_nome")) throw new Error("Já existe um modelo com esse nome.");
        throw r.error;
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: CHAVE_MODELOS }),
    onError: (e: Error) => toast.error(mensagemErro(e, "Falha ao gravar o modelo")),
  });
}

export function useExcluirModeloPronto() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await sb().from("comercial_modelos_orcamento").delete().eq("id_modelo", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: CHAVE_MODELOS }),
    onError: (e: Error) => toast.error(mensagemErro(e, "Falha ao excluir o modelo")),
  });
}

export function useCatalogoPrecos() {
  return useQuery({
    queryKey: CHAVE_CATALOGO,
    queryFn: async (): Promise<PrecoCatalogo[]> => {
      const { data, error } = await sb().from("comercial_catalogo_precos").select("*").order("tipo").order("ordem").order("nome");
      if (error) throw error;
      return ((data ?? []) as PrecoCatalogo[]).map((p) => ({ ...p, valor: Number(p.valor) }));
    },
  });
}

export function useSalvarPreco() {
  const qc = useQueryClient();
  const nome = useUserStore((s) => s.user?.nome ?? null);
  return useMutation({
    mutationFn: async (p: Partial<PrecoCatalogo> & Pick<PrecoCatalogo, "tipo" | "nome" | "valor" | "unidade">) => {
      const campos = {
        tipo: p.tipo,
        nome: p.nome.trim(),
        descricao: p.descricao?.trim() || null,
        unidade: p.unidade.trim() || "unidade",
        valor: p.valor,
        ativo: p.ativo ?? true,
        ordem: p.ordem ?? 0,
        atualizado_por: nome,
        // 0.3.369 (banco v389): modo, periodicidade e motivo (só o gestor muda modo e periodicidade; o banco confere).
        modo: p.modo ?? "manual",
        periodicidade_meses: p.periodicidade_meses ?? 0,
        motivo_valor_manual: p.motivo_valor_manual?.trim() || null,
        // 0.3.370 (v390): o serviço do Plano Essencial que o item precifica (só o gestor muda; quem não é manda o que já estava).
        servico_padrao: p.servico_padrao?.trim() || null,
      };
      const r = p.id_preco
        ? await sb().from("comercial_catalogo_precos").update(campos).eq("id_preco", p.id_preco)
        : await sb().from("comercial_catalogo_precos").insert(campos);
      if (r.error) {
        if (String(r.error.message).includes("ux_comercial_catalogo_precos_nome")) throw new Error("Já existe um item com esse nome nesse tipo.");
        if (String(r.error.message).includes("ux_comercial_catalogo_precos_servico_padrao")) throw new Error("Outro item já está ligado a esse serviço do plano.");
        throw r.error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: CHAVE_CATALOGO });
      qc.invalidateQueries({ queryKey: ["comercial-precificar"] });
      qc.invalidateQueries({ queryKey: ["comercial-precos-referencia"] });
    },
    onError: (e: Error) => toast.error(mensagemErro(e, "Falha ao gravar o preço")),
  });
}

export function useExcluirPreco() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await sb().from("comercial_catalogo_precos").delete().eq("id_preco", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: CHAVE_CATALOGO }),
    onError: (e: Error) => toast.error(mensagemErro(e, "Falha ao excluir o preço")),
  });
}

const comoOrcamento = (o: Orcamento): Orcamento => ({ ...o, total: Number(o.total), dados: (o.dados ?? { data: o.criado_em.slice(0, 10) }) as DadosOrcamento });

export function useOrcamentos() {
  return useQuery({
    queryKey: CHAVE_ORCAMENTOS,
    queryFn: async (): Promise<Orcamento[]> => {
      const { data, error } = await sb().from("comercial_orcamentos").select("*").order("numero", { ascending: false }).order("versao", { ascending: false });
      if (error) throw error;
      return ((data ?? []) as Orcamento[]).map(comoOrcamento);
    },
  });
}

export function useOrcamento(id: string | null) {
  return useQuery({
    queryKey: [...CHAVE_ORCAMENTOS, id],
    enabled: !!id,
    queryFn: async (): Promise<Orcamento | null> => {
      const { data, error } = await sb().from("comercial_orcamentos").select("*").eq("id_orcamento", id).maybeSingle();
      if (error) throw error;
      return data ? comoOrcamento(data as Orcamento) : null;
    },
  });
}

export interface OrcamentoParaGravar {
  id_orcamento?: string | null;
  id_empresa: string | null;
  cliente_nome: string;
  cliente_cnpj: string | null;
  cidade: string | null;
  marca: MarcaOrcamento;
  modelo: ModeloOrcamento;
  dados: DadosOrcamento;
}

/** Grava o rascunho (novo ou o mesmo). Devolve o id. */
export function useSalvarOrcamento() {
  const qc = useQueryClient();
  const nome = useUserStore((s) => s.user?.nome ?? null);
  return useMutation({
    mutationFn: async (o: OrcamentoParaGravar): Promise<string> => {
      const campos = {
        id_empresa: o.id_empresa,
        cliente_nome: o.cliente_nome.trim(),
        cliente_cnpj: o.cliente_cnpj?.trim() || null,
        cidade: o.cidade?.trim() || null,
        marca: o.marca,
        modelo: o.modelo,
        dados: o.dados,
        total: totalOrcamento(o.modelo, o.dados),
      };
      if (o.id_orcamento) {
        const { error } = await sb().from("comercial_orcamentos").update(campos).eq("id_orcamento", o.id_orcamento);
        if (error) throw error;
        return o.id_orcamento;
      }
      const { data, error } = await sb().from("comercial_orcamentos").insert({ ...campos, criado_por: nome }).select("id_orcamento").single();
      if (error) throw error;
      return (data as { id_orcamento: string }).id_orcamento;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: CHAVE_ORCAMENTOS }),
    onError: (e: Error) => toast.error(mensagemErro(e, "Falha ao gravar o orçamento")),
  });
}

/** Uma versão nova (rascunho) de um orçamento já enviado/decidido: mesmo número, versão + 1. Devolve o id novo. */
export function useNovaVersao() {
  const qc = useQueryClient();
  const nome = useUserStore((s) => s.user?.nome ?? null);
  return useMutation({
    mutationFn: async (o: Orcamento): Promise<string> => {
      const { data: ult, error: e1 } = await sb().from("comercial_orcamentos").select("versao").eq("numero", o.numero).order("versao", { ascending: false }).limit(1).single();
      if (e1) throw e1;
      const { data, error } = await sb()
        .from("comercial_orcamentos")
        .insert({
          numero: o.numero,
          versao: (ult as { versao: number }).versao + 1,
          id_orcamento_origem: o.id_orcamento,
          id_empresa: o.id_empresa,
          cliente_nome: o.cliente_nome,
          cliente_cnpj: o.cliente_cnpj,
          cidade: o.cidade,
          marca: o.marca,
          modelo: o.modelo,
          dados: o.dados,
          total: o.total,
          criado_por: nome,
        })
        .select("id_orcamento")
        .single();
      if (error) throw error;
      return (data as { id_orcamento: string }).id_orcamento;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: CHAVE_ORCAMENTOS });
      toast.success("Versão nova criada (rascunho)");
    },
    onError: (e: Error) => toast.error(mensagemErro(e, "Falha ao criar a versão")),
  });
}

export function useMudarSituacao() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, situacao }: { id: string; situacao: SituacaoOrcamento }) => {
      const agora = new Date().toISOString();
      const extra =
        situacao === "enviado" ? { enviado_em: agora, decidido_em: null } : situacao === "rascunho" ? { enviado_em: null, decidido_em: null } : { decidido_em: agora };
      const { error } = await sb().from("comercial_orcamentos").update({ situacao, ...extra }).eq("id_orcamento", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: CHAVE_ORCAMENTOS }),
    onError: (e: Error) => toast.error(mensagemErro(e, "Falha ao mudar a situação")),
  });
}

export function useExcluirOrcamento() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error, count } = await sb().from("comercial_orcamentos").delete({ count: "exact" }).eq("id_orcamento", id);
      if (error) throw error;
      if (!count) throw new Error("Só rascunho pode ser excluído.");
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: CHAVE_ORCAMENTOS });
      toast.success("Rascunho excluído");
    },
    onError: (e: Error) => toast.error(mensagemErro(e, "Falha ao excluir")),
  });
}

// ── Aprovação de desconto (0.3.372, banco v392) ──
// O pedido, a decisão e o cancelamento são funções do banco (mudam a situação e avisam); a tabela só é lida.

const chavePedidos = (id: string) => ["comercial-orcamento-aprovacoes", id];

export function usePedidosAprovacao(idOrcamento: string | null) {
  return useQuery({
    queryKey: chavePedidos(idOrcamento ?? ""),
    enabled: !!idOrcamento,
    queryFn: async (): Promise<PedidoAprovacao[]> => {
      const { data, error } = await sb().from("comercial_orcamento_aprovacoes").select("*").eq("id_orcamento", idOrcamento).order("pedido_em", { ascending: false });
      if (error) throw error;
      return ((data ?? []) as PedidoAprovacao[]).map((p) => ({
        ...p,
        valor: Number(p.valor),
        sugerido: p.sugerido == null ? null : Number(p.sugerido),
        piso: p.piso == null ? null : Number(p.piso),
      }));
    },
  });
}

function useAcaoAprovacao<T>(fn: (v: T) => Promise<void>, ok: string, falha: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: CHAVE_ORCAMENTOS });
      qc.invalidateQueries({ queryKey: ["comercial-orcamento-aprovacoes"] });
      toast.success(ok);
    },
    onError: (e: Error) => toast.error(mensagemErro(e, falha)),
  });
}

export function usePedirAprovacao() {
  return useAcaoAprovacao(async ({ id, justificativa }: { id: string; justificativa: string }) => {
    const { error } = await sb().rpc("comercial_pedir_aprovacao", { p_id: id, p_justificativa: justificativa });
    if (error) throw error;
  }, "Pedido enviado aos gestores de preço", "Falha ao pedir a aprovação");
}

export function useDecidirAprovacao() {
  return useAcaoAprovacao(async ({ idAprovacao, decisao, comentario }: { idAprovacao: string; decisao: "aprovado" | "recusado"; comentario: string }) => {
    const { error } = await sb().rpc("comercial_decidir_aprovacao", { p_id_aprovacao: idAprovacao, p_decisao: decisao, p_comentario: comentario });
    if (error) throw error;
  }, "Decisão registrada", "Falha ao registrar a decisão");
}

export function useCancelarAprovacao() {
  return useAcaoAprovacao(async (idAprovacao: string) => {
    const { error } = await sb().rpc("comercial_cancelar_aprovacao", { p_id_aprovacao: idAprovacao });
    if (error) throw error;
  }, "Pedido cancelado", "Falha ao cancelar o pedido");
}

// ── Painel do comercial (0.3.372, v392; só o gestor de preços) ──

export function usePainelComercial(ano: number, marca: MarcaOrcamento | "", habilitado: boolean) {
  return useQuery({
    queryKey: ["comercial-painel", ano, marca],
    enabled: habilitado,
    queryFn: async (): Promise<LinhaPainel[]> => {
      const { data, error } = await sb().rpc("comercial_painel", { p_ano: ano, p_marca: marca || null });
      if (error) throw error;
      const num = (v: unknown) => (v == null ? null : Number(v));
      return ((data ?? []) as LinhaPainel[]).map((l) => ({
        ...l,
        total_aprovado: Number(l.total_aprovado) || 0,
        total_com_custo: Number(l.total_com_custo) || 0,
        desconto_medio: num(l.desconto_medio),
        margem: num(l.margem),
      }));
    },
  });
}
