"use client";

import { LinhasSkeleton } from "@/components/ui/PageSkeletons";
import { ehConcluido, STATUS_CONFORMIDADE } from "@/lib/indicadores/status";

import { useMemo } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Plus,
  ListChecks,
  ArrowLeft,
  FileCheck2,  ShieldCheck,
} from "lucide-react";
import { useRelatoriosConformidade } from "@/lib/hooks/useRelatoriosConformidade";
import { listarNRs, rotuloNR } from "@/lib/conformidade/checklists";
import { useCanCreate } from "@/lib/hooks/useUsuario";
import { useUnidadeFiltro } from "@/lib/hooks/useUnidadeFiltro";

export default function VisaoGeralConformidadePage() {
  const canCreate = useCanCreate();
  const { data: relatoriosAll = [], isLoading } = useRelatoriosConformidade();
  const { inUnidade } = useUnidadeFiltro();
  // Escopo por Unidade ativa: KPIs e lista só das empresas da unidade.
  const relatorios = useMemo(() => relatoriosAll.filter((r) => inUnidade(r.id_empresa)), [relatoriosAll, inUnidade]);
  const nrs = useMemo(() => listarNRs(), []);

  const totalFinalizados = relatorios.filter((r) => ehConcluido(STATUS_CONFORMIDADE, r.status)).length;
  const totalRascunho = relatorios.length - totalFinalizados;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex items-center justify-between">
        <Link
          href="/inicio"
          className="inline-flex items-center gap-1 text-sm text-gray-600 hover:text-marca-primary"
        >
          <ArrowLeft className="size-3.5" /> Voltar ao início
        </Link>
        {canCreate && (
          <Link
            href="/relatorio-conformidade/novo"
            className="inline-flex items-center gap-1.5 rounded-md bg-marca-primary px-3 py-1.5 text-sm font-semibold text-white hover:bg-marca-accent"
          >
            <Plus className="size-4" /> Novo relatório
          </Link>
        )}
      </div>

      <div>
        <h1 className="flex items-center gap-2 text-xl font-semibold text-gray-900">
          <CheckCircle2 className="size-5 text-teal-600" />
          Relatórios de Conformidade NR
        </h1>
        <p className="text-sm text-gray-600">
          Auditoria de conformidade por Norma Regulamentadora — gere relatórios
          formais por empresa, setor e NR específica.
        </p>
      </div>

      {/* Cards de resumo */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Card
          label="Total de relatórios"
          valor={isLoading ? "…" : relatorios.length}
          icon={<FileCheck2 className="size-5" />}
          cor="teal"
        />
        <Card
          label="Finalizados"
          valor={isLoading ? "…" : totalFinalizados}
          icon={<ShieldCheck className="size-5" />}
          cor="emerald"
        />
        <Card
          label="Em rascunho"
          valor={isLoading ? "…" : totalRascunho}
          icon={<ListChecks className="size-5" />}
          cor="amber"
        />
      </div>

      {/* Grid de NRs disponíveis */}
      <section>
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wider text-gray-700">
          Normas disponíveis ({nrs.length})
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 reveal-up">
          {nrs.map((nr) => (
            <Link
              key={nr.codigo}
              href={`/relatorio-conformidade/novo?nr=${encodeURIComponent(nr.codigo)}`}
              className="group tilt-3d sheen flex flex-col gap-1 rounded-lg border border-gray-200 bg-white p-3 shadow-sm transition-colors hover:border-teal-400 hover:bg-teal-50/30"
            >
              <p className="text-xs font-bold text-teal-700">{nr.codigo}</p>
              <p className="text-sm font-semibold text-gray-900 group-hover:text-teal-800">
                {nr.titulo}
              </p>
              <p className="text-xs text-gray-500">{nr.resumo}</p>
              <p className="mt-1 text-[11px] font-medium text-gray-400">
                {nr.totalItens} itens de checklist
              </p>
            </Link>
          ))}
        </div>
      </section>

      {/* Últimos relatórios */}
      <section>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-gray-700">
            Últimos relatórios
          </h2>
          <Link
            href="/relatorio-conformidade/historico"
            className="text-xs font-semibold text-teal-700 hover:underline"
          >
            Ver tudo →
          </Link>
        </div>
        {isLoading ? (
          <LinhasSkeleton linhas={5} />
        ) : relatorios.length === 0 ? (
          <div className="rounded-lg border border-dashed border-gray-300 bg-gray-50 p-6 text-center text-sm text-gray-500">
            Nenhum relatório criado ainda. Clique em <strong>Novo relatório</strong>{" "}
            ou escolha uma NR acima.
          </div>
        ) : (
          <div className="divide-y divide-gray-100 rounded-lg border border-gray-200 bg-white shadow-sm reveal-up card-hover">
            {relatorios.slice(0, 8).map((r) => (
              <Link
                key={r.id_relatorio}
                href={`/relatorio-conformidade/${r.id_relatorio}`}
                className="flex items-center gap-3 px-4 py-3 hover:bg-gray-50"
              >
                <CheckCircle2 className="size-4 shrink-0 text-teal-600" />
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate text-sm font-semibold text-gray-900">
                      {rotuloNR(r.nr_codigo)} — {r.setor ?? "Sem setor"}
                    </p>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        r.status === "FINALIZADO"
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-amber-100 text-amber-700"
                      }`}
                    >
                      {r.status === "FINALIZADO" ? "Finalizado" : "Rascunho"}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-xs text-gray-500">
                    {r.nr_titulo}
                    {r.responsavel ? ` · ${r.responsavel}` : ""}
                  </p>
                </div>
                <span className="shrink-0 text-xs text-gray-500">
                  {new Date(r.created_at).toLocaleDateString("pt-BR")}
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function Card({
  label,
  valor,
  icon,
  cor,
}: {
  label: string;
  valor: string | number;
  icon: React.ReactNode;
  cor: "teal" | "emerald" | "amber";
}) {
  const cores: Record<string, string> = {
    teal: "border-teal-200 bg-teal-50 text-teal-700",
    emerald: "border-emerald-200 bg-emerald-50 text-emerald-700",
    amber: "border-amber-200 bg-amber-50 text-amber-700",
  };
  return (
    <div
      className={`flex items-center gap-3 rounded-lg border bg-white p-4 shadow-sm card-hover`}
    >
      <div className={`flex size-10 items-center justify-center rounded-md ${cores[cor]}`}>
        {icon}
      </div>
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
          {label}
        </p>
        <p className="text-2xl font-bold text-gray-900">{valor}</p>
      </div>
    </div>
  );
}
