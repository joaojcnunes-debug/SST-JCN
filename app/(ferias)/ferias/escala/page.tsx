"use client";

import { Suspense, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, Clock, FileDown, Loader2, Search, UserRound } from "lucide-react";
import EscalaColaboradorModal from "@/components/ferias/EscalaColaboradorModal";
import { useUnidades } from "@/lib/hooks/useUnidades";
import { useRhColaboradores, useRhEscalas, useRhSetores, useSouRh } from "@/lib/hooks/useFerias";
import { cargaDiaria, contar, escalaVigente, horaBr, horarioBr, type Escala } from "@/lib/ferias/escala";
import { hojeIso } from "@/lib/ferias/regras";
import { dataBr } from "@/lib/ferias/tipos";
import { buscar } from "@/lib/busca/texto";
import { baixarXlsx, montarXlsxEscala } from "@/lib/ferias/exportar-xlsx";
import type { ColaboradorChabra } from "@/lib/supabase/types";

/**
 * Escala 5x2 (0.3.399, v412): o horário e o almoço que valem hoje para cada pessoa, agrupados por gestor, com a conta
 * de quantos entram em cada horário e quantos saem para almoço em cada horário (o pé da planilha).
 * O banco já filtra o que a pessoa vê (RH tudo; responsável o seu setor).
 */
export default function EscalaPage() {
  return (
    <Suspense fallback={null}>
      <Conteudo />
    </Suspense>
  );
}

type Linha = { c: ColaboradorChabra; e: Escala | null };

