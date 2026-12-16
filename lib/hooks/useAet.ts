"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { mensagemErro } from "@/lib/errors";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { excluirComLixeiraPorId } from "@/lib/hooks/useLixeira";
import { useUserStore } from "@/lib/store";
import { gerarId } from "@/lib/utils";
import { PERGUNTAS_DEFAULT } from "@/lib/aet/perguntas-default";
import { CHECKLIST_PERGUNTAS_PADRAO, OWAS_SELECTS_PADRAO, SLUGS_CHECKLIST_PADRAO, mesclarChecklist, paraOBanco, type ChecklistLinhaBanco } from "@/lib/aet/checklist";
import { ordensParaSalvar } from "@/lib/aet/ordem-perguntas";
import type { Aet13FatorConfig, Aet13FatorPergunta, Aet13FatorSemaforo, AetCargo, AetChecklist, AetChecklistPergunta, AetLaudoFatorPsi, AetLaudoQpsMeta, AetLaudoQpsResposta, AetOwas, AetOwasCategoria, AetOwasSelectCampo, AetPerfilOwas, AetRelatorio, AetSetor, RespostaChecklist, StatusAET, ZonaPsi } from "@/lib/supabase/types";
import { gravar, type ImagemPendente } from "@/lib/offline/gravar";
import { guardarDocumentoCache, lerDocumentoCache } from "@/lib/offline/operacoes";
import { ehErroDeRede } from "@/lib/offline/rede";
import { FILTRO_VISIVEL_NO_MODULO } from "@/lib/hooks/useAep";

function normalizarCargos(raw: unknown): AetCargo[] {
  if (Array.isArray(raw))
    return (raw as AetCargo[]).map((c) => ({ ...c, quantidade: c.quantidade ?? 0 }));
  if (typeof raw === "string" && raw.trim())
    return raw.split("\n").filter(Boolean).map((nome) => ({ nome, descricao: "", quantidade: 0 }));
  return [];
}

function toResposta(v: unknown): RespostaChecklist {
  if (v === true || v === "sim") return "sim";
  if (v === "nao_aplica") return "nao_aplica";
  return "nao";
}

function normalizarChecklist(raw: unknown): AetChecklist {
  const c = (raw ?? {}) as Record<string, unknown>;
  return {
    levantamento_acima_limite: toResposta(c.levantamento_acima_limite),
    posturas_forcadas_tipo: (c.posturas_forcadas_tipo as string) ?? "Ocasionais",
    trabalho_predominante: (c.trabalho_predominante as string) ?? "Em pé",
    pausas_descanso: toResposta(c.pausas_descanso),
    uso_cadeira: toResposta(c.uso_cadeira),
    cadeira_adequada: toResposta(c.cadeira_adequada),
    monitor: toResposta(c.monitor),
    exigencia_levantamento: toResposta(c.exigencia_levantamento),
    ritmo_por_demanda: toResposta(c.ritmo_por_demanda),
    pausas_formais: toResposta(c.pausas_formais),
    rodizios_sistematizados: toResposta(c.rodizios_sistematizados),
  };
}

function normalizarSetor(s: unknown): AetSetor {
  const setor = s as Record<string, unknown>;
  return {
    ...setor,
    funcao: (setor.funcao as string) ?? "",
    cargos: normalizarCargos(setor.cargos),
    checklist: normalizarChecklist(setor.checklist),
    respostas_extras: (setor.respostas_extras as Record<string, RespostaChecklist>) ?? {},
    fotos: Array.isArray(setor.fotos) ? (setor.fotos as string[]) : [],
    demais_condicoes: (setor.demais_condicoes as string) ?? "",
  } as AetSetor;
}

function normalizarRelatorio(data: unknown): AetRelatorio {
  const rel = data as Record<string, unknown>;
  return {
    ...rel,
    setores: Array.isArray(rel.setores) ? rel.setores.map(normalizarSetor) : [],
  } as AetRelatorio;
}

// ─── Relatorios ───────────────────────────────────────────────────────────────

export function useAetRelatorios(empresaId?: string | null) {
  const user = useUserStore((s) => s.user);

  return useQuery({
    queryKey: ["aet-relatorios", empresaId ?? "todos"],
    queryFn: async () => {
      const supabase = createSupabaseBrowserClient();
      let q = supabase
        .from("aet_relatorios")
        .select("*, empresas(nome_empresa, cnpj)")
        .or(FILTRO_VISIVEL_NO_MODULO)
        .order("created_at", { ascending: false });

      if (empresaId) {
        q = q.eq("id_empresa", empresaId);
      } else if (user?.perfil === "Tecnico" && user.empresas_vinculadas?.length) {
        q = q.in("id_empresa", user.empresas_vinculadas);
      }

      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []).map(normalizarRelatorio);
    },
  });
}

export function useAetRelatorio(id: string | null | undefined) {
  return useQuery({
    queryKey: ["aet-relatorio", id],
    enabled: !!id,

    // Sem rede, insistir é perder tempo: o plano B está dentro da `queryFn`.
    retry: (falhas, erro) => !ehErroDeRede(erro) && falhas < 2,

    queryFn: async () => {
      const idRel = id!;
      try {
        const supabase = createSupabaseBrowserClient();
        const { data, error } = await supabase
          .from("aet_relatorios")
          .select("*, empresas(nome_empresa, cnpj)")
          .eq("id_relatorio", idRel)
          .single();
        if (error) throw error;
        const relatorio = normalizarRelatorio(data);
        // Mantém fresca só a cópia que o técnico levou — ver `LevarParaCampo`.
        void lerDocumentoCache(idRel).then((ja) => {
          if (ja) void guardarDocumentoCache(idRel, relatorio);
        });
        return relatorio;
      } catch (e) {
        // Recusa do banco e laudo inexistente continuam sendo erro.
        if (!ehErroDeRede(e)) throw e;
        const guardado =
          await lerDocumentoCache<ReturnType<typeof normalizarRelatorio>>(idRel);
        if (guardado) return guardado.dados;
        throw e;
      }
    },
  });
}

