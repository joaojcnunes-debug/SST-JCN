// 0.3.370 (precificação, Fase 2): o PDF do orçamento não muda. Os campos novos de `dados` (direcionadores, precificacao e o
// idPreco dos itens) não entram no template: o HTML sai idêntico com e sem eles, nos modelos que têm preço sugerido.

import { test } from "node:test";
import assert from "node:assert/strict";
import * as React from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

// O tsx compila o JSX do template no modo clássico (React.createElement): o teste põe o React no escopo global.
(globalThis as unknown as { React: typeof React }).React = React;
import { OrcamentoTemplate } from "@/components/pdf/templates/OrcamentoTemplate";
import { MARCAS } from "@/lib/orcamentos/marcas";
import { essencialVazio, type DadosOrcamento, type ModeloOrcamento, type Orcamento } from "@/lib/orcamentos/modelo";

const base = (modelo: ModeloOrcamento, dados: DadosOrcamento): Orcamento =>
  ({
    id_orcamento: "ORC-TESTE", numero: 12, versao: 1, id_orcamento_origem: null, id_empresa: null, cliente_nome: "Cliente Teste",
    cliente_cnpj: "00.000.000/0001-00", cidade: "Teresópolis", marca: "chabra", modelo, situacao: "rascunho", dados, total: 0,
    criado_por: null, criado_em: "2026-12-04T10:00:00Z", atualizado_em: "2026-12-04T10:00:00Z", enviado_em: null, decidido_em: null,
  }) as unknown as Orcamento;

const html = (o: Orcamento) => renderToStaticMarkup(createElement(OrcamentoTemplate, { o, marca: MARCAS.chabra, logo: null }));

const novos = {
  direcionadores: { trabalhadores: 120, setores: 14, unidades: 4, km_por_unidade: 30, complexidade: "media" as const },
  precificacao: { idVersao: "CUS-1", estimado: true, sugerido: 1460.42, piso: 1314.38, semaforo: "amarelo" as const,
    mensal: { sugerido: 1460.42, piso: 1314.38, implantacao: 0, pisoImplantacao: 0, porVida: 12.17, pisoPorVida: 10.95 } },
};

test("PDF do Plano Essencial: idêntico com e sem os dados do preço sugerido", () => {
  const antigo: DadosOrcamento = { data: "2026-12-04", funcionarios: 120, essencial: { ...essencialVazio(), valorMensal: 1400 } };
  assert.ok(html(base("essencial", antigo)).includes("Cliente Teste"));
  assert.equal(html(base("essencial", { ...antigo, ...novos })), html(base("essencial", antigo)));
});

test("PDF de Avulso: idêntico com e sem os dados do preço sugerido e o idPreco dos itens", () => {
  const itens = [{ id: "IT1", descricao: "Diagnóstico psicossocial", quantidade: 1, unidade: "unidade", valor: 17000 }];
  const antigo: DadosOrcamento = { data: "2026-12-04", funcionarios: 120, itens, pagamento: "Faturado junto." };
  const comNovos: DadosOrcamento = { ...antigo, ...novos, itens: itens.map((i) => ({ ...i, idPreco: "PRC-1" })) };
  assert.ok(html(base("avulso", antigo)).includes("Diagnóstico psicossocial"));
  assert.equal(html(base("avulso", comNovos)), html(base("avulso", antigo)));
});

// 0.3.371 (Fase 3): o grupo sem itens sai igual (com o grupo das Oportunidades gravado); com itens, ganha a página dos treinamentos.
const grupo = (itens?: DadosOrcamento["itens"]): DadosOrcamento => ({
  data: "2026-12-04", essencial: essencialVazio(), ...(itens ? { itens, pagamento: "Mês a mês." } : {}),
  grupo: { empresas: [{ id: "a", nome: "Empresa A", cnpj: null, funcionarios: 60, valorIndividual: 900 }, { id: "b", nome: "Empresa B", cnpj: null, funcionarios: 60, valorIndividual: 900 }], valorGrupo: 1500, anexoDistribuicao: false },
});
const temas = [
  { id: "T1", descricao: "Liderança", detalhe: "Setores: Produção", quantidade: 1, unidade: "por mês", valor: 3874.58, tema: "INT-1", idItens: ["CGI-1", "CGI-2"], horasEncontro: 2, mes: 1, idPreco: "PRC-ENCONTRO-PSICO" },
  { id: "T2", descricao: "Pausas", quantidade: 1, unidade: "por mês", valor: 3874.58, tema: "INT-2", idItens: ["CGI-3"], horasEncontro: 2, mes: 2 },
];

test("PDF do grupo: sem itens, igual com e sem o grupo das Oportunidades; com temas, a página dos treinamentos", () => {
  assert.equal(html(base("grupo", { ...grupo(), idGrupoComercial: "GRP-1", ...novos })), html(base("grupo", grupo())));
  const com = html(base("grupo", grupo(temas)));
  assert.ok(com.includes("Treinamentos psicossociais"));
  assert.ok(com.includes("um tema por mês"));
  assert.ok(com.includes("Liderança"));
  assert.ok(com.includes("7.749,16"));
  assert.ok(com.includes("Estes valores não fazem parte do valor mensal do grupo."));
  assert.ok(!html(base("grupo", grupo())).includes("Treinamentos psicossociais"));
});

test("PDF de Treinamentos só de temas: 'um tema por mês' e Qtd. (não 'por participante'); com item comum, como antes", () => {
  const t = html(base("treinamentos", { data: "2026-12-04", itens: temas }));
  assert.ok(t.includes("um tema por mês"));
  assert.ok(!t.includes("valores por participante"));
  assert.ok(t.includes(">Tema<"));
  const misto = html(base("treinamentos", { data: "2026-12-04", itens: [...temas, { id: "N", descricao: "NR-35", quantidade: 10, unidade: "por participante", valor: 80 }] }));
  assert.ok(misto.includes("valores por participante"));
  assert.ok(misto.includes(">Part.<"));
});

