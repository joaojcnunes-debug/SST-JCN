"use client";

// Comercial › Oportunidades › cartão aberto › assistente IA (0.3.374, Fase 5 da precificação, etapa 2):
// - "Resumo para o cliente": o que a avaliação indicou (serviços com o motivo, intervenções por tema, cronograma) num texto
//   para o cliente. Norma, só o texto legal cadastrado (lib/comercial/ia/base-legal.ts); sem multa nem prazo.
// - "Perguntas que faltam": o código decide o que falta para precificar (lib/comercial/ia/cartao.ts); a vendedora desmarca o
//   que não quiser perguntar e a IA só redige a mensagem.
// O cartão vai em texto (`dadosDoCartao`, o mesmo do PDF do cartão); a rota tira o que é interno. Histórico por empresa/grupo.
// 0.3.375 (etapa 3): "Dúvida do cliente", respondida só com a base de conhecimento dos gestores e os fatos do cartão.

import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { ListChecks, MessageCircleQuestion, MessageSquareText } from "lucide-react";
import QuadroIa, { type BotaoIa } from "./QuadroIa";
import { dadosDoCartao, type OrganizarPor } from "@/lib/comercial/exportar-cartao";
import { perguntasQueFaltam } from "@/lib/comercial/ia/cartao";
import type { EmpresaComercial } from "@/lib/comercial/oportunidades";

const BOTOES: BotaoIa[] = [
  { acao: "resumo", rotulo: "Resumo para o cliente", icone: MessageSquareText },
  { acao: "perguntas", rotulo: "Perguntas que faltam", icone: ListChecks },
  { acao: "duvida", rotulo: "Dúvida do cliente", icone: MessageCircleQuestion },
];

export default function AssistenteCartao({ c, unidade, por }: { c: EmpresaComercial; unidade: string; por: OrganizarPor }) {
  const cartao = useMemo(() => dadosDoCartao(c, unidade, new Date(), por), [c, unidade, por]);
  const perguntas = useMemo(() => perguntasQueFaltam(cartao), [cartao]);
  const [desmarcadas, setDesmarcadas] = useState<Set<string>>(() => new Set());
  const marcadas = perguntas.filter((p) => !desmarcadas.has(p.id)).map((p) => p.id);
  const alternar = (id: string) =>
    setDesmarcadas((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  return (
    <QuadroIa
      dica="Textos para mandar ao cliente, a partir do que o cartão mostra. Confira e edite antes de usar."
      botoes={BOTOES}
      alvo={{ idEmpresa: c.empresa.idEmpresa }}
      pedido={(acao) => {
        if (acao === "perguntas" && marcadas.length === 0) {
          toast.error("Marque ao menos uma pergunta.");
          return null;
        }
        return { acao, idEmpresa: c.empresa.idEmpresa, cartao, perguntas: acao === "perguntas" ? marcadas : undefined };
      }}
      antes={
        <details className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm">
          <summary className="cursor-pointer text-xs font-medium text-gray-700">
            O que falta para precificar ({marcadas.length} de {perguntas.length} marcadas para perguntar)
          </summary>
          <ul className="mt-2 space-y-1.5">
            {perguntas.map((p) => (
              <li key={p.id}>
                <label className="flex items-start gap-2 text-xs text-gray-700">
                  <input type="checkbox" className="mt-0.5" checked={!desmarcadas.has(p.id)} onChange={() => alternar(p.id)} />
                  <span>
                    {p.pergunta}
                    <span className="block text-[11px] text-gray-400">{p.motivo}</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </details>
      }
      rodape={(acao) =>
        acao === "resumo" ? (
          <p className="text-xs text-gray-500">A norma só aparece pelo texto legal cadastrado (NR-01 / Portaria MTE nº 1.419/2024, quando há serviço psicossocial). Sem valores: o preço vai no orçamento.</p>
        ) : null
      }
    />
  );
}
