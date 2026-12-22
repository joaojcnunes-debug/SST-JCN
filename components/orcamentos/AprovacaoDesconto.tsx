"use client";

// Comercial › Orçamentos: aprovação de desconto (0.3.372, banco v392 — docs/precificacao/FASE4.md). Abaixo do piso, a
// vendedora pede a aprovação (com justificativa); o gestor de preços aprova ou recusa (com comentário; recusa exige o
// motivo); quem pediu pode cancelar. Aprovado, o PDF e o envio liberam para este conteúdo (mudou o valor, os itens ou os
// dados do cliente, a aprovação deixa de valer). Embaixo, o histórico dos pedidos.

import { useState } from "react";
import { BadgeCheck, Hourglass, ShieldAlert, ThumbsDown, ThumbsUp, X } from "lucide-react";
import { useCancelarAprovacao, useDecidirAprovacao, usePedidosAprovacao, usePedirAprovacao } from "@/lib/hooks/useOrcamentos";
import { usePode } from "@/lib/hooks/usePrecificacao";
import { useUserStore } from "@/lib/store";
import { fmtBRL, type Orcamento, type PedidoAprovacao } from "@/lib/orcamentos/modelo";
import { cn } from "@/lib/utils";

const dataHora = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "";

const ROTULO_DECISAO: Record<NonNullable<PedidoAprovacao["decisao"]>, string> = { aprovado: "Aprovado", recusado: "Recusado", cancelado: "Cancelado" };
const COR_DECISAO: Record<NonNullable<PedidoAprovacao["decisao"]>, string> = {
  aprovado: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  recusado: "bg-red-50 text-red-700 ring-red-200",
  cancelado: "bg-gray-100 text-gray-600 ring-gray-200",
};

const valores = (p: Pick<PedidoAprovacao, "valor" | "sugerido" | "piso">) =>
  `${fmtBRL(p.valor)}${p.sugerido != null ? ` · sugerido ${fmtBRL(p.sugerido)}` : ""}${p.piso != null ? ` · piso ${fmtBRL(p.piso)}` : ""}`;

