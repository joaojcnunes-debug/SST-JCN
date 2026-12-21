"use client";

/**
 * Relação de Máquinas e Equipamentos (0.3.421, banco v428): ler e gravar `relacao_maquinas` e subir as fotos.
 * Quem pode o quê está na RLS (ver supabase/historico/v428_relacao_maquinas.sql).
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { reduzirParaEnvio } from "@/lib/imagem/redimensionar";
import { proximaRevisao, type Maquina, type RelacaoMaquinas, type StatusRelacao } from "./registro";

const CHAVE = ["relacao-maquinas"] as const;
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
