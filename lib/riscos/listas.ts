/**
 * Opções das listas do formulário de risco (Meio de propagação, Situação, Tempo de exposição,
 * Técnica). Até a 0.3.229 o formulário usava só as listas fixas de lib/constants e a aba
 * Configurações › Listas auxiliares gravava sem efeito; decisão do João (04/11/2026): a lista
 * configurada passa a valer, e a fixa só entra quando a configurada está vazia.
 *
 * O valor já gravado no risco continua aparecendo mesmo que tenha saído da lista, para quem
 * abre um risco antigo não perder a escolha ao salvar.
 */
export function opcoesDaLista(
  configurada: readonly string[] | undefined,
  padrao: readonly string[],
  atuais: string | readonly string[] | null | undefined = [],
): string[] {
  const limpa = (configurada ?? []).map((v) => v.trim()).filter(Boolean);
  const base = limpa.length > 0 ? limpa : [...padrao];
  const gravados = (typeof atuais === "string" ? [atuais] : atuais ?? [])
    .map((v) => v.trim())
    .filter(Boolean);
  const extras = gravados.filter((v) => !base.includes(v));
  return [...new Set([...base, ...extras])];
}

/**
 * Tempo de exposição → a opção básica (Ocasional, Intermitente, Permanente ou Habitual), a que o envio ao SGG entende.
 *
 * 0.3.349 (decisão do usuário, 01/12/2026): no risco psicossocial, o editor usa as listas da biblioteca psicossocial,
 * e o Trazer riscos grava o tempo como está no laudo ("Habitual e permanente"). Por isso a conversão saiu do Trazer
 * (até a 0.3.348 era `tempoDaInspecao`, em lib/ergonomia/riscos-do-laudo.ts) e fica só no envio ao SGG:
 * "Habitual e permanente" → Permanente; "Habitual e intermitente" e "Intermitente (…)" → Intermitente;
 * "Eventual" → Ocasional. O que não casa com nada fica como veio.
 */
export function tempoBasico(tempo: string | null | undefined): string | null {
  const t = (tempo ?? "").trim();
  if (!t) return null;
  const k = t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const opcao = ["Ocasional", "Intermitente", "Permanente", "Habitual"].find((o) => o.toLowerCase() === k);
  if (opcao) return opcao;
  if (k.includes("permanente")) return "Permanente";
  if (k.includes("intermitente")) return "Intermitente";
  if (k.includes("eventual") || k.includes("ocasional")) return "Ocasional";
  if (k.includes("habitual")) return "Habitual";
  return t;
}
