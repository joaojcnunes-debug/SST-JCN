"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ImageOff, Loader2, Tags } from "lucide-react";
import Modal from "@/components/ui/Modal";
import StorageImg from "@/components/ui/StorageImg";
import { maquinaJaNaApreciacao, rotuloRevisao, type Maquina } from "@/lib/relacao-maquinas/registro";
import { useRelacaoMaquinas, useRelacoesMaquinas } from "@/lib/relacao-maquinas/useRelacaoMaquinas";
import { useImportarRelacaoParaLaudo } from "@/lib/hooks/useFichasMaquina";
import type { FichaMaquina } from "@/lib/supabase/types";
import { cn } from "@/lib/utils";

/**
 * Apreciação de Máquinas (0.3.424, banco v431): "Trazer da Relação de Máquinas". Lista as relações da empresa (a
 * finalizada mais recente vem escolhida), com as máquinas marcadas. A que já está na apreciação aparece travada.
 * Cada máquina vira uma ficha com o checklist NR-12, ligada à máquina da relação (a Relação mostra a situação).
 */

interface Props {
  open: boolean;
  onClose: () => void;
  idApreciacao: string;
  idEmpresa: string;
  fichas: FichaMaquina[];
}

const fmtData = (iso?: string | null) => (iso ? iso.slice(0, 10).split("-").reverse().join("/") : "sem data");

