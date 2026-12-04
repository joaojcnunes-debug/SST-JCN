/**
 * Comercial › assistente IA (0.3.373): uma chamada ao Groq com reserva de modelos, devolvendo o texto, o modelo que
 * respondeu e os tokens (para o registro de uso, comercial_ia_uso). Só no servidor: a chave GROQ_API_KEY nunca vai ao
 * navegador.
 */

import { limiteIa, type CorpoLimiteIa } from "@/lib/ia/limite-groq";

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
// Mesma lista das outras rotas de IA (conferida no /models do Groq em 05/11/2026). Se um sair do ar, tenta o próximo.
export const MODELOS_GROQ = ["openai/gpt-oss-120b", "openai/gpt-oss-20b", "qwen/qwen3.8-27b"];

export interface RespostaGroq {
  conteudo: string;
  modelo: string;
  tokensEntrada: number;
  tokensSaida: number;
}

/** Erro com o status HTTP que a rota devolve (429 = limite do Groq, com o corpo pronto para a tela). */
export class ErroGroq extends Error {
  constructor(message: string, readonly status: number, readonly limite?: CorpoLimiteIa) {
    super(message);
  }
}

export async function gerarComGroq(sistema: string, usuario: string, maxTokens = 1800): Promise<RespostaGroq> {
  const chave = process.env.GROQ_API_KEY;
  if (!chave) throw new ErroGroq("A IA não está configurada no servidor (GROQ_API_KEY).", 500);
  const falhas: string[] = [];
  let limite: CorpoLimiteIa | null = null;
  for (const modelo of MODELOS_GROQ) {
    const res = await fetch(GROQ_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${chave}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: modelo,
        messages: [
          { role: "system", content: sistema },
          { role: "user", content: usuario },
        ],
        response_format: { type: "json_object" },
        ...(modelo.startsWith("qwen/") ? { reasoning_effort: "none" } : {}),
        temperature: 0.5,
        max_tokens: maxTokens,
      }),
    });
    if (res.ok) {
      const j = await res.json();
      const conteudo: string = j?.choices?.[0]?.message?.content ?? "";
      if (!conteudo.trim()) {
        falhas.push(`${modelo}: resposta vazia`);
        continue;
      }
      return {
        conteudo,
        modelo,
        tokensEntrada: Number(j?.usage?.prompt_tokens) || 0,
        tokensSaida: Number(j?.usage?.completion_tokens) || 0,
      };
    }
    // 429: o limite é da conta inteira; os outros modelos têm o próprio, então ainda vale tentar.
    const l = await limiteIa(res.clone(), "comercial/ia");
    if (l) limite = l;
    falhas.push(`${modelo}: ${res.status} ${(await res.text().catch(() => "")).slice(0, 160)}`);
    if (res.status === 401) break;
  }
  if (limite) throw new ErroGroq(limite.error, 429, limite);
  console.error(`[comercial/ia] Groq falhou: ${falhas.join(" | ")}`);
  throw new ErroGroq("A IA não respondeu agora. Tente de novo em instantes.", 502);
}
