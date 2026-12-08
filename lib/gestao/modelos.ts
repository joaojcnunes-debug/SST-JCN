/**
 * Modelos de tarefa (item 13 da comparação, v354 — como os templates do Notion): escolher um modelo na Nova tarefa
 * preenche o que estiver vazio e SOMA listas, sem apagar o que a pessoa já escreveu. Funções puras — testadas offline.
 */
import { somarDias } from "./datas-rapidas";

export interface ModeloAplicavel {
  titulo: string;
  descricao?: string | null;
  checklist?: string[];
  itens?: { texto: string }[];
  prioridade?: string | null;
  etiquetas?: string[];
  prazo_dias?: number | null;
  prazo_uteis?: boolean;
  /** v408 (0.3.391): valores dos campos personalizados (pela id) que o modelo preenche. */
  campos?: Record<string, unknown> | null;
  /** v409 (0.3.393): os campos fixos da coluna da direita que o modelo preenche. */
  valores?: ValoresModelo | null;
}

/** v409 (0.3.393): responsáveis e seguidores (e-mails), empresa, estimativa (minutos) e pontos. */
export interface ValoresModelo {
  responsaveis?: string[];
  seguidores?: string[];
  id_empresa?: string | null;
  estimativa_min?: number | null;
  pontos?: number | null;
}

/** Tira do objeto o que está vazio (lista vazia, null, 0 minutos) — o que vai para o banco. */
export function limparValoresModelo(v: ValoresModelo): ValoresModelo {
  const out: ValoresModelo = {};
  const emails = (l?: string[]) => [...new Set((l ?? []).map((e) => e.trim().toLowerCase()).filter(Boolean))];
  const r = emails(v.responsaveis);
  const s = emails(v.seguidores).filter((e) => !r.includes(e));
  if (r.length) out.responsaveis = r;
  if (s.length) out.seguidores = s;
  if (v.id_empresa) out.id_empresa = v.id_empresa;
  if (v.estimativa_min != null && v.estimativa_min > 0) out.estimativa_min = Math.round(v.estimativa_min);
  if (v.pontos != null && Number.isFinite(v.pontos)) out.pontos = v.pontos;
  return out;
}

export interface EstadoNovaTarefa<P extends string = string> {
  titulo: string;
  descricao: string;
  prioridade: P;
  prazo: string;
  etiquetas: string[];
  checklist: string[];
  subtarefas: { texto: string; feito: boolean; responsavel_email: string | null }[];
  /** v408: valores dos campos personalizados (o modelo só preenche os vazios). */
  campos?: Record<string, unknown>;
  /** v409: o modelo só preenche os vazios. */
  responsaveis?: string[];
  seguidores?: string[];
  idEmpresa?: string | null;
  estimativaMin?: number | null;
  pontos?: string;
}

const vazio = (v: unknown) => v == null || (typeof v === "string" && !v.trim()) || (Array.isArray(v) && v.length === 0);

/** Soma n dias úteis (segunda a sexta; feriado não entra) a uma data 'YYYY-MM-DD'. 0 = a própria data. */
export function somarDiasUteis(iso: string, n: number): string {
  let d = iso;
  let falta = Math.max(0, Math.floor(n));
  while (falta > 0) {
    d = somarDias(d, 1);
    const dia = new Date(`${d}T12:00:00`).getDay();
    if (dia !== 0 && dia !== 6) falta -= 1;
  }
  return d;
}

const mesmo = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export function aplicarModelo<P extends string>(e: EstadoNovaTarefa<P>, m: ModeloAplicavel, hoje: string): EstadoNovaTarefa<P> {
  const desc = (m.descricao ?? "").trim();
  const descricao = !desc ? e.descricao : !e.descricao.trim() ? desc : e.descricao.includes(desc) ? e.descricao : `${e.descricao.trimEnd()}\n\n${desc}`;
  const checklist = [...e.checklist];
  for (const t of m.checklist ?? []) if (t.trim() && !checklist.some((x) => mesmo(x, t))) checklist.push(t.trim());
  const subtarefas = [...e.subtarefas];
  for (const it of m.itens ?? []) {
    if (it.texto?.trim() && !subtarefas.some((s) => mesmo(s.texto, it.texto))) subtarefas.push({ texto: it.texto.trim(), feito: false, responsavel_email: null });
  }
  const etiquetas = [...e.etiquetas];
  for (const t of m.etiquetas ?? []) if (t.trim() && !etiquetas.some((x) => mesmo(x, t))) etiquetas.push(t.trim());
  const campos = { ...(e.campos ?? {}) };
  for (const [k, v] of Object.entries(m.campos ?? {})) if (vazio(campos[k]) && !vazio(v)) campos[k] = v;
  const prazo = m.prazo_dias == null ? e.prazo : m.prazo_uteis ? somarDiasUteis(hoje, m.prazo_dias) : somarDias(hoje, m.prazo_dias);
  // v409: responsáveis/seguidores/empresa/estimativa/pontos — só se a tarefa ainda não tem.
  const v = limparValoresModelo(m.valores ?? {});
  const responsaveis = e.responsaveis?.length ? e.responsaveis : v.responsaveis ?? e.responsaveis ?? [];
  const seguidores = e.seguidores?.length ? e.seguidores : (v.seguidores ?? e.seguidores ?? []).filter((x) => !responsaveis.includes(x));
  return {
    titulo: e.titulo.trim() ? e.titulo : m.titulo,
    descricao,
    prioridade: (m.prioridade as P | null | undefined) ?? e.prioridade,
    prazo,
    etiquetas,
    checklist,
    subtarefas,
    campos,
    responsaveis,
    seguidores,
    idEmpresa: e.idEmpresa || v.id_empresa || e.idEmpresa || null,
    estimativaMin: e.estimativaMin != null && e.estimativaMin > 0 ? e.estimativaMin : v.estimativa_min ?? e.estimativaMin ?? null,
    pontos: e.pontos?.trim() ? e.pontos : v.pontos != null ? String(v.pontos) : e.pontos ?? "",
  };
}

/** "3 itens no checklist · 2 subtarefas · prazo em 5 dias úteis" — o resumo do modelo na lista. */
export function resumoModelo(m: ModeloAplicavel): string {
  const p: string[] = [];
  const nc = (m.checklist ?? []).filter((t) => t.trim()).length;
  const ns = (m.itens ?? []).filter((t) => t.texto?.trim()).length;
  if ((m.descricao ?? "").trim()) p.push("descrição");
  if (nc) p.push(`${nc} ${nc === 1 ? "item" : "itens"} no checklist`);
  const nf = Object.values(m.campos ?? {}).filter((v) => !vazio(v)).length;
  if (nf) p.push(`${nf} ${nf === 1 ? "campo" : "campos"}`);
  if (ns) p.push(`${ns} ${ns === 1 ? "subtarefa" : "subtarefas"}`);
  const vm = limparValoresModelo(m.valores ?? {});
  const nr = vm.responsaveis?.length ?? 0;
  if (nr) p.push(`${nr} ${nr === 1 ? "responsável" : "responsáveis"}`);
  if (vm.id_empresa) p.push("empresa");
  if (m.prazo_dias != null) p.push(m.prazo_dias === 0 ? "prazo hoje" : `prazo em ${m.prazo_dias} ${m.prazo_uteis ? (m.prazo_dias === 1 ? "dia útil" : "dias úteis") : m.prazo_dias === 1 ? "dia" : "dias"}`);
  return p.join(" · ") || "vazio";
}
