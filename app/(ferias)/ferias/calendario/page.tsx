"use client";

import { Suspense, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CalendarDays, ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import FeriasColaboradorModal from "@/components/ferias/FeriasColaboradorModal";
import { useUnidades } from "@/lib/hooks/useUnidades";
import { useRhColaboradores, useRhParcelas, useRhPeriodos, useRhSetores, useSouRh } from "@/lib/hooks/useFerias";
import { hojeIso } from "@/lib/ferias/regras";
import { LETRA_SEMANA, calendarioDoMes, diasDoMes, mesValido, nomeDoMes, somarMeses } from "@/lib/ferias/calendario";
import { dataBr } from "@/lib/ferias/tipos";
import type { ColaboradorChabra } from "@/lib/supabase/types";

/**
 * Calendário de férias (0.3.400, Etapa 4): uma linha por pessoa, uma coluna por dia do mês; a barra mostra as férias,
 * fim de semana em cinza e, no rodapé, quantas pessoas estão de férias em cada dia (destaque quando 2 ou mais).
 * Filtros por unidade, setor e gestor. O banco já filtra o que a pessoa vê (RH tudo; responsável o seu setor).
 */
export default function CalendarioPage() {
  return (
    <Suspense fallback={null}>
      <Conteudo />
    </Suspense>
  );
}

function Conteudo() {
  const router = useRouter();
  const params = useSearchParams();
  const souRh = useSouRh();
  const { data: unidades = [] } = useUnidades();
  const { data: setores = [] } = useRhSetores();
  const { data: colabs = [], isLoading: l1 } = useRhColaboradores();
  const { data: periodos = [], isLoading: l2 } = useRhPeriodos();
  const { data: parcelas = [] } = useRhParcelas();
  const [aberto, setAberto] = useState<ColaboradorChabra | null>(null);
  const hoje = hojeIso();

  const mes = mesValido(params.get("mes"), hoje.slice(0, 7));
  const unidade = params.get("unidade") ?? "";
  const setor = params.get("setor") ?? "";
  const gestor = params.get("gestor") ?? "";
  const todos = params.get("todos") === "1";

  const nomeUnidade = useMemo(() => new Map(unidades.map((u) => [u.id_unidade, u.nome])), [unidades]);
  const nomeColab = useMemo(() => new Map(colabs.map((c) => [c.id_colaborador, c.nome])), [colabs]);
  const unidadesVisiveis = souRh ? unidades : unidades.filter((u) => setores.some((s) => s.id_unidade === u.id_unidade));
  const setoresDaUnidade = setores.filter((s) => (!unidade || s.id_unidade === unidade) && s.ativo);
  const gestores = useMemo(() => {
    const ids = new Set(colabs.filter((c) => c.ativo && c.id_gestor).map((c) => c.id_gestor as string));
    return [...ids].map((id) => ({ id, nome: nomeColab.get(id) ?? "—" })).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  }, [colabs, nomeColab]);

  const filtrados = useMemo(() => colabs
    .filter((c) => c.ativo)
    .filter((c) => !unidade || c.id_unidade === unidade)
    .filter((c) => (setor === "sem" ? !c.id_setor : !setor || c.id_setor === setor))
    .filter((c) => !gestor || c.id_gestor === gestor)
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")), [colabs, unidade, setor, gestor]);

  const dias = useMemo(() => diasDoMes(mes), [mes]);
  const { linhas, porDia } = useMemo(
    () => calendarioDoMes(filtrados.map((c) => c.id_colaborador), periodos, parcelas, mes),
    [filtrados, periodos, parcelas, mes],
  );
  const colabPorId = useMemo(() => new Map(filtrados.map((c) => [c.id_colaborador, c])), [filtrados]);
  const visiveis = todos ? linhas : linhas.filter((l) => l.faixas.length > 0);
  const comFerias = linhas.filter((l) => l.faixas.length > 0).length;
  const pico = Math.max(0, ...porDia.values());

  function filtrar(chave: "mes" | "unidade" | "setor" | "gestor" | "todos", valor: string) {
    const p = new URLSearchParams(params.toString());
    if (valor) p.set(chave, valor); else p.delete(chave);
    if (chave === "unidade") p.delete("setor");
    router.replace(`/ferias/calendario${p.toString() ? `?${p}` : ""}`);
  }

  return (
    <div className="mx-auto max-w-[1400px] space-y-4">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-semibold text-gray-900"><CalendarDays className="size-5 text-marca-primary" /> Calendário de férias</h1>
        <p className="text-sm text-gray-500">Quem está de férias em cada dia do mês. Clique no nome para lançar ou alterar.</p>
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-gray-200 bg-white p-2">
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => filtrar("mes", somarMeses(mes, -1))} className="rounded-md border border-gray-200 p-1.5 hover:bg-gray-50" aria-label="Mês anterior"><ChevronLeft className="size-4" /></button>
          <span className="min-w-[150px] text-center text-sm font-semibold text-gray-800">{nomeDoMes(mes).replace(/^./, (l) => l.toUpperCase())}</span>
          <button type="button" onClick={() => filtrar("mes", somarMeses(mes, 1))} className="rounded-md border border-gray-200 p-1.5 hover:bg-gray-50" aria-label="Próximo mês"><ChevronRight className="size-4" /></button>
          {mes !== hoje.slice(0, 7) && (
            <button type="button" onClick={() => filtrar("mes", "")} className="ml-1 rounded-md px-2 py-1 text-xs text-marca-primary hover:underline">Hoje</button>
          )}
        </div>
        <select value={unidade} onChange={(e) => filtrar("unidade", e.target.value)} className="rounded-md border border-gray-200 px-2 py-1.5 text-sm" aria-label="Unidade">
          <option value="">Todas as unidades</option>
          {unidadesVisiveis.map((u) => <option key={u.id_unidade} value={u.id_unidade}>{u.nome}</option>)}
        </select>
        <select value={setor} onChange={(e) => filtrar("setor", e.target.value)} className="rounded-md border border-gray-200 px-2 py-1.5 text-sm" aria-label="Setor">
          <option value="">Todos os setores</option>
          {setoresDaUnidade.map((s) => <option key={s.id_setor} value={s.id_setor}>{unidade ? s.nome : `${s.nome} · ${nomeUnidade.get(s.id_unidade) ?? ""}`}</option>)}
          {souRh && <option value="sem">Sem setor</option>}
        </select>
        <select value={gestor} onChange={(e) => filtrar("gestor", e.target.value)} className="rounded-md border border-gray-200 px-2 py-1.5 text-sm" aria-label="Gestor">
          <option value="">Todos os gestores</option>
          {gestores.map((g) => <option key={g.id} value={g.id}>{g.nome}</option>)}
        </select>
        <label className="ml-auto flex items-center gap-1.5 text-sm text-gray-600">
          <input type="checkbox" checked={todos} onChange={(e) => filtrar("todos", e.target.checked ? "1" : "")} />
          Mostrar também quem não tem férias no mês
        </label>
      </div>

      {!(l1 || l2) && comFerias > 0 && (
        <p className="text-sm text-gray-600">
          {comFerias} pessoa(s) com férias neste mês · no dia mais cheio, <strong>{pico}</strong> de férias ao mesmo tempo.
        </p>
      )}

      {l1 || l2 ? (
        <div className="flex items-center justify-center gap-2 py-16 text-sm text-gray-500"><Loader2 className="size-4 animate-spin" /> Carregando…</div>
      ) : visiveis.length === 0 ? (
        <div className="rounded-lg border border-dashed border-gray-300 p-10 text-center text-sm text-gray-500">Ninguém de férias neste mês com esses filtros.</div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white">
          <table className="border-collapse text-xs">
            <thead>
              <tr className="bg-gray-50 text-gray-500">
                <th className="sticky left-0 z-10 min-w-[220px] bg-gray-50 px-3 py-1.5 text-left font-medium">Colaborador</th>
                {dias.map((d) => (
                  <th key={d.data} className={`w-7 min-w-7 px-0 py-1 text-center font-medium ${d.fimDeSemana ? "bg-gray-100" : ""} ${d.data === hoje ? "text-marca-primary" : ""}`}>
                    <div className="text-[10px]">{LETRA_SEMANA[d.semana]}</div>
                    <div className={d.data === hoje ? "font-bold" : ""}>{d.dia}</div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visiveis.map((l) => {
                const c = colabPorId.get(l.id_colaborador)!;
                return (
                  <tr key={l.id_colaborador} className="border-t border-gray-100 hover:bg-gray-50/60">
                    <td className="sticky left-0 z-10 bg-white px-3 py-1">
                      <button type="button" onClick={() => setAberto(c)} className="text-left hover:underline">
                        <span className="block font-medium text-gray-800">{c.nome}</span>
                        {l.faixas.length > 0 && (
                          <span className="block text-[11px] text-gray-500">
                            {l.faixas.map((f) => `${dataBr(f.inicio).slice(0, 5)}–${dataBr(f.fim).slice(0, 5)}`).join(" · ")}
                          </span>
                        )}
                      </button>
                    </td>
                    {dias.map((d) => {
                      const ferias = l.diasDeFerias.has(d.data);
                      return (
                        <td key={d.data} className={`h-8 p-0 ${d.fimDeSemana ? "bg-gray-100" : ""}`}
                          title={ferias ? `${c.nome}: de férias em ${dataBr(d.data)}` : undefined}>
                          {ferias && <div className="mx-auto h-5 w-full bg-indigo-500" aria-label="de férias" />}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-gray-200 bg-gray-50">
                <td className="sticky left-0 z-10 bg-gray-50 px-3 py-1.5 font-medium text-gray-600">De férias no dia</td>
                {dias.map((d) => {
                  const n = porDia.get(d.data) ?? 0;
                  return (
                    <td key={d.data} className={`py-1.5 text-center font-semibold ${n >= 2 ? "bg-amber-100 text-amber-900" : n === 1 ? "text-gray-700" : "text-gray-300"}`}
                      title={`${dataBr(d.data)}: ${n} de férias`}>
                      {n}
                    </td>
                  );
                })}
              </tr>
            </tfoot>
          </table>
        </div>
      )}
      <p className="text-xs text-gray-500"><span className="mr-1 inline-block h-2.5 w-4 bg-indigo-500 align-middle" /> de férias · <span className="mx-1 inline-block h-2.5 w-4 bg-gray-100 align-middle ring-1 ring-gray-200" /> fim de semana · <span className="mx-1 inline-block h-2.5 w-4 bg-amber-100 align-middle" /> 2 ou mais de férias no mesmo dia</p>

      {aberto && <FeriasColaboradorModal colab={aberto} souRh={souRh} onClose={() => setAberto(null)} />}
    </div>
  );
}
