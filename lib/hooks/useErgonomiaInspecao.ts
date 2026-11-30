"use client";

// AEP e AET preenchidas dentro da inspeção (v259).
//
// O laudo nasce na tabela do próprio módulo (aep_relatorios / aet_relatorios)
// com `id_inspecao`, e as abas da inspeção usam os MESMOS editores do módulo.
// Desde 2026-10-05 o laudo já nasce com `enviado_modulo_em` preenchido, ou
// seja, cadastrado na lista do módulo AEP/AET. Laudo antigo com NULL só
// aparece na inspeção até "Enviar para o módulo". É o mesmo registro dos dois
// lados — editar em um reflete no outro na hora.

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { useUserStore } from "@/lib/store";
import { setorVazioAep } from "@/lib/hooks/useAep";
import { setorVazio as setorVazioAet } from "@/lib/hooks/useAet";
import { montarEnderecoEmpresa } from "@/lib/textos-padrao/variaveis";
import { gerarId } from "@/lib/utils";
import { excluirComLixeiraPorId } from "@/lib/hooks/useLixeira";
import type { Cargo, Empresa, InspecaoMaquina, Setor } from "@/lib/supabase/types";
import { grafiasCnpj, type LaudoDaEmpresa } from "@/lib/ergonomia/laudos-empresa";

export type TipoErgo = "aep" | "aet";

export const ROTULO_ERGO: Record<TipoErgo, string> = { aep: "AEP", aet: "AET" };
export const NOME_ERGO: Record<TipoErgo, string> = {
  aep: "Análise Ergonômica Preliminar",
  aet: "Análise Ergonômica do Trabalho",
};

export interface LaudoErgoDaInspecao {
  id_relatorio: string;
  status: string;
  enviado_modulo_em: string | null;
  updated_at: string | null;
}

const tabela = (t: TipoErgo) => `${t}_relatorios` as const;

// As colunas da v259 ainda não estão no tipo `Database`.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function db() { return createSupabaseBrowserClient() as any; }

export function useLaudoErgoDaInspecao(tipo: TipoErgo, idInspecao: string) {
  return useQuery({
    queryKey: ["ergo-inspecao", tipo, idInspecao],
    queryFn: async (): Promise<LaudoErgoDaInspecao | null> => {
      const { data, error } = await db()
        .from(tabela(tipo))
        .select("id_relatorio, status, enviado_modulo_em, updated_at")
        .eq("id_inspecao", idInspecao)
        .maybeSingle();
      if (error) throw error;
      return (data as LaudoErgoDaInspecao | null) ?? null;
    },
    enabled: !!idInspecao,
  });
}

/** Setores do laudo já preenchidos com o que a inspeção levantou. */
function setoresIniciais(
  tipo: TipoErgo,
  setores: Setor[],
  cargos: Cargo[],
  maquinas: InspecaoMaquina[]
) {
  return setores.map((s) => {
    const doSetor = cargos.filter((c) => c.id_setor === s.id_setor);
    if (tipo === "aep") {
      return {
        ...setorVazioAep(),
        nome_setor: s.setor_ghe,
        descricao_atividade: s.descricao ?? "",
        cargo: doSetor.map((c) => c.cargo).join(", "),
        cargos: doSetor.map((c) => ({
          id: crypto.randomUUID(),
          cargo: c.cargo,
          descricao: c.descricao ?? "",
          quantidade: 0,
        })),
      };
    }
    const maqs = maquinas
      .filter((m) => (m.ids_setores ?? []).includes(s.id_setor) || m.id_setor === s.id_setor)
      .map((m) => m.nome)
      .filter(Boolean);
    return {
      ...setorVazioAet(),
      nome_setor: s.setor_ghe,
      descricao_atividade: s.descricao ?? "",
      funcao: doSetor.map((c) => c.cargo).join(", "),
      maquinas_equipamentos: maqs.join(", "),
      cargos: doSetor.map((c) => ({ nome: c.cargo, descricao: c.descricao ?? "", quantidade: 0 })),
    };
  });
}

