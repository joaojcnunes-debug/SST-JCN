"use client";

import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import type { LinhaProducao } from "@/lib/apresentacao/producao";
import { cn } from "@/lib/utils";

const fmt = (n: number) => n.toLocaleString("pt-BR");

function Variacao({ l, rotuloComparacao }: { l: LinhaProducao; rotuloComparacao: string | null }) {
  const v = l.variacao;
  if (!rotuloComparacao || !v || v.sentido == null || l.anterior == null) return <span className="text-gray-300">—</span>;
  const cor = v.melhorou == null ? "text-gray-500" : v.melhorou ? "text-emerald-600" : "text-red-600";
  const Seta = v.sentido === "subiu" ? ArrowUpRight : v.sentido === "caiu" ? ArrowDownRight : Minus;
  return (
    <span className={cn("inline-flex items-center gap-0.5 font-semibold", cor)} title={`${fmt(l.anterior)} em ${rotuloComparacao}`}>
      <Seta className="size-3.5" />
      {v.sentido === "igual" ? "igual" : v.pct == null ? `antes 0` : `${v.pct > 0 ? "+" : ""}${v.pct.toLocaleString("pt-BR")}%`}
      {l.anterior > 0 && <span className="ml-1 font-normal text-gray-400">(antes {fmt(l.anterior)})</span>}
    </span>
  );
}

/**
 * Produção por ferramenta: uma linha por card (Segurança e Psicossocial). Concluídos no período com a variação;
 * pendentes e atrasados de HOJE; % de conclusão do período. "sem acesso" e "sem dados por colaborador" nunca viram 0.
 */
export default function TabelaProducao({ linhas, rotuloComparacao }: { linhas: LinhaProducao[]; rotuloComparacao: string | null }) {
  const max = Math.max(1, ...linhas.map((l) => l.concluidos ?? 0));
  const grupos = [...new Set(linhas.map((l) => l.grupo))];
  const th = "px-3 py-2 text-left text-[11px] font-semibold uppercase tracking-wider text-gray-500 apresentando:text-sm";
  const td = "px-3 py-2 align-middle apresentando:py-3";

  return (
    <div className="glass overflow-x-auto rounded-2xl">
      <table className="w-full min-w-[760px] text-sm tabular-nums apresentando:text-lg">
        <thead>
          <tr className="border-b border-gray-200/70">
            <th className={th}>Ferramenta</th>
            <th className={th}>Concluídos no período</th>
            <th className={th}>{rotuloComparacao ? `vs. ${rotuloComparacao}` : "Comparação"}</th>
            <th className={cn(th, "text-right")}>
              Pendentes <span className="rounded-full bg-gray-100 px-1.5 py-0.5 text-[9px]">hoje</span>
            </th>
            <th className={cn(th, "text-right")}>
              Atrasados <span className="rounded-full bg-gray-100 px-1.5 py-0.5 text-[9px]">hoje</span>
            </th>
            <th className={cn(th, "text-right")} title="Concluídos ÷ registros do período">
              % concluído
            </th>
          </tr>
        </thead>
        {grupos.map((g) => (
          <tbody key={g}>
            <tr>
              <td colSpan={6} className="bg-gray-50/70 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-gray-500 apresentando:text-sm">
                {g}
              </td>
            </tr>
            {linhas
              .filter((l) => l.grupo === g)
              .map((l) => (
                <tr key={l.chave} className="border-b border-gray-100 last:border-0">
                  <td className={cn(td, "font-medium text-gray-800")}>
                    {l.rotulo}
                    {l.detalhe && l.acesso && !l.semColaborador && <p className="text-[11px] font-normal text-gray-400 apresentando:text-sm">{l.detalhe}</p>}
                  </td>
                  {!l.acesso ? (
                    <td colSpan={5} className={cn(td, "italic text-gray-400")}>
                      sem acesso
                    </td>
                  ) : l.semColaborador ? (
                    <td colSpan={5} className={cn(td, "italic text-gray-400")} title="Esta ferramenta não tem responsável cadastrado: não dá para separar por colaborador">
                      sem dados por colaborador
                    </td>
                  ) : (
                    <>
                      <td className={td}>
                        {l.concluidos == null ? (
                          <span className="italic text-gray-400" title="Esta ferramenta só tem a situação de hoje">
                            só hoje
                          </span>
                        ) : (
                          <div className="flex items-center gap-2">
                            <span className="w-10 text-right font-bold text-gray-900">{fmt(l.concluidos)}</span>
                            <span className="h-2 w-28 overflow-hidden rounded-full bg-gray-100 apresentando:w-40" aria-hidden>
                              <span className="block h-full rounded-full bg-marca-primary" style={{ width: `${(100 * l.concluidos) / max}%` }} />
                            </span>
                            <span className="text-[11px] text-gray-400 apresentando:text-sm">{l.medida}</span>
                          </div>
                        )}
                      </td>
                      <td className={td}>
                        <Variacao l={l} rotuloComparacao={rotuloComparacao} />
                      </td>
                      <td className={cn(td, "text-right text-gray-800")}>
                        {l.pendentes == null ? <span className="text-gray-300" title="Esta ferramenta não tem pendente">—</span> : fmt(l.pendentes)}
                      </td>
                      <td className={cn(td, "text-right")}>
                        {l.atrasados == null ? (
                          <span className="text-gray-300" title="Esta ferramenta não tem prazo">
                            —
                          </span>
                        ) : (
                          <span className={l.atrasados > 0 ? "font-semibold text-red-600" : "text-gray-800"}>{fmt(l.atrasados)}</span>
                        )}
                      </td>
                      <td className={cn(td, "text-right text-gray-800")}>
                        {l.taxa == null ? <span className="text-gray-300">—</span> : `${l.taxa.toLocaleString("pt-BR")}%`}
                      </td>
                    </>
                  )}
                </tr>
              ))}
          </tbody>
        ))}
      </table>
    </div>
  );
}