// 0.3.411 (banco v420): com a cópia do Plano Essencial do cadastro (a semente), o PDF sai igual ao de antes; com outro plano,
// o nome, os serviços e as exclusões dele.
import { EXCLUSOES_ESSENCIAL, SERVICOS_ESSENCIAL, vidaVazia } from "@/lib/orcamentos/modelo";

const copiaEssencial = { id: "PLA-1", nome: "Plano Essencial", servicos: SERVICOS_ESSENCIAL, exclusoes: EXCLUSOES_ESSENCIAL };

test("PDF com a cópia do Plano Essencial: idêntico ao de antes (mensal, grupo e valor por vida)", () => {
  const ess: DadosOrcamento = { data: "2026-12-04", funcionarios: 120, essencial: { ...essencialVazio(), valorMensal: 1400, limiteFuncionarios: 50 } };
  const comPlano = (d: DadosOrcamento): DadosOrcamento => ({ ...d, essencial: { ...d.essencial!, plano: copiaEssencial } });
  assert.equal(html(base("essencial", comPlano(ess))), html(base("essencial", ess)));
  assert.equal(html(base("grupo", comPlano(grupo()))), html(base("grupo", grupo())));
  const vida: DadosOrcamento = { data: "2026-12-04", funcionarios: 40, essencial: essencialVazio(), vida: { ...vidaVazia(), valorPorVida: 30 } };
  assert.equal(html(base("vida", comPlano(vida))), html(base("vida", vida)));
  assert.ok(html(base("essencial", ess)).includes("O valor mensal não inclui exames complementares, avaliações ambientais e intervenções psicossociais."));
  assert.ok(html(base("grupo", grupo())).includes("O valor mensal do grupo não inclui exames complementares, avaliações ambientais e intervenções psicossociais de cada empresa."));
});

test("PDF com outro plano: o nome, os serviços e as exclusões dele; sem exclusões, sem o aviso", () => {
  const plano = { id: "PLA-2", nome: "Plano Completo", servicos: [{ titulo: "PGR", descricao: "Programa" }, { titulo: "Visita técnica mensal", descricao: "Uma por mês" }], exclusoes: [{ titulo: "Exames complementares", descricao: "À parte." }] };
  const d: DadosOrcamento = { data: "2026-12-04", funcionarios: 20, essencial: { ...essencialVazio(), valorMensal: 900, plano } };
  const h = html(base("essencial", d));
  assert.ok(h.includes("Plano Completo"));
  assert.ok(h.includes("PLANO COMPLETO · MENSAL"));
  assert.ok(h.includes("Visita técnica mensal"));
  assert.ok(!h.includes("Plano Essencial"));
  assert.ok(!h.includes("LTCAT"));
  assert.ok(!h.includes("Designado CIPA"));
  assert.ok(h.includes("O valor mensal não inclui exames complementares."));
  assert.ok(!h.includes("Avaliações ambientais"));
  const semExclusoes = html(base("essencial", { ...d, essencial: { ...d.essencial!, plano: { ...plano, exclusoes: [] } } }));
  assert.ok(!semExclusoes.includes("não inclui"));
});

// 0.3.412 (v421): quem faz os exames e o item do catálogo ligado não aparecem no PDF.
test("PDF da Tabela de exames: idêntico com e sem o prestador e o idPreco dos exames", () => {
  const tab = (comLigacao: boolean): DadosOrcamento => ({
    data: "2026-12-17",
    tabelaExames: {
      plano: "Plano Essencial",
      ...(comLigacao ? { idPrestador: "PRE-1" } : {}),
      exames: [
        { id: "e1", nome: "Audiometria", categoria: "Complementares", valor: 33.9, isento: false, ...(comLigacao ? { idPreco: "PRC-1" } : {}) },
        { id: "e2", nome: "Exame clínico", categoria: "Clínico", valor: 0, isento: true },
      ],
      setores: [{ id: "s1", setor: "Motoristas", exames: ["e1", "e2"] }],
    },
  });
  const a = html(base("exames", tab(false)));
  assert.equal(html(base("exames", tab(true))), a);
  assert.ok(a.includes("Audiometria"));
});

// 0.3.413 (v422): a venda por vida sai como quadro; sem ela (ou sem valor), a tabela é a de antes.
test("PDF da Tabela de exames por vida: o quadro do valor por vida; sem valor, igual ao por exame", () => {
  const tab = (extra: Partial<NonNullable<DadosOrcamento["tabelaExames"]>>): DadosOrcamento => ({
    data: "2026-12-17",
    tabelaExames: {
      exames: [{ id: "e1", nome: "Audiometria", categoria: "Complementares", valor: 33.9, isento: false }],
      setores: [{ id: "s1", setor: "Motoristas", exames: ["e1"] }],
      ...extra,
    },
  });
  const antes = html(base("exames", tab({})));
  assert.equal(html(base("exames", tab({ cobranca: "vida", valorPorVida: 0, rotatividadePct: 0.2 }))), antes);
  const vida = html(base("exames", tab({ cobranca: "vida", valorPorVida: 4.5, setores: [{ id: "s1", setor: "Motoristas", exames: ["e1"], colaboradores: 10 }] })));
  assert.ok(vida.includes("Exames por vida:"));
  assert.ok(vida.includes("10 colaboradores"));
  assert.ok(!antes.includes("Exames por vida"));
});
