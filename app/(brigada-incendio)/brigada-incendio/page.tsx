"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, BookOpen, Copy, Flame, GraduationCap, Plus, ShieldCheck, Trash2, X } from "lucide-react";
import toast from "react-hot-toast";
import SelectBusca, { type OpcaoSelectBusca } from "@/components/ui/SelectBusca";
import { ENTRADA_INICIAL, MAX_TURNOS, calcularBrigada, treinamentoExigido, type EntradaBrigada, type ResultadoBrigada } from "@/lib/brigada/calculo";
import { GRUPOS_NT, OCUPACOES_NT, ocupacaoPorDivisao, type OcupacaoNt } from "@/lib/brigada/nt211";
import { cn } from "@/lib/utils";

/**
 * Brigada de Incêndio (0.3.385, banco v402): quantos brigadistas voluntários e bombeiros civis por turno, pela NT 2-11
 * do CBMERJ (Anexos C e D), com a memória de cálculo. A conta está em lib/brigada/calculo.ts (testada).
 * Etapa 1: só cálculo na tela (nada é gravado). Etapa 2: salvar por empresa, histórico e PDF.
 */

function rotuloBvi(o: OcupacaoNt): string {
  if (o.bvi.tipo === "nao_exigivel") return "não exige brigadista";
  if (o.bvi.tipo === "nt_504") return "ver NT 5-04";
  return `${o.bvi.ate20} até 20 · ${o.bvi.percentual}% acima`;
}

const OPCOES: OpcaoSelectBusca[] = OCUPACOES_NT.map((o) => ({
  value: o.divisao,
  label: `${o.divisao} · ${o.descricao}`,
  detalhe: rotuloBvi(o),
  buscaExtra: [o.exemplos, GRUPOS_NT[o.grupo], ...o.coscip.map((c) => `COSCIP ${c}`)],
}));

const campo = "w-full rounded-md border border-gray-300 bg-white px-2 py-1.5 text-sm text-gray-800 focus:border-marca-primary focus:outline-none focus:ring-2 focus:ring-marca-primary/30";
const lbl = "mb-1 block text-[11px] font-semibold uppercase tracking-wider text-gray-400";

