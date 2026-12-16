"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { mensagemErro } from "@/lib/errors";
import { useUserStore } from "@/lib/store";
import type { ColaboradorChabra } from "@/lib/supabase/types";
import type { RhResponsavel, RhSetor } from "@/lib/ferias/tipos";
import { CONFIG_PADRAO, type FeriasConfig, type Parcela, type Periodo } from "@/lib/ferias/regras";
import type { PessoaImport } from "@/lib/ferias/importar-planilha";
import type { Escala, EscalaImport } from "@/lib/ferias/escala";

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
  /** v412: gestor direto (outro colaborador). */
  id_gestor?: string | null;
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

// ─── Etapa 2 (0.3.398, v411): prazos, períodos, parcelas e importação ────────────────────────────────

const KEY_CFG = ["rh-ferias-config"] as const;
const KEY_PER = ["rh-periodos"] as const;
const KEY_PARC = ["rh-parcelas"] as const;

export function useFeriasConfig() {
  return useQuery({
    queryKey: KEY_CFG,
    staleTime: STALE,
    queryFn: async (): Promise<FeriasConfig> => {
      const sb = createSupabaseBrowserClient();
      const { data, error } = await sb.from("rh_ferias_config").select("dias_ideal, dias_gestor, dias_maxima").eq("id", 1).maybeSingle();
      if (error) throw error;
      return (data as FeriasConfig | null) ?? CONFIG_PADRAO;
    },
  });
}

export function useSalvarFeriasConfig() {
  const qc = useQueryClient();
  const email = useUserStore((s) => s.user?.email ?? null);
  return useMutation({
    mutationFn: async (cfg: FeriasConfig) => {
      const sb = createSupabaseBrowserClient();
      const { error } = await sb
        .from("rh_ferias_config")
        .update({ ...cfg, atualizado_por: email, atualizado_em: new Date().toISOString() } as never)
        .eq("id", 1);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: KEY_CFG }); toast.success("Prazos salvos."); },
    onError: (e: Error) => toast.error(mensagemErro(e, "Não foi possível salvar os prazos.")),
  });
}

/**
 * Períodos que a pessoa alcança (RLS). Antes de ler, pede ao banco os períodos que faltam (rh_garantir_periodos:
 * o primeiro pela admissão e os seguintes emendando), para a tela nunca mostrar um período vencido sem existir.
 */
export function useRhPeriodos() {
  return useQuery({
    queryKey: KEY_PER,
    staleTime: STALE,
    queryFn: async (): Promise<Periodo[]> => {
      const sb = createSupabaseBrowserClient();
      await sb.rpc("rh_garantir_periodos" as never);
      const { data, error } = await sb.from("rh_periodos").select("id_periodo, id_colaborador, inicio, fim, dias_direito, observacao").order("inicio");
      if (error) throw error;
      return (data ?? []) as unknown as Periodo[];
    },
  });
}

export function useRhParcelas() {
  return useQuery({
    queryKey: KEY_PARC,
    staleTime: STALE,
    queryFn: async (): Promise<Parcela[]> => {
      const sb = createSupabaseBrowserClient();
      const { data, error } = await sb.from("rh_ferias_parcelas").select("id_parcela, id_periodo, inicio, dias, observacao").order("inicio");
      if (error) throw error;
      return (data ?? []) as unknown as Parcela[];
    },
  });
}

function useInvalidarFerias() {
  const qc = useQueryClient();
  return () => {
    for (const k of [KEY_PER, KEY_PARC, KEY_COLAB, KEY_COLAB_EQUIP]) qc.invalidateQueries({ queryKey: k });
  };
}