export function useCriarAet() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async (payload: {
      id_empresa: string;
      responsavel_elaboracao: string;
      titulo_profissional: string;
      registro_profissional: string;
      endereco_empresa: string;
      data_elaboracao: string | null;
      /**
       * 0.3.347: Nova revisão ou Cópia de outra empresa — a AET de origem. A nova começa com os setores, as
       * considerações finais e os textos dela, mais o plano de ação (aet_acoes) e as respostas dos 13 fatores
       * (aet_laudo_qps_respostas), em Rascunho. Os ids de setor dentro do JSON continuam valendo (como na cópia da
       * inspeção, lib/inspecoes/copiar-ergonomia.ts).
       */
      copiaDe?: string | null;
    }): Promise<AetRelatorio> => {
      const supabase = createSupabaseBrowserClient();
      // aet_acoes / aet_laudo_qps_respostas não estão inteiras no tipo `Database`.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const sb = supabase as any;
      const { copiaDe, ...campos } = payload;
      const { data: { user: authUser } } = await supabase.auth.getUser();
      let origem: { setores: unknown; consideracoes_finais: string | null; textos_secoes: unknown } | null = null;
      if (copiaDe) {
        const { data: o, error: e } = await sb.from("aet_relatorios").select("setores, consideracoes_finais, textos_secoes").eq("id_relatorio", copiaDe).maybeSingle();
        if (e) throw e;
        if (!o) throw new Error("A AET de origem não foi encontrada.");
        origem = o;
      }
      const row = {
        ...campos,
        status: "RASCUNHO" as StatusAET,
        setores: origem?.setores ?? [],
        consideracoes_finais: origem?.consideracoes_finais ?? "",
        ...(origem ? { textos_secoes: origem.textos_secoes ?? null } : {}),
        usuario: authUser?.id ?? null,
      };
      const { data, error } = await supabase
        .from("aet_relatorios")
        .insert(row as never)
        .select("*, empresas(nome_empresa, cnpj)")
        .single();
      if (error) throw error;
      const nova = data as unknown as AetRelatorio;
      if (copiaDe) {
        const agora = new Date().toISOString();
        const [acoes, qps] = await Promise.all([
          sb.from("aet_acoes").select("*").eq("id_relatorio", copiaDe),
          sb.from("aet_laudo_qps_respostas").select("*").eq("id_relatorio", copiaDe),
        ]);
        if (acoes.error) throw acoes.error;
        if (qps.error) throw qps.error;
        const novasAcoes = ((acoes.data ?? []) as Record<string, unknown>[]).map((a) => ({
          ...a, id_acao: gerarId("AAC"), id_relatorio: nova.id_relatorio, created_at: agora, updated_at: agora,
        }));
        const novasQps = ((qps.data ?? []) as Record<string, unknown>[]).map((r) => ({ ...r, id_relatorio: nova.id_relatorio, updated_at: agora }));
        if (novasAcoes.length) {
          const { error: e } = await sb.from("aet_acoes").insert(novasAcoes);
          if (e) throw new Error(`A AET foi criada, mas o plano de ação não foi copiado: ${e.message}`);
        }
        if (novasQps.length) {
          const { error: e } = await sb.from("aet_laudo_qps_respostas").insert(novasQps);
          if (e) throw new Error(`A AET foi criada, mas as respostas dos 13 fatores não foram copiadas: ${e.message}`);
        }
      }
      return nova;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["aet-relatorios"] });
    },
    onError: (e: Error) => toast.error(`Erro ao criar: ${e.message}`),
  });
}

/**
 * Setores do laudo como estão no banco AGORA, normalizados como na tela. Usado antes de gravar
 * o jsonb `setores` para mesclar com o que outra tela (Setores × Análise) gravou nesse meio
 * tempo — ver lib/aet/mesclar-setores.ts. Sem rede devolve null e a tela grava o que tem.
 */
export async function setoresAtuaisDoBanco(id: string): Promise<AetSetor[] | null> {
  try {
    const supabase = createSupabaseBrowserClient();
    const { data, error } = await supabase.from("aet_relatorios").select("setores").eq("id_relatorio", id).single();
    if (error) throw error;
    const bruto = (data as { setores?: unknown } | null)?.setores;
    return Array.isArray(bruto) ? bruto.map(normalizarSetor) : [];
  } catch {
    return null;
  }
}

export function useSalvarAet() {
  const qc = useQueryClient();

  return useMutation({
    // `silencioso` serve para o auto-save da ordem dos setores não cuspir um
    // toast "Salvo com sucesso!" a cada arrasto.
    mutationFn: async ({
      id,
      patch,
      imagens,
    }: {
      id: string;
      patch: Partial<Omit<AetRelatorio, "id_relatorio" | "created_at" | "empresas">>;
      silencioso?: boolean;
      /**
       * Fotos dos setores que ainda não subiram. Vão junto do patch porque a
       * URL delas já está dentro do jsonb `setores` — gravar o jsonb antes do
       * arquivo publicaria no laudo uma foto apontando para o nada.
       */
      imagens?: ImagemPendente[];
    }) => {
      const resultado = await gravar({
        tabela: "aet_relatorios",
        tipo: "update",
        linhas: { ...patch, updated_at: new Date().toISOString() },
        filtro: { id_relatorio: id },
        modulo: "aet",
        id_documento: id,
        imagens,
      });
      return resultado;
    },
    onSuccess: (resultado, { id, patch, silencioso }) => {
      // Sem rede, o patch é aplicado no cache do mesmo jeito que o auto-save
      // já fazia: não há o que revalidar, e a tela precisa continuar mostrando
      // o que o técnico acabou de digitar.
      if (silencioso || resultado.destino === "APARELHO") {
        // Auto-save da ordem: atualiza o cache no lugar de invalidar. Um
        // refetch aqui devolveria um objeto novo, a tela remontaria o estado
        // local a cada arrasto e o setor aberto se fecharia sozinho.
        qc.setQueryData(["aet-relatorio", id], (antigo: AetRelatorio | undefined) =>
          antigo ? { ...antigo, ...patch } : antigo,
        );
        if (!silencioso) {
          toast.success("Guardado no aparelho", { icon: "📵" });
        }
        return;
      }
      qc.invalidateQueries({ queryKey: ["aet-relatorio", id] });
      qc.invalidateQueries({ queryKey: ["aet-relatorios"] });
      toast.success("Salvo com sucesso!");
    },
    onError: (e: Error, { silencioso }) => {
      if (!silencioso) toast.error(`Erro ao salvar: ${e.message}`);
    },
  });
}

