"use client";

import Link from "next/link";
import { ArrowRight, Lock } from "lucide-react";
import { fmtPct, linkLinha, type FiltrosTela, type LinhaSituacao } from "@/lib/indicadores/tela";
import { TABELA_GRADE } from "@/components/ui/tabela-grade";
import { cn } from "@/lib/utils";

/** "Situação por módulo": total e concluídos DO PERÍODO; pendentes e atrasados de HOJE. */
export default function TabelaSituacao({ linhas, filtros }: { linhas: LinhaSituacao[]; filtros: FiltrosTela }) {
  return (
    <section>
      <div className="mb-3">
        <h2 className="text-sm font-semibold text-gray-800">Situação por módulo</h2>
        <p className="mt-0.5 text-xs text-gray-400">
          Total, concluídos e % são do período (pela data do documento). Pendentes e atrasados são de hoje.
          &quot;—&quot; em atrasados = o módulo não tem prazo.
        </p>
      </div>
      <div className="glass reveal-up overflow-hidden rounded-2xl">
        <div className="overflow-x-auto">
          <table className={cn(TABELA_GRADE, "w-full text-sm")}>
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50/70 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                <th className="px-4 py-3 text-left">Módulo</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3 text-right">Concluídos</th>
                <th className="px-4 py-3 text-right">Pendentes (hoje)</th>
                <th className="px-4 py-3 text-right">Atrasados (hoje)</th>
                <th className="px-4 py-3 text-right">% conclusão</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {linhas.map((l, i) => (
                <tr key={l.chave} className={cn("transition-colors hover:bg-marca-light/30", i < linhas.length - 1 && "border-b border-gray-50")}>
                  <td className="px-4 py-2.5 font-medium text-gray-900">{l.rotulo}</td>
                  {!l.acesso ? (
                    <td colSpan={5} className="px-4 py-2.5 text-right text-xs text-gray-400">
                      <span className="inline-flex items-center gap-1" title="Você não tem acesso a este módulo">
                        <Lock className="size-3.5" /> sem acesso
                      </span>
                    </td>
                  ) : (
                    <>
                      <Celula v={l.total} />
                      <Celula v={l.concluidos} />
                      <Celula v={l.pendentes} cor={l.pendentes ? "text-amber-700 font-semibold" : undefined} />
                      <Celula v={l.atrasados} cor={l.atrasados ? "text-red-600 font-semibold" : undefined} />
                      <td className="px-4 py-2.5 text-right tabular-nums text-gray-800">
                        {l.taxa == null ? <span className="text-xs italic text-gray-400">sem dado</span> : fmtPct(l.taxa)}
                      </td>
                    </>
                  )}
                  <td className="px-4 py-2.5 text-right">
                    {l.acesso && (
                      <Link
                        href={linkLinha(l, filtros)}
                        className="inline-flex items-center gap-1 rounded-lg bg-marca-light px-2.5 py-1 text-xs font-medium text-marca-primary transition hover:bg-marca-border"
                      >
                        Abrir <ArrowRight className="size-3" />
                      </Link>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

function Celula({ v, cor }: { v: number | null; cor?: string }) {
  return (
    <td className={cn("px-4 py-2.5 text-right tabular-nums", v == null || v === 0 ? "text-gray-300" : cor ?? "text-gray-800")}>
      {v == null ? "—" : v.toLocaleString("pt-BR")}
    </td>
  );
}
