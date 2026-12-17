/**
 * Comercial › Oportunidades (0.3.344, pedido do usuário): o cartão aberto (de uma empresa ou do grupo) exporta em Excel e PDF.
 *
 * O arquivo é a tela: os serviços, as intervenções psicossociais com o método, o plano de intervenções, a liberação e o
 * parecer da equipe, como o vendedor vê no cartão. `dadosDoCartao` monta tudo em texto (puro, testado em
 * exportar-cartao.test.ts); a planilha (`planilhaDoCartao`, exceljs, no navegador) e o PDF (rota /api/pdf/oportunidade,
 * template OportunidadeTemplate) só desenham esses dados.
 */

import type ExcelJS from "exceljs";
import { CAMPOS_METODO, rotuloMes, type MetodoTexto } from "@/lib/comercial/plano";
import { A_VENDER, NOME_PRODUTO, type EmpresaComercial, type LinhaIntervencaoOferta, type Oportunidade, type SituacaoOportunidade, type VendaFeita } from "@/lib/comercial/oportunidades";

export const ROTULO_SITUACAO: Record<SituacaoOportunidade, string> = {
  aberta: "Oportunidade aberta",
  revisao: "Revisão recomendada",
  andamento: "Em andamento",
  realizada: "Realizada",
  vendida: "Vendida",
};

/**
 * 0.3.368 (pedido do usuário): as intervenções organizadas por setor (setor › risco) ou por risco (risco › setor).
 * 0.3.406: ou por tema (a intervenção › setor), o mesmo "Por tema" do orçamento.
 */
export type OrganizarPor = "setor" | "risco" | "tema";

/** 0.3.406: o nome do grupo e do "outro lado" em cada organização (Setor › Risco, Risco › Setor, Tema › Setor). */
export const ROTULO_ORGANIZAR: Record<OrganizarPor, { grupo: string; lado: string; aba: string }> = {
  setor: { grupo: "Setor", lado: "Risco", aba: "Por setor" },
  risco: { grupo: "Risco", lado: "Setor", aba: "Por risco" },
  tema: { grupo: "Tema", lado: "Setor", aba: "Por tema" },
};

/** 0.3.406: a chave de ordenação de uma linha: [grupo, outro lado, desempate]. */
export function chavesDaLinha(l: { setor: string; risco: string; intervencao: string }, por: OrganizarPor): [string, string, string] {
  if (por === "tema") return [l.intervencao, l.setor, l.risco];
  if (por === "risco") return [l.risco, l.setor, l.intervencao];
  return [l.setor, l.risco, l.intervencao];
}

export interface ServicoExportado {
  servico: string;
  setores: string[];
  origens: string[];
  justificativa: string[];
  situacao: string;
  venda: string;
}

export interface IntervencaoExportada {
  setor: string;
  risco: string;
  intervencao: string;
  modalidade: string;
  responsavel: string;
  /** Só no cartão do grupo: "Todas as empresas do grupo" ou "N de M empresas". */
  empresas: string;
  situacao: string;
  venda: string;
  metodo: Record<keyof MetodoTexto, string>;
}

export interface PlanoExportado {
  resumo: string;
  linhas: { intervencao: string; risco: string; metodo: string; mes: string }[];
  continuos: string[];
  cronograma: { mes: string; intervencoes: string }[];
}

export interface CartaoExportado {
  tipo: "empresa" | "grupo";
  /** Como as intervenções vêm organizadas no Excel e no PDF. */
  organizarPor: OrganizarPor;
  nome: string;
  cnpj: string | null;
  unidade: string;
  regiao: string;
  telefone: string | null;
  email: string | null;
  /** Só no cartão do grupo. */
  empresasGrupo: { nome: string; cnpj: string | null }[];
  /** AEP entregue, inspeção concluída e quem fez/liberou. */
  informacoes: string[];
  servicos: ServicoExportado[];
  intervencoes: IntervencaoExportada[];
  plano: PlanoExportado | null;
  liberacao: string | null;
  parecer: string | null;
  /** dd/mm/aaaa hh:mm de quando foi gerado. */
  geradoEm: string;
}

