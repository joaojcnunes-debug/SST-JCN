"use client";

// Comercial › Orçamentos › Painel do comercial (0.3.372, precificação Fase 4 — docs/precificacao/FASE4.md). Só o gestor de
// preços (o banco confere). Por mês da criação e por vendedora: orçamentos, enviados, aprovados pelo cliente, conversão,
// desconto médio sobre o sugerido, margem estimada e os pedidos de desconto. Cada número de orçamento conta uma vez (vale a
// versão aprovada, senão a mais nova); os antigos, sem preço sugerido, entram na contagem mas não no desconto nem na margem.
// 0.3.373 (v393, Fase 5): no fim, o quadro "Uso do assistente IA" (gerações e tokens por pessoa e por mês).

import { useMemo, useState } from "react";
import { BarChart3, Sparkles } from "lucide-react";
import LoadingSkeleton from "@/components/ui/LoadingSkeleton";
import { usePainelComercial } from "@/lib/hooks/useOrcamentos";
import { useUsoIaPainel } from "@/lib/hooks/useComercialIa";
import { fmtTokens, resumirUsoIa } from "@/lib/comercial/ia/uso";
import { usePode } from "@/lib/hooks/usePrecificacao";
import { LISTA_MARCAS, type MarcaOrcamento } from "@/lib/orcamentos/marcas";
import { fmtBRL } from "@/lib/orcamentos/modelo";
import { MESES_CURTOS, resumirPainel, vendedorasDoPainel, type ResumoPainel } from "@/lib/orcamentos/painel";
import { cn } from "@/lib/utils";

const pct = (v: number | null) => (v == null ? "—" : `${(v * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`);