export function useExcluirAet() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      await excluirComLixeiraPorId({
        tabela: "aet_relatorios",
        chave: "id_relatorio",
        id,
        modulo: "aet",
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["aet-relatorios"] });
    },
    onError: (e: Error) => toast.error(`Erro ao excluir: ${e.message}`),
  });
}

// ─── Texto Padrão ─────────────────────────────────────────────────────────────

// Os capítulos do AET vivem em `textos_padrao` (modulo 'aet', v79) — leitura
// por useTextosPadrao("aet"), edição pelo editor compartilhado. Até 25/09/2026
// havia aqui 5 hooks (ler/criar/salvar/semear/excluir) da tabela antiga
// `aet_textos_padrao`, que nenhuma tela chamava mais; foram removidos. A tabela
// segue no banco (16 linhas, sem escrita desde 26/05/2026) por decisão dele.

// ─── Config OWAS Categorias ──────────────────────────────────────────────────

export const SLUG_TO_OWAS_FIELD: Record<string, keyof AetOwas> = {
  costas: "posturas_costas",
  bracos: "posturas_bracos",
  pernas: "posturas_pernas",
  esforco: "esforco",
};

export const SLUG_TO_DEFAULT_IMAGE: Record<string, string> = {
  costas: "/owas/costas.svg",
  bracos: "/owas/bracos.svg",
  pernas: "/owas/pernas.svg",
  esforco: "/owas/esforco.svg",
};

export const OWAS_CATEGORIAS_PADRAO: AetOwasCategoria[] = [
  {
    id: "padrao-costas", slug: "costas", titulo: "Postura das Costas", imagem_url: null, ordem: 0,
    opcoes: [
      { value: 1, label: "1 – Ereta" },
      { value: 2, label: "2 – Inclinada" },
      { value: 3, label: "3 – Ereta e Torcida" },
      { value: 4, label: "4 – Inclinada e Torcida" },
    ],
  },
  {
    id: "padrao-bracos", slug: "bracos", titulo: "Postura dos Braços", imagem_url: null, ordem: 1,
    opcoes: [
      { value: 1, label: "1 – Os dois braços abaixo dos ombros" },
      { value: 2, label: "2 – Um braço no nível ou acima dos ombros" },
      { value: 3, label: "3 – Ambos braços no nível ou acima dos ombros" },
    ],
  },
  {
    id: "padrao-pernas", slug: "pernas", titulo: "Postura das Pernas", imagem_url: null, ordem: 2,
    opcoes: [
      { value: 1, label: "1 – Sentado" },
      { value: 2, label: "2 – De pé com ambas as pernas esticadas" },
      { value: 3, label: "3 – De pé com o peso de uma das pernas esticada" },
      { value: 4, label: "4 – De pé ou agachado com ambos os joelhos flexionados" },
      { value: 5, label: "5 – De pé ou agachado com um dos joelhos dobrados" },
      { value: 6, label: "6 – Ajoelhado em um ou ambos os joelhos" },
      { value: 7, label: "7 – Andando ou se movendo" },
    ],
  },
  {
    id: "padrao-esforco", slug: "esforco", titulo: "Esforço", imagem_url: null, ordem: 3,
    opcoes: [
      { value: 1, label: "1 – Carga ≤ 10 kg" },
      { value: 2, label: "2 – Carga > 10 kg e ≤ 20 kg" },
      { value: 3, label: "3 – Carga > 20 kg" },
    ],
  },
];

export function useAetOwasConfig() {
  return useQuery({
    queryKey: ["aet-owas-config"],
    queryFn: async () => {
      try {
        const supabase = createSupabaseBrowserClient();
        const { data, error } = await supabase
          .from("aet_owas_categorias")
          .select("*")
          .order("ordem");
        if (error) return OWAS_CATEGORIAS_PADRAO;
        return data.length > 0 ? (data as AetOwasCategoria[]) : OWAS_CATEGORIAS_PADRAO;
      } catch {
        return OWAS_CATEGORIAS_PADRAO;
      }
    },
    placeholderData: OWAS_CATEGORIAS_PADRAO,
    staleTime: 30_000,
  });
}

export function useAetSalvarOwasCategoria() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...patch }: Partial<AetOwasCategoria> & { id: string }) => {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase
        .from("aet_owas_categorias")
        .update(patch as never)
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["aet-owas-config"] }),
    onError: (e: Error) => toast.error(mensagemErro(e)),
  });
}

export function useAetInicializarOwasConfig() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const supabase = createSupabaseBrowserClient();
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const rows = OWAS_CATEGORIAS_PADRAO.map(({ id: _, ...rest }) => rest);
      const { error } = await supabase
        .from("aet_owas_categorias")
        .insert(rows as never);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["aet-owas-config"] }),
    onError: (e: Error) => toast.error(mensagemErro(e)),
  });
}

// ─── Config OWAS — Campos de Seleção ─────────────────────────────────────────

// O padrão mora em lib/aet/checklist (arquivo puro) desde 04/11/2026: o PDF
// também precisa dele. Reexportado daqui para as telas não mudarem de import.
export { OWAS_SELECTS_PADRAO };

export function useAetOwasSelects() {
  return useQuery({
    queryKey: ["aet-owas-selects"],
    queryFn: async () => {
      try {
        const supabase = createSupabaseBrowserClient();
        const { data, error } = await supabase
          .from("aet_owas_select_campos")
          .select("*");
        if (error) return OWAS_SELECTS_PADRAO;
        return data.length > 0 ? (data as AetOwasSelectCampo[]) : OWAS_SELECTS_PADRAO;
      } catch {
        return OWAS_SELECTS_PADRAO;
      }
    },
    placeholderData: OWAS_SELECTS_PADRAO,
    staleTime: 30_000,
  });
}

