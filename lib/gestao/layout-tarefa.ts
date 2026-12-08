/**
 * Tarefa padrão da lista (0.3.388, banco v405): a ordem dos campos da coluna da direita da tarefa, quais aparecem
 * e quais são obrigatórios. Puro (sem Supabase), testado em layout-tarefa.test.ts.
 *
 * Gravado em gestao_quadros.layout_tarefa (jsonb; null = o padrão de sempre) como uma lista de itens:
 *   { k: "prioridade" }                    campo fixo
 *   { k: "campo:<uuid>", o: true }         campo personalizado da lista, obrigatório
 *   { k: "pontos", v: false }              escondido
 *   { k: "---" }                           divisória
 *   { k: "prioridade", d: "Alta" }         valor padrão na Nova tarefa (v408, 0.3.391)
 * Quadro e Status ficam sempre no topo e não entram aqui. A Região é sempre visível e obrigatória (as automações e a
 * distribuição por unidade dependem dela). Tempo gasto e Atendimento (só leitura) acompanham a Estimativa.
 */

export const DIVISORIA = "---";

/** Tipos de campo personalizado (gestao_campos.tipo). */
export const TIPOS_CAMPO = [
  { value: "texto", label: "Texto" },
  { value: "numero", label: "Número" },
  { value: "data", label: "Data" },
  { value: "selecao", label: "Seleção única" },
  { value: "multi", label: "Seleção múltipla" },
  { value: "checkbox", label: "Caixa de marcar" },
  { value: "moeda", label: "Moeda" },
  { value: "url", label: "Link (URL)" },
] as const;

export interface ItemLayout {
  /** Chave: um dos FIXOS, "campo:<id>" ou DIVISORIA. */
  k: string;
  /** false = escondido (padrão: visível). */
  v?: boolean;
  /** true = obrigatório para salvar. */
  o?: boolean;
  /**
   * v408 (0.3.391): valor padrão na Nova tarefa — o que entra já preenchido. Campo personalizado: o valor como fica
   * em gestao_tarefas.campos (texto, número, true, lista). Prioridade: o valor; Etiquetas: a lista.
   */
  d?: unknown;
}

export const FIXOS: { chave: string; rotulo: string; /** pode ser obrigatório */ obrigavel: boolean }[] = [
  { chave: "responsavel", rotulo: "Responsável", obrigavel: true },
  { chave: "prioridade", rotulo: "Prioridade", obrigavel: false },
  { chave: "regiao", rotulo: "Região", obrigavel: true },
  { chave: "produtos", rotulo: "Produtos", obrigavel: true },
  { chave: "empresa", rotulo: "Empresa", obrigavel: true },
  { chave: "etiquetas", rotulo: "Etiquetas", obrigavel: true },
  { chave: "inicio", rotulo: "Início", obrigavel: true },
  { chave: "termino", rotulo: "Término", obrigavel: true },
  { chave: "recorrencia", rotulo: "Recorrência", obrigavel: false },
  { chave: "estimativa", rotulo: "Estimativa", obrigavel: true },
  { chave: "seguidores", rotulo: "Seguidores", obrigavel: true },
  { chave: "checklist", rotulo: "Checklist", obrigavel: false },
  { chave: "pontos", rotulo: "Pontos", obrigavel: true },
];
const CHAVES_FIXAS = new Set(FIXOS.map((f) => f.chave));

/** v408: os campos fixos que têm valor padrão (os personalizados têm todos). */
export const FIXOS_COM_PADRAO = new Set(["prioridade", "etiquetas"]);

/** Tem valor? Vazio = null, texto em branco ou lista vazia. */
export function temValor(v: unknown): boolean {
  if (v == null) return false;
  if (typeof v === "string") return v.trim() !== "";
  if (Array.isArray(v)) return v.length > 0;
  return true;
}

/** A Região não se esconde nem deixa de ser obrigatória. */
export const TRAVADOS = new Set(["regiao"]);

/** O padrão de sempre (como era antes da v405): os campos personalizados entram no fim. */
export const LAYOUT_PADRAO: ItemLayout[] = [
  { k: "responsavel" }, { k: "prioridade" }, { k: "regiao" }, { k: "produtos" }, { k: "empresa" }, { k: "etiquetas" },
  { k: DIVISORIA },
  { k: "inicio" }, { k: "termino" }, { k: "recorrencia" },
  { k: DIVISORIA },
  { k: "estimativa" },
  { k: DIVISORIA },
  { k: "seguidores" }, { k: "checklist" }, { k: "pontos" },
];