const dataBr = (iso: string | null | undefined) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? "");
  return m ? `${m[3]}/${m[2]}/${m[1]}` : "";
};

const cnpjBr = (c: string | null | undefined) => {
  const d = (c ?? "").replace(/\D/g, "");
  return d.length === 14 ? d.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5") : (c ?? null);
};

const textoVenda = (v: VendaFeita) => `Vendida por ${v.por}${v.em ? ` em ${dataBr(v.em)}` : ""}${v.observacao ? ` (${v.observacao})` : ""}`;

/** Observação sobre a situação (documento antigo, rascunho parado), como na tela. */
const ehNota = (d: string) => /antes da indicação|não conta como|^Há \d/.test(d);

function justificativa(c: EmpresaComercial, o: Oportunidade): string[] {
  if (o.produto === "Intervenção psicossocial" && o.intervencoes?.length) {
    const riscos = new Set(o.intervencoes.map((i) => `${i.setor}|${i.risco}`)).size;
    return [`${o.intervencoes.length} intervenç${o.intervencoes.length !== 1 ? "ões" : "ão"} em ${riscos} risco${riscos !== 1 ? "s" : ""} (detalhe nas intervenções)`];
  }
  const notas = o.detalhes.filter(ehNota);
  if (o.produto === "AET" && o.setores.length > 0) {
    const aprofundar = o.detalhes.filter((d) => d.includes("(Conciliação:")).map((d) => d.replace(/\s*\(Conciliação:.*\)$/, ""));
    return [
      `${o.setores.length} setor${o.setores.length !== 1 ? "es" : ""} indicado${o.setores.length !== 1 ? "s" : ""} · ${c.expostosAet} trabalhador${c.expostosAet !== 1 ? "es" : ""} exposto${c.expostosAet !== 1 ? "s" : ""}`,
      `Setores: ${o.setores.map((s) => (s.expostos ? `${s.nome} (${s.expostos})` : s.nome)).join(" · ")}`,
      ...(aprofundar.length ? [`Aprofundar (Conciliação): ${aprofundar.join(" · ")}`] : []),
      ...notas,
    ];
  }
  return [...o.detalhes.filter((d) => !ehNota(d)), ...notas];
}

function vendaDoServico(o: Oportunidade): string {
  if (!o.venda && o.intervencoes?.length) {
    const n = o.intervencoes.filter((l) => (l.empresas ? (l.vendidaEm?.length ?? 0) >= l.empresas.length : !!l.venda)).length;
    return `${n} de ${o.intervencoes.length} vendida${o.intervencoes.length !== 1 ? "s" : ""}`;
  }
  if (o.venda) return o.empresas && (o.vendidaEm?.length ?? 0) < o.empresas.length ? `Vendida em ${o.vendidaEm?.length ?? 0} de ${o.empresas.length} empresas` : textoVenda(o.venda);
  return A_VENDER.includes(o.situacao) ? "A vender" : "—";
}

function linhaIntervencao(o: Oportunidade, l: LinhaIntervencaoOferta, totalEmpresas: number | null): IntervencaoExportada {
  // Como na tela: no cartão do grupo, a linha só fica vendida quando todas as empresas têm a venda.
  const vendidas = l.vendidaEm?.length ?? 0;
  const vendaLinha = l.empresas ? (vendidas >= l.empresas.length ? l.venda : undefined) : l.venda;
  let venda = "A vender";
  if (vendaLinha) venda = textoVenda(vendaLinha);
  else if (o.venda) venda = "Coberta pela venda do serviço inteiro";
  else if (l.empresas && vendidas > 0) venda = `Já vendida em ${vendidas} de ${l.empresas.length} empresas`;
  const metodo = Object.fromEntries(CAMPOS_METODO.map((x) => [x.campo, l.metodo?.[x.campo]?.trim() || ""])) as Record<keyof MetodoTexto, string>;
  return {
    setor: l.setor,
    risco: l.risco,
    intervencao: l.intervencao,
    modalidade: l.modalidade ?? "—",
    responsavel: l.responsavel ?? "—",
    empresas: l.empresas && totalEmpresas ? (l.empresas.length === totalEmpresas ? "Todas as empresas do grupo" : `${l.empresas.length} de ${totalEmpresas} empresas`) : "",
    situacao: ROTULO_SITUACAO[vendaLinha || o.venda ? "vendida" : "aberta"],
    venda,
    metodo,
  };
}

