"use client";

import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, Lock, Minus } from "lucide-react";
import { fmtValorKpi, textoVariacao, type Kpi } from "@/lib/indicadores/tela";
import { cn } from "@/lib/utils";

/**
 * Cartão grande de um KPI. Três estados que nunca viram 0: número, "sem dado" e "sem acesso".
 * Variação: verde = melhorou, vermelho = piorou (o sentido "bom" é de cada indicador; em acidentes e pendências,
 * subir é ruim). Número de hoje leva a etiqueta "hoje" em vez de seta.
 */
export default function KpiIndicador({ kpi }: { kpi: Kpi }) {
  const corpo = (
    <div
      className={cn(
        "glass reveal-up flex h-full flex-col rounded-2xl p-4 transition",
        kpi.href && kpi.acesso && "hover:ring-2 hover:ring-marca-primary/30",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium leading-tight text-gray-500">{kpi.titulo}</p>
        {kpi.acesso && kpi.hoje && (
          <span
            className="shrink-0 rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-gray-500"
            title="Situação de hoje: não depende do período escolhido, por isso não há comparação"
          >
            hoje
          </span>
        )}
      </div>

      {!kpi.acesso ? (
        <p className="mt-3 flex items-center gap-1.5 text-sm font-semibold text-gray-400" title="Você não tem acesso a este módulo">
          <Lock className="size-4" /> sem acesso
        </p>
      ) : kpi.valor == null ? (
        <p className="mt-3 text-lg font-semibold italic text-gray-400" title={kpi.semDado}>
          sem dado
        </p>
      ) : (
        <p
          className={cn(
            "mt-2 text-3xl font-bold tracking-tight tabular-nums",
            kpi.alerta ? "text-red-600" : "text-gray-900",
          )}
        >
          {fmtValorKpi(kpi)}
          {kpi.formato === "dias" && <span className="ml-1 text-base font-semibold text-gray-500">dias</span>}
        </p>
      )}

      <div className="mt-auto pt-2 text-[11px]">
        {kpi.acesso && kpi.variacao && <Seta k={kpi} />}
        {kpi.acesso && kpi.detalhe && <p className="text-gray-500">{kpi.detalhe}</p>}
        {kpi.acesso && kpi.valor == null && kpi.semDado && !kpi.detalhe && (
          <p className="text-gray-400">{kpi.semDado}</p>
        )}
      </div>
    </div>
  );

  return kpi.href && kpi.acesso ? (
    <Link href={kpi.href} className="block h-full" title="Abrir a lista no módulo">
      {corpo}
    </Link>
  ) : (
    corpo
  );
}

function Seta({ k }: { k: Kpi }) {
  const v = k.variacao!;
  const texto = textoVariacao(k);
  if (!texto) return <p className="text-gray-400">sem comparação (período anterior sem dado)</p>;
  const cor = v.melhorou == null ? "text-gray-500" : v.melhorou ? "text-emerald-600" : "text-red-600";
  const Icone = v.sentido === "subiu" ? ArrowUpRight : v.sentido === "caiu" ? ArrowDownRight : Minus;
  return (
    <p className={cn("flex items-center gap-1 font-semibold", cor)}>
      <Icone className="size-3.5" />
      {texto}
    </p>
  );
}
