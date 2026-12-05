"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, X } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { fetchAllRows } from "@/lib/supabase/fetchAllRows";
import { STATUS_NC_TRATATIVA } from "@/lib/indicadores/status";
import { ROTULO_RECORTE, type Recorte } from "@/lib/indicadores/tela";
import { hojeSP } from "@/lib/inspecoes/prioridade";
import { LinhasSkeleton } from "@/components/ui/PageSkeletons";
import { fmtData } from "@/lib/utils";

interface ItemRecorte {
  id_item: string;
  id_relatorio: string;
  descricao: string | null;
  criticidade: string | null;
  prazo: string | null;
  status_tratativa: string | null;
  relatorios_nao_conformidade: { id_empresa: string; titulo: string | null } | null;
}

/**
 * NCs (itens) abertas ou vencidas, vindas do link dos Indicadores (Prompt 3): `?status=abertas|vencidas&empresa=`.
 * Mesma regra do número da tela de gestão (STATUS_NC_TRATATIVA.pendente; vencida = prazo antes de hoje). Respeita a
 * unidade ativa, como a lista de relatórios ao lado.
 */
export default function NcItensRecorte({
  recorte,
  empresa,
  inUnidade,
  nomeEmpresa,
  onLimpar,
}: {
  recorte: Recorte;
  empresa: string;
  inUnidade: (id: string | null | undefined) => boolean;
  nomeEmpresa: (id: string) => string;
  onLimpar: () => void;
}) {
  const { data = [], isLoading } = useQuery({
    queryKey: ["home-stats", "nc-recorte", recorte, empresa],
    queryFn: async () => {
      const sb = createSupabaseBrowserClient();
      const hoje = hojeSP();
      return fetchAllRows<ItemRecorte>((de, ate) => {
        let q = sb
          .from("relatorios_nao_conformidade_itens")
          .select("id_item, id_relatorio, descricao, criticidade, prazo, status_tratativa, relatorios_nao_conformidade!inner(id_empresa, titulo)")
          .in("status_tratativa", [...STATUS_NC_TRATATIVA.pendente]);
        if (recorte === "vencidas") q = q.lt("prazo", hoje);
        if (empresa) q = q.eq("relatorios_nao_conformidade.id_empresa", empresa);
        return q.order("prazo", { ascending: true, nullsFirst: false }).order("id_item").range(de, ate) as unknown as PromiseLike<{
          data: ItemRecorte[] | null;
          error: { message: string } | null;
        }>;
      });
    },
  });
  const itens = data.filter((i) => inUnidade(i.relatorios_nao_conformidade?.id_empresa));
  const hoje = hojeSP();

  return (
    <section className="rounded-lg border border-red-200 bg-white shadow-sm">
      <div className="flex items-center justify-between gap-2 border-b border-red-100 bg-red-50 px-4 py-2 text-sm text-red-800">
        <span className="flex items-center gap-1.5">
          <AlertTriangle className="size-4" />
          NCs {ROTULO_RECORTE[recorte]}
          {empresa ? ` · ${nomeEmpresa(empresa)}` : ""} · {isLoading ? "…" : itens.length}, vindas dos Indicadores
        </span>
        <button type="button" onClick={onLimpar} className="inline-flex items-center gap-1 text-xs font-semibold underline">
          <X className="size-3" /> Fechar
        </button>
      </div>
      {isLoading ? (
        <div className="p-4">
          <LinhasSkeleton linhas={4} bare />
        </div>
      ) : itens.length === 0 ? (
        <p className="p-6 text-center text-sm text-gray-500">Nenhuma NC {recorte === "vencidas" ? "vencida" : "aberta"}.</p>
      ) : (
        <ul className="divide-y divide-gray-100">
          {itens.map((i) => {
            const vencida = !!i.prazo && i.prazo.slice(0, 10) < hoje;
            return (
              <li key={i.id_item}>
                <Link
                  href={`/relatorio-nao-conformidade/${i.id_relatorio}`}
                  className="flex items-start gap-3 px-4 py-2.5 hover:bg-gray-50"
                >
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-sm text-gray-900">{i.descricao || "(sem descrição)"}</p>
                    <p className="mt-0.5 truncate text-xs text-gray-500">
                      {nomeEmpresa(i.relatorios_nao_conformidade?.id_empresa ?? "")}
                      {i.relatorios_nao_conformidade?.titulo ? ` · ${i.relatorios_nao_conformidade.titulo}` : ""}
                      {i.criticidade ? ` · ${i.criticidade}` : ""}
                    </p>
                  </div>
                  <span className={`shrink-0 text-xs ${vencida ? "font-semibold text-red-600" : "text-gray-500"}`}>
                    {i.prazo ? `prazo ${fmtData(i.prazo)}` : "sem prazo"}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
