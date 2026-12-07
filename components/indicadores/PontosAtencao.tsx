"use client";

import Link from "next/link";
import { AlertTriangle, Building2, HardHat, Lock } from "lucide-react";
import type { IndicadoresSeguranca } from "@/lib/indicadores/tipos";
import { linkNc, mostra, temAcesso, type FiltrosTela } from "@/lib/indicadores/tela";
import { fmtData } from "@/lib/utils";

/** "Pontos de atenção" (de hoje): empresas com mais pendências, NCs vencidas há mais tempo e C.A. vencidos. */
export default function PontosAtencao({ data, filtros }: { data: IndicadoresSeguranca; filtros: FiltrosTela }) {
  const a = data.hoje.atencao;
  return (
    <section>
      <div className="mb-3">
        <h2 className="text-sm font-semibold text-gray-800">Pontos de atenção</h2>
        <p className="mt-0.5 text-xs text-gray-400">Situação de hoje, dentro dos filtros de empresa e unidade.</p>
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Lista titulo="Empresas com mais pendências" icone={<Building2 className="size-4" />}>
          {a.empresas_mais_pendencias.length === 0 ? (
            <Nada />
          ) : (
            a.empresas_mais_pendencias.slice(0, 5).map((e) => (
              <Linha key={e.id_empresa} href={`/empresas/${e.id_empresa}`} texto={e.nome ?? e.id_empresa}
                direita={
                  <>
                    <span className="font-semibold text-amber-700">{e.pendencias}</span>
                    {e.atrasados > 0 && <span className="ml-1 text-red-600">· {e.atrasados} atrasada{e.atrasados !== 1 && "s"}</span>}
                  </>
                }
              />
            ))
          )}
        </Lista>

        <Lista
          oculto={!mostra(data, "nao_conformidade")}
          titulo="NCs vencidas há mais tempo"
          icone={<AlertTriangle className="size-4" />}
          rodape={temAcesso(data, "nao_conformidade") ? <Link href={linkNc(filtros, "vencidas")} className="text-xs font-medium text-marca-primary hover:underline">Ver todas as vencidas →</Link> : undefined}
        >
          {!temAcesso(data, "nao_conformidade") ? (
            <SemAcesso />
          ) : !a.nc_vencidas_mais_antigas?.length ? (
            <Nada />
          ) : (
            a.nc_vencidas_mais_antigas.slice(0, 5).map((n) => (
              <Linha key={n.id_item} href={`/relatorio-nao-conformidade/${n.id_relatorio}`} texto={n.descricao || "(sem descrição)"}
                sub={`${n.nome ?? n.id_empresa} · ${n.criticidade}`}
                direita={<span className="font-semibold text-red-600">{n.dias_vencida} dia{n.dias_vencida !== 1 && "s"}</span>}
              />
            ))
          )}
        </Lista>

        <Lista oculto={!mostra(data, "epi")} titulo="C.A. vencidos" icone={<HardHat className="size-4" />}>
          {!temAcesso(data, "epi") ? (
            <SemAcesso />
          ) : !a.ca_vencidos?.length ? (
            <Nada />
          ) : (
            a.ca_vencidos.slice(0, 5).map((c) => (
              <Linha key={c.id} href="/epi" texto={`${c.nome}${c.ca ? ` · C.A. ${c.ca}` : ""}`} sub={c.empresa ?? c.id_empresa}
                direita={<span className="text-red-600">venceu {fmtData(c.validade)}</span>}
              />
            ))
          )}
        </Lista>
      </div>
    </section>
  );
}

function Lista({ titulo, icone, children, rodape, oculto }: { titulo: string; icone: React.ReactNode; children: React.ReactNode; rodape?: React.ReactNode; oculto?: boolean }) {
  // 0.3.384 (v401): ferramenta escondida em Personalizar.
  if (oculto) return null;
  return (
    <div className="glass reveal-up flex flex-col rounded-2xl p-4">
      <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-gray-800">
        <span className="text-marca-primary">{icone}</span>
        {titulo}
      </h3>
      <ul className="flex-1 divide-y divide-gray-100">{children}</ul>
      {rodape && <div className="pt-2">{rodape}</div>}
    </div>
  );
}

function Linha({ href, texto, sub, direita }: { href: string; texto: string; sub?: string; direita: React.ReactNode }) {
  return (
    <li>
      <Link href={href} className="flex items-start gap-2 rounded-lg px-1 py-2 hover:bg-gray-50">
        <span className="min-w-0 flex-1">
          <span className="line-clamp-1 text-sm text-gray-900">{texto}</span>
          {sub && <span className="block truncate text-xs text-gray-500">{sub}</span>}
        </span>
        <span className="shrink-0 text-xs">{direita}</span>
      </Link>
    </li>
  );
}

function Nada() {
  return <li className="py-6 text-center text-sm text-gray-400">Nenhum item.</li>;
}

function SemAcesso() {
  return (
    <li className="flex items-center justify-center gap-1.5 py-6 text-sm text-gray-400">
      <Lock className="size-4" /> sem acesso
    </li>
  );
}