export default function AprovacaoDesconto({ o }: { o: Orcamento }) {
  const { data: pedidos = [] } = usePedidosAprovacao(o.id_orcamento);
  const { data: gestor = false } = usePode("aprovar_desconto"); // 0.3.420: quem tem “Aprovar desconto”
  const email = useUserStore((s) => s.user?.email?.toLowerCase() ?? "");
  const pedir = usePedirAprovacao();
  const decidir = useDecidirAprovacao();
  const cancelar = useCancelarAprovacao();
  const [abrindo, setAbrindo] = useState(false);
  const [justificativa, setJustificativa] = useState("");
  const [comentario, setComentario] = useState("");

  const p = o.dados.precificacao;
  const aberto = pedidos.find((x) => x.decisao === null) ?? null;
  const ultimo = pedidos[0] ?? null;
  const vermelho = p?.semaforo === "vermelho";
  const podePedir = o.situacao === "rascunho" && vermelho && !p?.aprovacao && !aberto;

  if (!pedidos.length && !podePedir && !(vermelho && p?.aprovacao)) return null;

  return (
    <div className="space-y-2">
      {/* Aprovado: vale para este conteúdo. */}
      {o.situacao === "rascunho" && vermelho && p?.aprovacao && (
        <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
          <BadgeCheck className="mt-0.5 size-4 shrink-0" />
          <p>
            <strong>Desconto aprovado</strong> por {p.aprovacao.por} em {dataHora(p.aprovacao.em)}. O PDF e o envio estão liberados. Se mudar o valor, os
            itens ou os dados do cliente, a aprovação deixa de valer e é preciso pedir de novo.
          </p>
        </div>
      )}

      {/* Pedir. */}
      {podePedir && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-900">
          <div className="flex flex-wrap items-center gap-2">
            <ShieldAlert className="size-4 shrink-0" />
            <p className="flex-1">
              O valor está <strong>abaixo do piso</strong>: o PDF e o envio ficam bloqueados até alguém com a permissão “Aprovar desconto” aprovar.
              {ultimo?.decisao === "recusado" && <> O último pedido foi recusado{ultimo.comentario ? `: “${ultimo.comentario}”` : ""}.</>}
            </p>
            {!abrindo && (
              <button type="button" onClick={() => setAbrindo(true)} className="rounded-md bg-red-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-red-700">
                Pedir aprovação do desconto
              </button>
            )}
          </div>
          {abrindo && (
            <div className="mt-2 space-y-2">
              <label className="block text-xs font-semibold text-red-900" htmlFor="justificativa-desconto">Por que este valor? (quem aprova lê antes de decidir)</label>
              <textarea id="justificativa-desconto" value={justificativa} onChange={(e) => setJustificativa(e.target.value)} rows={2}
                className="w-full rounded-md border border-red-200 bg-white px-2.5 py-1.5 text-sm text-gray-900" placeholder="Ex.: cliente de grupo grande, contrato de 24 meses…" />
              <p className="text-xs text-red-800">Vale o que está <strong>salvo</strong>: se mudou algo no orçamento abaixo, salve o rascunho antes de pedir.</p>
              <div className="flex gap-2">
                <button type="button" disabled={!justificativa.trim() || pedir.isPending}
                  onClick={() => pedir.mutate({ id: o.id_orcamento, justificativa: justificativa.trim() }, { onSuccess: () => { setAbrindo(false); setJustificativa(""); } })}
                  className="rounded-md bg-red-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50">
                  Enviar o pedido
                </button>
                <button type="button" onClick={() => setAbrindo(false)} className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50">Cancelar</button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Pedido aberto: o gestor decide; quem pediu pode cancelar. */}
      {aberto && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
          <p className="flex items-center gap-2 font-semibold"><Hourglass className="size-4" /> Aguardando a aprovação do desconto</p>
          <p className="mt-1">
            {aberto.pedido_por_nome ?? aberto.pedido_por} pediu em {dataHora(aberto.pedido_em)}: {valores(aberto)}.
          </p>
          <p className="mt-1 italic">“{aberto.justificativa}”</p>
          {gestor ? (
            <div className="mt-2 space-y-2">
              <textarea value={comentario} onChange={(e) => setComentario(e.target.value)} rows={2} aria-label="Comentário da decisão"
                className="w-full rounded-md border border-amber-200 bg-white px-2.5 py-1.5 text-sm text-gray-900" placeholder="Comentário (obrigatório para recusar)" />
              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={decidir.isPending}
                  onClick={() => decidir.mutate({ idAprovacao: aberto.id_aprovacao, decisao: "aprovado", comentario }, { onSuccess: () => setComentario("") })}
                  className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50">
                  <ThumbsUp className="size-4" /> Aprovar o desconto
                </button>
                <button type="button" disabled={decidir.isPending || !comentario.trim()}
                  onClick={() => decidir.mutate({ idAprovacao: aberto.id_aprovacao, decisao: "recusado", comentario }, { onSuccess: () => setComentario("") })}
                  className="inline-flex items-center gap-1.5 rounded-md border border-red-200 bg-white px-3 py-1.5 text-sm text-red-700 hover:bg-red-50 disabled:opacity-50">
                  <ThumbsDown className="size-4" /> Recusar
                </button>
                {/* 0.3.428 (v434): só quem pediu cancela; quem aprova usa Aprovar ou Recusar. */}
                {aberto.pedido_por === email && (
                  <button type="button" disabled={cancelar.isPending} onClick={() => cancelar.mutate(aberto.id_aprovacao)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50">
                    <X className="size-4" /> Cancelar o pedido
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <p className="flex-1 text-xs">Os gestores de preço foram avisados (sino e e-mail). Enquanto isso, o orçamento não muda.</p>
              {aberto.pedido_por === email && (
                <button type="button" disabled={cancelar.isPending} onClick={() => cancelar.mutate(aberto.id_aprovacao)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50">
                  <X className="size-4" /> Cancelar o pedido
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Histórico. */}
      {pedidos.some((x) => x.decisao !== null) && (
        <details className="rounded-xl border border-gray-200 bg-white p-3 text-sm">
          <summary className="cursor-pointer font-semibold text-gray-700">Pedidos de desconto ({pedidos.filter((x) => x.decisao !== null).length})</summary>
          <ul className="mt-2 space-y-2">
            {pedidos.filter((x) => x.decisao !== null).map((x) => (
              <li key={x.id_aprovacao} className="border-t border-gray-100 pt-2 first:border-0 first:pt-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium ring-1", COR_DECISAO[x.decisao!])}>{ROTULO_DECISAO[x.decisao!]}</span>
                  <span className="text-gray-700">{valores(x)}</span>
                </div>
                <p className="mt-0.5 text-xs text-gray-500">
                  Pedido por {x.pedido_por_nome ?? x.pedido_por} em {dataHora(x.pedido_em)} — “{x.justificativa}”
                  {x.decidido_em ? ` · ${ROTULO_DECISAO[x.decisao!].toLowerCase()} por ${x.decidido_por_nome ?? x.decidido_por} em ${dataHora(x.decidido_em)}` : ""}
                  {x.comentario ? ` — “${x.comentario}”` : ""}
                </p>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