export function useAetSalvarOwasSelect() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (campo: AetOwasSelectCampo) => {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase
        .from("aet_owas_select_campos")
        .upsert(campo as never, { onConflict: "slug" });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["aet-owas-selects"] }),
    onError: (e: Error) => toast.error(mensagemErro(e)),
  });
}

export function useAetInicializarOwasSelects() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const supabase = createSupabaseBrowserClient();
      // Upsert dos padrões, sem apagar antes. Antes era delete-tudo + insert, e
      // o delete não conferia erro: se ele falhasse (RLS), o insert batia na
      // chave e a tela dizia "erro" com a tabela num estado qualquer.
      const { error } = await supabase
        .from("aet_owas_select_campos")
        .upsert(OWAS_SELECTS_PADRAO as never, { onConflict: "slug" });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["aet-owas-selects"] }),
    onError: (e: Error) => toast.error(mensagemErro(e)),
  });
}

// ─── Checklist — Perguntas configuráveis ─────────────────────────────────────

// A lista padrão mora em lib/aet/checklist (arquivo puro) desde 30/09/2026:
// o template do PDF tinha uma CÓPIA própria e três textos já divergiam.
export { CHECKLIST_PERGUNTAS_PADRAO };

export function useAetChecklistPerguntas() {
  return useQuery({
    queryKey: ["aet-checklist-perguntas"],
    queryFn: async () => {
      try {
        const supabase = createSupabaseBrowserClient();
        // A tabela real tem SÓ slug, label e secao. Ela guarda o que foi
        // ALTERADO, e o resto vem do padrão do código — por isso mescla, e não
        // substitui: antes, a primeira pergunta salva escondia as outras dez.
        // O porquê inteiro está em lib/aet/checklist.ts.
        const { data, error } = await supabase
          .from("aet_checklist_perguntas")
          .select("slug, label, secao, oculta");
        if (error) return CHECKLIST_PERGUNTAS_PADRAO;
        return mesclarChecklist(CHECKLIST_PERGUNTAS_PADRAO, data as ChecklistLinhaBanco[]);
      } catch {
        return CHECKLIST_PERGUNTAS_PADRAO;
      }
    },
    placeholderData: CHECKLIST_PERGUNTAS_PADRAO,
    staleTime: 30_000,
  });
}

export function useAetSalvarChecklistPergunta() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (pergunta: AetChecklistPergunta) => {
      const supabase = createSupabaseBrowserClient();
      // ⚠️ `paraOBanco` existe para NÃO mandar `tipo`: a coluna não existe na
      // tabela, e era ela que devolvia `PGRST204 Could not find the 'tipo'
      // column` em todo Salvar desta tela (medido em 11/09).
      // ⚠️ `.select()` não é enfeite: com 2 contas Visualizador tendo o módulo
      // AET e a flag de editar LIGADA (medido em 11/09), a RLS recusa a escrita
      // sem erro quando a linha JÁ existe — o update casa 0 linhas e o painel
      // diria "Pergunta salva" sem salvar nada. Um upsert que gravou devolve a
      // linha; zero linha é recusa. Família de permissoes-visualizador-flag-mente.
      const { data, error } = await supabase
        .from("aet_checklist_perguntas")
        .upsert(paraOBanco(pergunta) as never, { onConflict: "slug" })
        .select("slug");
      if (error) throw error;
      if (!data || data.length === 0) {
        throw new Error("O banco não aceitou a gravação. Seu perfil tem permissão só de leitura nesta tela.");
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["aet-checklist-perguntas"] }),
    onError: (e: Error) => toast.error(mensagemErro(e)),
  });
}

/**
 * Excluir / reativar uma pergunta do checklist (v209).
 *
 * Para as 11 perguntas PADRÃO, "excluir" não pode ser apagar a linha: ausência
 * significa "usa o padrão" (a leitura mescla). Então grava a marca `oculta`, e
 * é ela que faz a pergunta sumir da tela de análise, da prévia e do PDF.
 * Reversível de propósito: config global que muda documento assinado não pode
 * ser de mão única.
 */
export function useAetOcultarChecklistPergunta() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ pergunta, oculta }: { pergunta: AetChecklistPergunta; oculta: boolean }) => {
      const supabase = createSupabaseBrowserClient();
      // Mesma prova do Salvar: zero linha devolvida = a RLS recusou em silêncio.
      const { data, error } = await supabase
        .from("aet_checklist_perguntas")
        .upsert(paraOBanco({ ...pergunta, oculta }) as never, { onConflict: "slug" })
        .select("slug");
      if (error) throw error;
      if (!data || data.length === 0) {
        throw new Error("O banco não aceitou a gravação. Seu perfil tem permissão só de leitura nesta tela.");
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["aet-checklist-perguntas"] }),
    onError: (e: Error) => toast.error(mensagemErro(e)),
  });
}

export function useAetInicializarChecklistPerguntas() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const supabase = createSupabaseBrowserClient();
      // Restaurar = APAGAR as edições. O padrão mora no código e a leitura
      // mescla, então a tabela vazia JÁ é o estado padrão.
      //
      // Antes isto apagava tudo e reinseria as 10 perguntas padrão — e o
      // insert falhava no `tipo`, deixando a tabela vazia e um erro na tela.
      // Era por isso que a tabela nunca tinha sido populada.
      //
      // ⚠️ Só as linhas das perguntas PADRÃO (04/11/2026). Até aqui era
      // `.neq("slug", "")` — apagava também as perguntas CRIADAS na tela, e as
      // respostas delas nos laudos ficavam sem texto no PDF.
      const { error } = await supabase
        .from("aet_checklist_perguntas")
        .delete()
        .in("slug", SLUGS_CHECKLIST_PADRAO);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["aet-checklist-perguntas"] }),
    onError: (e: Error) => toast.error(mensagemErro(e)),
  });
}

