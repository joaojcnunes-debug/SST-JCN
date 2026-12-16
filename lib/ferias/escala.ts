/**
 * Férias e Escala (0.3.399, v412), Etapa 3: escala 5x2 (segunda a sexta) — horário, almoço e gestor.
 * Sem banco e sem tela (testado em escala.test.ts): leitura da aba "Escala 5x2" da planilha, horários e contagens.
 *
 * Horas sempre como texto "HH:MM" (como o Postgres devolve `time`, cortado em 5 caracteres).
 */

import { chaveNome } from "./importar-planilha";

export interface Escala {
  id_escala: string;
  id_colaborador: string;
  vale_desde: string;
  tipo: "5x2";
  entrada: string;
  saida: string;
  almoco: string | null;
  almoco_livre: boolean;
  combinado: boolean;
  observacao: string | null;
}

/** Almoço de 1 hora (o padrão da planilha: 07h às 16h24 = 8h24 de trabalho). */
export const MINUTOS_ALMOCO = 60;

function dois(n: number) {
  return String(n).padStart(2, "0");
}

function deMinutos(m: number): string {
  return `${dois(Math.floor(m / 60))}:${dois(m % 60)}`;
}

export function minutos(hora: string): number {
  const [h, m] = hora.slice(0, 5).split(":").map(Number);
  return h * 60 + (m || 0);
}

/** "07:36" → "07h36"; "17:00" → "17h". */
export function horaBr(hora: string | null | undefined): string {
  if (!hora) return "—";
  const [h, m] = hora.slice(0, 5).split(":");
  return m === "00" ? `${h}h` : `${h}h${m}`;
}

/** "07h às 16h24". */
export function horarioBr(entrada: string, saida: string): string {
  return `${horaBr(entrada)} às ${horaBr(saida)}`;
}

/** Horas de trabalho por dia, sem o almoço: "8h24". */
export function cargaDiaria(entrada: string, saida: string): string {
  const m = Math.max(0, minutos(saida) - minutos(entrada) - MINUTOS_ALMOCO);
  return horaBr(deMinutos(m)).replace(/^0(\d)/, "$1");
}

/** Converte um texto de hora ("7h", "07h36", "12:30", "12h30") ou a fração do dia do Excel em "HH:MM". */
export function horaDaCelula(v: unknown): string | null {
  if (v === null || v === undefined || v === "") return null;
  if (typeof v === "number") {
    if (!isFinite(v) || v < 0 || v >= 1) return null;
    const m = Math.round(v * 24 * 60);
    return m >= 24 * 60 ? null : deMinutos(m);
  }
  const r = String(v).trim().toLowerCase().match(/^(\d{1,2})\s*(?:h|:)\s*(\d{2})?\s*(?:h|min)?$/);
  if (!r) return null;
  const h = Number(r[1]);
  const m = Number(r[2] ?? 0);
  if (h > 23 || m > 59) return null;
  return `${dois(h)}:${dois(m)}`;
}

/** "07h36 - 17h" → { entrada: "07:36", saida: "17:00" }. */
export function lerHorario(v: unknown): { entrada: string; saida: string } | null {
  const partes = String(v ?? "").split(/\s*(?:-|–|às|as|a)\s*/i).filter(Boolean);
  if (partes.length !== 2) return null;
  const entrada = horaDaCelula(partes[0]);
  const saida = horaDaCelula(partes[1]);
  if (!entrada || !saida || minutos(saida) <= minutos(entrada)) return null;
  return { entrada, saida };
}

/** A escala que vale hoje: a de maior "vale a partir de" até hoje; se só houver futuras, a mais próxima. */
export function escalaVigente(escalas: Escala[], hoje: string): Escala | null {
  if (escalas.length === 0) return null;
  const ord = [...escalas].sort((a, b) => b.vale_desde.localeCompare(a.vale_desde));
  return ord.find((e) => e.vale_desde <= hoje) ?? ord[ord.length - 1];
}

/** Quantas pessoas em cada valor (ordenado), para os quadros do topo da tela. */
export function contar<T>(itens: T[], chave: (x: T) => string): { valor: string; qtd: number }[] {
  const m = new Map<string, number>();
  for (const x of itens) m.set(chave(x), (m.get(chave(x)) ?? 0) + 1);
  return [...m.entries()].map(([valor, qtd]) => ({ valor, qtd })).sort((a, b) => a.valor.localeCompare(b.valor));
}

// ─── Leitura da aba "Escala 5x2" ─────────────────────────────────────────────

export interface EscalaImport {
  nome: string;
  /** Como está na planilha (geralmente só o primeiro nome). */
  gestorTexto: string | null;
  entrada: string;
  saida: string;
  almoco: string | null;
  almoco_livre: boolean;
  combinado: boolean;
  problemas: string[];
}

export interface LeituraEscala {
  pessoas: EscalaImport[];
  /** Ignoradas (horário que não deu para ler). */
  ignoradas: string[];
  /** "Vale a partir de" achado no nome da aba ("A partir de 1612" → 16/12), em "AAAA-MM-DD". */
  valeDesde: string | null;
  erro?: string;
}

