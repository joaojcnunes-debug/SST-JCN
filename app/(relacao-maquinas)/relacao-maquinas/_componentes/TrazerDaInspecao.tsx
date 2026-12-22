"use client";

import { useEffect, useMemo, useState } from "react";
import { ClipboardCheck, ImageOff, Loader2 } from "lucide-react";
import Modal from "@/components/ui/Modal";
import StorageImg from "@/components/ui/StorageImg";
import type { MaquinaInspecao } from "@/lib/relacao-maquinas/registro";
import { useInspecoesComMaquinas } from "@/lib/relacao-maquinas/useRelacaoMaquinas";
import { cn } from "@/lib/utils";

/**
 * Relação de Máquinas (0.3.422): "Trazer máquinas da inspeção". Mostra a inspeção mais recente da empresa (dá para
 * escolher outra), com as máquinas da aba Máquinas marcadas. A que já foi trazida antes aparece travada.
 * É uma cópia: mudar depois na inspeção não muda a relação.
 */

interface Props {
  open: boolean;
  onClose: () => void;
  empresaId: string;
  /** id_maquina_inspecao das máquinas que já estão na relação. */
  jaTrazidas: Set<string>;
  onTrazer: (maquinas: MaquinaInspecao[]) => void;
}

const fmtData = (iso?: string | null) => (iso ? iso.slice(0, 10).split("-").reverse().join("/") : "sem data");

export default function TrazerDaInspecao({ open, onClose, empresaId, jaTrazidas, onTrazer }: Props) {
  const { data: inspecoes = [], isLoading, error } = useInspecoesComMaquinas(empresaId, open);
  const [idInspecao, setIdInspecao] = useState("");
  const [marcadas, setMarcadas] = useState<Set<string>>(new Set());

  const insp = useMemo(() => inspecoes.find((i) => i.id_inspecao === idInspecao) ?? inspecoes[0], [inspecoes, idInspecao]);

  // Ao abrir ou trocar de inspeção: marca todas as que ainda não estão na relação.
  useEffect(() => {
    if (!open || !insp) return;
    setMarcadas(new Set(insp.maquinas.filter((m) => !jaTrazidas.has(m.id)).map((m) => m.id)));
  }, [open, insp, jaTrazidas]);

  useEffect(() => {
    if (!open) setIdInspecao("");
  }, [open]);

  const disponiveis = insp?.maquinas.filter((m) => !jaTrazidas.has(m.id)) ?? [];
  const todasMarcadas = disponiveis.length > 0 && disponiveis.every((m) => marcadas.has(m.id));

  function alternar(id: string) {
    setMarcadas((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Trazer máquinas da inspeção"
      size="xl"
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-gray-500">
            É uma cópia: o que mudar depois na inspeção não muda a relação. Vêm todos os dados da máquina, com o N/I e as marcas
            * e ** (o que a inspeção não tiver fica para completar).
          </p>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50">
              Cancelar
            </button>
            <button
              type="button"
              disabled={!insp || marcadas.size === 0}
              onClick={() => insp && onTrazer(insp.maquinas.filter((m) => marcadas.has(m.id) && !jaTrazidas.has(m.id)))}
              className="rounded-lg bg-marca-primary px-3 py-1.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
            >
              Trazer {marcadas.size || ""} máquina{marcadas.size === 1 ? "" : "s"}
            </button>
          </div>
        </div>
      }
    >
      {isLoading ? (
        <p className="flex items-center gap-2 text-sm text-gray-500">
          <Loader2 className="size-4 animate-spin" /> Buscando as inspeções da empresa…
        </p>
      ) : error ? (
        <p className="text-sm text-red-600">Não foi possível ler as inspeções da empresa.</p>
      ) : !insp ? (
        <p className="text-sm text-gray-600">Esta empresa não tem inspeção com máquina na aba Máquinas.</p>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <ClipboardCheck className="size-4 text-gray-400" />
            <label htmlFor="rm-inspecao" className="text-gray-600">
              Inspeção:
            </label>
            <select
              id="rm-inspecao"
              className="rounded-md border border-gray-300 bg-white px-2 py-1 text-sm"
              value={insp.id_inspecao}
              onChange={(e) => setIdInspecao(e.target.value)}
            >
              {inspecoes.map((i, k) => (
                <option key={i.id_inspecao} value={i.id_inspecao}>
                  {fmtData(i.data_inspecao)} · {i.id_inspecao} · {i.maquinas.length} máquina{i.maquinas.length === 1 ? "" : "s"}
                  {k === 0 ? " (mais recente)" : ""}
                </option>
              ))}
            </select>
            {disponiveis.length > 0 && (
              <button
                type="button"
                className="ml-auto text-xs font-medium text-marca-primary hover:underline"
                onClick={() => setMarcadas(todasMarcadas ? new Set() : new Set(disponiveis.map((m) => m.id)))}
              >
                {todasMarcadas ? "Desmarcar todas" : "Marcar todas"}
              </button>
            )}
          </div>

          <ul className="divide-y divide-gray-100 rounded-lg border border-gray-200">
            {insp.maquinas.map((m) => {
              const ja = jaTrazidas.has(m.id);
              return (
                <li key={m.id}>
                  <label className={cn("flex items-center gap-3 px-3 py-2", ja ? "cursor-default bg-gray-50" : "cursor-pointer hover:bg-gray-50")}>
                    <input type="checkbox" className="size-4" checked={ja || marcadas.has(m.id)} disabled={ja} onChange={() => alternar(m.id)} aria-label={m.nome} />
                    <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded border border-gray-200 bg-gray-50">
                      {m.foto ? <StorageImg stored={m.foto} alt="" className="h-full w-full object-cover" /> : <ImageOff className="size-4 text-gray-300" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-gray-900">
                        {m.tag ? <span className="mr-1 text-gray-500">{m.tag} ·</span> : null}
                        {m.nome}
                      </p>
                      <p className="truncate text-xs text-gray-500">
                        {[m.setores.join(", "), m.marca, m.modelo, m.numero_serie ? `série ${m.numero_serie}` : "", m.ano_fabricacao ?? ""].filter(Boolean).join(" · ") || "sem detalhes"}
                      </p>
                    </div>
                    {ja && <span className="shrink-0 rounded-full bg-gray-200 px-2 py-0.5 text-[11px] font-semibold text-gray-600">já está na relação</span>}
                  </label>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </Modal>
  );
}
