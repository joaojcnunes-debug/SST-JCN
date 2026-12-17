import { test } from "node:test";
import assert from "node:assert/strict";
import { categoriaDoSetor, categoriaOwas, codigoOwas, resumoOwas } from "./owas-categoria";

// Linhas da Tabla 6 da Ergonautas como vieram da página (17/12/2026): a linha que abre um grupo de costas começa com
// o código das costas; todas trazem o código dos braços e os 21 valores (pernas 1..7 × carga 1..3).
const FONTE = `1 1 1 1 1 1 1 1 1 1 1 2 2 2 2 2 2 1 1 1 1 1 1
2 1 1 1 1 1 1 1 1 1 2 2 2 2 2 2 1 1 1 1 1 1
3 1 1 1 1 1 1 1 1 1 2 2 3 2 2 3 1 1 1 1 1 2
2 1 2 2 3 2 2 3 2 2 3 3 3 3 3 3 3 2 2 2 2 3 3
2 2 2 3 2 2 3 2 3 3 3 4 4 3 4 4 3 3 4 2 3 4
3 3 3 4 2 2 3 3 3 3 3 4 4 4 4 4 4 4 4 2 3 4
3 1 1 1 1 1 1 1 1 1 2 3 3 3 4 4 4 1 1 1 1 1 1
2 2 2 3 1 1 1 1 1 2 4 4 4 4 4 4 3 3 3 1 1 1
3 2 2 3 1 1 1 2 3 3 4 4 4 4 4 4 4 4 4 1 1 1
4 1 2 3 3 2 2 3 2 2 3 4 4 4 4 4 4 4 4 4 2 3 4
2 3 3 4 2 3 4 3 3 4 4 4 4 4 4 4 4 4 4 2 3 4
3 4 4 4 2 3 4 3 3 4 4 4 4 4 4 4 4 4 4 2 3 4`;

test("as 252 células batem com a tabela da fonte", () => {
  let costas = 0;
  let celulas = 0;
  for (const linha of FONTE.split("\n")) {
    const n = linha.split(" ").map(Number);
    if (n.length === 23) costas = n.shift()!;
    const bracos = n.shift()!;
    assert.equal(n.length, 21);
    n.forEach((esperado, i) => {
      assert.equal(categoriaOwas(costas, bracos, Math.floor(i / 3) + 1, (i % 3) + 1), esperado, `B${costas}A${bracos} i${i}`);
      celulas++;
    });
  }
  assert.equal(celulas, 252);
});

test("código fora da faixa do método não tem categoria", () => {
  assert.equal(categoriaOwas(5, 1, 1, 1), null);
  assert.equal(categoriaOwas(1, 1, 8, 1), null);
  assert.equal(categoriaOwas(1, 1, 1, 0), null);
});

test("setor: pior combinação entre as posturas marcadas", () => {
  const r = categoriaDoSetor({ posturas_costas: [1, 2], posturas_bracos: [1], posturas_pernas: [2, 4], esforco: [1] });
  assert.ok(r);
  assert.equal(r.categoria, 3); // costas 2 + pernas 4 → 3
  assert.equal(codigoOwas(r.combinacao), "2141");
  assert.equal(r.combinacoes, 4);
  assert.match(resumoOwas(r) ?? "", /pior caso entre 4 combinações/);
});

test("setor sem carga marcada considera carga 1; sem costas/braços/pernas não calcula", () => {
  const r = categoriaDoSetor({ posturas_costas: [1], posturas_bracos: [1], posturas_pernas: [1], esforco: [] });
  assert.equal(r?.categoria, 1);
  assert.equal(r?.cargaPresumida, true);
  assert.equal(r?.combinacoes, 1);
  assert.doesNotMatch(resumoOwas(r) ?? "", /pior caso/);
  assert.equal(categoriaDoSetor({ posturas_costas: [1], posturas_bracos: [], posturas_pernas: [1] }), null);
  assert.equal(categoriaDoSetor(null), null);
});