function numero(v: string): number {
  const n = Number(v.replace(/\./g, "").replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : 0;
}

export default function BrigadaIncendioPage() {
  const [e, setE] = useState<EntradaBrigada>(ENTRADA_INICIAL);
  const [busca, setBusca] = useState("");
  const r = useMemo(() => calcularBrigada(e), [e]);
  const treino = useMemo(() => treinamentoExigido(r), [r]);

  const mudar = (p: Partial<EntradaBrigada>) => setE((x) => ({ ...x, ...p }));
  const mudarTurnos = (t: number) =>
    setE((x) => ({ ...x, turnos: t, setores: x.setores.map((s) => ({ ...s, pessoas: Array.from({ length: t }, (_, i) => s.pessoas[i] ?? 0) })) }));
  const mudarSetor = (i: number, p: Partial<EntradaBrigada["setores"][number]>) =>
    setE((x) => ({ ...x, setores: x.setores.map((s, j) => (j === i ? { ...s, ...p } : s)) }));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-bold text-gray-900">
          <Flame className="size-5 text-orange-600" /> Brigada de Incêndio
        </h1>
        <p className="mt-0.5 text-xs text-gray-400">
          Dimensionamento pela NT 2-11 do CBMERJ (Portaria nº 1071/2019) · Anexo C (brigadista voluntário) e Anexo D (bombeiro civil)
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        {/* ── Entrada ── */}
        <div className="space-y-4">
          <section className="glass space-y-3 rounded-2xl p-4">
            <h2 className="text-sm font-bold text-gray-900">1. Ocupação da edificação</h2>
            <p className="text-xs text-gray-500">
              Escolha pela atividade. Com mais de uma ocupação, vale a de maior risco (item 7.4). A lista usa a numeração da NT 2-11; o código do COSCIP
              atual aparece ao lado.
            </p>
            <SelectBusca
              value={busca}
              onChange={(v) => {
                if (v && !e.ocupacoes.includes(v)) mudar({ ocupacoes: [...e.ocupacoes, v] });
                setBusca("");
              }}
              opcoes={OPCOES.filter((o) => !e.ocupacoes.includes(o.value))}
              placeholder="Adicionar ocupação (ex.: indústria, posto, hotel…)"
              ariaLabel="Adicionar ocupação"
            />
            {e.ocupacoes.length > 0 && (
              <ul className="space-y-1.5">
                {e.ocupacoes.map((d) => {
                  const o = ocupacaoPorDivisao(d);
                  if (!o) return null;
                  const adotada = r.ocupacao?.divisao === d && e.ocupacoes.length > 1;
                  return (
                    <li key={d} className={cn("flex items-start gap-2 rounded-lg border px-3 py-2 text-sm", adotada ? "border-orange-300 bg-orange-50" : "border-gray-200")}>
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-gray-900">
                          {o.divisao} · {o.descricao}
                          {adotada && <span className="ml-2 rounded-full bg-orange-600 px-2 py-0.5 text-[10px] font-semibold text-white">adotada (maior risco)</span>}
                        </p>
                        <p className="text-xs text-gray-500">
                          {o.exemplos ? `${o.exemplos} · ` : ""}COSCIP atual: {o.coscip.length ? o.coscip.join(" / ") : "sem correspondência"} · {rotuloBvi(o)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => mudar({ ocupacoes: e.ocupacoes.filter((x) => x !== d) })}
                        className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
                        aria-label={`Tirar ${o.divisao}`}
                      >
                        <X className="size-4" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            <label className="flex items-center gap-2 text-sm text-gray-700">
              <input type="checkbox" checked={e.historica} onChange={(ev) => mudar({ historica: ev.target.checked })} />
              Edificação histórica com isenção de canalização
              <span className="text-xs text-gray-400">(só muda a F-1: 10% em vez de 30%)</span>
            </label>
          </section>

          <section className="glass space-y-3 rounded-2xl p-4">
            <h2 className="text-sm font-bold text-gray-900">2. Área total construída (bombeiro civil)</h2>
            <div className="flex items-center gap-2">
              <input
                inputMode="numeric"
                className={cn(campo, "max-w-[200px]")}
                value={e.areaConstruida ? e.areaConstruida.toLocaleString("pt-BR") : ""}
                onChange={(ev) => mudar({ areaConstruida: numero(ev.target.value) || null })}
                placeholder="ex.: 12.000"
                aria-label="Área total construída em m²"
              />
              <span className="text-sm text-gray-500">m²</span>
            </div>
            <p className="text-xs text-gray-500">O bombeiro civil só é exigido a partir de 5.000 m² (Anexo D).</p>
          </section>

          <section className="glass space-y-3 rounded-2xl p-4">
            <h2 className="text-sm font-bold text-gray-900">3. Pessoas por turno</h2>
            <p className="text-xs text-gray-500">
              População fixa de cada turno, <b>incluindo terceirizados</b>. A NT pede o cálculo por edificação, setor, pavimento ou compartimento (item 7.1).
            </p>
            <div className="flex flex-wrap items-end gap-4">
              <div>
                <span className={lbl}>Turnos</span>
                <select className={campo} value={e.turnos} onChange={(ev) => mudarTurnos(Number(ev.target.value))} aria-label="Número de turnos">
                  {Array.from({ length: MAX_TURNOS }, (_, i) => i + 1).map((t) => (
                    <option key={t} value={t}>
                      {t} turno{t > 1 ? "s" : ""}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <span className={lbl}>Calcular por</span>
                <div className="inline-flex overflow-hidden rounded-lg border border-gray-200 bg-white" role="radiogroup" aria-label="Calcular por">
                  {(
                    [
                      ["setor", "Cada setor / pavimento"],
                      ["edificacao", "Edificação inteira"],
                    ] as const
                  ).map(([v, t]) => (
                    <button
                      key={v}
                      type="button"
                      role="radio"
                      aria-checked={e.modo === v}
                      onClick={() => mudar({ modo: v })}
                      className={cn("px-3 py-1.5 text-xs font-semibold transition-colors", e.modo === v ? "bg-marca-primary text-white" : "text-gray-600 hover:bg-gray-50")}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-[11px] uppercase tracking-wider text-gray-400">
                    <th className="py-1 pr-2 font-semibold">Setor / pavimento</th>
                    {Array.from({ length: e.turnos }, (_, t) => (
                      <th key={t} className="w-24 px-1 py-1 font-semibold">
                        Turno {t + 1}
                      </th>
                    ))}
                    <th className="w-8" />
                  </tr>
                </thead>
                <tbody>
                  {e.setores.map((s, i) => (
                    <tr key={i}>
                      <td className="py-1 pr-2">
                        <input className={campo} value={s.nome} onChange={(ev) => mudarSetor(i, { nome: ev.target.value })} placeholder={`Setor ${i + 1}`} aria-label={`Nome do setor ${i + 1}`} />
                      </td>
                      {s.pessoas.map((p, t) => (
                        <td key={t} className="px-1 py-1">
                          <input
                            inputMode="numeric"
                            className={cn(campo, "text-right")}
                            value={p || ""}
                            placeholder="0"
                            onChange={(ev) => mudarSetor(i, { pessoas: s.pessoas.map((x, k) => (k === t ? Math.floor(numero(ev.target.value)) : x)) })}
                            aria-label={`Pessoas do setor ${i + 1} no turno ${t + 1}`}
                          />
                        </td>
                      ))}
                      <td className="py-1 pl-1">
                        <button
                          type="button"
                          disabled={e.setores.length === 1}
                          onClick={() => mudar({ setores: e.setores.filter((_, j) => j !== i) })}
                          className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-red-600 disabled:opacity-30"
                          aria-label={`Tirar setor ${i + 1}`}
                        >
                          <Trash2 className="size-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <button
              type="button"
              onClick={() => mudar({ setores: [...e.setores, { nome: "", pessoas: Array.from({ length: e.turnos }, () => 0) }] })}
              className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-marca-primary hover:bg-gray-50"
            >
              <Plus className="size-3.5" /> Adicionar setor ou pavimento
            </button>
          </section>
        </div>

        {/* ── Resultado ── */}
        <Resultado r={r} treino={treino} turnos={e.turnos} />
      </div>
    </div>
  );
}

function Kpi({ titulo, valor, sub, destaque }: { titulo: string; valor: string; sub?: string; destaque?: boolean }) {
  return (
    <div className={cn("glass flex flex-col rounded-2xl p-4", destaque && "ring-2 ring-orange-300")}>
      <span className="text-xs text-gray-500">{titulo}</span>
      <span className="mt-1 text-3xl font-bold text-gray-900">{valor}</span>
      {sub && <span className="mt-1 text-xs text-gray-500">{sub}</span>}
    </div>
  );
}

function textoBvi(r: ResultadoBrigada): { valor: string; sub: string } {
  switch (r.bvi.situacao) {
    case "sem_ocupacao":
      return { valor: "—", sub: "escolha a ocupação" };
    case "nao_exigivel":
      return { valor: "Não exige", sub: `Anexo C: ${r.ocupacao?.divisao} sem brigada voluntária` };
    case "nt_504":
      return { valor: "NT 5-04", sub: "eventos e estruturas temporárias" };
    default:
      return r.bvi.totalFormar === 0
        ? { valor: "0", sub: "informe as pessoas por turno" }
        : { valor: String(r.bvi.maiorTurno), sub: r.bvi.turnos.length > 1 ? "no turno com mais gente" : "por turno" };
  }
}

function textoBc(r: ResultadoBrigada): { valor: string; sub: string } {
  const b = r.bc;
  switch (b.situacao) {
    case "exigivel":
      return { valor: String(b.porTurno), sub: b.limitado ? "por turno (limitado ao máximo de 8)" : "por turno" };
    case "abaixo_5000":
      return { valor: "Não exige", sub: "abaixo de 5.000 m²" };
    case "sem_area":
      return { valor: "—", sub: "informe a área construída" };
    case "obs6":
      return { valor: "Não exige", sub: "D-5: brigada voluntária para os agentes (Obs6)" };
    case "nt_504":
      return { valor: "NT 5-04", sub: "eventos e estruturas temporárias" };
    case "sem_ocupacao":
      return { valor: "—", sub: "escolha a ocupação" };
    default:
      return { valor: "Não exige", sub: "nesta faixa de área" };
  }
}

function Resultado({ r, treino, turnos }: { r: ResultadoBrigada; treino: string[]; turnos: number }) {
  const bvi = textoBvi(r);
  const bc = textoBc(r);
  const copiar = async () => {
    const texto = [
      "Brigada de Incêndio — NT 2-11 do CBMERJ",
      "",
      "Memória de cálculo:",
      ...r.memoria.map((m, i) => `${i + 1}. ${m}`),
      ...(treino.length ? ["", "Treinamento:", ...treino.map((t) => `- ${t}`)] : []),
      ...(r.avisos.length ? ["", "Observações:", ...r.avisos.map((a) => `- ${a}`)] : []),
    ].join("\n");
    try {
      await navigator.clipboard.writeText(texto);
      toast.success("Memória de cálculo copiada");
    } catch {
      toast.error("Não foi possível copiar");
    }
  };

  return (
    <div className="space-y-4 lg:sticky lg:top-4 lg:self-start">
      <div className={cn("grid gap-3", turnos > 1 ? "sm:grid-cols-3" : "sm:grid-cols-2")}>
        <Kpi titulo="Brigadistas voluntários" valor={bvi.valor} sub={bvi.sub} destaque={r.bvi.situacao === "exigivel" && r.bvi.totalFormar > 0} />
        {turnos > 1 && <Kpi titulo="Total a formar" valor={r.bvi.situacao === "exigivel" ? String(r.bvi.totalFormar) : "—"} sub="soma dos turnos (cada turno tem a sua brigada)" />}
        <Kpi titulo="Bombeiros civis" valor={bc.valor} sub={bc.sub} destaque={r.bc.situacao === "exigivel"} />
      </div>

      {r.bvi.situacao === "exigivel" && r.bvi.turnos.some((t) => t.populacao > 0) && (
        <section className="glass rounded-2xl p-4">
          <h3 className="mb-2 text-sm font-bold text-gray-900">Por turno</h3>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wider text-gray-400">
                <th className="py-1 font-semibold">Turno</th>
                <th className="py-1 font-semibold">Onde</th>
                <th className="py-1 font-semibold">Conta</th>
                <th className="py-1 text-right font-semibold">Brigadistas</th>
              </tr>
            </thead>
            <tbody>
              {r.bvi.turnos.flatMap((t) =>
                t.linhas.map((l, i) => (
                  <tr key={`${t.turno}-${i}`} className="border-t border-gray-100">
                    <td className="py-1.5 text-gray-500">{i === 0 ? t.turno : ""}</td>
                    <td className="py-1.5 text-gray-900">{l.rotulo}</td>
                    <td className="py-1.5 text-xs text-gray-500">{l.conta}</td>
                    <td className="py-1.5 text-right font-semibold text-gray-900">{l.brigadistas}</td>
                  </tr>
                )),
              )}
            </tbody>
          </table>
        </section>
      )}

      {r.comparacao.length > 1 && (
        <section className="glass rounded-2xl p-4">
          <h3 className="mb-2 text-sm font-bold text-gray-900">Ocupações comparadas (item 7.4)</h3>
          <ul className="space-y-1 text-sm">
            {r.comparacao.map((c) => (
              <li key={c.divisao} className={cn("flex justify-between gap-2", c.divisao === r.ocupacao?.divisao && "font-semibold text-orange-700")}>
                <span>
                  {c.divisao} · {c.descricao}
                </span>
                <span className="shrink-0 text-gray-600">
                  {c.situacaoBvi === "exigivel" ? `${c.bvi} brigadista${c.bvi === 1 ? "" : "s"}` : c.situacaoBvi === "nt_504" ? "NT 5-04" : "não exige"} · {c.bc} BC
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {r.memoria.length > 0 && (
        <section className="glass rounded-2xl p-4">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-1.5 text-sm font-bold text-gray-900">
              <BookOpen className="size-4 text-gray-400" /> Memória de cálculo
            </h3>
            <button type="button" onClick={() => void copiar()} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-gray-600 hover:bg-gray-100">
              <Copy className="size-3.5" /> Copiar
            </button>
          </div>
          <ol className="list-decimal space-y-1 pl-5 text-sm text-gray-700">
            {r.memoria.map((m, i) => (
              <li key={i}>{m}</li>
            ))}
          </ol>
        </section>
      )}

      {treino.length > 0 && (
        <section className="glass rounded-2xl p-4">
          <h3 className="mb-2 flex items-center gap-1.5 text-sm font-bold text-gray-900">
            <GraduationCap className="size-4 text-gray-400" /> Treinamento exigido (NT 2-11, item 5.6)
          </h3>
          <ul className="list-disc space-y-1 pl-5 text-sm text-gray-700">
            {treino.map((t, i) => (
              <li key={i}>{t}</li>
            ))}
          </ul>
        </section>
      )}

      {r.avisos.length > 0 && (
        <section className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <h3 className="mb-2 flex items-center gap-1.5 text-sm font-bold text-amber-900">
            <AlertTriangle className="size-4" /> Atenção
          </h3>
          <ul className="list-disc space-y-1 pl-5 text-sm text-amber-900">
            {r.avisos.map((a, i) => (
              <li key={i}>{a}</li>
            ))}
          </ul>
        </section>
      )}

      <p className="flex items-start gap-1.5 text-[11px] text-gray-400">
        <ShieldCheck className="mt-0.5 size-3.5 shrink-0" />
        NT 2-11 conferida em 07/12/2026: versão 01 em vigor (a Portaria 1151/2021 revogou só a NT 1-01 Parte 2). Nada é gravado nesta tela.
      </p>
    </div>
  );
}