/** Grava as parcelas de um período: apaga as que saíram, altera as que ficaram e cria as novas. */
export function useSalvarParcelas() {
  const invalidar = useInvalidarFerias();
  const email = useUserStore((s) => s.user?.email ?? null);
  return useMutation({
    mutationFn: async (p: { id_periodo: string; antes: Parcela[]; depois: { id_parcela?: string; inicio: string; dias: number; observacao?: string | null }[] }) => {
      const sb = createSupabaseBrowserClient();
      const ficam = new Set(p.depois.map((d) => d.id_parcela).filter(Boolean));
      const sair = p.antes.filter((a) => !ficam.has(a.id_parcela)).map((a) => a.id_parcela);
      // Apaga primeiro: assim a trava de "3 parcelas / soma até o direito" conta só o que fica.
      if (sair.length) {
        const { error } = await sb.from("rh_ferias_parcelas").delete().in("id_parcela", sair);
        if (error) throw error;
      }
      const agora = new Date().toISOString();
      for (const d of p.depois.filter((x) => x.id_parcela)) {
        const a = p.antes.find((x) => x.id_parcela === d.id_parcela);
        if (a && a.inicio === d.inicio && a.dias === d.dias && (a.observacao ?? "") === (d.observacao ?? "")) continue;
        const { error } = await sb
          .from("rh_ferias_parcelas")
          .update({ inicio: d.inicio, dias: d.dias, observacao: d.observacao ?? null, atualizado_por: email, atualizado_em: agora } as never)
          .eq("id_parcela", d.id_parcela as string);
        if (error) throw error;
      }
      const novas = p.depois.filter((x) => !x.id_parcela);
      if (novas.length) {
        const { error } = await sb
          .from("rh_ferias_parcelas")
          .insert(novas.map((n) => ({ id_periodo: p.id_periodo, inicio: n.inicio, dias: n.dias, observacao: n.observacao ?? null, criado_por: email })) as never);
        if (error) throw error;
      }
    },
    onSuccess: () => { invalidar(); toast.success("Férias salvas."); },
    onError: (e: Error) => { invalidar(); toast.error(mensagemErro(e, "Não foi possível salvar as férias.")); },
  });
}

/** Só o RH: corrige o início/fim/direito de um período (a planilha usa datas próprias, não a admissão). */
export function useSalvarPeriodo() {
  const invalidar = useInvalidarFerias();
  return useMutation({
    mutationFn: async (p: { id_periodo: string; inicio: string; fim: string; dias_direito: number; observacao: string | null }) => {
      const sb = createSupabaseBrowserClient();
      const { error } = await sb
        .from("rh_periodos")
        .update({ inicio: p.inicio, fim: p.fim, dias_direito: p.dias_direito, observacao: p.observacao } as never)
        .eq("id_periodo", p.id_periodo);
      if (error) {
        if (error.code === "23505") throw new Error("Esta pessoa já tem um período começando nessa data.");
        throw error;
      }
    },
    onSuccess: () => { invalidar(); toast.success("Período salvo."); },
    onError: (e: Error) => toast.error(mensagemErro(e, "Não foi possível salvar o período.")),
  });
}

/** Só o RH: apaga um período (e as férias dele). Os automáticos voltam se faltarem. */
export function useExcluirPeriodo() {
  const invalidar = useInvalidarFerias();
  return useMutation({
    mutationFn: async (id_periodo: string) => {
      const sb = createSupabaseBrowserClient();
      const { error } = await sb.from("rh_periodos").delete().eq("id_periodo", id_periodo);
      if (error) throw error;
    },
    onSuccess: () => { invalidar(); toast.success("Período apagado."); },
    onError: (e: Error) => toast.error(mensagemErro(e, "Não foi possível apagar o período.")),
  });
}

export function useImportarFerias() {
  const invalidar = useInvalidarFerias();
  return useMutation({
    mutationFn: async (p: { id_unidade: string; id_setor: string; pessoas: PessoaImport[] }) => {
      const sb = createSupabaseBrowserClient();
      const linhas = p.pessoas.map((x) => ({ nome: x.nome, admissao: x.admissao, periodos: x.periodos }));
      const { data, error } = await sb.rpc("rh_importar_ferias" as never, { p_id_unidade: p.id_unidade, p_id_setor: p.id_setor, p_linhas: linhas } as never);
      if (error) throw error;
      return data as unknown as { novos: number; atualizados: number; periodos: number; parcelas: number };
    },
    onSuccess: () => invalidar(),
    onError: (e: Error) => toast.error(mensagemErro(e, "Não foi possível importar a planilha.")),
  });
}

// ─── Etapa 3 (0.3.399, v412): escala 5x2 ─────────────────────────────────────────────────────────────

const KEY_ESC = ["rh-escalas"] as const;

/** Escalas que a pessoa alcança (RLS: RH tudo; responsável o seu setor), todas as datas. */
export function useRhEscalas() {
  return useQuery({
    queryKey: KEY_ESC,
    staleTime: STALE,
    queryFn: async (): Promise<Escala[]> => {
      const sb = createSupabaseBrowserClient();
      const { data, error } = await sb
        .from("rh_escalas")
        .select("id_escala, id_colaborador, vale_desde, tipo, entrada, saida, almoco, almoco_livre, combinado, observacao")
        .order("vale_desde", { ascending: false });
      if (error) throw error;
      // O banco devolve time como "07:36:00": a tela usa "07:36".
      return ((data ?? []) as unknown as Escala[]).map((e) => ({
        ...e, entrada: e.entrada.slice(0, 5), saida: e.saida.slice(0, 5), almoco: e.almoco ? e.almoco.slice(0, 5) : null,
      }));
    },
  });
}