const semAcento = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "");
const chaveCab = (v: unknown) => semAcento(String(v ?? "")).toUpperCase().replace(/\s+/g, " ").trim();
const texto = (v: unknown) => String(v ?? "").replace(/\s+/g, " ").trim();

/** "Escala 5x2 - A partir de 1612" → "2026-12-16" (ano de `hoje`). Aceita 1612, 16/12, 16-12 e 16/12/2026. */
export function valeDesdeDoNomeDaAba(nome: string, hoje: string): string | null {
  const r = semAcento(nome).toLowerCase().match(/partir de\s*(\d{1,2})\s*[/.-]?\s*(\d{2})(?:\s*[/.-]\s*(\d{2,4}))?/);
  if (!r) return null;
  const d = Number(r[1]);
  const m = Number(r[2]);
  let a = r[3] ? Number(r[3]) : Number(hoje.slice(0, 4));
  if (a < 100) a += 2000;
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  return `${a}-${dois(m)}-${dois(d)}`;
}

export function lerPlanilhaEscala(linhas: unknown[][], nomeAba = "", hoje = ""): LeituraEscala {
  const iCab = linhas.findIndex((l) => Array.isArray(l) && l.some((c) => chaveCab(c) === "COLABORADOR") && l.some((c) => chaveCab(c).startsWith("ESCALA")));
  if (iCab < 0) return { pessoas: [], ignoradas: [], valeDesde: null, erro: "Não achei as colunas COLABORADOR e ESCALA na aba de escala." };
  const cab = linhas[iCab].map(chaveCab);
  const col = (...nomes: string[]) => cab.findIndex((c) => nomes.some((n) => c.startsWith(n)));
  const c = { gestor: col("GESTOR"), nome: col("COLABORADOR"), escala: col("ESCALA", "HORARIO"), almoco: col("ALMOCO") };
  // A coluna do "ok" (combinado com o colaborador) não tem título: é a logo depois do almoço, ou uma chamada OK/COMBINADO.
  let cOk = col("OK", "COMBINADO", "CONFIRMADO");
  if (cOk < 0 && c.almoco >= 0) cOk = c.almoco + 1;
  const pega = (l: unknown[], i: number) => (i >= 0 ? l[i] : undefined);

  const porNome = new Map<string, EscalaImport>();
  const ignoradas: string[] = [];
  for (const l of linhas.slice(iCab + 1)) {
    if (!Array.isArray(l)) continue;
    const nome = texto(pega(l, c.nome));
    if (!nome) continue;
    const gestorTexto = texto(pega(l, c.gestor)) || null;
    const h = lerHorario(pega(l, c.escala));
    if (!h) {
      // Linhas de resumo no pé da aba ("Saída de Almoço", sem gestor) não são pessoas.
      if (gestorTexto) ignoradas.push(`${nome}: horário "${texto(pega(l, c.escala))}" não reconhecido.`);
      continue;
    }
    const brutoAlmoco = pega(l, c.almoco);
    const almoco = horaDaCelula(brutoAlmoco);
    const livre = !almoco && /sem\s+hor/i.test(semAcento(texto(brutoAlmoco)));
    const problemas: string[] = [];
    if (!almoco && !livre) problemas.push(texto(brutoAlmoco) ? `Almoço "${texto(brutoAlmoco)}" não reconhecido: ficou sem horário fixo.` : "Sem horário de almoço: ficou sem horário fixo.");
    if (almoco && (minutos(almoco) <= minutos(h.entrada) || minutos(almoco) >= minutos(h.saida))) {
      problemas.push("Almoço fora do horário de trabalho: ficou sem horário fixo.");
    }
    const almocoOk = almoco && problemas.length === 0 ? almoco : null;
    const ok = /^(ok|sim|s|x|combinado|confirmado)$/i.test(texto(pega(l, cOk)));
    porNome.set(chaveNome(nome), {
      nome, gestorTexto, entrada: h.entrada, saida: h.saida, almoco: almocoOk, almoco_livre: !almocoOk, combinado: ok, problemas,
    });
  }
  const pessoas = [...porNome.values()].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  return { pessoas, ignoradas, valeDesde: hoje ? valeDesdeDoNomeDaAba(nomeAba, hoje) : null };
}

/**
 * Nome completo do gestor a partir do que está na planilha (geralmente o primeiro nome).
 * Só devolve quando há exatamente um candidato; senão o RH escolhe na prévia.
 */
export function sugerirGestor(gestorTexto: string | null, nomes: string[]): string | null {
  if (!gestorTexto) return null;
  const k = chaveNome(gestorTexto);
  const unicos = [...new Map(nomes.map((n) => [chaveNome(n), n])).values()];
  const exato = unicos.filter((n) => chaveNome(n) === k);
  if (exato.length === 1) return exato[0];
  const comeco = unicos.filter((n) => chaveNome(n) === k || chaveNome(n).startsWith(`${k} `));
  return comeco.length === 1 ? comeco[0] : null;
}
