"use client";

// Peças do assistente de criação da AEP e da AET (0.3.346/0.3.347, pedido do usuário: criar como a inspeção, em 3 passos —
// Empresa, Tipo e Dados). O passo Tipo oferece Em branco, Nova revisão (um laudo anterior desta empresa) e Cópia de outra
// empresa; a página de cada módulo busca os laudos da empresa de origem e grava (com `copiaDe`).

import { Building2, ChevronRight, Copy, Sparkles } from "lucide-react";
import EmpresaSelect from "@/components/empresas/EmpresaSelect";
import { cn } from "@/lib/utils";

export type PassoLaudo = 1 | 2 | 3;
export type TipoCriacaoLaudo = "BRANCO" | "REVISAO" | "COPIA_EMPRESA";

export function EtapasLaudo({ passo }: { passo: PassoLaudo }) {
  const nomes = ["Empresa", "Tipo", "Dados"];
  return (
    <ol className="flex items-center justify-center gap-3 text-sm">
      {nomes.map((n, i) => {
        const num = (i + 1) as PassoLaudo;
        const feito = num < passo;
        const atual = num === passo;
        return (
          <li key={n} className="flex items-center gap-3">
            {i > 0 && <span className="h-px w-8 bg-gray-300" aria-hidden />}
            <span className="flex items-center gap-2">
              <span
                className={cn(
                  "flex size-7 items-center justify-center rounded-full border text-xs font-bold",
                  atual ? "border-sky-600 bg-sky-600 text-white" : feito ? "border-sky-600 text-sky-700" : "border-gray-300 text-gray-400",
                )}
              >
                {num}
              </span>
              <span className={cn("font-medium", atual || feito ? "text-gray-900" : "text-gray-400")}>{n}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export function BotaoProximo({ disabled, onClick }: { disabled: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white shadow hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-50"
    >
      Próximo <ChevronRight className="size-4" />
    </button>
  );
}

export const botaoVoltar = "rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50";

/** De qual empresa vêm os laudos da lista de origem (null = Em branco, ou a cópia ainda sem empresa). */
export const empresaDaOrigem = (tipo: TipoCriacaoLaudo, empresaId: string, empresaOrigem: string | null) =>
  tipo === "REVISAO" ? empresaId : tipo === "COPIA_EMPRESA" ? empresaOrigem : null;

/** Passo 2: Em branco, Nova revisão (laudo anterior desta empresa) ou Cópia de outra empresa. */
export function EscolhaTipoLaudo(p: {
  sigla: "AEP" | "AET";
  /** O que vai junto na cópia (o texto dos cartões). */
  oQueCopia: string;
  tipo: TipoCriacaoLaudo;
  setTipo: (t: TipoCriacaoLaudo) => void;
  empresaOrigem: string | null;
  setEmpresaOrigem: (id: string | null) => void;
  origem: string;
  setOrigem: (id: string) => void;
  /** Os laudos da empresa de origem (null enquanto não há empresa de origem). */
  opcoes: { id: string; rotulo: string }[] | null;
  carregando: boolean;
  voltar: () => void;
  avancar: () => void;
}) {
  const tipos: { valor: TipoCriacaoLaudo; titulo: string; texto: string; icone: typeof Sparkles }[] = [
    { valor: "BRANCO", titulo: "Em branco", texto: "Começar do zero, sem dados prévios.", icone: Sparkles },
    { valor: "REVISAO", titulo: "Nova revisão", texto: `Copia ${p.oQueCopia} de uma ${p.sigla} anterior desta mesma empresa.`, icone: Copy },
    { valor: "COPIA_EMPRESA", titulo: "Cópia de outra empresa", texto: `Importa ${p.oQueCopia} de uma ${p.sigla} de outra empresa.`, icone: Building2 },
  ];
  return (
    <div className="space-y-4 rounded-xl border border-gray-200 bg-white p-6 shadow-sm reveal-up">
      <h2 className="text-base font-semibold text-gray-900">Como criar?</h2>
      <div className="grid gap-3 sm:grid-cols-3">
        {tipos.map((t) => {
          const Icone = t.icone;
          const ativo = p.tipo === t.valor;
          return (
            <button
              key={t.valor}
              type="button"
              onClick={() => p.setTipo(t.valor)}
              aria-pressed={ativo}
              className={cn("rounded-xl border p-4 text-left transition", ativo ? "border-sky-500 bg-sky-50 ring-1 ring-sky-500" : "border-gray-200 hover:bg-gray-50")}
            >
              <Icone className="size-5 text-sky-700" />
              <p className="mt-2 font-semibold text-gray-900">{t.titulo}</p>
              <p className="mt-0.5 text-xs text-gray-600">{t.texto}</p>
            </button>
          );
        })}
      </div>

      {p.tipo === "COPIA_EMPRESA" && (
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">Empresa de origem</label>
          <EmpresaSelect value={p.empresaOrigem} onChange={p.setEmpresaOrigem} modulo="aep" allowAll placeholder="De qual empresa copiar..." />
        </div>
      )}

      {p.tipo !== "BRANCO" && p.opcoes && (
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">{p.sigla} de origem</label>
          {p.carregando ? (
            <p className="text-sm text-gray-500">Carregando…</p>
          ) : p.opcoes.length === 0 ? (
            <p className="text-sm text-amber-700">
              {p.tipo === "REVISAO" ? `Esta empresa ainda não tem ${p.sigla}. Escolha Em branco.` : `Esta empresa não tem ${p.sigla} para copiar.`}
            </p>
          ) : (
            <select
              value={p.origem}
              onChange={(e) => p.setOrigem(e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500"
            >
              <option value="">Selecione a {p.sigla}...</option>
              {p.opcoes.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.rotulo}
                </option>
              ))}
            </select>
          )}
        </div>
      )}

      <div className="flex items-center justify-between gap-3">
        <button type="button" onClick={p.voltar} className={botaoVoltar}>
          Voltar
        </button>
        <BotaoProximo disabled={p.tipo !== "BRANCO" && !p.origem} onClick={p.avancar} />
      </div>
    </div>
  );
}
