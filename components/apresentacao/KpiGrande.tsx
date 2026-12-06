"use client";

import { ArrowDownRight, ArrowUpRight, Info, Minus } from "lucide-react";
import { Area, AreaChart, ResponsiveContainer, Tooltip } from "recharts";
import type { KpiApresentacao } from "@/lib/apresentacao/resumo";
import { cn } from "@/lib/utils";

const COR = "var(--color-marca-primary)";

export function fmtKpi(k: Pick<KpiApresentacao, "valor" | "formato">): string {
  if (k.valor == null) return "";
  if (k.formato === "horas") return `${k.valor.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} h`;
  if (k.formato === "dias") return `${k.valor.toLocaleString("pt-BR")} ${k.valor === 1 ? "dia" : "dias"}`;
  return k.valor.toLocaleString("pt-BR");
}

/**
 * KPI grande da Apresentação (legível a 3 metros no modo apresentação). Três estados que nunca viram 0: número,
 * "Sem dados" (com o motivo no ícone) e "hoje" (fotografia de agora: sem seta nem mini-gráfico).
 * Seta e cor seguem o sentido do indicador (em pendências, cair é verde).
 */
export default function KpiGrande({ kpi, rotuloComparacao }: { kpi: KpiApresentacao; rotuloComparacao: string | null }) {
  const v = kpi.variacao;
  const cor = v?.melhorou == null ? "text-gray-500" : v.melhorou ? "text-emerald-600" : "text-red-600";
  const Seta = v?.sentido === "subiu" ? ArrowUpRight : v?.sentido === "caiu" ? ArrowDownRight : Minus;

  return (
    <div className="glass flex h-full flex-col rounded-2xl p-4 apresentando:p-6">
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-medium leading-tight text-gray-600 apresentando:text-lg">{kpi.titulo}</p>
        {kpi.escopo === "hoje" && (
          <span
            className="shrink-0 rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-gray-500"
            title="Situação de hoje: não existe o valor de meses passados, por isso não há comparação"
          >
            hoje
          </span>
        )}
      </div>

      {kpi.valor == null ? (
        <p className="mt-3 flex items-center gap-1.5 text-2xl font-semibold italic text-gray-400 apresentando:text-4xl">
          Sem dados
          {kpi.semDados && (
            <span title={kpi.semDados} aria-label={kpi.semDados}>
              <Info className="size-4 not-italic" />
            </span>
          )}
        </p>
      ) : (
        <p className="mt-2 text-4xl font-black tabular-nums tracking-tight text-gray-900 apresentando:text-6xl">{fmtKpi(kpi)}</p>
      )}

      {v && v.sentido != null && rotuloComparacao && (
        <p className={cn("mt-1 flex items-center gap-1 text-xs font-semibold apresentando:text-base", cor)}>
          <Seta className="size-4" />
          {v.sentido === "igual"
            ? `igual a ${rotuloComparacao}`
            : v.pct == null
              ? `${v.sentido} (antes era 0)`
              : `${v.pct > 0 ? "+" : ""}${v.pct.toLocaleString("pt-BR")}% vs. ${rotuloComparacao}`}
        </p>
      )}

      {kpi.sub && <p className="mt-1 text-xs text-gray-500 apresentando:text-sm">{kpi.sub}</p>}
      {kpi.nota && <p className="mt-0.5 text-[11px] text-gray-400">{kpi.nota}</p>}

      {kpi.serie && (
        <div className="mt-auto h-12 pt-2 apresentando:h-16" aria-label={`Últimos 6 meses: ${kpi.serie.map((p) => `${p.mes} ${p.valor}`).join(", ")}`}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={kpi.serie} margin={{ top: 4, right: 2, bottom: 0, left: 2 }}>
              <Tooltip
                cursor={false}
                contentStyle={{ fontSize: 12, borderRadius: 8 }}
                formatter={(val) => [fmtKpi({ valor: Number(val), formato: kpi.formato }), kpi.titulo]}
                labelFormatter={(_, p) => (p?.[0]?.payload as { mes?: string } | undefined)?.mes ?? ""}
              />
              <Area type="linear" dataKey="valor" stroke={COR} strokeWidth={2} fill={COR} fillOpacity={0.12} dot={false} isAnimationActive={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
