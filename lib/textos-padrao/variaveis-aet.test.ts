import { test } from "node:test";
import assert from "node:assert/strict";
import { montarValoresAet } from "./variaveis-aet";

const rel = {
  responsavel_elaboracao: "Ana", titulo_profissional: "Ergonomista", registro_profissional: "CREA 1",
  data_elaboracao: "2026-12-16", data_validade: null, endereco_empresa: null,
};

test("0.3.401: o CNPJ sai com pontuação nos capítulos da AET", () => {
  const v = montarValoresAet({ ...rel, empresas: { nome_empresa: "Teste Ltda", cnpj: "31427455000111" } });
  assert.equal(v.cnpj, "31.427.455/0001-11");
  assert.equal(v.empresa_nome, "Teste Ltda");
});

test("sem empresa ou sem CNPJ, a variável fica vazia (não vaza {{cnpj}})", () => {
  assert.equal(montarValoresAet({ ...rel, empresas: { nome_empresa: "X", cnpj: null } }).cnpj, "");
  assert.equal(montarValoresAet(rel).cnpj, "");
});