export type EscalaInput = {
  id_escala?: string;
  id_colaborador: string;
  vale_desde: string;
  entrada: string;
  saida: string;
  almoco: string | null;
  almoco_livre: boolean;
  combinado: boolean;
  observacao: string | null;
};

export function useSalvarEscala() {
  const qc = useQueryClient();
  const email = useUserStore((s) => s.user?.email ?? null);
  return useMutation({
    mutationFn: async (e: EscalaInput) => {
      const sb = createSupabaseBrowserClient();
      const linha = {
        id_colaborador: e.id_colaborador, vale_desde: e.vale_desde, entrada: e.entrada, saida: e.saida,
        almoco: e.almoco_livre ? null : e.almoco, almoco_livre: e.almoco_livre, combinado: e.combinado, observacao: e.observacao,
      };
      const { error } = e.id_escala
        ? await sb.from("rh_escalas").update({ ...linha, atualizado_por: email, atualizado_em: new Date().toISOString() } as never).eq("id_escala", e.id_escala)
        : await sb.from("rh_escalas").insert({ ...linha, criado_por: email } as never);
      if (error) {
        if (error.code === "23505") throw new Error("Esta pessoa já tem uma escala começando nessa data.");
        if (error.code === "23514") throw new Error("Confira os horários: a saída depois da entrada e o almoço dentro do horário.");
        throw error;
      }
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: KEY_ESC }); toast.success("Escala salva."); },
    onError: (e: Error) => toast.error(mensagemErro(e, "Não foi possível salvar a escala.")),
  });
}

export function useExcluirEscala() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id_escala: string) => {
      const sb = createSupabaseBrowserClient();
      const { error } = await sb.from("rh_escalas").delete().eq("id_escala", id_escala);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: KEY_ESC }); toast.success("Escala apagada."); },
    onError: (e: Error) => toast.error(mensagemErro(e, "Não foi possível apagar a escala.")),
  });
}

/** Grava a aba de escala da planilha (só RH). `gestores`: texto da planilha → nome completo escolhido na prévia. */
export function useImportarEscala() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (p: { id_unidade: string; id_setor: string; vale_desde: string; pessoas: EscalaImport[]; gestores: Record<string, string> }) => {
      const sb = createSupabaseBrowserClient();
      const linhas = p.pessoas.map((x) => ({
        nome: x.nome, gestor: x.gestorTexto ? p.gestores[x.gestorTexto] || null : null,
        entrada: x.entrada, saida: x.saida, almoco: x.almoco, almoco_livre: x.almoco_livre, combinado: x.combinado,
      }));
      const { data, error } = await sb.rpc("rh_importar_escala" as never, {
        p_id_unidade: p.id_unidade, p_id_setor: p.id_setor, p_vale_desde: p.vale_desde, p_linhas: linhas,
      } as never);
      if (error) throw error;
      return data as unknown as { novos: number; escalas: number; gestores: number };
    },
    onSuccess: () => { for (const k of [KEY_ESC, KEY_COLAB, KEY_COLAB_EQUIP, KEY_PER]) qc.invalidateQueries({ queryKey: k }); },
    onError: (e: Error) => toast.error(mensagemErro(e, "Não foi possível importar a escala.")),
  });
}

/** Troca só o gestor de um colaborador (RH, ou responsável do setor dele). */
export function useSalvarGestor() {
  const invalidar = useInvalidar();
  return useMutation({
    mutationFn: async (p: { id_colaborador: string; id_gestor: string | null }) => {
      const sb = createSupabaseBrowserClient();
      const { error } = await sb
        .from("colaboradores_chabra")
        .update({ id_gestor: p.id_gestor, updated_at: new Date().toISOString() } as never)
        .eq("id_colaborador", p.id_colaborador);
      if (error) throw error;
    },
    onSuccess: () => { invalidar(); toast.success("Gestor salvo."); },
    onError: (e: Error) => toast.error(mensagemErro(e, "Não foi possível salvar o gestor.")),
  });
}
