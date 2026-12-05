"use client";

// Comercial › Oportunidades › Prospectar pelo CNPJ (0.3.375, banco v394, Fase 5 da precificação, etapa 3).
// 1) Consultar (sem IA, não gasta o limite): a empresa na Receita, a classe CNAE, o grau de risco da NR-04 e os serviços que
//    as regras dos gestores de preço indicam para esse grau (lib/comercial/ia/prospectar.ts). Quem decide é o código.
// 2) "Escrever abordagem": a IA redige o primeiro contato com esses serviços. Histórico por CNPJ.

import { useState } from "react";
import { Building2, Loader2, Search, Send, X } from "lucide-react";
import QuadroIa, { type BotaoIa } from "./QuadroIa";
import { useConsultaProspeccao } from "@/lib/hooks/useComercialIa";
import { chaveProspeccao, digitosCnpj, fmtCnpj, nomeDaEmpresa } from "@/lib/comercial/ia/prospectar";

const BOTOES: BotaoIa[] = [{ acao: "prospectar", rotulo: "Escrever abordagem", icone: Send }];

export default function ProspectarCnpj({ onFechar }: { onFechar: () => void }) {
  const [digitado, setDigitado] = useState("");
  const [cnpj, setCnpj] = useState<string | null>(null);
  const { data: p, isFetching, error } = useConsultaProspeccao(cnpj);
  const valido = digitosCnpj(digitado).length === 14;

  return (
    <section className="space-y-3 rounded-xl border border-amber-200 bg-amber-50/40 p-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-1.5 text-sm font-semibold text-gray-900"><Building2 className="size-4 text-amber-700" /> Prospectar pelo CNPJ</h2>
          <p className="text-xs text-gray-500">
            Para uma empresa que ainda não é cliente: a consulta traz a atividade e o grau de risco (NR-04), e as regras cadastradas pelos gestores de preço
            dizem quais serviços oferecer. A consulta não gasta gerações da IA.
          </p>
        </div>
        <button type="button" onClick={onFechar} aria-label="Fechar" className="rounded p-1 text-gray-400 hover:bg-gray-100"><X className="size-4" /></button>
      </div>

      <form className="flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); if (valido) setCnpj(digitosCnpj(digitado)); }}>
        <input value={digitado} onChange={(e) => setDigitado(e.target.value)} placeholder="CNPJ (só números ou com máscara)" inputMode="numeric" aria-label="CNPJ"
          className="w-64 rounded-md border border-gray-300 bg-white px-3 py-2 text-sm focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500" />
        <button type="submit" disabled={!valido || isFetching}
          className="inline-flex items-center gap-1.5 rounded-md bg-amber-600 px-3 py-2 text-sm font-medium text-white hover:bg-amber-700 disabled:opacity-50">
          {isFetching ? <Loader2 className="size-4 animate-spin" /> : <Search className="size-4" />} Consultar
        </button>
      </form>

      {error && cnpj && <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{error instanceof Error ? error.message : "Não foi possível consultar."}</p>}

      {p && cnpj && p.empresa.cnpj === cnpj && (
        <>
          <div className="space-y-2 rounded-lg border border-amber-200 bg-white p-3 text-sm">
            <p className="font-semibold text-gray-900">{nomeDaEmpresa(p.empresa)}</p>
            <p className="text-xs text-gray-600">
              {fmtCnpj(p.empresa.cnpj)}
              {p.empresa.municipio && ` · ${p.empresa.municipio}${p.empresa.uf ? `/${p.empresa.uf}` : ""}`}
              {p.empresa.porte && ` · ${p.empresa.porte}`}
            </p>
            <p className="text-xs text-gray-600">
              Atividade: {p.empresa.cnaeDescricao || "—"}{p.classe && ` (classe ${p.classe.slice(0, 2)}.${p.classe.slice(2, 4)}-${p.classe.slice(4)})`}
            </p>
            <p className="text-xs">
              {p.grau != null
                ? <span className="rounded-full bg-amber-100 px-2 py-0.5 font-medium text-amber-900 ring-1 ring-amber-200">Grau de risco {p.grau} (NR-04)</span>
                : <span className="text-gray-500">Grau de risco não encontrado para esta atividade: só entram os serviços de todos os graus.</span>}
            </p>
            <ul className="space-y-1 pt-1">
              {p.servicos.map((s) => (
                <li key={s.id} className="text-xs text-gray-700">
                  <strong>{s.servico}</strong>
                  {s.obrigatorio && <span className="ml-1.5 rounded-full bg-emerald-50 px-1.5 py-0.5 text-emerald-700 ring-1 ring-emerald-200">obrigatório</span>}
                  <span className="text-gray-500"> · {s.motivo}</span>
                </li>
              ))}
            </ul>
          </div>
          <QuadroIa
            dica={<>Redige o primeiro contato com estes serviços. Confira e edite antes de enviar.</>}
            botoes={BOTOES}
            alvo={{ idEmpresa: chaveProspeccao(cnpj) }}
            pedido={(acao) => ({ acao, idEmpresa: chaveProspeccao(cnpj), cnpj })}
          />
        </>
      )}
    </section>
  );
}
