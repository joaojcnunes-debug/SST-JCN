"use client";

// Comercial › assistente IA (0.3.373, banco v393): gerar (rota do servidor), histórico dos textos, saldo do dia e o quadro
// de uso do gestor. 0.3.374 (etapa 2): também do cartão das Oportunidades (histórico por id_empresa).
// 0.3.375 (etapa 3, banco v394): a consulta da prospecção pelo CNPJ, a base de conhecimento e as regras de serviço (só o
// gestor de preços grava; a RLS confere).

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { mensagemErro } from "@/lib/errors";
import type { AcaoIa, TextoGerado } from "@/lib/comercial/ia/prompts";
import type { LinhaUso } from "@/lib/comercial/ia/uso";
import type { ItemBase } from "@/lib/comercial/ia/conhecimento";
import type { Prospeccao, RegraServico } from "@/lib/comercial/ia/prospectar";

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
/** De quem é o histórico: um orçamento ou (0.3.374) o cartão de uma empresa/grupo das Oportunidades. */
export interface AlvoIa {
  idOrcamento?: string | null;
  idEmpresa?: string | null;
}
const chaveTextos = (a: AlvoIa) => ["comercial-ia-textos", a.idOrcamento ? `orc:${a.idOrcamento}` : `emp:${a.idEmpresa ?? ""}`];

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

export function useTextosIa(alvo: AlvoIa) {
  return useQuery({
    queryKey: chaveTextos(alvo),
    enabled: !!(alvo.idOrcamento || alvo.idEmpresa),
    queryFn: async (): Promise<TextoIa[]> => {
      let q = sb().from("comercial_ia_textos").select("*");
      q = alvo.idOrcamento ? q.eq("id_orcamento", alvo.idOrcamento) : q.eq("id_empresa", alvo.idEmpresa).is("id_orcamento", null);
      const { data, error } = await q.order("criado_em", { ascending: false }).limit(30);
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

/** O pedido: a ação e o alvo; no cartão, o cartão em texto (`dadosDoCartao`) e, nas perguntas, os ids das marcadas. */
export interface PedidoIa extends AlvoIa {
  acao: AcaoIa;
  cartao?: unknown;
  perguntas?: string[];
  /** 0.3.375: a dúvida do cliente (ação "duvida") e o CNPJ da prospecção (ação "prospectar"). */
  pergunta?: string;
  cnpj?: string;
}

export function useGerarIa() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (p: PedidoIa): Promise<ResultadoIa> => {
      const res = await fetch("/api/comercial/ia", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ acao: p.acao, id_orcamento: p.idOrcamento ?? undefined, id_empresa: p.idEmpresa ?? undefined, cartao: p.cartao, perguntas: p.perguntas, pergunta: p.pergunta, cnpj: p.cnpj }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(typeof j?.error === "string" ? j.error : "A IA não respondeu agora. Tente de novo.");
      return j.data as ResultadoIa;
    },
    onSuccess: (_r, v) => {
      qc.invalidateQueries({ queryKey: chaveTextos(v) });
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
    mutationFn: async ({ idTexto, final }: { idTexto: string; final: TextoGerado; alvo: AlvoIa }) => {
      const { error } = await sb().rpc("comercial_ia_usar_texto", { p_id_texto: idTexto, p_final: final });
      if (error) throw error;
    },
    onSuccess: (_r, v) => qc.invalidateQueries({ queryKey: chaveTextos(v.alvo) }),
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

// ── 0.3.375: prospecção pelo CNPJ ────────────────────────────────────────────────────────────────────────────────────────

/** A consulta (sem IA, não gasta o limite): empresa na Receita, grau de risco e os serviços das regras. */
export function useConsultaProspeccao(cnpj: string | null) {
  return useQuery({
    queryKey: ["comercial-prospeccao", cnpj],
    enabled: !!cnpj,
    retry: false,
    staleTime: 10 * 60 * 1000,
    queryFn: async (): Promise<Prospeccao> => {
      const res = await fetch(`/api/comercial/prospectar?cnpj=${encodeURIComponent(cnpj ?? "")}`);
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(typeof j?.error === "string" ? j.error : "Não foi possível consultar o CNPJ agora.");
      return j.data as Prospeccao;
    },
  });
}

// ── 0.3.375: base de conhecimento e regras de serviço (cadastro do gestor de preços) ─────────────────────────────────────

const CHAVE_BASE = ["comercial-ia-base"];
const CHAVE_REGRAS = ["comercial-ia-regras"];

export type ItemBaseIa = ItemBase & { atualizado_por: string | null; atualizado_em: string };
export type RegraServicoIa = RegraServico & { atualizado_por: string | null; atualizado_em: string };

export function useBaseIa() {
  return useQuery({
    queryKey: CHAVE_BASE,
    queryFn: async (): Promise<ItemBaseIa[]> => {
      const { data, error } = await sb().from("comercial_ia_base").select("*").order("ordem").order("titulo");
      if (error) throw error;
      return (data ?? []) as ItemBaseIa[];
    },
  });
}

export function useRegrasIa() {
  return useQuery({
    queryKey: CHAVE_REGRAS,
    queryFn: async (): Promise<RegraServicoIa[]> => {
      const { data, error } = await sb().from("comercial_ia_regras_servicos").select("*").order("ordem").order("servico");
      if (error) throw error;
      return (data ?? []) as RegraServicoIa[];
    },
  });
}

/** Salva (insere sem id, atualiza com id) ou apaga uma linha da base ou das regras. */
function useCadastroIa<T extends { id?: string }>(tabela: string, chave: string[], rotulo: string) {
  const qc = useQueryClient();
  const salvar = useMutation({
    mutationFn: async (linha: T) => {
      const { id, ...resto } = linha;
      const q = id ? sb().from(tabela).update(resto).eq("id", id) : sb().from(tabela).insert(resto);
      const { error } = await q;
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: chave });
      toast.success(`${rotulo} salvo`);
    },
    onError: (e) => toast.error(mensagemErro(e, `Não foi possível salvar: ${rotulo.toLowerCase()}.`)),
  });
  const apagar = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await sb().from(tabela).delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: chave }),
    onError: (e) => toast.error(mensagemErro(e, `Não foi possível apagar: ${rotulo.toLowerCase()}.`)),
  });
  return { salvar, apagar };
}

export type NovoItemBase = Pick<ItemBase, "titulo" | "texto" | "fonte" | "ativo" | "ordem"> & { id?: string };
export type NovaRegra = Pick<RegraServico, "servico" | "motivo" | "graus" | "obrigatorio" | "ativo" | "ordem"> & { id?: string };

export const useCadastroBaseIa = () => useCadastroIa<NovoItemBase>("comercial_ia_base", CHAVE_BASE, "Assunto");
export const useCadastroRegrasIa = () => useCadastroIa<NovaRegra>("comercial_ia_regras_servicos", CHAVE_REGRAS, "Regra");
