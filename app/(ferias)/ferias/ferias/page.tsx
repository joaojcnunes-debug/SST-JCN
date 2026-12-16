"use client";

import { Suspense, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CalendarCheck, FileDown, Loader2, Search } from "lucide-react";
import FeriasColaboradorModal from "@/components/ferias/FeriasColaboradorModal";
import { useUnidades } from "@/lib/hooks/useUnidades";
import { useFeriasConfig, useRhColaboradores, useRhParcelas, useRhPeriodos, useRhSetores, useSouRh } from "@/lib/hooks/useFerias";
import {
  COR_SITUACAO, ROTULO_SITUACAO, URGENCIA, fimParcela, hojeIso, periodoEmFoco, resumirPeriodo,
  type ResumoPeriodo, type Situacao,
} from "@/lib/ferias/regras";
import { dataBr } from "@/lib/ferias/tipos";
import { buscar } from "@/lib/busca/texto";
import { baixarXlsx, montarXlsxFerias } from "@/lib/ferias/exportar-xlsx";
import type { ColaboradorChabra } from "@/lib/supabase/types";

/**
 * Férias (0.3.398, v411): cada colaborador com o período que pede atenção (o mais antigo completo com dias para
 * programar; senão o que está em andamento), quanto falta programar, os prazos e as férias marcadas.
 * Filtros por unidade, setor e situação. O banco já filtra o que a pessoa vê (RH tudo; responsável o seu setor).
 */
export default function FeriasPage() {
  return (
    <Suspense fallback={null}>
      <Conteudo />
    </Suspense>
  );
}

type FiltroSit = "" | "atrasados" | "programar" | "programados" | Situacao;
const FILTROS: { v: FiltroSit; rotulo: string }[] = [
  { v: "", rotulo: "Todas as situações" },
  { v: "atrasados", rotulo: "Atrasados (passou do ideal ou mais)" },
  { v: "programar", rotulo: "Com dias para programar" },
  { v: "programados", rotulo: "Programados ou gozados" },
  { v: "aquisicao", rotulo: "Em aquisição" },
];

const ord: Situacao[] = ["dobra", "maxima", "gestor", "ideal", "em_dia", "aquisicao", "programado", "gozado"];

