"use client";

// Comercial › Orçamentos › Equipamentos (0.3.414, banco v423 — Etapa 4a do orçamento): os equipamentos de medição (próprios ou
// alugados) e o custo de 1 dia de uso, que a ficha de composição do serviço soma no custo. Só o gestor de preços lê e grava (RLS).
// Não confundir com useEquipamentos (módulo Equipamentos, o patrimônio da JCN por aparelho): aqui é o custo por tipo, para o preço.

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { mensagemErro } from "@/lib/errors";
import { useUserStore } from "@/lib/store";
import type { Equipamento } from "@/lib/precificacao/calcular";
import { atualizarValoresCalculados } from "./usePrecificacao";

// As tabelas da v423 ainda não estão no tipo `Database`.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const sb = () => createSupabaseBrowserClient() as any;

export const CHAVE_EQUIPAMENTOS = ["comercial-equipamentos"];

/** Erro com o texto já escrito para o usuário (mensagemErro repassa o `code` "mensagem_usuario"). */
const paraUsuario = (msg: string) => Object.assign(new Error(msg), { code: "mensagem_usuario" });

const NUM = ["valor_compra", "vida_util_anos", "calibracao_ano", "manutencao_ano", "dias_uso_ano", "diaria_locacao"] as const;

/** Os tipos sugeridos na tela (o campo aceita qualquer texto). */
export const TIPOS_EQUIPAMENTO = [
  "Dosímetro de ruído",
  "Decibelímetro",
  "Bomba de amostragem",
  "Medidor de stress térmico (IBUTG)",
  "Luxímetro",
  "Anemômetro",
  "Medidor de vibração",
  "Calibrador acústico",
  "Detector de gases",
] as const;

export function useEquipamentosComercial(habilitado = true) {
  return useQuery({
    queryKey: CHAVE_EQUIPAMENTOS,
    enabled: habilitado,
    queryFn: async (): Promise<Equipamento[]> => {
      const { data, error } = await sb().from("comercial_equipamentos").select("*").order("nome");
      if (error) throw error;
      return ((data ?? []) as Equipamento[]).map((e) => {
        const r = { ...e } as Record<string, unknown>;
        for (const c of NUM) r[c] = Number(r[c] ?? 0);
        return r as unknown as Equipamento;
      });
    },
  });
}

export type EquipamentoParaGravar = Omit<Equipamento, "id_equipamento"> & { id_equipamento?: string | null };

export function useSalvarEquipamentoComercial() {
  const qc = useQueryClient();
  const nome = useUserStore((s) => s.user?.nome ?? null);
  return useMutation({
    mutationFn: async (e: EquipamentoParaGravar) => {
      const campos: Record<string, unknown> = {
        nome: e.nome.trim(),
        tipo: e.tipo?.trim() || null,
        forma: e.forma,
        observacao: e.observacao?.trim() || null,
        ativo: e.ativo,
        atualizado_por: nome,
      };
      for (const c of NUM) campos[c] = Math.max(0, Number(e[c] ?? 0) || 0);
      const r = e.id_equipamento
        ? await sb().from("comercial_equipamentos").update(campos).eq("id_equipamento", e.id_equipamento)
        : await sb().from("comercial_equipamentos").insert({ ...campos, criado_por: nome });
      if (r.error) {
        if (String(r.error.message).includes("ux_comercial_equipamentos_nome")) throw paraUsuario("Já existe um equipamento com esse nome.");
        throw r.error;
      }
      // O custo do dia muda o preço dos serviços que usam o equipamento.
      await atualizarValoresCalculados(qc);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: CHAVE_EQUIPAMENTOS });
      toast.success("Equipamento salvo");
    },
    onError: (e: Error) => toast.error(mensagemErro(e, "Falha ao salvar o equipamento")),
  });
}

export function useExcluirEquipamentoComercial() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await sb().from("comercial_equipamentos").delete().eq("id_equipamento", id);
      if (error) {
        if (String(error.message).includes("comercial_catalogo_equipamentos")) {
          throw paraUsuario("O equipamento está na composição de um serviço do catálogo. Tire de lá antes, ou só desmarque \"Ativo\".");
        }
        throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: CHAVE_EQUIPAMENTOS });
      toast.success("Equipamento excluído");
    },
    onError: (e: Error) => toast.error(mensagemErro(e, "Falha ao excluir o equipamento")),
  });
}
