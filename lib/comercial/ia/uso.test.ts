import { test } from "node:test";
import assert from "node:assert/strict";
import { fmtTokens, resumirUsoIa } from "./uso";

test("uso da IA: soma por pessoa e por mês; ordena por quem mais usa", () => {
  const { pessoas, meses, total } = resumirUsoIa([
    { mes: 11, usuario: "ana@x", nome: "Ana", geracoes: 3, erros: 1, tokens_entrada: 1000, tokens_saida: 500 },
    { mes: 12, usuario: "ana@x", nome: "Ana", geracoes: 2, erros: 0, tokens_entrada: 800, tokens_saida: 200 },
    { mes: 12, usuario: "bia@x", nome: "Bia", geracoes: 7, erros: 0, tokens_entrada: 3000, tokens_saida: 900 },
  ]);
  assert.deepEqual(meses, [11, 12]);
  assert.deepEqual(pessoas.map((p) => p.nome), ["Bia", "Ana"]);
  assert.deepEqual(pessoas[1].porMes, { 11: 3, 12: 2 });
  assert.equal(pessoas[1].tokens, 2500);
  assert.equal(pessoas[1].erros, 1);
  assert.equal(total.geracoes, 12);
  assert.deepEqual(total.porMes, { 11: 3, 12: 9 });
  assert.equal(total.tokens, 6400);
});

test("uso da IA: tokens abreviados", () => {
  assert.equal(fmtTokens(950), "950");
  assert.equal(fmtTokens(12_340), "12,3 mil");
  assert.equal(fmtTokens(1_250_000), "1,3 mi");
});