/** O cartão em texto, pronto para a planilha e o PDF. `unidade`: o nome da unidade da empresa (a tela já tem). */
export function dadosDoCartao(c: EmpresaComercial, unidade: string, agora: Date = new Date(), por: OrganizarPor = "setor"): CartaoExportado {
  const e = c.empresa;
  const totalEmpresas = c.grupo?.empresas.length ?? null;
  const informacoes: string[] = [];
  if (c.temAep) informacoes.push(`AEP entregue ${e.ultimaData ? dataBr(e.ultimaData) : "—"}${e.realizadaPor ? ` · realizada por ${e.realizadaPor}` : ""}`);
  if (c.temAep && c.aepLiberadaEm) informacoes.push(`AEP liberada para o Comercial em ${dataBr(c.aepLiberadaEm)}${c.aepLiberadaPor ? ` por ${c.aepLiberadaPor}` : ""}`);
  if (c.inspecao) {
    informacoes.push(`Inspeção ${c.inspecao.idInspecao} concluída ${dataBr(c.inspecao.concluidaEm)}${c.inspecao.responsavel ? ` · feita por ${c.inspecao.responsavel}` : ""}`.trim());
    if (c.inspecao.liberadoEm) informacoes.push(`Inspeção liberada para o Comercial em ${dataBr(c.inspecao.liberadoEm)}${c.inspecao.liberadoPor ? ` por ${c.inspecao.liberadoPor}` : ""}`);
  }

  const psico = c.oportunidades.filter((o) => o.produto === "Intervenção psicossocial" && o.intervencoes?.length);
  const servicos = c.oportunidades
    .filter((o) => !psico.includes(o))
    .map((o) => ({
      servico: NOME_PRODUTO[o.produto],
      setores: o.setoresIndicados ?? [],
      origens: o.origens.map((og) => (og === "Inspeção" && c.inspecao ? `Inspeção (${c.inspecao.idInspecao})` : og)),
      justificativa: justificativa(c, o),
      situacao: ROTULO_SITUACAO[o.situacao],
      venda: vendaDoServico(o),
    }));
  // As intervenções psicossociais entram também na lista de serviços (uma linha com a contagem), como na tela de cima.
  for (const o of psico)
    servicos.push({
      servico: NOME_PRODUTO[o.produto],
      setores: o.setoresIndicados ?? [],
      origens: [...o.origens],
      justificativa: justificativa(c, o),
      situacao: ROTULO_SITUACAO[o.situacao],
      venda: vendaDoServico(o),
    });

  const intervencoes = psico
    .flatMap((o) => (o.intervencoes ?? []).map((l) => linhaIntervencao(o, l, totalEmpresas)))
    .sort((a, b) => {
      const ka = chavesDaLinha(a, por);
      const kb = chavesDaLinha(b, por);
      return ka[0].localeCompare(kb[0], "pt-BR") || ka[1].localeCompare(kb[1], "pt-BR") || ka[2].localeCompare(kb[2], "pt-BR");
    });

  const p = psico.find((o) => o.plano)?.plano ?? null;
  const plano: PlanoExportado | null = p
    ? {
        resumo:
          `${p.planejamento === "ead_continuo" ? "EAD disponível o período todo, com ações online e presenciais todo mês" : "Um tema por mês"} · ` +
          `${p.meses} ${p.meses === 1 ? "mês" : "meses"}${p.inicio ? ` a partir de ${rotuloMes(p.inicio, 1)}` : ""}` +
          (p.gravado ? "" : " (sugestão padrão: a equipe ainda não ajustou o plano)"),
        linhas: p.linhas.map((l) => ({ intervencao: l.intervencao, risco: l.risco ?? "—", metodo: l.metodo, mes: l.mes })),
        continuos: [...p.continuos],
        cronograma: p.cronograma.map((m) => ({ mes: m.rotulo, intervencoes: m.intervencoes.join(", ") || "—" })),
      }
    : null;

  const regiao = [e.municipio, e.uf].filter(Boolean).join("/");
  const pad = (n: number) => String(n).padStart(2, "0");
  return {
    tipo: c.grupo ? "grupo" : "empresa",
    organizarPor: por,
    nome: e.nome,
    cnpj: c.grupo ? null : cnpjBr(e.cnpj),
    unidade: c.grupo ? "" : unidade,
    regiao: c.grupo ? "" : regiao,
    telefone: c.telefone,
    email: c.email,
    empresasGrupo: (c.grupo?.empresas ?? []).map((x) => ({ nome: x.nome, cnpj: cnpjBr(x.cnpj) })),
    informacoes,
    servicos,
    intervencoes,
    plano,
    liberacao: c.liberadaPeloGrupo ? (c.grupo ? "Conciliação liberada para o grupo" : `Liberada pelo grupo ${c.liberadaPeloGrupo}`) : null,
    parecer: c.parecerEquipe?.trim() || null,
    geradoEm: `${pad(agora.getDate())}/${pad(agora.getMonth() + 1)}/${agora.getFullYear()} ${pad(agora.getHours())}:${pad(agora.getMinutes())}`,
  };
}

