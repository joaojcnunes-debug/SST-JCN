import { test } from "node:test";
import assert from "node:assert/strict";
import { resumirPainel, vendedorasDoPainel, type LinhaPainel } from "./painel";

const linha = (p: Partial<LinhaPainel>): LinhaPainel => ({
  mes: 1, vendedora: "Ana", orcamentos: 0, enviados: 0, aprovados: 0, recusados: 0, total_aprovado: 0, com_preco: 0,
  desconto_medio: null, margem: null, total_com_custo: 0, pedidos_aprovados: 0, pedidos_recusados: 0, ...p,
});

const LINHAS = [
  linha({ mes: 1, vendedora: "Ana", orcamentos: 4, enviados: 4, aprovados: 2, total_aprovado: 3000, com_preco: 2, desconto_medio: 0.1, margem: 500, total_com_custo: 2000, pedidos_aprovados: 1 }),
  linha({ mes: 1, vendedora: "Bia", orcamentos: 2, enviados: 1, aprovados: 1, total_aprovado: 1000, com_preco: 1, desconto_medio: 0.4, margem: -100, total_com_custo: 1000, pedidos_recusados: 1 }),
  linha({ mes: 3, vendedora: "Ana", orcamentos: 1 }),
];

test("painel: soma por mês e no ano; conversão = aprovados ÷ enviados", () => {
  const { meses, total } = resumirPainel(LINHAS);
  assert.deepEqual(meses.map((m) => m.mes), [1, 3]);
  assert.equal(meses[0].orcamentos, 6);
  assert.equal(meses[0].conversao, 3 / 5);
  assert.equal(meses[1].conversao, null);
  assert.equal(total.orcamentos, 7);
  assert.equal(total.totalAprovado, 4000);
  assert.equal(total.pedidosAprovados, 1);
  assert.equal(total.pedidosRecusados, 1);
});

test("painel: desconto médio ponderado pelos orçamentos com preço; margem em R$ e %", () => {
  const { total } = resumirPainel(LINHAS);
  assert.ok(Math.abs((total.descontoMedio ?? 0) - (0.1 * 2 + 0.4 * 1) / 3) < 1e-9);
  assert.equal(total.margem, 400);
  assert.ok(Math.abs((total.margemPct ?? 0) - 400 / 3000) < 1e-9);
});

test("painel: uma vendedora; sem dado de preço, desconto e margem ficam vazios", () => {
  const { total } = resumirPainel(LINHAS, "Bia");
  assert.equal(total.orcamentos, 2);
  assert.equal(total.descontoMedio, 0.4);
  const so = resumirPainel([linha({ orcamentos: 3 })]).total;
  assert.equal(so.descontoMedio, null);
  assert.equal(so.margem, null);
  assert.equal(so.margemPct, null);
  assert.deepEqual(vendedorasDoPainel(LINHAS), ["Ana", "Bia"]);
});
