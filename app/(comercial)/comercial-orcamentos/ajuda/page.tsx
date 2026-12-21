"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowLeft, LifeBuoy, Lock, Search, X } from "lucide-react";
import AjudaComAbas from "@/components/novidades/AjudaComAbas";
import ImprimirTopicos from "@/components/ajuda/ImprimirTopicos";
import BlocoAjuda, { TextoAjuda } from "@/components/ajuda/BlocoAjuda";
import { AJUDA_ORCAMENTOS, PERGUNTAS_ORCAMENTOS, GRUPO_GESTOR } from "@/lib/orcamentos/ajuda-conteudo";
import { filtrarAjuda } from "@/lib/gestao/ajuda-busca";
import { cn } from "@/lib/utils";

/**
 * Ajuda do Orçamentos (0.3.419; pedido do usuário em 18/12/2026: "criar a página ajuda para ensinar a equipe do comercial
 * como funciona cada página, para que serve e como montar o orçamento"). O texto mora em lib/orcamentos/ajuda-conteudo.ts
 * (dados puros, com teste); esta página só desenha: busca, índice e tópicos — o mesmo desenho da Ajuda da Gestão.
 */
function ConteudoAjudaOrcamentos() {
  const [busca, setBusca] = useState("");
  const topicos = useMemo(() => filtrarAjuda(AJUDA_ORCAMENTOS, busca), [busca]);
  const perguntas = useMemo(() => filtrarAjuda(PERGUNTAS_ORCAMENTOS, busca), [busca]);
  const grupos = useMemo(() => [...new Set(AJUDA_ORCAMENTOS.map((t) => t.grupo))], []);

  return (
    <div data-ajuda-topicos className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/comercial-orcamentos" className="mb-2 inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-800 print:hidden">
            <ArrowLeft className="size-4" /> Voltar para os Orçamentos
          </Link>
          <h1 className="flex items-center gap-2 text-xl font-bold text-gray-900"><LifeBuoy className="size-5 text-marca-primary" /> Como funciona o Orçamentos</h1>
          <p className="mt-1 max-w-3xl text-sm text-gray-600">
            Para que serve cada tela do menu e como montar um orçamento do começo ao PDF. Os tópicos marcados com
            {" "}<Lock className="inline size-3.5 text-amber-600" /> são telas que dependem de uma permissão do comercial (veja Permissões). Use a busca ou o índice.
          </p>
        </div>
        <ImprimirTopicos rotulo="Exportar PDF" className="print:hidden flex shrink-0 items-center gap-2 rounded-lg bg-marca-primary px-4 py-2 text-sm font-medium text-white hover:bg-marca-accent" />
      </div>

      <div className="relative max-w-xl print:hidden">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gray-400" />
        <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar na ajuda: piso, desconto, plano, exames, PDF…" aria-label="Buscar na ajuda" className="w-full rounded-lg border border-gray-300 py-2 pl-9 pr-9 text-sm focus:border-marca-primary focus:outline-none" />
        {busca && (
          <button type="button" onClick={() => setBusca("")} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-gray-400 hover:bg-gray-100" aria-label="Limpar busca"><X className="size-4" /></button>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-[220px_1fr]">
        <nav className="hidden lg:block print:hidden">
          <div className="sticky top-4 space-y-3 text-sm">
            {grupos.map((g) => (
              <div key={g}>
                <p className="mb-1 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                  {g === GRUPO_GESTOR && <Lock className="size-3 text-amber-600" />} {g}
                </p>
                <ul className="space-y-0.5">
                  {AJUDA_ORCAMENTOS.filter((t) => t.grupo === g).map((t) => (
                    <li key={t.id}>
                      <a href={`#${t.id}`} className={cn("block rounded px-2 py-1 hover:bg-gray-100", topicos.some((x) => x.id === t.id) ? "text-gray-700" : "text-gray-300")}>{t.titulo}</a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            <a href="#perguntas" className="block rounded px-2 py-1 font-medium text-gray-700 hover:bg-gray-100">Perguntas frequentes</a>
          </div>
        </nav>

        <div className="min-w-0 space-y-6">
          {topicos.length === 0 && perguntas.length === 0 && (
            <p className="rounded-lg border border-dashed border-gray-200 p-6 text-center text-sm text-gray-500">Nada encontrado para &quot;{busca}&quot;. Tente outra palavra.</p>
          )}
          {topicos.map((t) => (
            <section key={t.id} id={t.id} className="scroll-mt-20 space-y-3 rounded-xl border border-gray-200 bg-white p-5">
              <div>
                <p className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                  {t.grupo === GRUPO_GESTOR && <Lock className="size-3 text-amber-600" />} {t.grupo}
                </p>
                <h2 className="text-lg font-semibold text-gray-900">{t.titulo}</h2>
                {t.resumo && <p className="mt-0.5 text-sm text-gray-500"><TextoAjuda t={t.resumo} /></p>}
              </div>
              {t.blocos.map((b, i) => <BlocoAjuda key={i} b={b} />)}
            </section>
          ))}
          {perguntas.length > 0 && (
            <section id="perguntas" className="scroll-mt-20 space-y-3 rounded-xl border border-gray-200 bg-white p-5">
              <h2 className="text-lg font-semibold text-gray-900">Perguntas frequentes</h2>
              <div className="divide-y divide-gray-100">
                {perguntas.map((q) => (
                  <details key={q.id} className="group py-2" open={!!busca}>
                    <summary className="cursor-pointer list-none text-sm font-medium text-gray-800 marker:hidden">
                      <span className="mr-1 inline-block text-gray-400 transition group-open:rotate-90">›</span> {q.titulo}
                    </summary>
                    <div className="mt-2 space-y-2 pl-4">{q.blocos.map((b, i) => <BlocoAjuda key={i} b={b} />)}</div>
                  </details>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

export default function AjudaOrcamentosPage() {
  return (
    <div className="mx-auto max-w-6xl">
      <AjudaComAbas titulo="Guia do Orçamentos">
        <ConteudoAjudaOrcamentos />
      </AjudaComAbas>
    </div>
  );
}