export function useAetDeletarChecklistPergunta() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (slug: string) => {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase
        .from("aet_checklist_perguntas")
        .delete()
        .eq("slug", slug);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["aet-checklist-perguntas"] }),
    onError: (e: Error) => toast.error(mensagemErro(e)),
  });
}

// ─── Perfis OWAS ─────────────────────────────────────────────────────────────

export function useAetPerfisOwas() {
  return useQuery({
    queryKey: ["aet-perfis-owas"],
    queryFn: async () => {
      const supabase = createSupabaseBrowserClient();
      const { data, error } = await supabase
        .from("aet_perfis_owas")
        .select("*")
        .order("nome");
      if (error) throw error;
      return (data ?? []) as AetPerfilOwas[];
    },
  });
}

export function useAetCriarPerfilOwas() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Omit<AetPerfilOwas, "id" | "created_at">) => {
      const supabase = createSupabaseBrowserClient();
      const { data, error } = await supabase
        .from("aet_perfis_owas")
        .insert(payload as never)
        .select()
        .single();
      if (error) throw error;
      return data as AetPerfilOwas;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["aet-perfis-owas"] }),
    onError: (e: Error) => toast.error(mensagemErro(e)),
  });
}

export function useAetSalvarPerfilOwas() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...patch }: Partial<AetPerfilOwas> & { id: string }) => {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase
        .from("aet_perfis_owas")
        .update(patch as never)
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["aet-perfis-owas"] }),
    onError: (e: Error) => toast.error(mensagemErro(e)),
  });
}

export function useAetExcluirPerfilOwas() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase
        .from("aet_perfis_owas")
        .delete()
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["aet-perfis-owas"] }),
    onError: (e: Error) => toast.error(mensagemErro(e)),
  });
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

export function setorVazio(): AetSetor {
  return {
    id: crypto.randomUUID(),
    nome_setor: "",
    funcao: "",
    maquinas_equipamentos: "",
    cargos: [],
    descricao_atividade: "",
    riscos: [],
    owas: { posturas_costas: [], posturas_bracos: [], posturas_pernas: [], esforco: [] },
    checklist: {
      levantamento_acima_limite: "nao",
      posturas_forcadas_tipo: "Ocasionais",
      trabalho_predominante: "Em pé",
      pausas_descanso: "nao",
      uso_cadeira: "nao",
      cadeira_adequada: "nao",
      monitor: "nao",
      exigencia_levantamento: "nao",
      ritmo_por_demanda: "nao",
      pausas_formais: "nao",
      rodizios_sistematizados: "nao",
    },
    respostas_extras: {},
    fotos: [],
    parecer_tecnico: "",
    recomendacoes: "",
    demais_condicoes: "",
  };
}

// ─── 13 Fatores PSI — Defaults ────────────────────────────────────────────────

