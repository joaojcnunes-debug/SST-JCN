"use client";

// Comercial › Orçamentos › assistente IA (0.3.373, banco v393, Fase 5 da precificação): "Gerar textos" (apresentação, escopo e
// observações), "E-mail de envio" e "Follow-up". A IA lê o orçamento SALVO, só a parte pública (custo e margem nunca vão
// para ela). O texto abre editável; copiar ou usar nas observações grava o texto final no histórico. O PDF não muda: só as
// Observações (que já saem no documento) recebem o texto, e só no rascunho.
// 0.3.374: o quadro passou para components/comercial/QuadroIa.tsx (o mesmo do cartão das Oportunidades).
// 0.3.375: "Dúvida do cliente", respondida só com a base de conhecimento dos gestores e o orçamento salvo.

import toast from "react-hot-toast";
import { Mail, MailQuestion, MessageCircleQuestion, NotebookPen } from "lucide-react";
import QuadroIa, { type BotaoIa } from "@/components/comercial/QuadroIa";
import type { Orcamento } from "@/lib/orcamentos/modelo";

const BOTOES: BotaoIa[] = [
  { acao: "textos", rotulo: "Gerar textos", icone: NotebookPen },
  { acao: "email", rotulo: "E-mail de envio", icone: Mail },
  { acao: "followup", rotulo: "Follow-up", icone: MailQuestion },
  { acao: "duvida", rotulo: "Dúvida do cliente", icone: MessageCircleQuestion },
];

export default function AssistenteIa({ o, onUsarObservacoes }: { o: Orcamento; onUsarObservacoes?: (texto: string) => void }) {
  return (
    <QuadroIa
      dica={<>Lê o orçamento <strong>salvo</strong> (salve antes de gerar). Confira e edite o texto antes de usar.</>}
      botoes={BOTOES}
      alvo={{ idOrcamento: o.id_orcamento }}
      pedido={(acao) => ({ acao, idOrcamento: o.id_orcamento })}
      estimado={!!o.dados.precificacao?.estimado}
      acoesExtras={(aberto, guardar) =>
        aberto.acao === "textos" && onUsarObservacoes ? (
          <button type="button" disabled={!aberto.texto.observacoes?.trim()}
            onClick={() => { onUsarObservacoes(aberto.texto.observacoes ?? ""); guardar(); toast.success("Texto colocado nas Observações. Salve o rascunho para gravar."); }}
            className="inline-flex items-center gap-1.5 rounded-md border border-violet-300 px-3 py-1.5 text-sm font-medium text-violet-800 hover:bg-violet-50 disabled:opacity-50">
            <NotebookPen className="size-4" /> Usar nas observações
          </button>
        ) : null
      }
      rodape={(acao) =>
        acao === "textos" ? (
          <p className="text-xs text-gray-500">A apresentação e o escopo são para copiar (o documento do orçamento não muda); as observações saem no fim do documento.</p>
        ) : null
      }
    />
  );
}