function Conteudo() {
  const router = useRouter();
  const params = useSearchParams();
  const souRh = useSouRh();
  const { data: unidades = [] } = useUnidades();
  const { data: setores = [] } = useRhSetores();
  const { data: colabs = [], isLoading: l1 } = useRhColaboradores();
  const { data: periodos = [], isLoading: l2 } = useRhPeriodos();
  const { data: parcelas = [] } = useRhParcelas();
  const { data: cfg } = useFeriasConfig();
  const [busca, setBusca] = useState("");
  const [aberto, setAberto] = useState<ColaboradorChabra | null>(null);
  const hoje = hojeIso();

  const unidade = params.get("unidade") ?? "";
  const setor = params.get("setor") ?? "";
  const sit = (params.get("situacao") ?? "") as FiltroSit;

  const nomeSetor = useMemo(() => new Map(setores.map((s) => [s.id_setor, s.nome])), [setores]);
  const nomeUnidade = useMemo(() => new Map(unidades.map((u) => [u.id_unidade, u.nome])), [unidades]);
  const unidadesVisiveis = souRh ? unidades : unidades.filter((u) => setores.some((s) => s.id_unidade === u.id_unidade));
  const setoresDaUnidade = setores.filter((s) => (!unidade || s.id_unidade === unidade) && s.ativo);

  const linhas = useMemo(() => {
    const porColab = new Map<string, ResumoPeriodo[]>();
    for (const p of periodos) {
      const r = resumirPeriodo(p, parcelas, hoje, cfg);
      porColab.set(p.id_colaborador, [...(porColab.get(p.id_colaborador) ?? []), r]);
    }
    return colabs
      .filter((c) => c.ativo)
      .map((c) => {
        const rs = porColab.get(c.id_colaborador) ?? [];
        return { c, foco: periodoEmFoco(rs, hoje), atrasados: rs.filter((r) => r.saldo > 0 && r.periodo.fim < hoje).length };
      });
  }, [colabs, periodos, parcelas, hoje, cfg]);

  const lista = useMemo(() => {
    let l = linhas;
    if (unidade) l = l.filter((x) => x.c.id_unidade === unidade);
    if (setor === "sem") l = l.filter((x) => !x.c.id_setor);
    else if (setor) l = l.filter((x) => x.c.id_setor === setor);
    const s = (x: (typeof l)[number]) => x.foco?.situacao;
    if (sit === "atrasados") l = l.filter((x) => ["ideal", "gestor", "maxima", "dobra"].includes(s(x) ?? ""));
    else if (sit === "programar") l = l.filter((x) => (x.foco?.saldo ?? 0) > 0);
    else if (sit === "programados") l = l.filter((x) => s(x) === "programado" || s(x) === "gozado");
    else if (sit) l = l.filter((x) => s(x) === sit);
    if (busca.trim()) l = buscar(l, busca, (x) => [x.c.nome, x.c.cargo]).itens;
    return [...l].sort((a, b) =>
      (URGENCIA[b.foco?.situacao ?? "gozado"] - URGENCIA[a.foco?.situacao ?? "gozado"]) || a.c.nome.localeCompare(b.c.nome, "pt-BR"));
  }, [linhas, unidade, setor, sit, busca]);

  const contagem = useMemo(() => {
    const m = new Map<Situacao, number>();
    for (const x of linhas) {
      if (unidade && x.c.id_unidade !== unidade) continue;
      if (setor && setor !== "sem" && x.c.id_setor !== setor) continue;
      if (x.foco) m.set(x.foco.situacao, (m.get(x.foco.situacao) ?? 0) + 1);
    }
    return m;
  }, [linhas, unidade, setor]);

  // 0.3.400: exporta o que está na tela (filtros e busca valem), no formato da planilha do RH.
  function exportar() {
    const nomeColab = new Map(colabs.map((c) => [c.id_colaborador, c.nome]));
    const wb = montarXlsxFerias(lista.map(({ c, foco }) => ({
      gestor: c.id_gestor ? nomeColab.get(c.id_gestor) ?? "" : "",
      colaborador: c.nome,
      unidade: nomeUnidade.get(c.id_unidade) ?? "",
      setor: c.id_setor ? nomeSetor.get(c.id_setor) ?? "" : "",
      admissao: c.data_admissao ?? null,
      foco,
    })));
    baixarXlsx(wb, `ferias-${hoje}.xlsx`);
  }

  function filtrar(chave: "unidade" | "setor" | "situacao", valor: string) {
    const p = new URLSearchParams(params.toString());
    if (valor) p.set(chave, valor); else p.delete(chave);
    if (chave === "unidade") p.delete("setor");
    router.replace(`/ferias/ferias${p.toString() ? `?${p}` : ""}`);
  }

  return (
    <div className="mx-auto max-w-7xl space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold text-gray-900"><CalendarCheck className="size-5 text-marca-primary" /> Férias</h1>
          <p className="text-sm text-gray-500">
            O período que pede atenção de cada pessoa, os prazos e as férias marcadas. Clique na linha para lançar ou alterar.
          </p>
        </div>
        <button type="button" onClick={exportar} disabled={lista.length === 0}
          className="flex items-center gap-1.5 rounded-md border border-gray-200 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50">
          <FileDown className="size-4" /> Exportar Excel
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {ord.filter((s) => contagem.get(s)).map((s) => (
          <button key={s} type="button" onClick={() => filtrar("situacao", sit === s ? "" : s)}
            className={`rounded-full px-2.5 py-1 text-xs font-medium ${COR_SITUACAO[s]} ${sit === s ? "ring-2 ring-offset-1 ring-gray-400" : ""}`}>
            {ROTULO_SITUACAO[s]}: {contagem.get(s)}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-gray-200 bg-white p-2">
        <select value={unidade} onChange={(e) => filtrar("unidade", e.target.value)} className="rounded-md border border-gray-200 px-2 py-1.5 text-sm" aria-label="Unidade">
          <option value="">Todas as unidades</option>
          {unidadesVisiveis.map((u) => <option key={u.id_unidade} value={u.id_unidade}>{u.nome}</option>)}
        </select>
        <select value={setor} onChange={(e) => filtrar("setor", e.target.value)} className="rounded-md border border-gray-200 px-2 py-1.5 text-sm" aria-label="Setor">
          <option value="">Todos os setores</option>
          {setoresDaUnidade.map((s) => <option key={s.id_setor} value={s.id_setor}>{unidade ? s.nome : `${s.nome} · ${nomeUnidade.get(s.id_unidade) ?? ""}`}</option>)}
          {souRh && <option value="sem">Sem setor</option>}
        </select>
        <select value={sit} onChange={(e) => filtrar("situacao", e.target.value)} className="rounded-md border border-gray-200 px-2 py-1.5 text-sm" aria-label="Situação">
          {FILTROS.map((f) => <option key={f.v} value={f.v}>{f.rotulo}</option>)}
          {ord.filter((s) => !FILTROS.some((f) => f.v === s)).map((s) => <option key={s} value={s}>{ROTULO_SITUACAO[s]}</option>)}
        </select>
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-2 top-1/2 size-4 -translate-y-1/2 text-gray-400" />
          <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por nome ou cargo…" className="w-full rounded-md border border-gray-200 py-1.5 pl-8 pr-2 text-sm" />
        </div>
      </div>

      {l1 || l2 ? (
        <div className="flex items-center justify-center gap-2 py-16 text-sm text-gray-500"><Loader2 className="size-4 animate-spin" /> Carregando…</div>
      ) : lista.length === 0 ? (
        <div className="rounded-lg border border-dashed border-gray-300 p-10 text-center text-sm text-gray-500">Ninguém neste filtro.</div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-500">
              <tr>
                <th className="px-3 py-2">Colaborador</th>
                <th className="px-3 py-2">Período</th>
                <th className="px-3 py-2">Faltam</th>
                <th className="px-3 py-2">Ideal · gestor · máxima</th>
                <th className="px-3 py-2">Situação</th>
                <th className="px-3 py-2">Férias marcadas</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {lista.map(({ c, foco, atrasados }) => (
                <tr key={c.id_colaborador} onClick={() => setAberto(c)} className="cursor-pointer hover:bg-gray-50">
                  <td className="px-3 py-2">
                    <p className="font-medium text-gray-800">{c.nome}</p>
                    <p className="text-xs text-gray-500">{nomeUnidade.get(c.id_unidade) ?? "—"} · {c.id_setor ? nomeSetor.get(c.id_setor) ?? "—" : "sem setor"}</p>
                  </td>
                  {foco ? (
                    <>
                      <td className="whitespace-nowrap px-3 py-2 text-xs">
                        {dataBr(foco.periodo.inicio)} a {dataBr(foco.periodo.fim)}
                        {atrasados > 1 && <span className="ml-1 rounded bg-red-100 px-1 text-[10px] text-red-700">+{atrasados - 1} vencido(s)</span>}
                      </td>
                      <td className="px-3 py-2 font-medium">{foco.saldo} dias</td>
                      <td className="whitespace-nowrap px-3 py-2 text-xs text-gray-600">
                        <Dt d={foco.limites.ideal} hoje={hoje} /> · <Dt d={foco.limites.gestor} hoje={hoje} /> · <Dt d={foco.limites.maxima} hoje={hoje} />
                      </td>
                      <td className="px-3 py-2"><span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${COR_SITUACAO[foco.situacao]}`}>{ROTULO_SITUACAO[foco.situacao]}</span></td>
                      <td className="px-3 py-2 text-xs text-gray-700">
                        {foco.parcelas.length === 0 ? <span className="text-gray-400">—</span> : foco.parcelas.map((p) => (
                          <span key={p.id_parcela} className="mr-1 inline-block whitespace-nowrap rounded bg-gray-100 px-1.5 py-0.5">{dataBr(p.inicio).slice(0, 5)}–{dataBr(fimParcela(p.inicio, p.dias)).slice(0, 5)} ({p.dias}d)</span>
                        ))}
                      </td>
                    </>
                  ) : (
                    <td colSpan={5} className="px-3 py-2 text-xs text-amber-700">{c.data_admissao ? "Sem período ainda." : "Sem data de admissão: cadastre em Colaboradores."}</td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {aberto && <FeriasColaboradorModal colab={aberto} souRh={souRh} onClose={() => setAberto(null)} />}
    </div>
  );
}

function Dt({ d, hoje }: { d: string; hoje: string }) {
  return <span className={hoje > d ? "font-medium text-red-700" : ""}>{dataBr(d)}</span>;
}