export const FATORES_DEFAULT: Aet13FatorConfig[] = [
  { codigo: "F01", ordem: 1,  nome: "Assédio de qualquer natureza no trabalho",       descricao: "Comportamentos abusivos, repetitivos ou pontuais de natureza moral, sexual ou discriminatória que violam a dignidade do trabalhador.",                                 perigos_tipicos: "Cultura permissiva ao desrespeito; ausência de canal de denúncia; liderança despreparada; comunicação violenta.",                                  possiveis_danos: "Transtornos ansiosos, depressão, TEPT, afastamentos por transtornos mentais, adoecimento coletivo.",                       foco_plano: "Prevenção e combate ao assédio",           acao_plano: "Implantar canal de denúncia sigiloso (Lei 14.457/2022). Treinar CIPA e lideranças. Tolerância zero documentada. Protocolo de investigação.",                                            responsavel_plano: "Compliance + RH + CIPA", prazo_plano: "30 dias"      },
  { codigo: "F02", ordem: 2,  nome: "Falta de suporte / apoio no trabalho",            descricao: "Ausência de rede de apoio formal e informal — liderança ausente, RH pouco atuante, colegas sem solidariedade — que deixa o trabalhador sem amparo diante de dificuldades.", perigos_tipicos: "Liderança ausente; falta de escuta; cobrança sem acompanhamento; RH pouco atuante.",                                                                possiveis_danos: "Burnout, depressão, ansiedade, isolamento, absenteísmo elevado.",                                                       foco_plano: "Suporte e apoio ao trabalhador",           acao_plano: "Implantar PAE com atendimento psicológico sigiloso. Capacitar lideranças em escuta ativa e primeiros socorros psicológicos. Criar canais de suporte.",                                   responsavel_plano: "SESMT + RH",             prazo_plano: "90 dias"      },
  { codigo: "F03", ordem: 3,  nome: "Má gestão de mudanças organizacionais",           descricao: "Processos de reestruturação, implantação de sistemas ou alteração de processos comunicados de forma inadequada, sem participação dos trabalhadores ou sem suporte.",      perigos_tipicos: "Comunicação inadequada; mudanças abruptas; falta de planejamento; insegurança quanto à estabilidade do emprego.",                                 possiveis_danos: "Ansiedade crônica, insegurança, resistência, sobrecarga durante transições, síndrome do sobrevivente.",                  foco_plano: "Gestão participativa de mudanças",         acao_plano: "Comunicar mudanças com antecedência mínima de 7 dias. Consultar trabalhadores antes da implementação. Oferecer suporte e treinamento durante transições.",                          responsavel_plano: "Gestão + RH",            prazo_plano: "90 dias"      },
  { codigo: "F04", ordem: 4,  nome: "Baixa clareza de papel / função",                 descricao: "Falta de definição clara de responsabilidades, critérios de avaliação e nível de autoridade — o trabalhador não sabe exatamente o que se espera dele.",                   perigos_tipicos: "Ausência de descrição de cargo; ordens contraditórias de múltiplos gestores; comunicação confusa; atribuições mal definidas.",                   possiveis_danos: "Ansiedade, erros por ambiguidade, conflitos interpessoais, baixo desempenho.",                                           foco_plano: "Definição clara de papéis e funções",      acao_plano: "Formalizar descrições de cargo atualizadas. Onboarding estruturado. Reuniões semanais de alinhamento. Estabelecer canal único de instrução por tarefa.",                             responsavel_plano: "RH + Gestão",            prazo_plano: "90 dias"      },
  { codigo: "F05", ordem: 5,  nome: "Baixas recompensas e reconhecimento",             descricao: "Desequilíbrio entre o esforço investido e a recompensa recebida — financeira, simbólica, de status ou oportunidade de desenvolvimento.",                                  perigos_tipicos: "Ausência de feedback positivo; critérios de promoção opacos; reconhecimento desigual; falta de plano de crescimento.",                          possiveis_danos: "Desmotivação, ressentimento, depressão, queda de engajamento, turnover elevado.",                                        foco_plano: "Reconhecimento e recompensa",               acao_plano: "Ritual mensal de feedback (1:1). Programa de reconhecimento simbólico. Revisar critérios de progressão. Capacitar lideranças em feedback construtivo.",                               responsavel_plano: "RH",                     prazo_plano: "120 dias"     },
  { codigo: "F06", ordem: 6,  nome: "Baixo controle no trabalho / Falta de autonomia", descricao: "Grau insuficiente de controle sobre como, quando e com que métodos o trabalhador executa seu trabalho — relacionado ao modelo Demanda-Controle de Karasek.",               perigos_tipicos: "Microgestão; excesso de burocracia; centralização de decisões; prescrição total do método; baixa confiança na equipe.",                           possiveis_danos: "Estresse crônico, risco cardiovascular elevado (Karasek), perda de iniciativa, burnout.",                                foco_plano: "Autonomia e controle no trabalho",          acao_plano: "Ampliar margem de decisão por função. Reduzir burocracia em tarefas rotineiras. Abolir microgestão e controle minuto-a-minuto. Gestão por resultados.",                               responsavel_plano: "Gestão",                 prazo_plano: "90 dias"      },
  { codigo: "F07", ordem: 7,  nome: "Baixa justiça organizacional",                    descricao: "Percepção de injustiça nos processos decisórios, critérios de avaliação, promoção e desligamento — falta de transparência e equidade nas práticas organizacionais.",       perigos_tipicos: "Critérios pouco transparentes; favorecimento; desigualdade de tratamento entre áreas ou grupos; decisões pouco claras.",                         possiveis_danos: "Desmotivação, ressentimento coletivo, conflitos, depressão, síndrome de burnout.",                                       foco_plano: "Equidade e transparência organizacional",  acao_plano: "Publicar critérios claros de avaliação e progressão. Diagnóstico anual de clima com devolutiva. Aplicação equânime de regras.",                                                      responsavel_plano: "RH + Direção",           prazo_plano: "120 dias"     },
  { codigo: "F08", ordem: 8,  nome: "Eventos violentos ou traumáticos",                descricao: "Exposição a situações de violência física ou psicológica, acidentes graves, ameaças ou eventos com alto impacto emocional no ambiente de trabalho.",                       perigos_tipicos: "Falta de protocolos de segurança; exposição a risco sem preparo; ausência de treinamento; falta de suporte pós-evento.",                        possiveis_danos: "TEPT, depressão grave, ansiedade antecipatória, afastamentos prolongados.",                                              foco_plano: "Proteção contra violência e trauma",       acao_plano: "Protocolo de prevenção e resposta a eventos violentos. Treinamento para situações de conflito com clientes. Suporte psicológico imediato pós-incidente.",                            responsavel_plano: "SESMT + RH",             prazo_plano: "30 dias"      },
  { codigo: "F09", ordem: 9,  nome: "Baixa demanda no trabalho (Subcarga)",            descricao: "Condição em que o volume e a complexidade das tarefas ficam sistematicamente abaixo da capacidade do trabalhador — subutilização de competências e ociosidade.",          perigos_tipicos: "Subutilização de competências; ociosidade; má distribuição de tarefas; funções pouco desafiadoras.",                                             possiveis_danos: "Desmotivação, perda de sentido, ansiedade por inutilidade, turnover.",                                                   foco_plano: "Adequação da demanda e uso de competências", acao_plano: "Redistribuir tarefas equilibrando carga. Enriquecer funções com responsabilidades alinhadas ao perfil. Mapear competências e atribuir projetos compatíveis.",               responsavel_plano: "RH + Gestão",            prazo_plano: "90 dias"      },
  { codigo: "F10", ordem: 10, nome: "Excesso de demandas no trabalho (Sobrecarga)",    descricao: "Volume e complexidade de tarefas que regularmente excede a capacidade disponível — metas irrealistas, equipe insuficiente, jornadas prolongadas e acúmulo de funções.", perigos_tipicos: "Metas irrealistas; equipe insuficiente; jornadas prolongadas; acúmulo de funções não compensado.",                                                possiveis_danos: "Burnout, doenças cardiovasculares, distúrbios do sono, acidentes por fadiga, absenteísmo.",                             foco_plano: "Gestão de carga de trabalho",              acao_plano: "Revisar dimensionamento da equipe. Ajustar metas. Garantir pausas (NR-17). Política de horas extras com limite mensal. Redistribuir picos de demanda.",                              responsavel_plano: "RH + Gestão",            prazo_plano: "60 dias"      },
  { codigo: "F11", ordem: 11, nome: "Maus relacionamentos no local de trabalho",       descricao: "Padrões disfuncionais de interação — conflitos crônicos, rivalidade excessiva, comunicação agressiva ou ambiente de hostilidade entre colegas e/ou com a liderança.",    perigos_tipicos: "Comunicação agressiva; rivalidade interna; conflitos mal geridos; liderança despreparada para mediação.",                                         possiveis_danos: "Sofrimento psíquico, baixo desempenho, absenteísmo, ambiente tóxico, pedidos de demissão.",                             foco_plano: "Clima e relacionamentos saudáveis",         acao_plano: "Workshops de comunicação não-violenta. Protocolo de mediação de conflitos. Capacitar lideranças. Pesquisa de clima com ações de melhoria documentadas.",                           responsavel_plano: "RH + CIPA",              prazo_plano: "120 dias"     },
  { codigo: "F12", ordem: 12, nome: "Trabalho em condições de difícil comunicação",    descricao: "Condições estruturais de trabalho — turnos desalinhados, distância física, ruído intenso ou ausência de meios — que dificultam a troca de informações essenciais.",      perigos_tipicos: "Turnos desalinhados; distância física entre equipes; falha nos meios de comunicação; fluxo de informação inadequado.",                          possiveis_danos: "Erros operacionais, acidentes por falha de comunicação, isolamento, desinformação crônica.",                            foco_plano: "Comunicação eficaz em contexto de trabalho", acao_plano: "Implantar meios de comunicação adequados ao contexto. Procedimentos claros de repasse de informação em troca de turnos. Verifcar acessibilidade dos canais.",            responsavel_plano: "Gestão + SESMT",         prazo_plano: "60 dias"      },
  { codigo: "F13", ordem: 13, nome: "Trabalho remoto e isolado",                       descricao: "Trabalhadores que atuam predominantemente de forma remota ou fisicamente isolada, com reduzido contato presencial com colegas e liderança.",                              perigos_tipicos: "Isolamento social; falta de acompanhamento; comunicação exclusivamente digital; baixa integração da equipe remota.",                             possiveis_danos: "Ansiedade, solidão, desmotivação, falta de pertencimento, dificuldade de separação trabalho-vida pessoal.",              foco_plano: "Suporte ao trabalho remoto e isolado",      acao_plano: "Protocolo de check-in regular com trabalhadores remotos. Encontros presenciais periódicos. Ferramentas de comunicação adequadas. Suporte psicossocial específico para remotos.",  responsavel_plano: "RH + Gestão",            prazo_plano: "60 dias"      },
];