export function useIniciarLaudoErgo(tipo: TipoErgo) {
  const qc = useQueryClient();
  const user = useUserStore((s) => s.user);
  return useMutation({
    mutationFn: async (args: {
      idInspecao: string;
      idEmpresa: string;
      empresa: Empresa | null | undefined;
      setores: Setor[];
      cargos: Cargo[];
      maquinas: InspecaoMaquina[];
    }) => {
      const sb = db();
      const { data: auth } = await sb.auth.getUser();
      const hoje = new Date().toISOString().slice(0, 10);
      const linha: Record<string, unknown> = {
        id_empresa: args.idEmpresa,
        id_inspecao: args.idInspecao,
        responsavel_elaboracao: user?.nome ?? "",
        titulo_profissional: user?.cargo ?? "",
        registro_profissional: user?.registro_mte ?? "",
        endereco_empresa: montarEnderecoEmpresa(args.empresa) || null,
        data_elaboracao: hoje,
        status: "RASCUNHO",
        setores: setoresIniciais(tipo, args.setores, args.cargos, args.maquinas),
        usuario: auth?.user?.id ?? null,
        // Já cadastrada no módulo (2026-10-05): aparece na lista do AEP/AET.
        enviado_modulo_em: new Date().toISOString(),
      };
      if (tipo === "aet") linha.consideracoes_finais = "";
      const { data, error } = await sb.from(tabela(tipo)).insert(linha).select("id_relatorio").single();
      if (error) {
        if (String(error.code) === "23505") {
          throw new Error(`Esta inspeção já tem uma ${ROTULO_ERGO[tipo]}. Recarregue a página.`);
        }
        throw error;
      }
      return data as { id_relatorio: string };
    },
    onSuccess: (_d, args) => {
      qc.invalidateQueries({ queryKey: ["ergo-inspecao", tipo, args.idInspecao] });
      qc.invalidateQueries({ queryKey: [`${tipo}-relatorios`] });
      qc.invalidateQueries({ queryKey: [`home-stats-${tipo}`] });
      qc.invalidateQueries({ queryKey: ["comercial-dados"] });
      toast.success(`${ROTULO_ERGO[tipo]} iniciada com os setores e cargos da inspeção e já cadastrada no módulo ${ROTULO_ERGO[tipo]}`);
    },
    onError: (e: Error) => toast.error(e.message || `Falha ao iniciar a ${ROTULO_ERGO[tipo]}`),
  });
}

export type VinculoInspecao = "nenhum" | "existente" | "nova";

/**
 * Nova AEP criada pelo MÓDULO (2026-10-05), opcionalmente registrada numa
 * inspeção: uma já realizada (a AEP nasce com os setores e cargos dela) ou uma
 * inspeção nova em branco criada na hora para a empresa. Como foi criada no
 * próprio módulo, já nasce com `enviado_modulo_em` — aparece nas listas do
 * módulo e também na aba AEP da inspeção. Uma inspeção só tem uma AEP.
 */
