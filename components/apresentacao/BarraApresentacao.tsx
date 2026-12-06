"use client";

import { useMemo } from "react";
import { CalendarRange, Expand, FileDown, MapPin, RefreshCw, UserRound } from "lucide-react";
import SelectBusca, { type OpcaoSelectBusca } from "@/components/ui/SelectBusca";
import {
  faixaDoPreset,
  faixaValida,
  mesParaTexto,
  ROTULO_COMPARAR,
  ROTULO_PRESET_APRESENTACAO,
  textoParaMes,
  tituloPadrao,
  type Comparar,
  type FiltrosApresentacao,
  type PresetApresentacao,
} from "@/lib/apresentacao/periodo";
import { cn } from "@/lib/utils";

/**
 * Barra do topo da Apresentação: título editável, período, comparação, unidade e colaborador; hora da atualização,
 * Atualizar, Modo apresentação e Exportar PDF. Some no modo apresentação e no PDF. Tudo vai para a URL.
 */
export default function BarraApresentacao({
  filtros,
  onChange,
  mesAtual,
  unidades,
  colaboradores,
  atualizadoEm,
  atualizando,
  onAtualizar,
  onApresentar,
}: {
  filtros: FiltrosApresentacao;
  onChange: (f: FiltrosApresentacao) => void;
  mesAtual: number;
  unidades: { id_unidade: string; nome: string }[];
  colaboradores: string[];
  atualizadoEm: string | null;
  atualizando: boolean;
  onAtualizar: () => void;
  onApresentar: () => void;
}) {
  const opcoesColab = useMemo<OpcaoSelectBusca[]>(
    () => [{ value: "", label: "Todos os colaboradores", fixa: true }, ...colaboradores.map((n) => ({ value: n, label: n }))],
    [colaboradores],
  );

  function escolherPreset(p: PresetApresentacao) {
    if (p === "personalizado") {
      onChange({ ...filtros, periodo: "personalizado" });
      return;
    }
    onChange({ ...filtros, periodo: p, ...faixaDoPreset(p, mesAtual) });
  }

  function mudarMes(campo: "ini" | "fim", texto: string) {
    const m = textoParaMes(texto);
    if (m == null) return;
    const f = { ...filtros, [campo]: m };
    if (faixaValida(f, mesAtual)) onChange(f);
  }

  const lbl = "mb-1 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-gray-400";
  const campo =
    "rounded-md border border-gray-300 bg-white px-2 py-1.5 text-sm text-gray-800 focus:border-marca-primary focus:outline-none focus:ring-2 focus:ring-marca-primary/30";

  return (
    <div className="glass space-y-3 rounded-b-2xl p-4 apresentando:hidden print:hidden">
      <div className="flex flex-wrap items-center gap-3">
        <input
          value={filtros.titulo}
          onChange={(e) => onChange({ ...filtros, titulo: e.target.value.slice(0, 120) })}
          placeholder={tituloPadrao(filtros)}
          aria-label="Título da apresentação"
          className="min-w-[260px] flex-1 rounded-md border border-transparent bg-transparent px-2 py-1 text-lg font-bold text-gray-900 hover:border-gray-200 focus:border-marca-primary focus:outline-none"
        />
        <span className="text-xs text-gray-400">{atualizadoEm ? `atualizado em ${atualizadoEm}` : "carregando…"}</span>
        <button
          type="button"
          onClick={onAtualizar}
          className="flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-600 shadow-sm transition hover:bg-gray-50 active:scale-95"
        >
          <RefreshCw className={cn("size-3.5", atualizando && "animate-spin")} /> Atualizar
        </button>
        <button
          type="button"
          onClick={onApresentar}
          className="flex items-center gap-1.5 rounded-lg bg-marca-primary px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:opacity-90 active:scale-95"
          title="Tela cheia; ← e → passam as seções; Esc sai"
        >
          <Expand className="size-3.5" /> Modo apresentação
        </button>
        <button
          type="button"
          disabled
          className="flex cursor-not-allowed items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-400"
          title="Chega na etapa 4, com todas as seções"
        >
          <FileDown className="size-3.5" /> Exportar PDF
        </button>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <div>
          <p className={lbl}>
            <CalendarRange className="size-3.5" /> Período
          </p>
          <div className="inline-flex overflow-hidden rounded-lg border border-gray-200 bg-white" role="group" aria-label="Período">
            {(Object.keys(ROTULO_PRESET_APRESENTACAO) as PresetApresentacao[]).map((p) => (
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
                {ROTULO_PRESET_APRESENTACAO[p]}
              </button>
            ))}
          </div>
        </div>

        {filtros.periodo === "personalizado" && (
          <div className="flex items-end gap-2 text-xs text-gray-600">
            <label>
              De
              <input type="month" value={mesParaTexto(filtros.ini)} max={mesParaTexto(mesAtual)} onChange={(e) => mudarMes("ini", e.target.value)} className={cn(campo, "ml-1")} />
            </label>
            <label>
              Até
              <input type="month" value={mesParaTexto(filtros.fim)} max={mesParaTexto(mesAtual)} onChange={(e) => mudarMes("fim", e.target.value)} className={cn(campo, "ml-1")} />
            </label>
            <span className="pb-2 text-[11px] text-gray-400">até 24 meses</span>
          </div>
        )}

        <label className="text-xs font-medium text-gray-600">
          <span className={lbl}>Comparar com</span>
          <select value={filtros.comparar} onChange={(e) => onChange({ ...filtros, comparar: e.target.value as Comparar })} className={campo} aria-label="Comparar com">
            {(Object.keys(ROTULO_COMPARAR) as Comparar[]).map((c) => (
              <option key={c} value={c}>
                {ROTULO_COMPARAR[c]}
              </option>
            ))}
          </select>
        </label>

        <label className="text-xs font-medium text-gray-600">
          <span className={lbl}>
            <MapPin className="size-3.5" /> Unidade
          </span>
          <select value={filtros.unidade} onChange={(e) => onChange({ ...filtros, unidade: e.target.value })} className={campo} aria-label="Filtrar por unidade">
            <option value="">Todas as unidades</option>
            {unidades.map((u) => (
              <option key={u.id_unidade} value={u.id_unidade}>
                {u.nome}
              </option>
            ))}
          </select>
        </label>

        <div className="min-w-[220px] sm:max-w-xs">
          <p className={lbl}>
            <UserRound className="size-3.5" /> Colaborador
          </p>
          <SelectBusca
            value={filtros.colaborador}
            onChange={(v) => onChange({ ...filtros, colaborador: v })}
            opcoes={opcoesColab}
            placeholder="Todos os colaboradores"
            limpavel
            ariaLabel="Filtrar por colaborador"
          />
        </div>
      </div>
    </div>
  );
}
