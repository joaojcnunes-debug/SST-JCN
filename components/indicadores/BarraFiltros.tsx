"use client";

import { useMemo, useState } from "react";
import { CalendarRange, MapPin, RefreshCw } from "lucide-react";
import SelectBusca, { type OpcaoSelectBusca } from "@/components/ui/SelectBusca";
import { useEmpresas } from "@/lib/hooks/useEmpresas";
import { useUnidades } from "@/lib/hooks/useUnidades";
import { periodoPronto } from "@/lib/indicadores/variacao";
import { periodoValido, ROTULO_PRESET, type FiltrosTela, type PresetPeriodo } from "@/lib/indicadores/tela";
import { cn, fmtData } from "@/lib/utils";

/**
 * Filtros da tela Indicadores: período (este mês, trimestre, ano, personalizado), empresa e unidade.
 * Tudo vai para a URL (quem recebe o link vê o mesmo recorte).
 */
export default function BarraFiltros({
  filtros,
  onChange,
  onAtualizar,
  atualizando,
}: {
  filtros: FiltrosTela;
  onChange: (f: FiltrosTela) => void;
  onAtualizar: () => void;
  atualizando: boolean;
}) {
  const { data: empresas = [] } = useEmpresas();
  const { data: unidades = [] } = useUnidades();
  const [de, setDe] = useState(filtros.periodo === "personalizado" ? filtros.inicio : "");
  const [ate, setAte] = useState(filtros.periodo === "personalizado" ? filtros.fim : "");

  const opcoesEmpresa = useMemo<OpcaoSelectBusca[]>(
    () => [
      { value: "", label: "Todas as empresas", fixa: true },
      ...empresas
        .filter((e) => !filtros.unidade || e.id_unidade === filtros.unidade)
        .map((e) => ({
          value: e.id_empresa,
          label: e.nome_fantasia?.trim() || e.nome_empresa,
          buscaExtra: [e.nome_empresa, e.cnpj],
        })),
    ],
    [empresas, filtros.unidade],
  );

  function escolherPreset(p: PresetPeriodo) {
    if (p === "personalizado") {
      const i = de || filtros.inicio;
      const f = ate || filtros.fim;
      setDe(i);
      setAte(f);
      onChange({ ...filtros, periodo: "personalizado", inicio: i, fim: f });
      return;
    }
    const { inicio, fim } = periodoPronto(p);
    onChange({ ...filtros, periodo: p, inicio, fim });
  }

  const personalizadoInvalido = filtros.periodo === "personalizado" && !!de && !!ate && !periodoValido(de, ate);

  return (
    <div className="glass reveal-up flex flex-wrap items-end gap-3 rounded-2xl p-4">
      <div>
        <p className="mb-1 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
          <CalendarRange className="size-3.5" /> Período
        </p>
        <div className="inline-flex overflow-hidden rounded-lg border border-gray-200 bg-white" role="group" aria-label="Período">
          {(Object.keys(ROTULO_PRESET) as PresetPeriodo[]).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => escolherPreset(p)}
              aria-pressed={filtros.periodo === p}
              className={cn(
                "px-3 py-1.5 text-xs font-semibold transition-colors",
                filtros.periodo === p ? "bg-marca-primary text-white" : "text-gray-600 hover:bg-gray-50",
              )}
            >
              {ROTULO_PRESET[p]}
            </button>
          ))}
        </div>
      </div>

      {filtros.periodo === "personalizado" && (
        <div className="flex items-end gap-2">
          <label className="text-xs text-gray-600">
            De
            <input
              type="date"
              value={de}
              onChange={(e) => {
                setDe(e.target.value);
                if (periodoValido(e.target.value, ate)) onChange({ ...filtros, inicio: e.target.value, fim: ate });
              }}
              className="ml-1 rounded-md border border-gray-300 bg-white px-2 py-1 text-sm"
            />
          </label>
          <label className="text-xs text-gray-600">
            Até
            <input
              type="date"
              value={ate}
              onChange={(e) => {
                setAte(e.target.value);
                if (periodoValido(de, e.target.value)) onChange({ ...filtros, inicio: de, fim: e.target.value });
              }}
              className="ml-1 rounded-md border border-gray-300 bg-white px-2 py-1 text-sm"
            />
          </label>
          {personalizadoInvalido && (
            <span className="pb-1 text-xs font-medium text-red-600">Período inválido (início depois do fim ou mais de 3 anos)</span>
          )}
        </div>
      )}

      <div className="min-w-[220px] flex-1 sm:max-w-xs">
        <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-gray-400">Empresa</p>
        <SelectBusca
          value={filtros.empresa}
          onChange={(v) => onChange({ ...filtros, empresa: v })}
          opcoes={opcoesEmpresa}
          placeholder="Todas as empresas"
          limpavel
          ariaLabel="Filtrar por empresa"
        />
      </div>

      <label className="text-xs font-medium text-gray-600">
        <span className="mb-1 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
          <MapPin className="size-3.5" /> Unidade
        </span>
        <select
          value={filtros.unidade}
          onChange={(e) => onChange({ ...filtros, unidade: e.target.value, empresa: "" })}
          className="rounded-md border border-gray-300 bg-white px-2 py-1.5 text-sm text-gray-800 focus:border-marca-primary focus:outline-none focus:ring-2 focus:ring-marca-primary/30"
          aria-label="Filtrar por unidade"
        >
          <option value="">Todas as unidades</option>
          {unidades.map((u) => (
            <option key={u.id_unidade} value={u.id_unidade}>
              {u.nome}
            </option>
          ))}
        </select>
      </label>

      <div className="ml-auto flex items-center gap-3">
        <span className="text-xs text-gray-400">
          {fmtData(filtros.inicio)} a {fmtData(filtros.fim)}
        </span>
        <button
          type="button"
          onClick={onAtualizar}
          className="flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-600 shadow-sm transition hover:bg-gray-50 active:scale-95"
        >
          <RefreshCw className={cn("size-3.5", atualizando && "animate-spin")} />
          Atualizar
        </button>
      </div>
    </div>
  );
}