export function useCriarAepNoModulo() {
  const qc = useQueryClient();
  const user = useUserStore((s) => s.user);
  return useMutation({
    mutationFn: async (args: {
      id_empresa: string;
      responsavel_elaboracao: string;
      titulo_profissional: string;
      registro_profissional: string;
      endereco_empresa: string | null;
      data_elaboracao: string | null;
      vinculo: VinculoInspecao;
      /** Obrigatório quando `vinculo === "existente"`. */
      id_inspecao?: string | null;
      /** Próxima revisão da empresa, para a inspeção nova. */
      revisao_nova?: number;
      /**
       * 0.3.346: Nova revisão ou Cópia de outra empresa — a AEP de origem. A nova começa com os setores, o checklist
       * de gestão e as considerações finais dela (no lugar dos setores da inspeção), em Rascunho.
       */
      copiaDe?: string | null;
    }) => {
      const sb = db();
      const agora = new Date().toISOString();
      let idInspecao: string | null = null;
      let setores: unknown[] = [];
      let origem: { setores: unknown[] | null; checklist_gestao: unknown; conclusao: string | null } | null = null;
      if (args.copiaDe) {
        const { data, error } = await sb.from("aep_relatorios").select("setores, checklist_gestao, conclusao").eq("id_relatorio", args.copiaDe).maybeSingle();
        if (error) throw error;
        if (!data) throw new Error("A AEP de origem não foi encontrada.");
        origem = data;
      }

      if (args.vinculo === "existente") {
        if (!args.id_inspecao) throw new Error("Selecione a inspeção.");
        idInspecao = args.id_inspecao;
        const [s, c] = await Promise.all([
          sb.from("setores").select("*").eq("id_inspecao", idInspecao).order("setor_ghe"),
          sb.from("cargos").select("*").eq("id_inspecao", idInspecao).order("cargo"),
        ]);
        if (s.error) throw s.error;
        if (c.error) throw c.error;
        setores = setoresIniciais("aep", (s.data ?? []) as Setor[], (c.data ?? []) as Cargo[], []);
      } else if (args.vinculo === "nova") {
        idInspecao = gerarId("INS");
        const { error } = await sb.from("inspecoes").insert({
          id_inspecao: idInspecao,
          id_empresa: args.id_empresa,
          data_inspecao: args.data_elaboracao ?? agora.slice(0, 10),
          status: "EM_ANDAMENTO",
          revisao: args.revisao_nova ?? 1,
          responsavel: user?.nome ?? null,
          observacoes: "Criada a partir do módulo AEP.",
          tipo_criacao: "BRANCO",
          id_inspecao_base: null,
          usuario: user?.email ?? null,
          created_at: agora,
          updated_at: agora,
        });
        if (error) throw error;
      }

      const { data: auth } = await sb.auth.getUser();
      const linha: Record<string, unknown> = {
        id_empresa: args.id_empresa,
        responsavel_elaboracao: args.responsavel_elaboracao,
        titulo_profissional: args.titulo_profissional,
        registro_profissional: args.registro_profissional,
        endereco_empresa: args.endereco_empresa,
        data_elaboracao: args.data_elaboracao,
        usuario: auth?.user?.id ?? null,
      };
      if (idInspecao) {
        linha.id_inspecao = idInspecao;
        linha.enviado_modulo_em = agora;
        linha.status = "RASCUNHO";
        linha.setores = setores;
      }
      if (origem) {
        linha.status = "RASCUNHO";
        linha.setores = origem.setores ?? [];
        linha.checklist_gestao = origem.checklist_gestao ?? {};
        linha.conclusao = origem.conclusao ?? "";
      }
      const { data, error } = await sb.from("aep_relatorios").insert(linha).select("id_relatorio").single();
      if (error) {
        if (String(error.code) === "23505") throw new Error("Esta inspeção já tem uma AEP. Escolha outra inspeção.");
        if (args.vinculo === "nova") {
          throw new Error(`A inspeção ${idInspecao} foi criada, mas a AEP não: ${error.message}`);
        }
        throw error;
      }
      return { id_relatorio: (data as { id_relatorio: string }).id_relatorio, id_inspecao: idInspecao };
    },
    onSuccess: (r, args) => {
      qc.invalidateQueries({ queryKey: ["aep-relatorios"] });
      qc.invalidateQueries({ queryKey: ["inspecoes", args.id_empresa] });
      qc.invalidateQueries({ queryKey: ["aeps-com-inspecao", args.id_empresa] });
      if (r.id_inspecao) qc.invalidateQueries({ queryKey: ["ergo-inspecao", "aep", r.id_inspecao] });
      toast.success(
        args.copiaDe
          ? `AEP criada a partir da AEP escolhida${r.id_inspecao ? ` e registrada na inspeção ${r.id_inspecao}` : ""}`
          : args.vinculo === "nova"
          ? `AEP criada e registrada na nova inspeção ${r.id_inspecao}`
          : args.vinculo === "existente"
            ? `AEP criada na inspeção ${r.id_inspecao}, com os setores e cargos dela`
            : "AEP criada com sucesso!"
      );
    },
    onError: (e: Error) => toast.error(e.message || "Falha ao criar a AEP"),
  });
}

/**
 * Troca a inspeção de uma AEP JÁ EXISTENTE (editor da AEP, 2026-10-05):
 * registrar numa inspeção realizada, numa inspeção nova em branco, ou deixar
 * sem inspeção. Os setores da AEP não mudam — ela já tem o próprio conteúdo.
 */