export default function PainelComercialPage() {
  const anoAtual = new Date().getFullYear();
  const [ano, setAno] = useState(anoAtual);
  const [marca, setMarca] = useState<MarcaOrcamento | "">("");
  const [vendedora, setVendedora] = useState("");
  const { data: gestor, isLoading: carregandoGestor } = usePode("painel");
  const { data: linhas = [], isLoading, error } = usePainelComercial(ano, marca, gestor === true);
  const vendedoras = useMemo(() => vendedorasDoPainel(linhas), [linhas]);
  const { meses, total } = useMemo(() => resumirPainel(linhas, vendedora), [linhas, vendedora]);

  if (carregandoGestor) return <LoadingSkeleton />;
  if (!gestor) return <p className="rounded-xl border border-gray-200 bg-white p-6 text-sm text-gray-600">O painel do comercial é só de quem tem a permissão “Painel do comercial”.</p>;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-gray-900">
            <BarChart3 className="size-5 text-amber-700" />
            Painel do comercial
          </h1>
          <p className="mt-0.5 max-w-3xl text-sm text-gray-500">
            Por mês (da criação do orçamento) e por vendedora. Cada orçamento conta uma vez, mesmo com várias versões. O desconto e a margem só usam os
            orçamentos com preço sugerido; a margem estimada é valor − custo − impostos − comissão, pela base de custos do orçamento.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select value={ano} onChange={(e) => setAno(Number(e.target.value))} className="rounded-md border border-gray-300 bg-white px-2 py-2 text-sm" aria-label="Ano">
            {[anoAtual, anoAtual - 1, anoAtual - 2].map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
          <select value={marca} onChange={(e) => setMarca(e.target.value as MarcaOrcamento | "")} className="rounded-md border border-gray-300 bg-white px-2 py-2 text-sm" aria-label="Marca">
            <option value="">Todas as marcas</option>
            {LISTA_MARCAS.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
          </select>
          <select value={vendedora} onChange={(e) => setVendedora(e.target.value)} className="rounded-md border border-gray-300 bg-white px-2 py-2 text-sm" aria-label="Vendedora">
            <option value="">Todas as vendedoras</option>
            {vendedoras.map((v) => <option key={v} value={v}>{v}</option>)}
          </select>
        </div>
      </div>

      {isLoading ? <LoadingSkeleton /> : error ? (
        <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">Não foi possível carregar: {(error as Error).message}</p>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Cartao rotulo="Orçamentos" valor={String(total.orcamentos)} detalhe={`${total.enviados} enviados`} />
            <Cartao rotulo="Conversão" valor={pct(total.conversao)} detalhe={`${total.aprovados} aprovados · ${fmtBRL(total.totalAprovado)}`} />
            <Cartao rotulo="Desconto médio sobre o sugerido" valor={pct(total.descontoMedio)} detalhe={`${total.comPreco} com preço sugerido`} />
            <Cartao rotulo="Margem estimada" valor={total.margem == null ? "—" : fmtBRL(total.margem)} detalhe={total.margemPct == null ? "sem retrato de custo" : `${pct(total.margemPct)} do valor`}
              ruim={(total.margem ?? 0) < 0} />
          </div>

          {meses.length === 0 ? (
            <p className="rounded-xl border border-gray-200 bg-white p-6 text-center text-sm text-gray-500">Nenhum orçamento em {ano} com esses filtros.</p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white shadow-sm">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                  <tr>
                    <th className="px-3 py-2">Mês</th>
                    <th className="px-3 py-2 text-right">Orçamentos</th>
                    <th className="px-3 py-2 text-right">Enviados</th>
                    <th className="px-3 py-2 text-right">Aprovados</th>
                    <th className="px-3 py-2 text-right">Recusados</th>
                    <th className="px-3 py-2 text-right">Conversão</th>
                    <th className="px-3 py-2 text-right">Valor aprovado</th>
                    <th className="px-3 py-2 text-right">Desconto médio</th>
                    <th className="px-3 py-2 text-right">Margem estimada</th>
                    <th className="px-3 py-2 text-right">Pedidos de desconto</th>
                  </tr>
                </thead>
                <tbody>
                  {meses.map((m) => <Linha key={m.mes} r={m} />)}
                  <Linha r={total} total />
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      <UsoIa ano={ano} />
    </div>
  );
}

/** 0.3.373 (v393, Fase 5): quantas gerações de IA cada pessoa fez por mês, com os tokens (o limite é 40 por pessoa por dia). */
function UsoIa({ ano }: { ano: number }) {
  const { data: linhas = [], isLoading } = useUsoIaPainel(ano, true);
  const { pessoas, meses, total } = useMemo(() => resumirUsoIa(linhas), [linhas]);
  const td = "px-3 py-2 text-right tabular-nums";
  return (
    <section className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
      <h2 className="flex items-center gap-1.5 text-sm font-semibold text-gray-900"><Sparkles className="size-4 text-violet-600" /> Uso do assistente IA em {ano}</h2>
      <p className="mb-3 text-xs text-gray-500">Gerações por pessoa e por mês (limite de 40 por pessoa por dia; quem tem “Configurar o Assistente IA” não tem limite). Tokens = entrada + saída.</p>
      {isLoading ? (
        <p className="text-sm text-gray-500">Carregando…</p>
      ) : pessoas.length === 0 ? (
        <p className="text-sm text-gray-500">Ninguém usou o assistente IA neste ano.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
              <tr>
                <th className="px-3 py-2 text-left">Pessoa</th>
                {meses.map((m) => <th key={m} className="px-3 py-2 text-right">{MESES_CURTOS[m]}</th>)}
                <th className="px-3 py-2 text-right">Gerações</th>
                <th className="px-3 py-2 text-right">Falhas</th>
                <th className="px-3 py-2 text-right">Tokens</th>
              </tr>
            </thead>
            <tbody>
              {[...pessoas, total].map((p) => (
                <tr key={p.usuario || "total"} className={cn("border-t border-gray-100", p === total && "border-t-2 border-gray-300 bg-gray-50 font-semibold")}>
                  <td className="px-3 py-2">{p.nome}</td>
                  {meses.map((m) => <td key={m} className={td}>{p.porMes[m] ?? "—"}</td>)}
                  <td className={td}>{p.geracoes}</td>
                  <td className={td}>{p.erros || "—"}</td>
                  <td className={td}>{fmtTokens(p.tokens)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function Cartao({ rotulo, valor, detalhe, ruim }: { rotulo: string; valor: string; detalhe: string; ruim?: boolean }) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
      <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">{rotulo}</p>
      <p className={cn("mt-1 text-2xl font-bold tabular-nums", ruim ? "text-red-700" : "text-gray-900")}>{valor}</p>
      <p className="mt-0.5 text-xs text-gray-500">{detalhe}</p>
    </div>
  );
}

function Linha({ r, total }: { r: ResumoPainel; total?: boolean }) {
  const td = "px-3 py-2 text-right tabular-nums";
  return (
    <tr className={cn("border-t border-gray-100", total && "border-t-2 border-gray-300 bg-gray-50 font-semibold")}>
      <td className="px-3 py-2">{total ? "Total do ano" : MESES_CURTOS[r.mes]}</td>
      <td className={td}>{r.orcamentos}</td>
      <td className={td}>{r.enviados}</td>
      <td className={td}>{r.aprovados}</td>
      <td className={td}>{r.recusados}</td>
      <td className={td}>{pct(r.conversao)}</td>
      <td className={td}>{fmtBRL(r.totalAprovado)}</td>
      <td className={td}>{pct(r.descontoMedio)}</td>
      <td className={cn(td, (r.margem ?? 0) < 0 && "text-red-700")}>{r.margem == null ? "—" : `${fmtBRL(r.margem)}${r.margemPct == null ? "" : ` (${pct(r.margemPct)})`}`}</td>
      <td className={td}>{r.pedidosAprovados + r.pedidosRecusados ? `${r.pedidosAprovados} aprov. · ${r.pedidosRecusados} recus.` : "—"}</td>
    </tr>
  );
}
