"use client";

// Comercial › Orçamentos › assistente IA (0.3.373, banco v393, Fase 5 da precificação): "Gerar textos" (apresentação, escopo e
// observações), "E-mail de envio" e "Follow-up". A IA lê o orçamento SALVO, só a parte pública (custo e margem nunca vão
// para ela). O texto abre editável; copiar ou usar nas observações grava o texto final no histórico. O PDF não muda: só as
// Observações (que já saem no documento) recebem o texto, e só no rascunho.

import { useState } from "react";
import toast from "react-hot-toast";
import { ClipboardCopy, History, Loader2, Mail, MailQuestion, NotebookPen, Sparkles, X } from "lucide-react";
import SeloEstimado from "./SeloEstimado";
import { useGerarIa, useSaldoIa, useTextosIa, useUsarTextoIa } from "@/lib/hooks/useComercialIa";
import { PARTES, ROTULO_ACAO, textoParaCopiar, type AcaoIa, type TextoGerado } from "@/lib/comercial/ia/prompts";
import type { Orcamento } from "@/lib/orcamentos/modelo";
import { cn } from "@/lib/utils";

const BOTOES: { acao: AcaoIa; rotulo: string; icone: typeof Sparkles }[] = [
  { acao: "textos", rotulo: "Gerar textos", icone: NotebookPen },
  { acao: "email", rotulo: "E-mail de envio", icone: Mail },
  { acao: "followup", rotulo: "Follow-up", icone: MailQuestion },
];

interface Aberto {
  idTexto: string;
  acao: AcaoIa;
  texto: TextoGerado;
}

const quando = (s: string) => new Date(s).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

export default function AssistenteIa({ o, onUsarObservacoes }: { o: Orcamento; onUsarObservacoes?: (texto: string) => void }) {
  const gerar = useGerarIa();
  const usar = useUsarTextoIa();
  const { data: saldo } = useSaldoIa();
  const { data: historico = [] } = useTextosIa(o.id_orcamento);
  const [aberto, setAberto] = useState<Aberto | null>(null);
  const estimado = !!o.dados.precificacao?.estimado;
  const esgotado = !!saldo && !saldo.ilimitado && saldo.usadas >= saldo.limite;

  const pedir = (acao: AcaoIa) =>
    gerar.mutate({ acao, idOrcamento: o.id_orcamento }, { onSuccess: (r) => setAberto({ idTexto: r.id_texto, acao: r.acao, texto: r.texto }) });

  const guardar = (a: Aberto) => usar.mutate({ idTexto: a.idTexto, final: a.texto, idOrcamento: o.id_orcamento });

  const copiar = async (a: Aberto, texto: string) => {
    try {
      await navigator.clipboard.writeText(texto);
      toast.success("Copiado");
      guardar(a);
    } catch {
      toast.error("Não foi possível copiar. Selecione o texto e copie com Ctrl+C.");
    }
  };

  return (
    <section className="space-y-3 rounded-xl border border-violet-200 bg-violet-50/40 p-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-1.5 text-sm font-semibold text-gray-900"><Sparkles className="size-4 text-violet-600" /> Assistente IA</h2>
          <p className="text-xs text-gray-500">
            Lê o orçamento <strong>salvo</strong> (salve antes de gerar). Confira e edite o texto antes de usar.
            {saldo && !saldo.ilimitado ? ` Hoje: ${saldo.usadas} de ${saldo.limite}.` : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {BOTOES.map(({ acao, rotulo, icone: Icone }) => (
            <button key={acao} type="button" disabled={gerar.isPending || esgotado} onClick={() => pedir(acao)}
              title={esgotado ? "O limite de gerações de hoje acabou" : undefined}
              className="inline-flex items-center gap-1.5 rounded-md border border-violet-300 bg-white px-3 py-1.5 text-sm font-medium text-violet-800 hover:bg-violet-50 disabled:cursor-not-allowed disabled:opacity-50">
              {gerar.isPending && gerar.variables?.acao === acao ? <Loader2 className="size-4 animate-spin" /> : <Icone className="size-4" />} {rotulo}
            </button>
          ))}
        </div>
      </div>

      {aberto && (
        <div className="space-y-3 rounded-lg border border-violet-200 bg-white p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-gray-900">{ROTULO_ACAO[aberto.acao]}</p>
            <div className="flex items-center gap-2">
              {estimado && <SeloEstimado />}
              <button type="button" onClick={() => setAberto(null)} aria-label="Fechar" className="rounded p-1 text-gray-400 hover:bg-gray-100"><X className="size-4" /></button>
            </div>
          </div>
          {PARTES[aberto.acao].map(({ chave, rotulo }) => (
            <label key={chave} className="block">
              <span className="flex items-center justify-between text-xs font-medium text-gray-600">
                {rotulo}
                <button type="button" onClick={() => copiar(aberto, aberto.texto[chave] ?? "")} className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-violet-700 hover:bg-violet-50">
                  <ClipboardCopy className="size-3.5" /> Copiar
                </button>
              </span>
              <textarea value={aberto.texto[chave] ?? ""} rows={chave === "assunto" ? 1 : chave === "apresentacao" ? 4 : 6}
                onChange={(e) => setAberto({ ...aberto, texto: { ...aberto.texto, [chave]: e.target.value } })}
                className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-violet-500 focus:outline-none focus:ring-1 focus:ring-violet-500" />
            </label>
          ))}
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => copiar(aberto, textoParaCopiar(aberto.acao, aberto.texto))}
              className="inline-flex items-center gap-1.5 rounded-md bg-violet-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-violet-700">
              <ClipboardCopy className="size-4" /> Copiar tudo
            </button>
            {aberto.acao === "textos" && onUsarObservacoes && (
              <button type="button" disabled={!aberto.texto.observacoes?.trim()}
                onClick={() => { onUsarObservacoes(aberto.texto.observacoes ?? ""); guardar(aberto); toast.success("Texto colocado nas Observações. Salve o rascunho para gravar."); }}
                className="inline-flex items-center gap-1.5 rounded-md border border-violet-300 px-3 py-1.5 text-sm font-medium text-violet-800 hover:bg-violet-50 disabled:opacity-50">
                <NotebookPen className="size-4" /> Usar nas observações
              </button>
            )}
          </div>
          {aberto.acao === "textos" && (
            <p className="text-xs text-gray-500">A apresentação e o escopo são para copiar (o documento do orçamento não muda); as observações saem no fim do documento.</p>
          )}
        </div>
      )}

      {historico.length > 0 && (
        <details className="text-sm">
          <summary className="flex cursor-pointer items-center gap-1.5 text-xs font-medium text-gray-600"><History className="size-3.5" /> Histórico ({historico.length})</summary>
          <ul className="mt-2 divide-y divide-gray-100 rounded-md border border-gray-200 bg-white">
            {historico.map((h) => (
              <li key={h.id_texto} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs">
                <span className="text-gray-700">
                  {quando(h.criado_em)} · <strong>{ROTULO_ACAO[h.acao] ?? h.acao}</strong> · {h.criado_por_nome ?? h.criado_por}
                  {h.usado_em && <span className="ml-1.5 rounded-full bg-emerald-50 px-1.5 py-0.5 text-emerald-700 ring-1 ring-emerald-200">usado</span>}
                </span>
                <button type="button" onClick={() => setAberto({ idTexto: h.id_texto, acao: h.acao, texto: { ...(h.final ?? h.gerado) } })}
                  className={cn("rounded px-2 py-0.5 text-violet-700 hover:bg-violet-50", aberto?.idTexto === h.id_texto && "bg-violet-100")}>
                  Abrir
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