/** Nome do arquivo: "Oportunidades-<nome>" sem acento nem símbolo (0.3.368: "-por-risco"; 0.3.406: "-por-tema"). */
export function nomeArquivoCartao(d: Pick<CartaoExportado, "nome"> & Partial<Pick<CartaoExportado, "organizarPor">>): string {
  const base = d.nome.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
  return `Oportunidades-${base || "empresa"}${d.organizarPor === "risco" ? "-por-risco" : d.organizarPor === "tema" ? "-por-tema" : ""}`;
}

/**
 * 0.3.368: as intervenções em grupos (o setor, o risco ou — 0.3.406 — o tema, conforme `organizarPor`), na ordem em que já
 * vêm de `dadosDoCartao`. O PDF desenha uma faixa por grupo; `outros` são os riscos (por setor) ou os setores (por risco e
 * por tema); `riscos`, os riscos do grupo (a faixa do tema mostra os dois).
 */
export function gruposDeIntervencoes(d: Pick<CartaoExportado, "intervencoes" | "organizarPor">): { nome: string; outros: string[]; riscos: string[]; linhas: IntervencaoExportada[] }[] {
  const out: { nome: string; outros: string[]; riscos: string[]; linhas: IntervencaoExportada[] }[] = [];
  for (const l of d.intervencoes) {
    const [nome, outro] = chavesDaLinha(l, d.organizarPor);
    let g = out[out.length - 1];
    if (!g || g.nome !== nome) out.push((g = { nome, outros: [], riscos: [], linhas: [] }));
    g.linhas.push(l);
    if (!g.outros.includes(outro)) g.outros.push(outro);
    if (!g.riscos.includes(l.risco)) g.riscos.push(l.risco);
  }
  return out;
}

const TEXTO_MAX = 20000;
const LISTA_MAX = 2000;

/**
 * Confere o corpo que a rota do PDF recebe: só os campos e tipos de `CartaoExportado`, com limite de tamanho. O que não
 * é texto vira texto; o resto é descartado. O PDF desenha com React (que escapa o HTML).
 */
