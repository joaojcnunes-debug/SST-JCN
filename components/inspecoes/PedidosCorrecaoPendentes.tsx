"use client";

// 0.3.387 (banco v404): aviso, para o supervisor, dos pedidos de correção da data de conclusão
// que aguardam resposta. Fica no topo da lista de Inspeções; cada linha abre o relatório.

import { useState } from "react";
import Link from "next/link";
import { CalendarClock, ChevronDown, ChevronRight } from "lucide-react";
import { usePedidosCorrecaoPendentes } from "@/lib/hooks/useCorrecaoConclusao";
import { fmtDataHoraBR } from "@/lib/inspecoes/correcao-conclusao";

export default function PedidosCorrecaoPendentes({ supervisor }: { supervisor: boolean }) {
  const { data = [] } = usePedidosCorrecaoPendentes(supervisor);
  const [aberto, setAberto] = useState(false);
  if (!supervisor || data.length === 0) return null;
  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
      <button type="button" onClick={() => setAberto((v) => !v)} className="flex w-full items-center gap-2 text-left font-semibold">
        {aberto ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
        <CalendarClock className="size-4" />
        {data.length === 1 ? "1 pedido de correção da data de conclusão" : `${data.length} pedidos de correção da data de conclusão`} aguardando você
      </button>
      {aberto && (
        <ul className="mt-2 divide-y divide-amber-200/70">
          {data.map((p) => (
            <li key={p.id_solicitacao} className="flex flex-wrap items-center justify-between gap-2 py-1.5 text-xs">
              <span>
                <b>{p.empresa ?? p.id_inspecao}</b> · {p.solicitado_por_nome ?? p.solicitado_por} pede {fmtDataHoraBR(p.data_sugerida)} (hoje:{" "}
                {fmtDataHoraBR(p.data_atual)}) · {p.motivo}
              </span>
              <Link
                href={`/inspecoes/${p.id_inspecao}/relatorio?volta=${encodeURIComponent("/inspecoes")}`}
                className="shrink-0 rounded-md bg-white px-2.5 py-1 font-semibold text-amber-800 ring-1 ring-inset ring-amber-300 hover:bg-amber-100"
              >
                Abrir
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
