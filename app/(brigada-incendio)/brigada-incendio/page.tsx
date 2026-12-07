"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Flame, Plus, Search } from "lucide-react";
import { useEmpresas } from "@/lib/hooks/useEmpresas";
import { useCanEdit } from "@/lib/hooks/useUsuario";
import { normalizarTexto } from "@/lib/busca/texto";
import { chaveEdificacao, rotuloRevisao, type BrigadaCalculo } from "@/lib/brigada/registro";
import { useBrigadaCalculos } from "@/lib/brigada/useBrigada";
import { cn } from "@/lib/utils";

/**
 * Brigada de Incêndio, Etapa 2 (0.3.386, banco v403): cálculos salvos por empresa.
 * Agrupa por empresa › edificação e mostra a revisão mais recente de cada edificação; as anteriores ficam no histórico
 * dentro do cálculo.
 */

type Filtro = "todos" | "rascunho" | "finalizado";
const fmtData = (iso?: string | null) => (iso ? iso.slice(0, 10).split("-").reverse().join("/") : "—");

export default function BrigadaIncendioListaPage() {
  const podeEditar = useCanEdit();
  const { data: calculos = [], isLoading, error } = useBrigadaCalculos();
  const { data: empresas = [] } = useEmpresas();
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState<Filtro>("todos");

  const nomeEmpresa = useMemo(() => new Map(empresas.map((e) => [e.id_empresa, e.nome_empresa])), [empresas]);

  // Última revisão de cada edificação + quantas revisões ela tem.
  const grupos = useMemo(() => {
    const porEdif = new Map<string, BrigadaCalculo[]>();
    for (const c of calculos) {
      const k = `${c.empresa_id}|${chaveEdificacao(c.edificacao)}`;
      porEdif.set(k, [...(porEdif.get(k) ?? []), c]);
    }
    const q = normalizarTexto(busca);
    const linhas = [...porEdif.values()]
      .map((revs) => {
        const ord = [...revs].sort((a, b) => b.revisao - a.revisao);
        return { atual: ord[0], total: ord.length };
      })
      .filter(({ atual }) => filtro === "todos" || atual.status === filtro)
      .filter(({ atual }) => !q || normalizarTexto(`${nomeEmpresa.get(atual.empresa_id) ?? ""} ${atual.edificacao} ${atual.ocupacao ?? ""}`).includes(q));
    const porEmpresa = new Map<string, typeof linhas>();
    for (const l of linhas) porEmpresa.set(l.atual.empresa_id, [...(porEmpresa.get(l.atual.empresa_id) ?? []), l]);
    return [...porEmpresa.entries()]
      .map(([empresaId, itens]) => ({ empresaId, nome: nomeEmpresa.get(empresaId) ?? "Empresa", itens: itens.sort((a, b) => a.atual.edificacao.localeCompare(b.atual.edificacao, "pt-BR")) }))
      .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  }, [calculos, busca, filtro, nomeEmpresa]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-gray-900">
            <Flame className="size-5 text-orange-600" /> Brigada de Incêndio
          </h1>
          <p className="mt-0.5 text-xs text-gray-400">Cálculos salvos por empresa e edificação · NT 2-11 do CBMERJ (Anexos C e D)</p>
        </div>
        {podeEditar && (
          <Link href="/brigada-incendio/novo" className="inline-flex items-center gap-1.5 rounded-lg bg-marca-primary px-3 py-2 text-sm font-semibold text-white hover:opacity-90">
            <Plus className="size-4" /> Novo cálculo
          </Link>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <label className="relative min-w-[240px] flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-gray-400" />
          <input
            className="w-full rounded-lg border border-gray-300 bg-white py-2 pl-8 pr-3 text-sm focus:border-marca-primary focus:outline-none focus:ring-2 focus:ring-marca-primary/30"
            placeholder="Buscar empresa, edificação ou ocupação"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            aria-label="Buscar"
          />
        </label>
        <div className="inline-flex overflow-hidden rounded-lg border border-gray-200 bg-white" role="radiogroup" aria-label="Situação">
          {(
            [
              ["todos", "Todos"],
              ["rascunho", "Rascunho"],
              ["finalizado", "Finalizado"],
            ] as const
          ).map(([v, t]) => (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={filtro === v}
              onClick={() => setFiltro(v)}
              className={cn("px-3 py-2 text-xs font-semibold", filtro === v ? "bg-marca-primary text-white" : "text-gray-600 hover:bg-gray-50")}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <p className="text-sm text-gray-500">Carregando…</p>
      ) : error ? (
        <p className="text-sm text-red-600">Não foi possível carregar os cálculos.</p>
      ) : grupos.length === 0 ? (
        <div className="glass rounded-2xl p-8 text-center text-sm text-gray-500">
          {calculos.length === 0 ? "Nenhum cálculo salvo ainda." : "Nada encontrado com esse filtro."}
          {podeEditar && calculos.length === 0 && (
            <div className="mt-3">
              <Link href="/brigada-incendio/novo" className="font-semibold text-marca-primary hover:underline">
                Fazer o primeiro cálculo
              </Link>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {grupos.map((g) => (
            <section key={g.empresaId} className="glass overflow-hidden rounded-2xl">
              <h2 className="border-b border-gray-100 px-4 py-2.5 text-sm font-bold text-gray-900">{g.nome}</h2>
              <ul className="divide-y divide-gray-100">
                {g.itens.map(({ atual: c, total }) => (
                  <li key={c.id}>
                    <Link href={`/brigada-incendio/${c.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 hover:bg-gray-50">
                      <div className="min-w-[200px] flex-1">
                        <p className="font-medium text-gray-900">
                          {c.edificacao}
                          <span className="ml-2 text-xs font-normal text-gray-500">
                            {rotuloRevisao(c.revisao)}
                            {total > 1 ? ` · ${total} revisões` : ""}
                          </span>
                        </p>
                        <p className="text-xs text-gray-500">{c.ocupacao ?? "Sem ocupação"} · {fmtData(c.data_calculo)}{c.responsavel_tecnico ? ` · ${c.responsavel_tecnico}` : ""}</p>
                      </div>
                      <div className="flex items-center gap-4 text-right text-xs text-gray-500">
                        <span>
                          <b className="text-base text-gray-900">{c.brigadistas_maior_turno ?? 0}</b> por turno
                        </span>
                        <span>
                          <b className="text-base text-gray-900">{c.total_formar ?? 0}</b> a formar
                        </span>
                        <span>
                          <b className="text-base text-gray-900">{c.bombeiros_civis ?? 0}</b> BC
                        </span>
                        <span className={cn("rounded-full px-2 py-0.5 font-semibold", c.status === "finalizado" ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800")}>
                          {c.status === "finalizado" ? "Finalizado" : "Rascunho"}
                        </span>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