export default function TrazerDaRelacao({ open, onClose, idApreciacao, idEmpresa, fichas }: Props) {
  const { data: todas = [], isLoading: carregandoLista, error } = useRelacoesMaquinas();
  const relacoes = useMemo(
    () =>
      todas
        .filter((r) => r.empresa_id === idEmpresa)
        .sort(
          (a, b) =>
            Number(b.status === "finalizado") - Number(a.status === "finalizado") ||
            (b.finalizado_em ?? b.atualizado_em).localeCompare(a.finalizado_em ?? a.atualizado_em),
        ),
    [todas, idEmpresa],
  );
  const [idRelacao, setIdRelacao] = useState("");
  const escolhida = relacoes.find((r) => r.id === idRelacao) ?? relacoes[0];
  const { data: rel, isLoading: carregandoRel } = useRelacaoMaquinas(open ? escolhida?.id : null);
  const importar = useImportarRelacaoParaLaudo();
  const [marcadas, setMarcadas] = useState<Set<string>>(new Set());

  const maquinas: Maquina[] = useMemo(() => (rel && rel.id === escolhida?.id && Array.isArray(rel.maquinas) ? rel.maquinas : []), [rel, escolhida?.id]);
  const ja = useMemo(() => new Set(maquinas.filter((m) => maquinaJaNaApreciacao(m, fichas.map((f) => ({ id_maquina_relacao: f.id_maquina_relacao ?? null, maquina_descricao: f.maquina_descricao, serie: f.serie })))).map((m) => m.id)), [maquinas, fichas]);
  const disponiveis = maquinas.filter((m) => !ja.has(m.id));
  const todasMarcadas = disponiveis.length > 0 && disponiveis.every((m) => marcadas.has(m.id));

  // Ao abrir ou trocar de relação: marca todas as que ainda não estão na apreciação.
  useEffect(() => {
    if (open) setMarcadas(new Set(maquinas.filter((m) => !ja.has(m.id)).map((m) => m.id)));
  }, [open, maquinas, ja]);

  useEffect(() => {
    if (!open) setIdRelacao("");
  }, [open]);

  function alternar(id: string) {
    setMarcadas((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  async function trazer() {
    if (!escolhida) return;
    try {
      await importar.mutateAsync({ id_apreciacao: idApreciacao, id_relacao: escolhida.id, maquinas: disponiveis.filter((m) => marcadas.has(m.id)) });
      onClose();
    } catch {
      // erro tratado no hook
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Trazer da Relação de Máquinas"
      size="xl"
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-gray-500">Cada máquina vira uma ficha com o checklist NR-12. A foto é a mesma da relação.</p>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50">
              Cancelar
            </button>
            <button
              type="button"
              disabled={!escolhida || marcadas.size === 0 || importar.isPending}
              onClick={() => void trazer()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-orange-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-50"
            >
              {importar.isPending && <Loader2 className="size-4 animate-spin" />}
              Trazer {marcadas.size || ""} máquina{marcadas.size === 1 ? "" : "s"}
            </button>
          </div>
        </div>
      }
    >
      {carregandoLista ? (
        <p className="flex items-center gap-2 text-sm text-gray-500">
          <Loader2 className="size-4 animate-spin" /> Buscando as relações da empresa…
        </p>
      ) : error ? (
        <p className="text-sm text-red-600">Não foi possível ler a Relação de Máquinas (verifique se você tem acesso a esse módulo).</p>
      ) : !escolhida ? (
        <p className="text-sm text-gray-600">
          Esta empresa ainda não tem Relação de Máquinas e Equipamentos.{" "}
          <Link href="/relacao-maquinas/novo" className="font-medium text-orange-700 hover:underline">
            Criar uma relação
          </Link>
        </p>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <Tags className="size-4 text-gray-400" />
            <label htmlFor="ap-relacao" className="text-gray-600">
              Relação:
            </label>
            <select id="ap-relacao" className="rounded-md border border-gray-300 bg-white px-2 py-1 text-sm" value={escolhida.id} onChange={(e) => setIdRelacao(e.target.value)}>
              {relacoes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.unidade} · {rotuloRevisao(r.revisao)} · {r.status === "finalizado" ? `finalizada em ${fmtData(r.finalizado_em)}` : "rascunho"} · {r.qtd_maquinas} máquina
                  {r.qtd_maquinas === 1 ? "" : "s"}
                </option>
              ))}
            </select>
            {disponiveis.length > 0 && (
              <button
                type="button"
                className="ml-auto text-xs font-medium text-orange-700 hover:underline"
                onClick={() => setMarcadas(todasMarcadas ? new Set() : new Set(disponiveis.map((m) => m.id)))}
              >
                {todasMarcadas ? "Desmarcar todas" : "Marcar todas"}
              </button>
            )}
          </div>

          {carregandoRel ? (
            <p className="flex items-center gap-2 text-sm text-gray-500">
              <Loader2 className="size-4 animate-spin" /> Carregando as máquinas…
            </p>
          ) : maquinas.length === 0 ? (
            <p className="text-sm text-gray-600">Esta relação não tem máquinas.</p>
          ) : (
            <ul className="divide-y divide-gray-100 rounded-lg border border-gray-200">
              {maquinas.map((m) => {
                const esta = ja.has(m.id);
                return (
                  <li key={m.id}>
                    <label className={cn("flex items-center gap-3 px-3 py-2", esta ? "cursor-default bg-gray-50" : "cursor-pointer hover:bg-gray-50")}>
                      <input type="checkbox" className="size-4" checked={esta || marcadas.has(m.id)} disabled={esta} onChange={() => alternar(m.id)} aria-label={m.nome || m.tag} />
                      <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded border border-gray-200 bg-gray-50">
                        {m.foto ? <StorageImg stored={m.foto} alt="" className="h-full w-full object-cover" /> : <ImageOff className="size-4 text-gray-300" />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-gray-900">
                          <span className="mr-1 text-gray-500">{m.tag} ·</span>
                          {m.nome || "sem nome"}
                        </p>
                        <p className="truncate text-xs text-gray-500">
                          {[m.setor, m.fabricante, m.modelo, m.numero_serie ? `série ${m.numero_serie}` : "", m.ano_fabricacao].filter(Boolean).join(" · ") || "sem detalhes"}
                        </p>
                      </div>
                      {esta && <span className="shrink-0 rounded-full bg-gray-200 px-2 py-0.5 text-[11px] font-semibold text-gray-600">já está na apreciação</span>}
                    </label>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </Modal>
  );
}
