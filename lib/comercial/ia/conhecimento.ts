/**
 * Comercial › assistente IA › "Responder dúvida do cliente" (0.3.375, banco v394, Fase 5 da precificação, etapa 3).
 *
 * Módulo puro (testado). A IA responde SÓ com a base de conhecimento que os gestores de preço mantêm
 * (comercial_ia_base, só os assuntos ligados) e com os fatos do orçamento ou do cartão aberto. A base inteira vai no
 * prompt (é pequena: sem busca por semelhança); se a resposta não estiver nela, a IA diz que vai confirmar com a equipe
 * técnica.
 */

export interface ItemBase {
  id: string;
  titulo: string;
  texto: string;
  fonte: string | null;
  ativo: boolean;
  ordem: number;
}

/** Tamanho máximo da pergunta do cliente. */
export const PERGUNTA_MAX = 1500;
/** Teto da base no prompt (caracteres): acima disso, os últimos assuntos ficam de fora. */
export const BASE_MAX = 16000;

const limpar = (s: string | null | undefined, max: number) =>
  (s ?? "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F<>]/g, "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, max);

/** A pergunta como vai para o prompt (sem caracteres de controle nem < >), ou "" se vazia. */
export const limparPergunta = (s: unknown) => (typeof s === "string" ? limpar(s, PERGUNTA_MAX) : "");

/** Os assuntos ligados, na ordem, no formato do bloco <base>. */
export function baseParaPrompt(itens: readonly ItemBase[]): string {
  const partes: string[] = [];
  let total = 0;
  for (const i of [...itens].filter((x) => x.ativo).sort((a, b) => a.ordem - b.ordem || a.titulo.localeCompare(b.titulo))) {
    const fonte = limpar(i.fonte, 300);
    const bloco = `### ${limpar(i.titulo, 120)}${fonte ? ` (fonte: ${fonte})` : ""}\n${limpar(i.texto, 3000)}`;
    if (total + bloco.length > BASE_MAX) break;
    partes.push(bloco);
    total += bloco.length + 2;
  }
  return partes.join("\n\n");
}