// PERGUNTAS_DEFAULT vive em lib/aet/perguntas-default.ts (server-safe; o gerador de PDF usa o
// MESMO fallback). Importado acima e re-exportado aqui para não quebrar consumidores existentes.
export { PERGUNTAS_DEFAULT };

export const SEMAFORO_DEFAULT: Aet13FatorSemaforo[] = [
  { id: "verde",   label: "Verde — Satisfatório",  min_score: 4.0,  max_score: null, nivel_pgr: "Trivial",  prazo_texto: "Monitoramento", cor_fundo: "#E8F5E9", cor_texto: "#1B5E20" },
  { id: "amarela", label: "Amarela — Atenção",     min_score: 3.0,  max_score: 3.99, nivel_pgr: "Moderado", prazo_texto: "180 dias",      cor_fundo: "#FFF9C4", cor_texto: "#F57F17" },
  { id: "laranja", label: "Laranja — Elevado",     min_score: 2.0,  max_score: 2.99, nivel_pgr: "Alto",     prazo_texto: "90 dias",       cor_fundo: "#FFE0B2", cor_texto: "#E65100" },
  { id: "vermelha",label: "Vermelha — Muito Alto", min_score: null, max_score: 1.99, nivel_pgr: "Muito Alto", prazo_texto: "30 dias",       cor_fundo: "#FFEBEE", cor_texto: "#C62828" },
];

// A régua mora em lib/aet/consolidar-psi.ts (server-safe): o gerador de PDF não
// pode importar deste arquivo ("use client") e por isso mantinha uma cópia
// igualzinha — igual por sorte, não por construção. Reexportado daqui para as
// telas não mudarem de import.
export { zonaFromMedia } from "@/lib/aet/consolidar-psi";
import { NIVEL_DA_ZONA } from "@/lib/aet/nivel-risco";

// 0.3.402: a zona vira nível da MESMA escala da matriz (vermelha = "Muito Alto"; antes "Crítico").
export function nivelPgrFromZona(zona: ZonaPsi | null | undefined): string {
  return zona ? NIVEL_DA_ZONA[zona] : "—";
}

// ─── 13 Fatores PSI — Hooks: Config ──────────────────────────────────────────

export function useAet13FatoresConfig() {
  return useQuery({
    queryKey: ["aet-13fatores-config"],
    queryFn: async () => {
      const sb = createSupabaseBrowserClient();
      const { data, error } = await sb
        .from("aet_13fatores_config")
        .select("*")
        .order("ordem");
      if (error) throw error;
      if (!data || data.length === 0) return FATORES_DEFAULT;
      return data as Aet13FatorConfig[];
    },
  });
}

export function useAet13FatoresSalvarConfig() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (fatores: Aet13FatorConfig[]) => {
      const sb = createSupabaseBrowserClient();
      const { error } = await sb.from("aet_13fatores_config").upsert(fatores as never, { onConflict: "codigo" });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["aet-13fatores-config"] });
      toast.success("Configuração salva");
    },
    onError: () => toast.error("Erro ao salvar"),
  });
}

export function useAet13FatoresRestaurarConfig() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const sb = createSupabaseBrowserClient();
      const { error } = await sb.from("aet_13fatores_config").upsert(FATORES_DEFAULT as never, { onConflict: "codigo" });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["aet-13fatores-config"] });
      toast.success("Padrão restaurado");
    },
    onError: () => toast.error("Erro ao restaurar"),
  });
}

export function useAet13FatoresPerguntas() {
  return useQuery({
    queryKey: ["aet-13fatores-perguntas"],
    queryFn: async () => {
      const sb = createSupabaseBrowserClient();
      const { data, error } = await sb
        .from("aet_13fatores_perguntas")
        .select("*")
        .order("ordem");
      if (error) throw error;
      if (!data || data.length === 0) return PERGUNTAS_DEFAULT.map((p, i) => ({ ...p, id: String(i), updated_at: undefined })) as Aet13FatorPergunta[];
      return data as Aet13FatorPergunta[];
    },
  });
}

