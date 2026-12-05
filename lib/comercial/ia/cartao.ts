/**
 * Comercial › Oportunidades › assistente IA (0.3.374, Fase 5 da precificação, etapa 2): os fatos do cartão para o "Resumo
 * para o cliente" e as perguntas que faltam para precificar.
 *
 * Módulo puro (testado). A tela manda o cartão em texto (`dadosDoCartao`, o mesmo do PDF do cartão) e a rota confere com
 * `validarCartao`. Daqui só sai o que serve ao cliente: os serviços indicados com o porquê, as intervenções por tema e o
 * cronograma. Ficam de fora o que é interno: situação e venda, quem fez ou liberou, CNPJ, contatos e as notas da equipe.
 *
 * As perguntas que faltam são decididas AQUI, pelo código (não pela IA): a IA só redige a mensagem com as perguntas que a
 * vendedora deixou marcadas.
 */

import type { CartaoExportado } from "@/lib/comercial/exportar-cartao";
import { NOME_PRODUTO } from "@/lib/comercial/oportunidades";

const ehNota = (d: string) => /antes da indicação|não conta como|^Há \d/.test(d);

const limpar = (s: string | null | undefined, max = 300) =>
  (s ?? "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F<>]/g, "").replace(/\s+/g, " ").trim().slice(0, max);

const FORA = new Set(["Empresa toda", "Setor não informado"]);

/** Os serviços ainda a vender (o que já foi vendido ou feito não entra no resumo para o cliente). */
const aVender = (c: CartaoExportado) => c.servicos.filter((s) => /aberta|revis/i.test(s.situacao));

/** As intervenções por tema (nome da intervenção), com os riscos e setores de cada uma. */
export function temasDoCartao(c: CartaoExportado): { tema: string; riscos: string[]; setores: string[]; modalidade: string }[] {
  const mapa = new Map<string, { tema: string; riscos: Set<string>; setores: Set<string>; modalidade: string }>();
  for (const i of c.intervencoes) {
    if (/vendida/i.test(i.situacao)) continue;
    const k = limpar(i.intervencao, 160);
    if (!k) continue;
    const t = mapa.get(k) ?? { tema: k, riscos: new Set<string>(), setores: new Set<string>(), modalidade: limpar(i.modalidade, 60) };
    if (i.risco) t.riscos.add(limpar(i.risco, 120));
    if (i.setor && !FORA.has(i.setor)) t.setores.add(limpar(i.setor, 80));
    mapa.set(k, t);
  }
  return [...mapa.values()].map((t) => ({ tema: t.tema, riscos: [...t.riscos], setores: [...t.setores], modalidade: t.modalidade === "—" ? "" : t.modalidade }));
}

export const temPsicossocial = (c: CartaoExportado) =>
  c.intervencoes.length > 0 || aVender(c).some((s) => s.servico === NOME_PRODUTO["DRPS/Questionário"] || s.servico === NOME_PRODUTO["Intervenção psicossocial"]);

/** Os fatos do cartão que a IA pode usar no resumo para o cliente. */
export function fatosDoCartao(c: CartaoExportado): string {
  const l: string[] = [];
  l.push(`Cliente: ${limpar(c.nome)}`);
  if (c.tipo === "grupo" && c.empresasGrupo.length) l.push(`Grupo de ${c.empresasGrupo.length} empresas: ${c.empresasGrupo.map((e) => limpar(e.nome, 100)).join("; ")}`);
  if (c.regiao) l.push(`Região: ${limpar(c.regiao, 80)}`);
  const servicos = aVender(c).filter((s) => s.servico !== NOME_PRODUTO["Intervenção psicossocial"] || c.intervencoes.length === 0);
  if (servicos.length) {
    l.push("Serviços indicados pela avaliação técnica (com o motivo):");
    for (const s of servicos) {
      const setores = s.setores.filter((x) => !FORA.has(x));
      const motivo = s.justificativa.filter((j) => !ehNota(j)).map((j) => limpar(j, 300)).join("; ");
      l.push(`- ${limpar(s.servico, 120)}${setores.length ? ` (setores: ${setores.map((x) => limpar(x, 80)).join(", ")})` : ""}${motivo ? `: ${motivo}` : ""}`);
    }
  }
  const temas = temasDoCartao(c);
  if (temas.length) {
    l.push("Intervenções psicossociais indicadas (por tema):");
    for (const t of temas) {
      l.push(`- ${t.tema}${t.riscos.length ? ` · riscos: ${t.riscos.join(", ")}` : ""}${t.setores.length ? ` · setores: ${t.setores.join(", ")}` : ""}${t.modalidade ? ` · ${t.modalidade}` : ""}`);
    }
  }
  if (c.plano) {
    l.push(`Plano de intervenções: ${limpar(c.plano.resumo, 300)}`);
    const meses = c.plano.cronograma.filter((m) => m.intervencoes && m.intervencoes !== "—");
    if (meses.length) l.push(`Cronograma: ${meses.map((m) => `${limpar(m.mes, 30)}: ${limpar(m.intervencoes, 200)}`).join(" | ")}`);
    if (c.plano.continuos.length) l.push(`Ações contínuas: ${c.plano.continuos.map((x) => limpar(x, 120)).join(", ")}`);
  }
  if (c.parecer) l.push(`Parecer técnico da equipe: ${limpar(c.parecer, 1500)}`);
  return l.join("\n");
}

// ── Perguntas que faltam para precificar ──────────────────────────────────────────────────────────────────────────────

export interface PerguntaFaltante {
  id: string;
  /** A pergunta como vai para o cliente. */
  pergunta: string;
  /** Por que o Comercial precisa (só na tela). */
  motivo: string;
}

const temServico = (c: CartaoExportado, nome: string) => aVender(c).some((s) => s.servico === nome);

/**
 * O que falta para precificar o cartão (os dados do cliente da precificação: trabalhadores, setores, unidades e distância,
 * complexidade) e os dados de cada serviço indicado. A Oportunidade só conhece os expostos dos setores avaliados; o resto o
 * orçamento supõe (1 unidade, 30 km, complexidade média) — por isso essas perguntas vêm sempre.
 */
export function perguntasQueFaltam(c: CartaoExportado): PerguntaFaltante[] {
  const p: PerguntaFaltante[] = [];
  const add = (id: string, pergunta: string, motivo: string) => p.push({ id, pergunta, motivo });
  add("trabalhadores", c.tipo === "grupo" ? "Quantos trabalhadores cada empresa do grupo tem hoje?" : "Quantos trabalhadores a empresa tem hoje, no total?",
    "Trabalhadores: a Oportunidade só tem os expostos dos setores avaliados.");
  add("unidades", "Em quantos endereços (unidades, filiais ou obras) as atividades acontecem, e em quais cidades?",
    "Unidades e distância: o orçamento supõe 1 unidade a 30 km.");
  add("complexidade", "Há atividades de maior risco, como trabalho em altura, espaço confinado, eletricidade, máquinas pesadas ou produtos químicos?",
    "Complexidade: o orçamento supõe complexidade média.");
  const semSetor = aVender(c).filter((s) => s.setores.includes("Setor não informado")).map((s) => s.servico);
  if (semSetor.length) add("setor_nao_informado", `Em quais setores acontecem os itens de: ${semSetor.join(", ")}?`, "Há itens sem setor no cadastro.");
  if (temServico(c, NOME_PRODUTO.AET)) add("aet_setores", "Quantos trabalhadores há em cada setor?", "AET: conferir os expostos de cada setor.");
  if (temServico(c, NOME_PRODUTO["Treinamentos NR"])) add("treinamentos", "Quantas pessoas participariam de cada treinamento, e preferem turma presencial ou online?", "Treinamentos: número de participantes e formato.");
  if (temServico(c, NOME_PRODUTO["Apreciação NR-12"])) add("maquinas", "Quantas máquinas e equipamentos existem nos setores, e quais são os principais?", "Apreciação NR-12: o preço depende do número de máquinas.");
  if (temServico(c, NOME_PRODUTO["Medição quantitativa"])) add("medicao", "Em quantos turnos os setores trabalham, e qual o horário de cada turno?", "Medição: programar as medições por turno.");
  if (temServico(c, NOME_PRODUTO["Análise de Químicos"])) add("quimicos", "Vocês têm as Fichas de Dados de Segurança (FDS) dos produtos químicos usados?", "Análise de Químicos: as FDS são a base da análise.");
  if (temServico(c, NOME_PRODUTO["DRPS/Questionário"])) add("questionario", "Todos conseguem responder o questionário pelo celular ou computador, ou parte precisa responder em papel?",
    "DRPS / Questionário: aplicação online ou em papel muda o trabalho da equipe.");
  if (c.intervencoes.some((i) => !/vendida/i.test(i.situacao)) || temServico(c, NOME_PRODUTO["Intervenção psicossocial"]))
    add("psicossocial", "Quantos trabalhadores participariam dos encontros, em quantas turmas, e qual formato preferem (presencial, online ou misto)?",
      "Intervenções psicossociais: turmas e formato entram no preço do encontro.");
  return p;
}

/** As perguntas marcadas, na ordem do código (ids que não existem são ignorados: a tela não manda texto). */
export function perguntasEscolhidas(c: CartaoExportado, ids: readonly string[] | null | undefined): PerguntaFaltante[] {
  const todas = perguntasQueFaltam(c);
  if (!ids) return todas;
  const set = new Set(ids);
  return todas.filter((x) => set.has(x.id));
}

export function fatosDasPerguntas(c: CartaoExportado, perguntas: readonly PerguntaFaltante[]): string {
  const servicos = aVender(c).map((s) => limpar(s.servico, 120));
  return [
    `Cliente: ${limpar(c.nome)}`,
    servicos.length ? `Serviços que estamos orçando: ${servicos.join(", ")}` : "",
    "Perguntas (use exatamente estas, sem acrescentar outras):",
    ...perguntas.map((x, i) => `${i + 1}. ${x.pergunta}`),
  ].filter(Boolean).join("\n");
}
