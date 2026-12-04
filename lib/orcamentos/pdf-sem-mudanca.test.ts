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