export function useAet13FatoresSalvarPerguntas() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (perguntas: Omit<Aet13FatorPergunta, "updated_at">[]) => {
      const sb = createSupabaseBrowserClient();
      // A `ordem` é a CHAVE que liga cada resposta à pergunta — nunca muda ao
      // salvar (ver lib/aet/ordem-perguntas.ts). Antes era `ordem: i + 1`, e
      // excluir uma pergunta deslocava as respostas de todos os laudos.
      // A maior ordem já respondida entra na conta para pergunta nova não
      // herdar respostas de uma apagada.
      const { data: maiorResp, error: errMaior } = await sb
        .from("aet_laudo_qps_respostas")
        .select("pergunta_ordem")
        .order("pergunta_ordem", { ascending: false })
        .limit(1);
      if (errMaior) throw errMaior;
      const maiorUsada = Number((maiorResp?.[0] as { pergunta_ordem?: number } | undefined)?.pergunta_ordem ?? 0);
      const rows = ordensParaSalvar(perguntas, maiorUsada).map(({ id: _id, ...p }) => p);
      // RPC executa delete+insert em uma única transação — evita perda de dados se o insert falhar
      const { error } = await sb.rpc("salvar_aet13fatores_perguntas" as never, { p_rows: rows } as never);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["aet-13fatores-perguntas"] });
      toast.success("Perguntas salvas");
    },
    onError: () => toast.error("Erro ao salvar perguntas"),
  });
}

export function useAet13FatoresRestaurarPerguntas() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const sb = createSupabaseBrowserClient();
      const { error } = await sb.rpc("salvar_aet13fatores_perguntas" as never, { p_rows: PERGUNTAS_DEFAULT } as never);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["aet-13fatores-perguntas"] });
      toast.success("Perguntas restauradas ao padrão");
    },
    onError: () => toast.error("Erro ao restaurar"),
  });
}

export function useAet13FatoresSemaforo() {
  return useQuery({
    queryKey: ["aet-13fatores-semaforo"],
    queryFn: async () => {
      const sb = createSupabaseBrowserClient();
      const { data, error } = await sb.from("aet_13fatores_semaforo").select("*");
      if (error) throw error;
      if (!data || data.length === 0) return SEMAFORO_DEFAULT;
      return data as Aet13FatorSemaforo[];
    },
  });
}

export function useAet13FatoresSalvarSemaforo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (rows: Aet13FatorSemaforo[]) => {
      const sb = createSupabaseBrowserClient();
      const { error } = await sb.from("aet_13fatores_semaforo").upsert(rows as never, { onConflict: "id" });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["aet-13fatores-semaforo"] });
      toast.success("Semáforo salvo");
    },
    onError: () => toast.error("Erro ao salvar semáforo"),
  });
}

// ─── 13 Fatores PSI — Hooks: Laudo ───────────────────────────────────────────

export function useAetLaudoQpsMeta(idRelatorio: string | null) {
  return useQuery({
    queryKey: ["aet-laudo-qps-meta", idRelatorio],
    enabled: !!idRelatorio,
    queryFn: async () => {
      const sb = createSupabaseBrowserClient();
      const { data } = await sb
        .from("aet_laudo_qps_meta")
        .select("*")
        .eq("id_relatorio", idRelatorio!)
        .maybeSingle();
      return (data ?? null) as AetLaudoQpsMeta | null;
    },
  });
}

export function useAetSalvarQpsMeta() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (meta: AetLaudoQpsMeta) => {
      const sb = createSupabaseBrowserClient();
      const { error } = await sb
        .from("aet_laudo_qps_meta")
        .upsert(meta as never, { onConflict: "id_relatorio" });
      if (error) throw error;
    },
    onSuccess: (_d, v) => {
      qc.invalidateQueries({ queryKey: ["aet-laudo-qps-meta", v.id_relatorio] });
      toast.success("Metadados QPS salvos");
    },
    onError: () => toast.error("Erro ao salvar"),
  });
}

export function useAetLaudoFatoresPsi(idRelatorio: string | null) {
  return useQuery({
    queryKey: ["aet-laudo-fatores-psi", idRelatorio],
    enabled: !!idRelatorio,
    queryFn: async () => {
      const sb = createSupabaseBrowserClient();
      const { data, error } = await sb
        .from("aet_laudo_fatores_psi")
        .select("*")
        .eq("id_relatorio", idRelatorio!)
        .order("codigo_fator");
      if (error) throw error;
      return (data ?? []) as AetLaudoFatorPsi[];
    },
  });
}

export function useAetSalvarFatorPsi() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (row: Omit<AetLaudoFatorPsi, "updated_at">) => {
      const sb = createSupabaseBrowserClient();
      const { error } = await sb
        .from("aet_laudo_fatores_psi")
        .upsert(row as never, { onConflict: "id_relatorio,id_setor,codigo_fator" });
      if (error) throw error;
    },
    onSuccess: (_d, v) => {
      qc.invalidateQueries({ queryKey: ["aet-laudo-fatores-psi", v.id_relatorio] });
    },
    onError: () => toast.error("Erro ao salvar fator"),
  });
}

// ─── QPS Respostas por Setor ──────────────────────────────────────────────────

export function useAetQpsRespostas(idRelatorio: string | null) {
  return useQuery({
    queryKey: ["aet-qps-respostas", idRelatorio],
    enabled: !!idRelatorio,
    queryFn: async () => {
      const sb = createSupabaseBrowserClient();
      const { data, error } = await sb
        .from("aet_laudo_qps_respostas")
        .select("*")
        .eq("id_relatorio", idRelatorio!);
      if (error) throw error;
      return (data ?? []) as AetLaudoQpsResposta[];
    },
  });
}

export function useAetSalvarRespostasFator() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (rows: AetLaudoQpsResposta[]) => {
      if (rows.length === 0) return;
      const sb = createSupabaseBrowserClient();
      const { error } = await sb
        .from("aet_laudo_qps_respostas")
        .upsert(rows as never, { onConflict: "id_relatorio,id_setor,codigo_fator,pergunta_ordem" });
      if (error) throw error;
    },
    onSuccess: (_d, rows) => {
      if (rows.length > 0)
        qc.invalidateQueries({ queryKey: ["aet-qps-respostas", rows[0].id_relatorio] });
    },
    onError: () => toast.error("Erro ao salvar respostas"),
  });
}