export function useAlterarInspecaoAep() {
  const qc = useQueryClient();
  const user = useUserStore((s) => s.user);
  return useMutation({
    mutationFn: async (args: {
      idRelatorio: string;
      idEmpresa: string;
      vinculo: VinculoInspecao;
      id_inspecao?: string | null;
      revisao_nova?: number;
    }) => {
      const sb = db();
      const agora = new Date().toISOString();
      let idInspecao: string | null = null;
      if (args.vinculo === "existente") {
        if (!args.id_inspecao) throw new Error("Selecione a inspeção.");
        idInspecao = args.id_inspecao;
      } else if (args.vinculo === "nova") {
        idInspecao = gerarId("INS");
        const { error } = await sb.from("inspecoes").insert({
          id_inspecao: idInspecao,
          id_empresa: args.idEmpresa,
          data_inspecao: agora.slice(0, 10),
          status: "EM_ANDAMENTO",
          revisao: args.revisao_nova ?? 1,
          responsavel: user?.nome ?? null,
          observacoes: "Criada a partir do módulo AEP.",
          tipo_criacao: "BRANCO",
          id_inspecao_base: null,
          usuario: user?.email ?? null,
          created_at: agora,
          updated_at: agora,
        });
        if (error) throw error;
      }
      // Com inspeção: marca como enviada ao módulo (a AEP já está no módulo).
      const patch: Record<string, unknown> = { id_inspecao: idInspecao, updated_at: agora };
      if (idInspecao) patch.enviado_modulo_em = agora;
      const { error } = await sb.from("aep_relatorios").update(patch).eq("id_relatorio", args.idRelatorio);
      if (error) {
        if (String(error.code) === "23505") throw new Error("Esta inspeção já tem uma AEP. Escolha outra inspeção.");
        throw error;
      }
      return idInspecao;
    },
    onSuccess: (idInspecao, args) => {
      qc.invalidateQueries({ queryKey: ["aep-situacao-sinalizacao", args.idRelatorio] });
      qc.invalidateQueries({ queryKey: ["aep-relatorios"] });
      qc.invalidateQueries({ queryKey: ["aep-entregues"] });
      qc.invalidateQueries({ queryKey: ["inspecoes", args.idEmpresa] });
      qc.invalidateQueries({ queryKey: ["aeps-com-inspecao", args.idEmpresa] });
      qc.invalidateQueries({ queryKey: ["ergo-inspecao", "aep"] });
      toast.success(
        idInspecao ? `AEP registrada na inspeção ${idInspecao}` : "AEP desvinculada da inspeção"
      );
    },
    onError: (e: Error) => toast.error(e.message || "Falha ao alterar a inspeção da AEP"),
  });
}

/** Inspeções da empresa que já têm AEP (uma inspeção só pode ter uma). */
export function useInspecoesComAep(idEmpresa: string | null) {
  return useQuery({
    queryKey: ["aeps-com-inspecao", idEmpresa],
    enabled: !!idEmpresa,
    queryFn: async (): Promise<Set<string>> => {
      const { data, error } = await db()
        .from("aep_relatorios")
        .select("id_inspecao")
        .eq("id_empresa", idEmpresa)
        .not("id_inspecao", "is", null);
      if (error) throw error;
      return new Set(((data ?? []) as { id_inspecao: string }[]).map((r) => r.id_inspecao));
    },
  });
}

export function useEnviarLaudoErgoModulo(tipo: TipoErgo) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (args: { idRelatorio: string; idInspecao: string }) => {
      const { error } = await db()
        .from(tabela(tipo))
        .update({ enviado_modulo_em: new Date().toISOString() })
        .eq("id_relatorio", args.idRelatorio);
      if (error) throw error;
    },
    onSuccess: (_d, args) => {
      qc.invalidateQueries({ queryKey: ["ergo-inspecao", tipo, args.idInspecao] });
      qc.invalidateQueries({ queryKey: [`${tipo}-relatorios`] });
      qc.invalidateQueries({ queryKey: [`home-stats-${tipo}`] });
      toast.success(`${ROTULO_ERGO[tipo]} enviada — já está disponível no módulo ${ROTULO_ERGO[tipo]}`);
    },
    onError: (e: Error) => toast.error(e.message || "Falha ao enviar para o módulo"),
  });
}

/**
 * Exclui a AEP/AET da inspeção (vai para a Lixeira, como no módulo). Antes
 * de enviada ela não aparece na lista do módulo, então o único lugar para
 * apagá-la é a própria aba da inspeção (2026-10-05).
 */
export function useExcluirLaudoErgo(tipo: TipoErgo) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (args: { idRelatorio: string; idInspecao: string }) => {
      await excluirComLixeiraPorId({ tabela: tabela(tipo), chave: "id_relatorio", id: args.idRelatorio, modulo: tipo });
    },
    onSuccess: (_d, args) => {
      qc.invalidateQueries({ queryKey: ["ergo-inspecao", tipo, args.idInspecao] });
      qc.invalidateQueries({ queryKey: [`${tipo}-relatorios`] });
      qc.invalidateQueries({ queryKey: [`home-stats-${tipo}`] });
      qc.invalidateQueries({ queryKey: ["comercial-dados"] });
      toast.success(`${ROTULO_ERGO[tipo]} excluída — está na Lixeira`);
    },
    onError: (e: Error) => toast.error(e.message || "Falha ao excluir"),
  });
}