export const chaveCampo = (id: string) => `campo:${id}`;
export const idDoCampo = (k: string) => (k.startsWith("campo:") ? k.slice(6) : null);

/** Nome que a tela mostra para a chave. */
export function rotuloDaChave(k: string, campos: readonly { id: string; nome: string }[]): string {
  if (k === DIVISORIA) return "Divisória";
  const id = idDoCampo(k);
  if (id) return campos.find((c) => c.id === id)?.nome ?? "Campo excluído";
  return FIXOS.find((f) => f.chave === k)?.rotulo ?? k;
}

/**
 * O layout que vale para a lista: o gravado (ou o padrão), sem chaves que não existem mais (campo excluído), sem
 * repetidas, com os fixos e os campos que faltarem acrescentados no fim, e com a Região travada.
 */
export function resolverLayout(salvo: unknown, campos: readonly { id: string }[]): ItemLayout[] {
  const base = Array.isArray(salvo) && salvo.length ? (salvo as ItemLayout[]) : LAYOUT_PADRAO;
  const ids = new Set(campos.map((c) => c.id));
  const vistos = new Set<string>();
  const out: ItemLayout[] = [];
  for (const it of base) {
    if (!it || typeof it.k !== "string") continue;
    if (it.k === DIVISORIA) { out.push({ k: DIVISORIA }); continue; }
    const id = idDoCampo(it.k);
    if (id ? !ids.has(id) : !CHAVES_FIXAS.has(it.k)) continue;
    if (vistos.has(it.k)) continue;
    vistos.add(it.k);
    const d = (id || FIXOS_COM_PADRAO.has(it.k)) && temValor(it.d) ? { d: it.d } : {};
    out.push(TRAVADOS.has(it.k) ? { k: it.k, o: true } : { k: it.k, ...(it.v === false ? { v: false } : {}), ...(it.o ? { o: true } : {}), ...d });
  }
  for (const f of FIXOS) if (!vistos.has(f.chave)) out.push(TRAVADOS.has(f.chave) ? { k: f.chave, o: true } : { k: f.chave });
  for (const c of campos) if (!vistos.has(chaveCampo(c.id))) out.push({ k: chaveCampo(c.id) });
  return out;
}

/** Tira divisórias no começo, no fim e repetidas (depois de esconder linhas, sobrariam traços soltos). */
export function limparDivisorias<T extends { k: string }>(itens: readonly T[]): T[] {
  const out: T[] = [];
  for (const it of itens) {
    if (it.k === DIVISORIA && (out.length === 0 || out[out.length - 1].k === DIVISORIA)) continue;
    out.push(it);
  }
  while (out.length && out[out.length - 1].k === DIVISORIA) out.pop();
  return out;
}

/** Põe `k` logo depois de `depoisDe` (ou no fim, se `depoisDe` não existe/é null). Tira `k` de onde estava. */
export function inserirDepois(layout: readonly ItemLayout[], item: ItemLayout, depoisDe: string | null): ItemLayout[] {
  const sem = layout.filter((x) => x.k === DIVISORIA || x.k !== item.k);
  const i = depoisDe ? sem.findIndex((x) => x.k === depoisDe) : -1;
  if (i < 0) return [...sem, item];
  return [...sem.slice(0, i + 1), item, ...sem.slice(i + 1)];
}

/** Move o item da posição `i` para `j`. */
export function mover<T>(lista: readonly T[], i: number, j: number): T[] {
  if (i === j || i < 0 || j < 0 || i >= lista.length || j >= lista.length) return [...lista];
  const out = [...lista];
  const [x] = out.splice(i, 1);
  out.splice(j, 0, x);
  return out;
}

/**
 * 0.3.392: arrastar um item da coluna (índices do layout inteiro, com os escondidos). `depois` = soltou na metade
 * de baixo do alvo (entra depois dele); senão entra antes.
 */
export function moverPara<T>(lista: readonly T[], de: number, alvo: number, depois: boolean): T[] {
  if (de < 0 || alvo < 0 || de >= lista.length || alvo >= lista.length || de === alvo) return [...lista];
  const out = [...lista];
  const [x] = out.splice(de, 1);
  let j = alvo > de ? alvo - 1 : alvo;
  if (depois) j += 1;
  out.splice(j, 0, x);
  return out;
}

