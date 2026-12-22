"use client";

/**
 * Relação de Máquinas e Equipamentos (0.3.421, banco v428): ler e gravar `relacao_maquinas` e subir as fotos.
 * Quem pode o quê está na RLS (ver supabase/historico/v428_relacao_maquinas.sql).
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { reduzirParaEnvio } from "@/lib/imagem/redimensionar";
import { apontaTempoNaRelacao, origemValida, proximaRevisao, type FichaApreciacaoResumo, type Maquina, type MaquinaInspecao, type RelacaoMaquinas, type StatusRelacao } from "./registro";
import { useSessoesLaudo } from "@/lib/hooks/useLaudoSessoes";
import { useAgora, useAtividadeSessao } from "@/lib/hooks/useDocumentoSessoes";
import { minhaSessaoAberta, type SessaoDocumento } from "@/lib/inspecoes/sessoes";
import { travaEdicaoCampo } from "@/lib/inspecoes/campo";

// 0.3.422: chave própria. Antes era ["relacao-maquinas"], a mesma da Relação de Máquinas da Apreciação
// (lib/hooks/useRelacaoMaquinas.ts), e uma tela podia mostrar por instantes a lista da outra.
const CHAVE = ["relacao-maquinas-cliente"] as const;
const db = () => createSupabaseBrowserClient();

export function useRelacoesMaquinas() {
  return useQuery({
    queryKey: CHAVE,
    queryFn: async (): Promise<RelacaoMaquinas[]> => {
      const { data, error } = await db()
        .from("relacao_maquinas")
        .select("id, empresa_id, unidade, revisao, status, endereco, data_levantamento, responsavel_tecnico, qtd_maquinas, finalizado_em, atualizado_por, atualizado_em, criado_em, criado_por, observacoes")
        .order("atualizado_em", { ascending: false });
      if (error) throw error;
      return ((data ?? []) as unknown as RelacaoMaquinas[]).map((r) => ({ ...r, maquinas: [] }));
    },
  });
}

export function useRelacaoMaquinas(id: string | null | undefined) {
  return useQuery({
    queryKey: [...CHAVE, id],
    enabled: !!id,
    queryFn: async (): Promise<RelacaoMaquinas | null> => {
      const { data, error } = await db().from("relacao_maquinas").select("*").eq("id", id!).maybeSingle();
      if (error) throw error;
      return (data ?? null) as unknown as RelacaoMaquinas | null;
    },
  });
}

export interface DadosSalvarRelacao {
  id?: string | null;
  empresaId: string;
  unidade: string;
  endereco: string;
  dataLevantamento: string;
  responsavel: string;
  observacoes: string;
  maquinas: Maquina[];
  status: StatusRelacao;
}

const limpar = (s: string) => s.trim().replace(/\s+/g, " ");

export function useSalvarRelacao() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (d: DadosSalvarRelacao): Promise<RelacaoMaquinas> => {
      const sb = db();
      const linha = {
        empresa_id: d.empresaId,
        unidade: limpar(d.unidade),
        endereco: d.endereco.trim() || null,
        data_levantamento: d.dataLevantamento,
        responsavel_tecnico: d.responsavel.trim() || null,
        observacoes: d.observacoes.trim() || null,
        maquinas: d.maquinas.map((m) => ({ ...m, tag: m.tag.trim().toUpperCase() })),
        status: d.status,
      };
      if (d.id) {
        const { data, error } = await sb.from("relacao_maquinas").update(linha as never).eq("id", d.id).select("*").single();
        if (error) throw error;
        return data as unknown as RelacaoMaquinas;
      }
      const { data: irmas, error: e1 } = await sb.from("relacao_maquinas").select("empresa_id, unidade, revisao").eq("empresa_id", d.empresaId);
      if (e1) throw e1;
      const revisao = proximaRevisao((irmas ?? []) as unknown as RelacaoMaquinas[], d.empresaId, linha.unidade);
      const { data, error } = await sb.from("relacao_maquinas").insert({ ...linha, revisao } as never).select("*").single();
      if (error) throw error;
      return data as unknown as RelacaoMaquinas;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: CHAVE }),
  });
}

export function useReabrirRelacao() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await db().from("relacao_maquinas").update({ status: "rascunho" } as never).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: CHAVE }),
  });
}

/** Nova revisão: copia a relação (com as mesmas fotos) como rascunho, na próxima revisão da mesma unidade. */
export function useNovaRevisaoRelacao() {
  const salvar = useSalvarRelacao();
  return useMutation({
    mutationFn: (r: RelacaoMaquinas) =>
      salvar.mutateAsync({
        empresaId: r.empresa_id,
        unidade: r.unidade,
        endereco: r.endereco ?? "",
        dataLevantamento: new Date().toISOString().slice(0, 10),
        responsavel: r.responsavel_tecnico ?? "",
        observacoes: r.observacoes ?? "",
        maquinas: r.maquinas,
        status: "rascunho",
      }),
  });
}

