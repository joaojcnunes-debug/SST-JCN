"use client";

import { useState } from "react";
import { Plus, Trash2, Pencil, LayoutTemplate, Star } from "lucide-react";
import Modal from "@/components/ui/Modal";
import { useModelos, useExcluirModelo, type GestaoSubtarefaModelo } from "@/lib/hooks/useGestao";
import { resumoModelo } from "@/lib/gestao/modelos";
import ModeloTarefaJanela from "@/components/gestao/ModeloTarefaJanela";
import { confirmar } from "@/components/ui/confirm";

/**
 * Modelos de tarefa do quadro (v354, item 13 — como os templates do Notion). Na Nova tarefa, "Usar modelo" preenche
 * título, descrição, checklist, subtarefas, campos, responsáveis, prioridade, etiquetas, empresa e prazo. As automações
 * continuam usando o identificador (criar_subtarefas_modelo) só para as subtarefas.
 */
export default function ModelosManagerModal({
  open, onClose, idQuadro, podeEditar, etiquetasSugeridas = [], podeConfigurar = false,
}: {
  open: boolean;
  onClose: () => void;
  idQuadro: string;
  podeEditar: boolean;
  etiquetasSugeridas?: string[];
  /** 0.3.394: Gestor da lista (arrastar e criar campo na janela do modelo). */
  podeConfigurar?: boolean;
}) {
  const { data: modelos = [] } = useModelos(idQuadro);
  const excluir = useExcluirModelo();
  // 0.3.393 (v409, Etapa B): o modelo abre na mesma janela da Nova tarefa (ModeloTarefaJanela). "novo" = ainda não existe
  // (só é criado ao salvar — antes, "Novo modelo" já gravava um modelo vazio).
  const [aberto, setAberto] = useState<GestaoSubtarefaModelo | "novo" | null>(null);

  return (
    <Modal open={open} onClose={onClose} title="Modelos de tarefa" size="lg">
      <div className="space-y-3">
        <p className="text-xs text-gray-500">
          Na Nova tarefa, <b>Usar modelo</b> preenche descrição, checklist, subtarefas, campos, responsáveis, prioridade, etiquetas, empresa e prazo (o
          que a pessoa já escreveu fica). O modelo marcado como <b>Padrão desta lista</b> já vem aplicado na Nova tarefa. As
          automações usam o identificador para criar só as subtarefas.
        </p>

        {modelos.map((m) => (
          <div key={m.id} className="rounded-lg border border-gray-200">
            <div className="flex items-center gap-2 p-2.5">
              <LayoutTemplate className="size-4 shrink-0 text-gray-400" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-gray-800">{m.titulo}</p>
                <p className="truncate text-xs text-gray-500">{resumoModelo(m)}</p>
              </div>
              {m.padrao && <span className="inline-flex shrink-0 items-center gap-1 rounded bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-700" title="A Nova tarefa desta lista já abre com este modelo"><Star className="size-3" /> Padrão da lista</span>}
              {m.na_criacao && <span className="shrink-0 rounded bg-marca-light px-1.5 py-0.5 text-[11px] font-medium text-marca-primary">Na Nova tarefa</span>}
              <span className="hidden shrink-0 rounded bg-gray-100 px-1.5 py-0.5 font-mono text-xs text-gray-500 sm:inline">{m.slug}</span>
              {podeEditar && (
                <>
                  <button type="button" onClick={() => setAberto(m)} className="rounded p-1 text-gray-400 hover:bg-gray-100" title="Editar" aria-label={`Editar ${m.titulo}`}><Pencil className="size-4" /></button>
                  <button type="button" onClick={async () => { if (await confirmar({ title: "Excluir modelo?", description: "Some da Nova tarefa, e as automações que apontam para este identificador deixam de criar subtarefas." })) excluir.mutate(m.id); }} className="rounded p-1 text-gray-300 hover:bg-red-50 hover:text-red-600" title="Excluir" aria-label={`Excluir ${m.titulo}`}><Trash2 className="size-4" /></button>
                </>
              )}
            </div>
          </div>
        ))}

        {modelos.length === 0 && <p className="text-sm text-gray-400">Nenhum modelo ainda.</p>}

        {podeEditar && (
          <button type="button" onClick={() => setAberto("novo")} className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-marca-primary ring-1 ring-dashed ring-marca-primary/40 hover:bg-marca-light/40">
            <Plus className="size-4" /> Novo modelo
          </button>
        )}
      </div>
      {aberto && (
        <ModeloTarefaJanela
          open
          onClose={() => setAberto(null)}
          idQuadro={idQuadro}
          modelo={aberto === "novo" ? null : aberto}
          modelos={modelos}
          etiquetasSugeridas={etiquetasSugeridas}
          podeConfigurar={podeConfigurar}
        />
      )}
    </Modal>
  );
}