/**
 * O que gravar: igual ao que já viria de cima (o herdado da Pasta/Espaço, ou o padrão de sempre) vira null, para
 * continuar seguindo o de cima (v407: assim, mudar o Espaço depois ainda chega nesta lista).
 */
export function paraGravar(
  layout: readonly ItemLayout[],
  campos: readonly { id: string }[],
  herdado: unknown = null,
): ItemLayout[] | null {
  const igual = JSON.stringify(layout) === JSON.stringify(resolverLayout(herdado, campos));
  return igual ? null : layout.map((x) => ({ ...x }));
}

/** v407 (0.3.390): de onde vem a tarefa padrão de uma lista ou pasta. */
export type OrigemLayout = "lista" | "pasta" | "espaco" | "padrao";

/** Um nível da herança: o layout gravado nele (null = não tem o seu) e o nome para a tela. */
export interface NivelLayout {
  tipo: "lista" | "pasta" | "espaco";
  layout: unknown;
  nome?: string | null;
}

const temLayout = (l: unknown) => Array.isArray(l) && l.length > 0;

/**
 * v407: herança Espaço › Pasta › Lista. Vale o layout do nível mais próximo que tem o seu (o inteiro, não mistura).
 * `niveis` vai do mais próximo ao mais distante (ex.: [lista, pasta, espaço]). `herdado` é o que valeria sem o
 * primeiro nível (o que "Voltar ao padrão" devolve) e `origemHerdada` de onde ele vem.
 */
export function herancaLayout(niveis: readonly NivelLayout[]): {
  efetivo: ItemLayout[] | null;
  origem: OrigemLayout;
  proprio: ItemLayout[] | null;
  herdado: ItemLayout[] | null;
  origemHerdada: OrigemLayout;
  nomeHerdado: string | null;
} {
  const [primeiro, ...resto] = niveis;
  const proprio = primeiro && temLayout(primeiro.layout) ? (primeiro.layout as ItemLayout[]) : null;
  const acima = resto.find((n) => temLayout(n.layout)) ?? null;
  const herdado = acima ? (acima.layout as ItemLayout[]) : null;
  return {
    efetivo: proprio ?? herdado,
    origem: proprio ? primeiro.tipo : acima ? acima.tipo : "padrao",
    proprio,
    herdado,
    origemHerdada: acima ? acima.tipo : "padrao",
    nomeHerdado: acima?.nome ?? null,
  };
}

/**
 * v408 (0.3.391): os valores padrão da Nova tarefa (só dos campos que aparecem). `campos` = valores dos campos
 * personalizados pela id.
 */
export function valoresPadrao(layout: readonly ItemLayout[]): {
  prioridade: string | null;
  etiquetas: string[];
  campos: Record<string, unknown>;
} {
  const r = { prioridade: null as string | null, etiquetas: [] as string[], campos: {} as Record<string, unknown> };
  for (const it of layout) {
    if (it.v === false || !temValor(it.d)) continue;
    const id = idDoCampo(it.k);
    if (id) r.campos[id] = it.d;
    else if (it.k === "prioridade" && typeof it.d === "string") r.prioridade = it.d;
    else if (it.k === "etiquetas" && Array.isArray(it.d)) r.etiquetas = (it.d as unknown[]).map(String).filter((t) => t.trim());
  }
  return r;
}

/**
 * Preenche com os padrões só o que está vazio (não apaga o que a pessoa já escreveu). Etiquetas: soma, sem repetir.
 */
export function preencherVazios(
  valores: Record<string, unknown>,
  padroes: Record<string, unknown>,
): Record<string, unknown> {
  const out = { ...valores };
  for (const [k, v] of Object.entries(padroes)) if (!temValor(out[k])) out[k] = v;
  return out;
}

/**
 * Os nomes dos campos obrigatórios que estão vazios. `vazio(k)` diz se a linha `k` está sem valor; `existe(k)` se a
 * linha aparece nesta janela (a de subtarefa não tem Região, Produtos, Empresa nem Recorrência).
 */
export function obrigatoriosVazios(
  layout: readonly ItemLayout[],
  campos: readonly { id: string; nome: string }[],
  vazio: (k: string) => boolean,
  existe: (k: string) => boolean = () => true,
): string[] {
  return layout
    .filter((x) => x.k !== DIVISORIA && x.o && x.v !== false && existe(x.k) && vazio(x.k))
    .map((x) => rotuloDaChave(x.k, campos));
}