export function useApagarRelacao() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data, error } = await db().from("relacao_maquinas").delete().eq("id", id).select("id");
      if (error) throw error;
      if (!data || data.length === 0) throw new Error("Sem permissão para apagar (só o Admin apaga).");
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: CHAVE }),
  });
}

/**
 * Sobe a foto da máquina para o bucket `fotos` (reduzida para envio) e devolve o caminho.
 * A foto antiga NÃO é apagada: uma revisão finalizada pode estar usando o mesmo arquivo.
 */
export async function enviarFotoMaquina(empresaId: string, file: File): Promise<string> {
  const reduzida = await reduzirParaEnvio(file);
  const blob = reduzida ?? file;
  const ext = reduzida ? "jpg" : (file.name.split(".").pop() ?? "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
  const path = `relacao-maquinas/${empresaId}/${crypto.randomUUID()}.${ext}`;
  const { error } = await db().storage.from("fotos").upload(path, blob, {
    contentType: reduzida ? "image/jpeg" : file.type || "image/jpeg",
    upsert: false,
  });
  if (error) throw new Error(`Não foi possível enviar a foto: ${error.message}`);
  return path;
}

/** 0.3.422: uma inspeção da empresa com as máquinas da aba Máquinas (para "Trazer máquinas da inspeção"). */
export interface InspecaoComMaquinas {
  id_inspecao: string;
  data_inspecao: string | null;
  status: string | null;
  maquinas: MaquinaInspecao[];
}

type LinhaInspecaoMaquina = {
  id_maquina_inspecao: string;
  id_inspecao: string;
  id_setor: string | null;
  nome: string;
  tipo: string | null;
  marca: string | null;
  modelo: string | null;
  numero_serie: string | null;
  tag: string | null;
  ano_fabricacao: number | null;
  // 0.3.430 (v436): os dados da Relação guardados na inspeção
  cnpj_fabricante: string | null;
  endereco_fabricante: string | null;
  capacidade: string | null;
  registro_crea: string | null;
  peso: string | null;
  ano_nao_identificado: boolean | null;
  origem_dados: unknown;
  ordem: number | null;
  foto_storage_paths: string[] | null;
  inspecao_maquinas_setores: { id_setor: string }[] | null;
  inspecao: { data_inspecao: string | null; status: string | null } | null;
};

/**
 * Inspeções da empresa que têm máquina, da mais recente para a mais antiga (mesma leitura da Relação de Máquinas da
 * Apreciação: aba Máquinas, ativas, inspeção não apagada). Só lê; a cópia vai para a relação ao confirmar.
 */
export function useInspecoesComMaquinas(empresaId: string | null | undefined, ligado = true) {
  return useQuery({
    queryKey: ["relacao-maquinas-cliente", "inspecoes", empresaId],
    enabled: !!empresaId && ligado,
    staleTime: 60_000,
    queryFn: async (): Promise<InspecaoComMaquinas[]> => {
      const sb = db();
      // Duas leituras (sem embed inspecao_maquinas → inspecoes): no JCN essas tabelas não têm chave estrangeira.
      const { data: insps, error: e0 } = await sb
        .from("inspecoes")
        .select("id_inspecao, data_inspecao, status")
        .eq("id_empresa", empresaId!)
        .neq("status", "DELETADA");
      if (e0) throw e0;
      const dadosInsp = new Map(((insps ?? []) as { id_inspecao: string; data_inspecao: string | null; status: string | null }[]).map((i) => [i.id_inspecao, i]));
      if (dadosInsp.size === 0) return [];
      const linhas: LinhaInspecaoMaquina[] = [];
      const idsInsp = [...dadosInsp.keys()];
      for (let i = 0; i < idsInsp.length; i += 100) {
        const { data, error } = await sb
          .from("inspecao_maquinas")
          .select(
            "id_maquina_inspecao, id_inspecao, id_setor, nome, tipo, marca, modelo, numero_serie, tag, ano_fabricacao, ordem, " +
              "cnpj_fabricante, endereco_fabricante, capacidade, registro_crea, peso, ano_nao_identificado, origem_dados, " +
              "foto_storage_paths, inspecao_maquinas_setores(id_setor)",
          )
          .eq("ativo", true)
          .in("id_inspecao", idsInsp.slice(i, i + 100));
        if (error) throw error;
        for (const l of (data ?? []) as unknown as LinhaInspecaoMaquina[]) linhas.push({ ...l, inspecao: dadosInsp.get(l.id_inspecao) ?? null });
      }

      const idsSetor = new Set<string>();
      for (const l of linhas) {
        for (const s of l.inspecao_maquinas_setores ?? []) idsSetor.add(s.id_setor);
        if (l.id_setor) idsSetor.add(l.id_setor);
      }
      const nomeSetor = new Map<string, string>();
      const ids = [...idsSetor];
      for (let i = 0; i < ids.length; i += 200) {
        const { data: st, error: e2 } = await sb.from("setores").select("id_setor, setor_ghe").in("id_setor", ids.slice(i, i + 200));
        if (e2) throw e2;
        for (const s of (st ?? []) as { id_setor: string; setor_ghe: string | null }[]) if (s.setor_ghe) nomeSetor.set(s.id_setor, s.setor_ghe);
      }

      const porInspecao = new Map<string, InspecaoComMaquinas>();
      for (const l of [...linhas].sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0) || a.nome.localeCompare(b.nome, "pt-BR"))) {
        const idsDaMaquina = l.inspecao_maquinas_setores?.length ? l.inspecao_maquinas_setores.map((s) => s.id_setor) : l.id_setor ? [l.id_setor] : [];
        const insp =
          porInspecao.get(l.id_inspecao) ??
          { id_inspecao: l.id_inspecao, data_inspecao: l.inspecao?.data_inspecao ?? null, status: l.inspecao?.status ?? null, maquinas: [] };
        insp.maquinas.push({
          id: l.id_maquina_inspecao,
          nome: l.nome,
          tipo: l.tipo,
          marca: l.marca,
          modelo: l.modelo,
          numero_serie: l.numero_serie,
          tag: l.tag,
          ano_fabricacao: l.ano_fabricacao,
          cnpj_fabricante: l.cnpj_fabricante,
          endereco_fabricante: l.endereco_fabricante,
          capacidade: l.capacidade,
          registro_crea: l.registro_crea,
          peso: l.peso,
          ano_nao_identificado: !!l.ano_nao_identificado,
          origem_dados: origemValida(l.origem_dados),
          setores: idsDaMaquina.map((id) => nomeSetor.get(id)).filter((n): n is string => !!n),
          foto: l.foto_storage_paths?.find((p) => !!p) ?? null,
        });
        porInspecao.set(l.id_inspecao, insp);
      }
      return [...porInspecao.values()]
        .sort((a, b) => (b.data_inspecao ?? "").localeCompare(a.data_inspecao ?? "") || b.id_inspecao.localeCompare(a.id_inspecao));
    },
  });
}

