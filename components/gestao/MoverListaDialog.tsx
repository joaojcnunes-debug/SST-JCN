"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { Info } from "lucide-react";
import Modal from "@/components/ui/Modal";
import { useMoverQuadro, type GestaoEspaco, type GestaoPasta, type GestaoQuadro } from "@/lib/hooks/useGestao";
import { ordenarPorNome } from "@/lib/gestao/ordem-alfabetica";

/**
 * v426 (0.3.418): "Mover lista" — escolhe o espaço e (opcional) a pasta de destino.
 * O servidor (gestao_mover_lista) confere acesso total à lista e ao destino.
 */
export default function MoverListaDialog({ lista, espacos, pastas, onClose }: {
  lista: GestaoQuadro | null;
  espacos: GestaoEspaco[];
  pastas: GestaoPasta[];
  onClose: () => void;
}) {
  return (
    <Modal open={!!lista} onClose={onClose} title={lista ? `Mover lista "${lista.nome}"` : ""} size="sm">
      {lista && <Corpo key={lista.id_quadro} lista={lista} espacos={espacos} pastas={pastas} onClose={onClose} />}
    </Modal>
  );
}

function Corpo({ lista, espacos, pastas, onClose }: { lista: GestaoQuadro; espacos: GestaoEspaco[]; pastas: GestaoPasta[]; onClose: () => void }) {
  const mover = useMoverQuadro();
  const [idEspaco, setIdEspaco] = useState(lista.id_espaco ?? "");
  const [idPasta, setIdPasta] = useState(lista.id_pasta ?? "");
  const pastasDoEspaco = ordenarPorNome(pastas).filter((p) => p.id_espaco === idEspaco);
  const mesmoLugar = idEspaco === (lista.id_espaco ?? "") && idPasta === (lista.id_pasta ?? "");
  const trocaEspaco = !!idEspaco && idEspaco !== (lista.id_espaco ?? "");
  const nomeEspaco = espacos.find((e) => e.id === idEspaco)?.nome ?? "";
  const nomePasta = pastas.find((p) => p.id === idPasta)?.nome ?? "";

  const campo = "w-full rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm focus:border-marca-primary focus:outline-none focus:ring-2 focus:ring-marca-primary/30";
  const rotulo = "mb-1 block text-[11px] font-medium uppercase tracking-wider text-gray-500";

  function confirmar() {
    if (!idEspaco || mesmoLugar) return;
    mover.mutate({ id_quadro: lista.id_quadro, id_espaco: idEspaco, id_pasta: idPasta || null }, {
      onSuccess: () => {
        toast.success(`Lista "${lista.nome}" movida para ${nomeEspaco}${idPasta ? ` › ${nomePasta}` : ""}`);
        onClose();
      },
    });
  }

  return (
    <div className="space-y-3">
      <label className="block">
        <span className={rotulo}>Espaço de destino</span>
        <select autoFocus value={idEspaco} onChange={(e) => { setIdEspaco(e.target.value); setIdPasta(""); }} className={campo} aria-label="Espaço de destino">
          {!idEspaco && <option value="">Escolha…</option>}
          {ordenarPorNome(espacos).map((e) => <option key={e.id} value={e.id}>{e.nome}{e.id === lista.id_espaco ? " (atual)" : ""}</option>)}
        </select>
      </label>
      <label className="block">
        <span className={rotulo}>Pasta <span className="normal-case text-gray-400">(opcional)</span></span>
        <select value={idPasta} onChange={(e) => setIdPasta(e.target.value)} className={campo} aria-label="Pasta de destino" disabled={!idEspaco}>
          <option value="">Sem pasta (solta no espaço)</option>
          {pastasDoEspaco.map((p) => <option key={p.id} value={p.id}>{p.nome}{p.id === lista.id_pasta ? " (atual)" : ""}</option>)}
        </select>
      </label>

      {trocaEspaco && (
        <div className="rounded-md border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900">
          <p className="mb-1 flex items-center gap-1 font-semibold"><Info className="size-3.5" /> O que muda ao trocar de espaço</p>
          <ul className="list-disc space-y-0.5 pl-4">
            <li>Vão junto: tarefas, status, campos da própria lista, automações e os acessos dados direto na lista.</li>
            <li>Quem só via a lista pelo espaço (ou pasta) antigo deixa de ver; quem tem acesso ao novo espaço passa a ver.</li>
            <li>Os campos criados no espaço antigo param de aparecer; os valores ficam guardados e voltam se a lista voltar.</li>
            <li>Se a lista não tem configuração própria, passa a seguir a do destino (&ldquo;aberta para toda a Gestão&rdquo; e campos da tarefa).</li>
          </ul>
        </div>
      )}
      {!trocaEspaco && !mesmoLugar && (
        <p className="text-xs text-gray-500">A lista muda só de pasta, dentro do mesmo espaço. Quem tinha acesso só pela pasta antiga deixa de ver.</p>
      )}
      <p className="text-[11px] text-gray-400">Precisa de acesso total à lista e ao destino.</p>

      <div className="flex justify-end gap-2">
        <button type="button" onClick={onClose} className="rounded-md border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50">Cancelar</button>
        <button type="button" onClick={confirmar} disabled={!idEspaco || mesmoLugar || mover.isPending}
          className="rounded-md bg-marca-primary px-3 py-1.5 text-sm font-semibold text-white hover:bg-marca-accent disabled:opacity-50">
          {mover.isPending ? "Movendo…" : "Mover"}
        </button>
      </div>
    </div>
  );
}