export function validarCartao(x: unknown): CartaoExportado | null {
  if (!x || typeof x !== "object") return null;
  const o = x as Record<string, unknown>;
  const s = (v: unknown) => (typeof v === "string" ? v.slice(0, TEXTO_MAX) : v == null ? "" : String(v).slice(0, TEXTO_MAX));
  const sn = (v: unknown) => (v == null || v === "" ? null : s(v));
  const lista = <T,>(v: unknown, f: (y: Record<string, unknown>) => T): T[] =>
    Array.isArray(v) ? v.slice(0, LISTA_MAX).filter((y) => y && typeof y === "object").map((y) => f(y as Record<string, unknown>)) : [];
  const textos = (v: unknown) => (Array.isArray(v) ? v.slice(0, LISTA_MAX).map(s) : []);
  if (typeof o.nome !== "string" || !o.nome.trim()) return null;
  const metodo = (m: unknown) => {
    const r = (m && typeof m === "object" ? m : {}) as Record<string, unknown>;
    return Object.fromEntries(CAMPOS_METODO.map((c) => [c.campo, s(r[c.campo])])) as Record<keyof MetodoTexto, string>;
  };
  const p = o.plano && typeof o.plano === "object" ? (o.plano as Record<string, unknown>) : null;
  return {
    tipo: o.tipo === "grupo" ? "grupo" : "empresa",
    organizarPor: o.organizarPor === "risco" ? "risco" : o.organizarPor === "tema" ? "tema" : "setor",
    nome: s(o.nome),
    cnpj: sn(o.cnpj),
    unidade: s(o.unidade),
    regiao: s(o.regiao),
    telefone: sn(o.telefone),
    email: sn(o.email),
    empresasGrupo: lista(o.empresasGrupo, (y) => ({ nome: s(y.nome), cnpj: sn(y.cnpj) })),
    informacoes: textos(o.informacoes),
    servicos: lista(o.servicos, (y) => ({
      servico: s(y.servico), setores: textos(y.setores), origens: textos(y.origens), justificativa: textos(y.justificativa), situacao: s(y.situacao), venda: s(y.venda),
    })),
    intervencoes: lista(o.intervencoes, (y) => ({
      setor: s(y.setor), risco: s(y.risco), intervencao: s(y.intervencao), modalidade: s(y.modalidade), responsavel: s(y.responsavel),
      empresas: s(y.empresas), situacao: s(y.situacao), venda: s(y.venda), metodo: metodo(y.metodo),
    })),
    plano: p
      ? {
          resumo: s(p.resumo),
          linhas: lista(p.linhas, (y) => ({ intervencao: s(y.intervencao), risco: s(y.risco), metodo: s(y.metodo), mes: s(y.mes) })),
          continuos: textos(p.continuos),
          cronograma: lista(p.cronograma, (y) => ({ mes: s(y.mes), intervencoes: s(y.intervencoes) })),
        }
      : null,
    liberacao: sn(o.liberacao),
    parecer: sn(o.parecer),
    geradoEm: s(o.geradoEm),
  };
}

// ── Excel ─────────────────────────────────────────────────────────────────────────────────────────────────────────────

const AZUL = "FF0284C7";

function cabecalho(ws: ExcelJS.Worksheet, linha: number) {
  const r = ws.getRow(linha);
  r.font = { bold: true, color: { argb: "FFFFFFFF" } };
  r.fill = { type: "pattern", pattern: "solid", fgColor: { argb: AZUL } };
  r.alignment = { vertical: "middle", wrapText: true };
}

function tabela(wb: ExcelJS.Workbook, nome: string, cab: string[], linhas: string[][], larguras: number[]) {
  const ws = wb.addWorksheet(nome, { views: [{ state: "frozen", ySplit: 1 }] });
  ws.addRow(cab);
  cabecalho(ws, 1);
  for (const l of linhas) ws.addRow(l);
  larguras.forEach((w, i) => {
    ws.getColumn(i + 1).width = w;
    ws.getColumn(i + 1).alignment = { vertical: "top", wrapText: true };
  });
  if (linhas.length) ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: cab.length } };
  return ws;
}