export interface TempoDaRelacao {
  carregando: boolean;
  sessoes: SessaoDocumento[];
  /** A pessoa aponta tempo nesta relação (responsável técnico ou quem criou). */
  aponta: boolean;
  correndo: boolean;
  /** Sem o play, quem aponta e não é supervisor não edita (igual AEP/AET). */
  trava: boolean;
}

/** 0.3.423 (banco v430): tempo de trabalho na relação, nas mesmas sessões da AEP/AET (laudo_sessoes). */
export function useTempoDaRelacao(p: {
  rel: RelacaoMaquinas | null | undefined;
  usuario: { id_usuario?: string | null; nome?: string | null; email?: string | null } | null | undefined;
  supervisor: boolean;
  podeEditar: boolean;
}): TempoDaRelacao {
  const id = p.rel?.id ?? "";
  const { data: sessoes = [], isLoading } = useSessoesLaudo("relacao_maquinas", id);
  const agora = useAgora();
  const aponta = !!p.rel && apontaTempoNaRelacao(p.rel, p.usuario);
  const concluida = p.rel?.status === "finalizado";
  const correndo = !!minhaSessaoAberta(sessoes, p.usuario?.id_usuario, agora);
  useAtividadeSessao(id, correndo, "relacao_maquinas");
  const carregando = (!!id && isLoading) || !p.rel;
  return {
    carregando,
    sessoes,
    aponta,
    correndo,
    trava: travaEdicaoCampo({ carregando, tecnico: aponta, supervisor: p.supervisor, podeEditar: p.podeEditar, concluida, sessaoAberta: correndo }),
  };
}