// ─── AEP/AET da empresa, para a inspeção que não tem laudo próprio (0.3.307) ───

/**
 * Laudos AEP/AET da empresa da inspeção: os do mesmo cadastro e os de outro cadastro com o MESMO CNPJ (a AEP às
 * vezes é feita à parte, num cadastro repetido da empresa). Ver lib/ergonomia/laudos-empresa.ts.
 */
export function useLaudosErgoDaEmpresa(tipo: TipoErgo, idEmpresa: string, cnpj: string | null | undefined, habilitado = true) {
  return useQuery({
    queryKey: ["ergo-da-empresa", tipo, idEmpresa, cnpj ?? ""],
    enabled: habilitado && !!idEmpresa,
    queryFn: async (): Promise<{ laudos: LaudoDaEmpresa[]; nomes: Record<string, string> }> => {
      const sb = db();
      const grafias = grafiasCnpj(cnpj);
      const nomes: Record<string, string> = {};
      let ids = [idEmpresa];
      if (grafias.length) {
        const { data, error } = await sb.from("empresas").select("id_empresa, nome_empresa").in("cnpj", grafias);
        if (error) throw error;
        for (const e of (data ?? []) as { id_empresa: string; nome_empresa: string | null }[]) {
          nomes[e.id_empresa] = e.nome_empresa ?? e.id_empresa;
        }
        ids = Array.from(new Set([idEmpresa, ...Object.keys(nomes)]));
      }
      const { data, error } = await sb
        .from(tabela(tipo))
        .select("id_relatorio, id_empresa, id_inspecao, status, data_elaboracao, responsavel_elaboracao, created_at")
        .in("id_empresa", ids);
      if (error) throw error;
      return { laudos: (data ?? []) as LaudoDaEmpresa[], nomes };
    },
  });
}

/**
 * Traz um laudo da empresa para esta inspeção (0.3.307): passa a ser o laudo da aba AEP/AET dela. Se estava em outra
 * inspeção, sai de lá (uma inspeção tem um laudo de cada tipo); se estava em outro cadastro com o mesmo CNPJ, passa
 * para o cadastro desta inspeção. O conteúdo do laudo não muda. Fica cadastrado no módulo (enviado_modulo_em).
 */
export function useTrazerLaudoErgo(tipo: TipoErgo) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (args: { idRelatorio: string; idInspecao: string; idEmpresa: string; idEmpresaAntes: string; idInspecaoAntes: string | null }) => {
      const agora = new Date().toISOString();
      const patch: Record<string, unknown> = { id_inspecao: args.idInspecao, updated_at: agora };
      if (args.idEmpresa !== args.idEmpresaAntes) patch.id_empresa = args.idEmpresa;
      const sb = db();
      const { data: atual, error: e1 } = await sb.from(tabela(tipo)).select("enviado_modulo_em").eq("id_relatorio", args.idRelatorio).maybeSingle();
      if (e1) throw e1;
      if (!(atual as { enviado_modulo_em: string | null } | null)?.enviado_modulo_em) patch.enviado_modulo_em = agora;
      const { error } = await sb.from(tabela(tipo)).update(patch).eq("id_relatorio", args.idRelatorio);
      if (error) {
        if (String(error.code) === "23505") throw new Error(`Esta inspeção já tem uma ${ROTULO_ERGO[tipo]}. Recarregue a página.`);
        throw error;
      }
      return args;
    },
    onSuccess: (args) => {
      qc.invalidateQueries({ queryKey: ["ergo-inspecao", tipo] });
      qc.invalidateQueries({ queryKey: ["ergo-da-empresa", tipo] });
      qc.invalidateQueries({ queryKey: [`${tipo}-relatorios`] });
      qc.invalidateQueries({ queryKey: [`${tipo}-entregues`] });
      qc.invalidateQueries({ queryKey: ["aeps-com-inspecao"] });
      qc.invalidateQueries({ queryKey: ["inspecoes", args.idEmpresa] });
      toast.success(
        args.idInspecaoAntes
          ? `${ROTULO_ERGO[tipo]} trazida para esta inspeção (saiu da ${args.idInspecaoAntes})`
          : `${ROTULO_ERGO[tipo]} trazida para esta inspeção`,
      );
    },
    onError: (e: Error) => toast.error(e.message || `Falha ao trazer a ${ROTULO_ERGO[tipo]}`),
  });
}