function Conteudo() {
  const router = useRouter();
  const params = useSearchParams();
  const souRh = useSouRh();
  const { data: unidades = [] } = useUnidades();
  const { data: setores = [] } = useRhSetores();
  const { data: colabs = [], isLoading: l1 } = useRhColaboradores();
  const { data: escalas = [], isLoading: l2 } = useRhEscalas();
  const [busca, setBusca] = useState("");
  const [aberto, setAberto] = useState<ColaboradorChabra | null>(null);
  const hoje = hojeIso();

  const unidade = params.get("unidade") ?? "";
  const setor = params.get("setor") ?? "";

  const nomeSetor = useMemo(() => new Map(setores.map((s) => [s.id_setor, s.nome])), [setores]);
  const nomeUnidade = useMemo(() => new Map(unidades.map((u) => [u.id_unidade, u.nome])), [unidades]);
  const nomeColab = useMemo(() => new Map(colabs.map((c) => [c.id_colaborador, c.nome])), [colabs]);
  const unidadesVisiveis = souRh ? unidades : unidades.filter((u) => setores.some((s) => s.id_unidade === u.id_unidade));
  const setoresDaUnidade = setores.filter((s) => (!unidade || s.id_unidade === unidade) && s.ativo);

  const linhas: Linha[] = useMemo(() => {
    const porColab = new Map<string, Escala[]>();
    for (const e of escalas) porColab.set(e.id_colaborador, [...(porColab.get(e.id_colaborador) ?? []), e]);
    let l = colabs.filter((c) => c.ativo);
    if (unidade) l = l.filter((c) => c.id_unidade === unidade);
    if (setor === "sem") l = l.filter((c) => !c.id_setor);
    else if (setor) l = l.filter((c) => c.id_setor === setor);
    return l.map((c) => ({ c, e: escalaVigente(porColab.get(c.id_colaborador) ?? [], hoje) }));
  }, [colabs, escalas, unidade, setor, hoje]);

  const filtradas = useMemo(() => (busca.trim() ? buscar(linhas, busca, (x) => [x.c.nome, x.c.cargo]).itens : linhas), [linhas, busca]);

  // Agrupa por gestor ("Sem gestor" por último); dentro do grupo, por horário de entrada e nome.
  const grupos = useMemo(() => {
    const m = new Map<string, Linha[]>();
    for (const x of filtradas) {
      const g = x.c.id_gestor ?? "";
      m.set(g, [...(m.get(g) ?? []), x]);
    }
    return [...m.entries()]
      .map(([g, itens]) => ({
        id: g,
        nome: g ? nomeColab.get(g) ?? "Gestor fora da lista" : "Sem gestor",
        itens: itens.sort((a, b) => (a.e?.entrada ?? "99").localeCompare(b.e?.entrada ?? "99") || a.c.nome.localeCompare(b.c.nome, "pt-BR")),
      }))
      .sort((a, b) => (a.id ? 0 : 1) - (b.id ? 0 : 1) || a.nome.localeCompare(b.nome, "pt-BR"));
  }, [filtradas, nomeColab]);

  const comEscala = linhas.filter((x) => x.e);
  const entradas = contar(comEscala, (x) => horarioBr(x.e!.entrada, x.e!.saida));
  const almocos = contar(comEscala.filter((x) => !x.e!.almoco_livre), (x) => horaBr(x.e!.almoco));
  const livres = comEscala.filter((x) => x.e!.almoco_livre).length;
  const semEscala = linhas.length - comEscala.length;

  // 0.3.400: exporta o que está na tela (filtros e busca valem), na ordem dos grupos por gestor.
  function exportar() {
    const wb = montarXlsxEscala(grupos.flatMap((g) => g.itens.map(({ c, e }) => ({
      gestor: g.id ? g.nome : "",
      colaborador: c.nome,
      unidade: nomeUnidade.get(c.id_unidade) ?? "",
      setor: c.id_setor ? nomeSetor.get(c.id_setor) ?? "" : "",
      escala: e,
    }))));
    baixarXlsx(wb, `escala-${hoje}.xlsx`);
  }

  function filtrar(chave: "unidade" | "setor", valor: string) {
    const p = new URLSearchParams(params.toString());
    if (valor) p.set(chave, valor); else p.delete(chave);
    if (chave === "unidade") p.delete("setor");
    router.replace(`/ferias/escala${p.toString() ? `?${p}` : ""}`);
  }

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold text-gray-900"><Clock className="size-5 text-marca-primary" /> Escala 5x2</h1>
          <p className="text-sm text-gray-500">Segunda a sexta: o horário e o almoço que valem hoje, por gestor. Clique na pessoa para mudar a escala ou o gestor.</p>
        </div>
        <button type="button" onClick={exportar} disabled={filtradas.length === 0}
          className="flex items-center gap-1.5 rounded-md border border-gray-200 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50">
          <FileDown className="size-4" /> Exportar Excel
        </button>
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
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-2 top-1/2 size-4 -translate-y-1/2 text-gray-400" />
          <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por nome ou cargo…" className="w-full rounded-md border border-gray-200 py-1.5 pl-8 pr-2 text-sm" />
        </div>
      </div>

      {!(l1 || l2) && linhas.length > 0 && (
        <div className="grid gap-3 md:grid-cols-2">
          <Quadro titulo="Entrada e saída">
            {entradas.map((x) => <Contagem key={x.valor} rotulo={x.valor} qtd={x.qtd} />)}
            {semEscala > 0 && <Contagem rotulo="Sem escala" qtd={semEscala} alerta />}
          </Quadro>
          <Quadro titulo="Saída para almoço">
            {almocos.map((x) => <Contagem key={x.valor} rotulo={x.valor} qtd={x.qtd} />)}
            {livres > 0 && <Contagem rotulo="Sem horário fixo" qtd={livres} />}
          </Quadro>
        </div>
      )}

      {l1 || l2 ? (
        <div className="flex items-center justify-center gap-2 py-16 text-sm text-gray-500"><Loader2 className="size-4 animate-spin" /> Carregando…</div>
      ) : filtradas.length === 0 ? (
        <div className="rounded-lg border border-dashed border-gray-300 p-10 text-center text-sm text-gray-500">Ninguém neste filtro.</div>
      ) : (
        grupos.map((g) => (
          <section key={g.id || "sem"} className="overflow-x-auto rounded-lg border border-gray-200 bg-white">
            <h2 className="flex items-center gap-1.5 border-b border-gray-100 bg-gray-50 px-3 py-2 text-sm font-semibold text-gray-700">
              <UserRound className="size-4 text-marca-primary" /> {g.id ? `Gestor: ${g.nome}` : g.nome}
              <span className="font-normal text-gray-500">· {g.itens.length}</span>
            </h2>
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase tracking-wide text-gray-500">
                <tr>
                  <th className="px-3 py-1.5">Colaborador</th>
                  <th className="px-3 py-1.5">Horário</th>
                  <th className="px-3 py-1.5">Almoço</th>
                  <th className="px-3 py-1.5">Combinado</th>
                  <th className="px-3 py-1.5">Vale desde</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {g.itens.map(({ c, e }) => (
                  <tr key={c.id_colaborador} onClick={() => setAberto(c)} className="cursor-pointer hover:bg-gray-50">
                    <td className="px-3 py-2">
                      <p className="font-medium text-gray-800">{c.nome}</p>
                      {!setor && <p className="text-xs text-gray-500">{nomeUnidade.get(c.id_unidade) ?? "—"} · {c.id_setor ? nomeSetor.get(c.id_setor) ?? "—" : "sem setor"}</p>}
                    </td>
                    {e ? (
                      <>
                        <td className="whitespace-nowrap px-3 py-2">{horarioBr(e.entrada, e.saida)} <span className="text-xs text-gray-500">({cargaDiaria(e.entrada, e.saida)})</span></td>
                        <td className="whitespace-nowrap px-3 py-2">{e.almoco_livre ? <span className="text-gray-500">sem horário fixo</span> : horaBr(e.almoco)}</td>
                        <td className="px-3 py-2">{e.combinado ? <span className="inline-flex items-center gap-1 text-xs text-emerald-700"><CheckCircle2 className="size-3.5" /> sim</span> : <span className="text-xs text-gray-400">não</span>}</td>
                        <td className="whitespace-nowrap px-3 py-2 text-xs text-gray-600">{e.vale_desde > hoje ? `a partir de ${dataBr(e.vale_desde)}` : dataBr(e.vale_desde)}</td>
                      </>
                    ) : (
                      <td colSpan={4} className="px-3 py-2 text-xs text-amber-700">Sem escala cadastrada.</td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        ))
      )}

      {aberto && <EscalaColaboradorModal colab={aberto} onClose={() => setAberto(null)} />}
    </div>
  );
}

function Quadro({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-gray-200 bg-white p-3">
      <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">{titulo}</h2>
      <div className="flex flex-wrap gap-2">{children}</div>
    </section>
  );
}

function Contagem({ rotulo, qtd, alerta }: { rotulo: string; qtd: number; alerta?: boolean }) {
  return (
    <div className={`rounded-md border px-2.5 py-1.5 ${alerta ? "border-amber-200 bg-amber-50" : "border-gray-200"}`}>
      <p className={`text-lg font-semibold leading-none ${alerta ? "text-amber-800" : "text-gray-900"}`}>{qtd}</p>
      <p className="mt-0.5 text-xs text-gray-600">{rotulo}</p>
    </div>
  );
}
