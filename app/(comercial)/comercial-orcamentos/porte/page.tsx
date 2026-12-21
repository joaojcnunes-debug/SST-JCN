"use client";

// Comercial › Orçamentos › Tabela por porte (0.3.372, precificação Fase 4 — docs/precificacao/FASE4.md): o mensal sugerido
// do Plano Essencial por faixa de vidas, com a base de custos vigente da marca (a mesma conta do orçamento). Todos do
// Comercial veem os preços (sem custo nem margem). Só entram os serviços com item calculado ligado no catálogo; os outros
// aparecem como "fora do preço" até o gestor montar a composição deles.

import { useState } from "react";
import Link from "next/link";
import { FileDown, Table2 } from "lucide-react";
import LoadingSkeleton from "@/components/ui/LoadingSkeleton";
import SeloEstimado from "@/components/orcamentos/SeloEstimado";
import { useTabelaPorte } from "@/lib/hooks/usePrecificacao";
import { LISTA_MARCAS, type MarcaOrcamento } from "@/lib/orcamentos/marcas";
import { fmtBRL } from "@/lib/orcamentos/modelo";
import { FAIXAS_PORTE, KM_PORTE, linhaPorte, nomePlanoDoPorte, servicosDaTabela, servicosDoPorte } from "@/lib/orcamentos/porte";
import { cn } from "@/lib/utils";

export default function TabelaPortePage() {
  const [marca, setMarca] = useState<MarcaOrcamento>("jcn");
  const { data: tabela, isLoading, error } = useTabelaPorte(marca);
  // 0.3.411 (v420): a tabela segue o plano padrão do cadastro (Comercial › Planos).
  const resultados = tabela?.resultados;
  const nomePlano = nomePlanoDoPorte(tabela?.plano);
  const linhas = resultados ? FAIXAS_PORTE.map((f, i) => linhaPorte(f, resultados[i])) : [];
  const servicos = servicosDaTabela(resultados?.[0], servicosDoPorte(tabela?.plano));
  const estimado = resultados?.some((r) => r?.estimado) ?? false;
  const erroConta = resultados?.find((r) => r?.erro)?.erro ?? null;
  const vazio = linhas.length > 0 && linhas.every((l) => l.mensal === 0 && l.implantacao === 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-gray-900">
            <Table2 className="size-5 text-amber-700" />
            Tabela por porte
          </h1>
          <p className="mt-0.5 max-w-3xl text-sm text-gray-500">
            O {nomePlano} (o plano padrão) por faixa de vidas, com a base de custos vigente da marca: a mesma conta do preço sugerido do orçamento, para um cliente
            de referência de cada faixa (complexidade média, {KM_PORTE} km por local). O orçamento de cada cliente usa os dados dele.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select value={marca} onChange={(e) => setMarca(e.target.value as MarcaOrcamento)} className="rounded-md border border-gray-300 bg-white px-2 py-2 text-sm" aria-label="Marca">
            {LISTA_MARCAS.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
          </select>
          <a href={`/api/pdf/orcamento-porte?marca=${marca}`} target="_blank" rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-md bg-marca-primary px-3 py-2 text-sm font-medium text-white hover:opacity-90">
            <FileDown className="size-4" /> Exportar PDF
          </a>
        </div>
      </div>

      {isLoading ? <LoadingSkeleton /> : error ? (
        <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">Não foi possível calcular: {(error as Error).message}</p>
      ) : (
        <>
          {erroConta && <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{erroConta}</p>}
          {vazio && !erroConta && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              <strong>Nenhum serviço do {nomePlano} tem preço calculado ainda</strong>, por isso a tabela está em R$ 0. Ela se preenche sozinha à
              medida que quem muda os preços do catálogo liga os itens do catálogo aos serviços do plano e monta a composição de cada um
              (<Link href="/comercial-orcamentos/catalogo" className="underline">Catálogo de preços</Link>).
            </div>
          )}
          <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white shadow-sm">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                <tr>
                  <th className="px-3 py-2">Faixa de vidas</th>
                  <th className="px-3 py-2 text-right">Mensal sugerido</th>
                  <th className="px-3 py-2 text-right">Piso mensal</th>
                  <th className="px-3 py-2 text-right">Por vida</th>
                  <th className="px-3 py-2 text-right">Piso por vida</th>
                  <th className="px-3 py-2 text-right">Implantação</th>
                </tr>
              </thead>
              <tbody>
                {linhas.map((l, i) => (
                  <tr key={l.faixa.id} className={cn("border-t border-gray-100", i % 2 && "bg-gray-50/50")}>
                    <td className="px-3 py-2">
                      <span className="font-semibold text-gray-900">{l.faixa.rotulo}</span>
                      <span className="block text-xs text-gray-500">ref. {l.faixa.trabalhadores} vidas · {l.faixa.locais} {l.faixa.locais === 1 ? "local" : "locais"} · {l.setores} setores</span>
                    </td>
                    <td className="px-3 py-2 text-right font-semibold tabular-nums text-gray-900">{fmtBRL(l.mensal)}</td>
                    <td className="px-3 py-2 text-right tabular-nums text-gray-700">{fmtBRL(l.piso)}</td>
                    <td className="px-3 py-2 text-right tabular-nums text-gray-700">{l.porVida == null ? "—" : fmtBRL(l.porVida)}</td>
                    <td className="px-3 py-2 text-right tabular-nums text-gray-700">{l.pisoPorVida == null ? "—" : fmtBRL(l.pisoPorVida)}</td>
                    <td className="px-3 py-2 text-right tabular-nums text-gray-700">{fmtBRL(l.implantacao)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="space-y-1 text-xs text-gray-600">
            {estimado && <SeloEstimado />}
            <p><strong>No preço ({servicos.dentro.length}):</strong> {servicos.dentro.length ? servicos.dentro.join(" · ") : "nenhum serviço ainda"}.</p>
            {servicos.fora.length > 0 && <p><strong>Fora do preço ({servicos.fora.length}):</strong> {servicos.fora.join(" · ")}.</p>}
            <p>Implantação = serviços avulsos do plano (cobrados uma vez). O Designado CIPA não entra (no orçamento, só quando incluído no plano).</p>
          </div>
        </>
      )}
    </div>
  );
}
