"use client";

// Comercial › assistente IA (0.3.374, Fase 5 etapa 2): o quadro comum do orçamento (AssistenteIa) e do cartão das
// Oportunidades (AssistenteCartao). Os botões das ações, o saldo do dia, o texto editável (por parte), copiar e o histórico.
// Copiar (ou a ação extra, como "Usar nas observações") grava o texto final no histórico.
// 0.3.375 (etapa 3): o botão da ação "duvida" abre a caixa para colar a dúvida do cliente; "Responder" manda a pergunta.

import { useState, type ReactNode } from "react";
import toast from "react-hot-toast";
import { ClipboardCopy, History, Loader2, Sparkles, X, type LucideIcon } from "lucide-react";
import SeloEstimado from "@/components/orcamentos/SeloEstimado";
import { useGerarIa, useSaldoIa, useTextosIa, useUsarTextoIa, type AlvoIa, type PedidoIa } from "@/lib/hooks/useComercialIa";
import { PARTES, ROTULO_ACAO, textoParaCopiar, type AcaoIa, type TextoGerado } from "@/lib/comercial/ia/prompts";
import { PERGUNTA_MAX } from "@/lib/comercial/ia/conhecimento";
import { cn } from "@/lib/utils";

export interface BotaoIa {
  acao: AcaoIa;
  rotulo: string;
  icone: LucideIcon;
}

export interface TextoAberto {
  idTexto: string;
  acao: AcaoIa;
  texto: TextoGerado;
}

const quando = (s: string) => new Date(s).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

export default function QuadroIa({
  dica, botoes, alvo, pedido, estimado, antes, acoesExtras, rodape, className,
}: {
  dica: ReactNode;
  botoes: BotaoIa[];
  alvo: AlvoIa;
  /** O pedido de cada ação (null = não dá para pedir agora; a tela já avisou). */
  pedido: (acao: AcaoIa) => PedidoIa | null;
  estimado?: boolean;
  /** Algo entre os botões e o texto (ex.: as perguntas para marcar). */
  antes?: ReactNode;
  /** Botões a mais embaixo do texto aberto; `guardar` grava o texto final no histórico. */
  acoesExtras?: (aberto: TextoAberto, guardar: () => void) => ReactNode;
  rodape?: (acao: AcaoIa) => ReactNode;
  className?: string;
}) {
  const gerar = useGerarIa();
  const usar = useUsarTextoIa();
  const { data: saldo } = useSaldoIa();
  const { data: historico = [] } = useTextosIa(alvo);
  const [aberto, setAberto] = useState<TextoAberto | null>(null);
  const [perguntando, setPerguntando] = useState(false);
  const [pergunta, setPergunta] = useState("");
  const esgotado = !!saldo && !saldo.ilimitado && saldo.usadas >= saldo.limite;

  const pedir = (acao: AcaoIa) => {
    if (acao === "duvida" && !perguntando) {
      setPerguntando(true);
      return;
    }
    const p = pedido(acao);
    if (!p) return;
    if (acao === "duvida") {
      if (!pergunta.trim()) {
        toast.error("Cole a dúvida do cliente.");
        return;
      }
      p.pergunta = pergunta.trim().slice(0, PERGUNTA_MAX);
    }
    gerar.mutate(p, { onSuccess: (r) => setAberto({ idTexto: r.id_texto, acao: r.acao, texto: r.texto }) });
  };
  const guardar = (a: TextoAberto) => usar.mutate({ idTexto: a.idTexto, final: a.texto, alvo });
  const copiar = async (a: TextoAberto, texto: string) => {
    try {
      await navigator.clipboard.writeText(texto);
      toast.success("Copiado");
      guardar(a);
    } catch {
      toast.error("Não foi possível copiar. Selecione o texto e copie com Ctrl+C.");
    }
  };

  return (
    <section className={cn("space-y-3 rounded-xl border border-violet-200 bg-violet-50/40 p-4 shadow-sm", className)}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-1.5 text-sm font-semibold text-gray-900"><Sparkles className="size-4 text-violet-600" /> Assistente IA</h2>
          <p className="text-xs text-gray-500">
            {dica}
            {saldo && !saldo.ilimitado ? ` Hoje: ${saldo.usadas} de ${saldo.limite}.` : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {botoes.map(({ acao, rotulo, icone: Icone }) => (
            <button key={acao} type="button" disabled={gerar.isPending || esgotado} onClick={() => pedir(acao)}
              title={esgotado ? "O limite de gerações de hoje acabou" : undefined}
              className="inline-flex items-center gap-1.5 rounded-md border border-violet-300 bg-white px-3 py-1.5 text-sm font-medium text-violet-800 hover:bg-violet-50 disabled:cursor-not-allowed disabled:opacity-50">
              {gerar.isPending && gerar.variables?.acao === acao ? <Loader2 className="size-4 animate-spin" /> : <Icone className="size-4" />} {rotulo}
            </button>
          ))}
        </div>
      </div>

      {antes}

      {perguntando && (
        <div className="space-y-2 rounded-lg border border-violet-200 bg-white p-3">
          <label className="block">
            <span className="flex items-center justify-between text-xs font-medium text-gray-600">
              Dúvida do cliente (cole a mensagem)
              <button type="button" onClick={() => setPerguntando(false)} aria-label="Fechar" className="rounded p-1 text-gray-400 hover:bg-gray-100"><X className="size-3.5" /></button>
            </span>
            <textarea value={pergunta} rows={3} maxLength={PERGUNTA_MAX} onChange={(e) => setPergunta(e.target.value)}
              placeholder="Ex.: Preciso fazer o PCMSO se tenho só 5 funcionários?"
              className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-violet-500 focus:outline-none focus:ring-1 focus:ring-violet-500" />
          </label>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-gray-500">A IA responde só com a base de conhecimento dos gestores; o que não estiver lá, ela diz que vai confirmar com a equipe técnica.</p>
            <button type="button" disabled={gerar.isPending || esgotado || !pergunta.trim()} onClick={() => pedir("duvida")}
              className="inline-flex items-center gap-1.5 rounded-md bg-violet-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-violet-700 disabled:opacity-50">
              {gerar.isPending && gerar.variables?.acao === "duvida" ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />} Responder
            </button>
          </div>
        </div>
      )}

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
              <textarea value={aberto.texto[chave] ?? ""} rows={chave === "assunto" || chave === "fontes" ? 1 : chave === "apresentacao" ? 4 : chave === "corpo" ? 10 : 6}
                onChange={(e) => setAberto({ ...aberto, texto: { ...aberto.texto, [chave]: e.target.value } })}
                className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-violet-500 focus:outline-none focus:ring-1 focus:ring-violet-500" />
            </label>
          ))}
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => copiar(aberto, textoParaCopiar(aberto.acao, aberto.texto))}
              className="inline-flex items-center gap-1.5 rounded-md bg-violet-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-violet-700">
              <ClipboardCopy className="size-4" /> Copiar tudo
            </button>
            {acoesExtras?.(aberto, () => guardar(aberto))}
          </div>
          {rodape?.(aberto.acao)}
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