/** A planilha do cartão: Resumo, Serviços, Intervenções e Plano (as duas últimas quando houver). */
export async function planilhaDoCartao(d: CartaoExportado): Promise<ArrayBuffer> {
  const { default: Excel } = await import("exceljs");
  const wb = new Excel.Workbook();
  wb.created = new Date();

  const resumo = wb.addWorksheet("Resumo");
  resumo.getColumn(1).width = 28;
  resumo.getColumn(2).width = 100;
  const par = (k: string, v: string | null | undefined) => {
    if (!v) return;
    const r = resumo.addRow([k, v]);
    r.getCell(1).font = { bold: true };
    r.alignment = { vertical: "top", wrapText: true };
  };
  const t = resumo.addRow([d.tipo === "grupo" ? "Grupo de empresas" : "Empresa", d.nome]);
  t.font = { bold: true, size: 13 };
  par("CNPJ", d.cnpj);
  par("Unidade", [d.unidade, d.regiao].filter(Boolean).join(" · "));
  par("Telefone", d.telefone);
  par("E-mail", d.email);
  if (d.empresasGrupo.length) par(`Empresas do grupo (${d.empresasGrupo.length})`, d.empresasGrupo.map((x) => (x.cnpj ? `${x.nome} · ${x.cnpj}` : x.nome)).join("\n"));
  d.informacoes.forEach((x, i) => par(i === 0 ? "Informações" : "", x));
  par("Liberação", d.liberacao);
  par(`Parecer da equipe${d.liberacao ? " (grupo)" : ""}`, d.parecer);
  if (d.intervencoes.length) par("Intervenções organizadas", ROTULO_ORGANIZAR[d.organizarPor].aba);
  par("Gerado em", d.geradoEm);

  tabela(
    wb,
    "Serviços",
    ["Serviço", "Setor", "Origem", "O que justifica", "Situação", "Venda"],
    d.servicos.map((x) => [x.servico, x.setores.join("\n"), x.origens.join(", "), x.justificativa.join("\n"), x.situacao, x.venda]),
    [34, 28, 20, 60, 22, 34],
  );

  if (d.intervencoes.length) {
    const grupo = d.tipo === "grupo";
    // 0.3.368: por risco, a coluna Risco vem primeiro (e a ordem das linhas segue o risco). 0.3.406: por tema, a Intervenção.
    const por = d.organizarPor;
    const cols = (x: { setor: string; risco: string; intervencao: string }) =>
      por === "tema" ? [x.intervencao, x.setor, x.risco] : por === "risco" ? [x.risco, x.setor, x.intervencao] : [x.setor, x.risco, x.intervencao];
    tabela(
      wb,
      `Intervenções ${ROTULO_ORGANIZAR[por].aba.toLowerCase()}`,
      [...cols({ setor: "Setor", risco: "Risco", intervencao: "Intervenção" }), ...(grupo ? ["Empresas"] : []), "Modalidade", "Responsável", "Situação", "Venda", ...CAMPOS_METODO.map((c) => c.rotulo)],
      d.intervencoes.map((x) => [
        ...cols(x), ...(grupo ? [x.empresas] : []), x.modalidade, x.responsavel, x.situacao, x.venda,
        ...CAMPOS_METODO.map((c) => x.metodo[c.campo]),
      ]),
      [...(por === "tema" ? [34, 24, 24] : [24, 24, 34]), ...(grupo ? [22] : []), 14, 22, 20, 30, 40, 30, 40, 40],
    );
  }

  if (d.plano) {
    const ws = wb.addWorksheet("Plano");
    [40, 26, 22, 14].forEach((w, i) => {
      ws.getColumn(i + 1).width = w;
      ws.getColumn(i + 1).alignment = { vertical: "top", wrapText: true };
    });
    ws.addRow(["Plano de intervenções"]).font = { bold: true, size: 12 };
    ws.addRow([d.plano.resumo]);
    ws.addRow([]);
    ws.addRow(["Intervenção", "Risco", "Método", "Mês"]);
    cabecalho(ws, ws.rowCount);
    for (const l of d.plano.linhas) ws.addRow([l.intervencao, l.risco, l.metodo, l.mes]);
    ws.addRow([]);
    if (d.plano.continuos.length) ws.addRow(["Todo o período (EAD)", d.plano.continuos.join(", ")]);
    const c = ws.addRow(["Cronograma"]);
    c.font = { bold: true };
    for (const m of d.plano.cronograma) ws.addRow([m.mes, m.intervencoes]);
  }

  return (await wb.xlsx.writeBuffer()) as ArrayBuffer;
}
