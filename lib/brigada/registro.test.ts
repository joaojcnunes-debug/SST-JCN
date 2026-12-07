import { test } from "node:test";
import assert from "node:assert/strict";
import { ENTRADA_INICIAL, type EntradaBrigada } from "./calculo";
import { chaveEdificacao, fotografar, pendenciasParaFinalizar, pendenciasParaSalvar, proximaRevisao, rotuloRevisao } from "./registro";

const entrada: EntradaBrigada = {
  ocupacoes: ["D-1", "I-2"],
  historica: false,
  areaConstruida: 12000,
  modo: "setor",
  turnos: 2,
  setores: [
    { nome: "Produção", pessoas: [60, 25] },
    { nome: "Escritório", pessoas: [8, 0] },
  ],
};

test("foto: resumo da lista bate com o cálculo e guarda a regra", () => {
  const f = fotografar(entrada, new Date("2026-12-07T12:00:00Z"));
  assert.equal(f.ocupacao, "I-2 · Industrial 2 (risco médio 2)");
  assert.equal(f.brigadistas_maior_turno, 8);
  assert.equal(f.total_formar, 10);
  assert.equal(f.bombeiros_civis, 1);
  assert.match(f.resultado.regra, /NT 2-11/);
  assert.equal(f.resultado.calculadoEm, "2026-12-07T12:00:00.000Z");
  assert.ok(f.resultado.treinamento.some((t) => /16 h/.test(t)));
  // vira JSON e volta igual (é o que vai para o jsonb)
  assert.deepEqual(JSON.parse(JSON.stringify(f.resultado)).resultado.bvi.totalFormar, 10);
});

test("foto: ocupação que não exige brigada fica com zeros", () => {
  const f = fotografar({ ...entrada, ocupacoes: ["D-1"], areaConstruida: 3000 });
  assert.equal(f.total_formar, 0);
  assert.equal(f.brigadistas_maior_turno, 0);
  assert.equal(f.bombeiros_civis, 0);
});

test("revisões: maior + 1 por empresa e edificação, ignorando espaços e maiúsculas", () => {
  const lista = [
    { empresa_id: "A", edificacao: "Galpão 1", revisao: 0 },
    { empresa_id: "A", edificacao: "galpão  1 ", revisao: 2 },
    { empresa_id: "A", edificacao: "Sede", revisao: 0 },
    { empresa_id: "B", edificacao: "Galpão 1", revisao: 7 },
  ];
  assert.equal(proximaRevisao(lista, "A", "GALPÃO 1"), 3);
  assert.equal(proximaRevisao(lista, "A", "Sede"), 1);
  assert.equal(proximaRevisao(lista, "A", "Nova"), 0);
  assert.equal(chaveEdificacao("  Bloco   A "), "bloco a");
  assert.equal(rotuloRevisao(3), "Rev. 03");
});

test("pendências para salvar e para finalizar", () => {
  assert.deepEqual(pendenciasParaSalvar({ empresaId: null, edificacao: " " }), ["Escolha a empresa.", "Informe a edificação ou unidade."]);
  assert.deepEqual(pendenciasParaSalvar({ empresaId: "A", edificacao: "Sede" }), []);
  const fin = pendenciasParaFinalizar({ empresaId: "A", edificacao: "Sede", responsavel: "", entrada: { ...ENTRADA_INICIAL, ocupacoes: ["I-2"] } });
  assert.ok(fin.includes("Informe o responsável técnico."));
  assert.ok(fin.includes("Informe as pessoas por turno."));
  assert.deepEqual(pendenciasParaFinalizar({ empresaId: "A", edificacao: "Sede", responsavel: "Fulano", entrada }), []);
  // ocupação que não exige brigada não precisa de pessoas
  assert.deepEqual(pendenciasParaFinalizar({ empresaId: "A", edificacao: "Sede", responsavel: "Fulano", entrada: { ...ENTRADA_INICIAL, ocupacoes: ["D-1"] } }), []);
});
