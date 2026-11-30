"use client";

// 0.3.345 (pedido do usuário): a AEP é editada numa página só, como a inspeção — abas Dados / Conclusão, Setores / Triagem
// e Checklist de gestão, nessa ordem, com "Visualizar laudo" e "Imprimir (PDF)" no cabeçalho.
// Antes eram três páginas (/dados, /setores, /gestao), e sair de uma para a outra perdia o que não tinha sido salvo.
// Aqui a aba mora na URL (`?aba=setores`, como na inspeção) e cada aba, depois de aberta, continua montada (só escondida):
// trocar de aba não descarta nada. Cada aba grava os seus campos (Dados: identificação e conclusão; Setores: `setores`;
// Checklist: `checklist_gestao`), então o Salvar de uma não sobrescreve a outra.

import Link from "next/link";
import { useCallback, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Building2, ClipboardCheck, Eye, Info, type LucideIcon } from "lucide-react";
import AepDadosEditor from "@/components/aep/AepDadosEditor";
import AepSetoresEditor from "@/components/aep/AepSetoresEditor";
import AepChecklistGestao from "@/components/aep/AepChecklistGestao";
import BotaoGerarPdf from "@/components/ui/BotaoGerarPdf";
import { STATUS_COR_AEP, STATUS_LABEL_AEP, useAepRelatorio } from "@/lib/hooks/useAep";
import { useEmpresa } from "@/lib/hooks/useEmpresas";
import { cn } from "@/lib/utils";

export const ABAS_AEP = ["dados", "setores", "gestao"] as const;
export type AbaAep = (typeof ABAS_AEP)[number];

const ABAS: { key: AbaAep; label: string; icon: LucideIcon }[] = [
  { key: "dados", label: "Dados / Conclusão", icon: Info },
  { key: "setores", label: "Setores / Triagem", icon: ClipboardCheck },
  { key: "gestao", label: "Checklist de gestão", icon: Building2 },
];

export default function AepEditor({ idRelatorio }: { idRelatorio: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const abaUrl = searchParams.get("aba");
  const aba: AbaAep = (ABAS_AEP as readonly string[]).includes(abaUrl ?? "") ? (abaUrl as AbaAep) : "dados";
  // As abas já abertas continuam montadas (escondidas), para não perder o que ainda não foi salvo.
  const [abertas, setAbertas] = useState<Set<AbaAep>>(() => new Set([aba]));
  if (!abertas.has(aba)) setAbertas(new Set([...abertas, aba]));

  // `replace`, como na inspeção: trocar de aba não empilha histórico.
  const trocar = useCallback(
    (nova: AbaAep) => {
      const sp = new URLSearchParams(searchParams.toString());
      sp.set("aba", nova);
      router.replace(`?${sp.toString()}`, { scroll: false });
    },
    [router, searchParams],
  );

  const { data: rel } = useAepRelatorio(idRelatorio);
  const idEmpresa = (rel as { id_empresa?: string } | undefined)?.id_empresa ?? null;
  const { data: empresa } = useEmpresa(idEmpresa);

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-xl font-bold text-gray-900">{empresa?.nome_empresa ?? "AEP"}</h1>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-gray-600">
              <span>Análise Ergonômica Preliminar</span>
              {rel && (
                <>
                  <span>·</span>
                  <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", STATUS_COR_AEP[rel.status])}>{STATUS_LABEL_AEP[rel.status]}</span>
                </>
              )}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href={`/aep/${idRelatorio}/laudo`}
              className="inline-flex items-center gap-1.5 rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              <Eye className="size-4" /> Visualizar laudo
            </Link>
            {rel && (
              <BotaoGerarPdf
                label="Imprimir (PDF)"
                tabelaNome="aep_relatorios"
                docId={idRelatorio}
                apiPdfUrl={`/api/pdf/aep/${idRelatorio}`}
                className="inline-flex items-center gap-1.5 rounded-md bg-sky-600 px-3 py-1.5 text-sm font-semibold text-white shadow-sm hover:bg-sky-700 disabled:opacity-60"
                registrarPdf={{
                  modulo: "aep",
                  tipoDocumento: "Análise Ergonômica Preliminar",
                  idRelatorio,
                  empresaId: idEmpresa ?? undefined,
                  empresaNome: empresa?.nome_empresa ?? undefined,
                  empresaCnpj: empresa?.cnpj ?? undefined,
                  responsavelTecnico: rel.responsavel_elaboracao ?? undefined,
                }}
              />
            )}
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="overflow-x-auto border-b border-gray-200">
          <nav className="flex min-w-max" aria-label="Partes da AEP">
            {ABAS.map((t, n) => {
              const Icon = t.icon;
              const ativa = aba === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => trocar(t.key)}
                  aria-current={ativa ? "page" : undefined}
                  className={cn(
                    "flex shrink-0 items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors",
                    ativa ? "border-marca-primary text-marca-primary" : "border-transparent text-gray-600 hover:text-gray-900",
                  )}
                >
                  <span className={cn("flex size-5 items-center justify-center rounded-full text-[10px] font-bold", ativa ? "bg-marca-primary text-white" : "bg-gray-100 text-gray-600")}>
                    {n + 1}
                  </span>
                  <Icon className="size-4" />
                  {t.label}
                </button>
              );
            })}
          </nav>
        </div>
        <div className="p-4">
          {abertas.has("dados") && (
            <div hidden={aba !== "dados"}>
              <AepDadosEditor idRelatorio={idRelatorio} embutido />
            </div>
          )}
          {abertas.has("setores") && (
            <div hidden={aba !== "setores"}>
              <AepSetoresEditor idRelatorio={idRelatorio} />
            </div>
          )}
          {abertas.has("gestao") && (
            <div hidden={aba !== "gestao"}>
              <AepChecklistGestao idRelatorio={idRelatorio} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
