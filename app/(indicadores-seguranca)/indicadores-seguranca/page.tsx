"use client";

import { Suspense, useCallback, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AlertTriangle, BarChart3, Info, Presentation, SlidersHorizontal } from "lucide-react";
import { useIndicadoresConfig } from "@/lib/hooks/useIndicadoresConfig";
import { aplicarFerramentas, cartaoVisivel, totalOcultos } from "@/lib/indicadores/config";
import PersonalizarModal from "@/components/indicadores/PersonalizarModal";
import { useUnidadeAtiva } from "@/lib/store";
import { useIndicadoresSeguranca } from "@/lib/hooks/useIndicadoresSeguranca";
import { escreverFiltrosTela, kpis, lerFiltrosTela, linhasSituacao, periodoVazio, type FiltrosTela } from "@/lib/indicadores/tela";
import BarraFiltros from "@/components/indicadores/BarraFiltros";
import KpiIndicador from "@/components/indicadores/KpiIndicador";
import TabelaSituacao from "@/components/indicadores/TabelaSituacao";
import Graficos from "@/components/indicadores/Graficos";
import PontosAtencao from "@/components/indicadores/PontosAtencao";
import { DashboardSkeleton } from "@/components/ui/PageSkeletons";
import { mensagemErro } from "@/lib/errors";
import { fmtData, fmtDataHora } from "@/lib/utils";

/**
 * Indicadores de Segurança do Trabalho (Prompt 3): a visão consolidada para gerentes e diretores.
 * Uma consulta só (`indicadores_seguranca`, v396 + v397); filtros na URL para compartilhar o link.
 */
function Conteudo() {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const unidadeAtiva = useUnidadeAtiva((s) => s.id) ?? "";
  const filtros = useMemo(() => lerFiltrosTela(new URLSearchParams(sp.toString()), unidadeAtiva), [sp, unidadeAtiva]);

  const mudar = useCallback(
    (f: FiltrosTela) => {
      const q = escreverFiltrosTela(f, unidadeAtiva).toString();
      router.replace(q ? `${pathname}?${q}` : pathname, { scroll: false });
    },
    [router, pathname, unidadeAtiva],
  );

  const { data: bruto, isLoading, error, refetch, isFetching } = useIndicadoresSeguranca({
    inicio: filtros.inicio,
    fim: filtros.fim,
    empresa: filtros.empresa || null,
    unidade: filtros.unidade || null,
  });

  // 0.3.384 (v401): o que foi escondido em Personalizar sai das tabelas, dos gráficos e dos totais.
  const { config } = useIndicadoresConfig();
  const [personalizar, setPersonalizar] = useState(false);
  const data = useMemo(() => (bruto ? aplicarFerramentas(bruto, config) : undefined), [bruto, config]);

  const listaKpis = useMemo(() => (data ? kpis(data, filtros).filter((k) => cartaoVisivel(config, k.id)) : []), [data, filtros, config]);
  const linhas = useMemo(() => (data ? linhasSituacao(data) : []), [data]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-gray-900">
            <BarChart3 className="size-5 text-marca-primary" /> Indicadores de Segurança do Trabalho
          </h1>
          <p className="mt-0.5 text-xs text-gray-400">
            Visão consolidada para gestão
            {data && (
              <>
                {" "}· comparado com {fmtData(data.periodo_anterior.inicio)} a {fmtData(data.periodo_anterior.fim)} ·
                atualizado em {fmtDataHora(data.gerado_em)}
              </>
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setPersonalizar(true)}
          title="Escolher os cartões, as ferramentas e as seções que aparecem (vale para todos)"
          className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-600 shadow-sm transition hover:bg-gray-50"
        >
          <SlidersHorizontal className="size-3.5" /> Personalizar
          {totalOcultos(config) > 0 && <span className="rounded-full bg-gray-100 px-1.5 text-[10px] text-gray-500">{totalOcultos(config)} ocultos</span>}
        </button>
        {/* A Apresentação (0.3.379) é uma página isolada: abre em nova aba. */}
        <a
          href="/apresentacao"
          target="_blank"
          rel="noopener"
          className="inline-flex items-center gap-1.5 rounded-lg bg-marca-primary px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:opacity-90"
        >
          <Presentation className="size-3.5" /> Apresentação
        </a>
        </div>
      </div>
      <PersonalizarModal open={personalizar} onClose={() => setPersonalizar(false)} />

      <BarraFiltros filtros={filtros} onChange={mudar} onAtualizar={() => refetch()} atualizando={isFetching} />

      {error ? (
        <div className="glass flex items-start gap-2 rounded-2xl p-5 text-sm text-red-700">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          Não foi possível carregar os indicadores: {mensagemErro(error)}
        </div>
      ) : isLoading || !data ? (
        <DashboardSkeleton />
      ) : (
        <>
          {periodoVazio(data) && (
            <div className="glass flex items-center gap-2 rounded-2xl px-4 py-3 text-sm text-gray-600">
              <Info className="size-4 shrink-0 text-marca-primary" />
              Sem dados no período. Os números de hoje (pendências, NCs abertas, C.A.) continuam valendo.
            </div>
          )}

          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {listaKpis.map((k) => (
              <KpiIndicador key={k.id} kpi={k} />
            ))}
          </section>

          <TabelaSituacao linhas={linhas} filtros={filtros} />

          <Graficos data={data} filtros={filtros} />

          <PontosAtencao data={data} filtros={filtros} />
        </>
      )}
    </div>
  );
}

export default function IndicadoresSegurancaPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <Conteudo />
    </Suspense>
  );
}