/**
 * 0.3.424 (banco v431): fichas das Apreciações de Máquinas da empresa, com a situação de cada apreciação — para a Relação
 * mostrar, máquina a máquina, se já foi apreciada. Duas leituras (apreciações da empresa e depois as fichas). Quem não
 * tem acesso à Apreciação recebe lista vazia (a RLS filtra) e a Relação só não mostra a situação.
 */
export function useFichasApreciacaoDaEmpresa(empresaId: string | null | undefined) {
  return useQuery({
    queryKey: ["relacao-maquinas-apreciacoes", empresaId],
    enabled: !!empresaId,
    queryFn: async (): Promise<FichaApreciacaoResumo[]> => {
      const sb = db();
      const { data: aps, error } = await sb.from("apreciacoes_maquinas").select("id_apreciacao, status, data_apreciacao").eq("id_empresa", empresaId!);
      if (error) throw error;
      const lista = (aps ?? []) as unknown as { id_apreciacao: string; status: "RASCUNHO" | "FINALIZADO"; data_apreciacao: string | null }[];
      if (!lista.length) return [];
      const porId = new Map(lista.map((a) => [a.id_apreciacao, a]));
      const { data: fichas, error: e2 } = await sb
        .from("apreciacao_fichas_maquina")
        .select("id_apreciacao, id_maquina_relacao, maquina_descricao, serie")
        .in("id_apreciacao", [...porId.keys()]);
      if (e2) throw e2;
      return ((fichas ?? []) as unknown as { id_apreciacao: string; id_maquina_relacao: string | null; maquina_descricao: string | null; serie: string | null }[]).map((f) => ({
        id_apreciacao: f.id_apreciacao,
        id_maquina_relacao: f.id_maquina_relacao,
        nome: f.maquina_descricao,
        serie: f.serie,
        status: porId.get(f.id_apreciacao)?.status ?? "RASCUNHO",
        data: porId.get(f.id_apreciacao)?.data_apreciacao ?? null,
      }));
    },
  });
}
