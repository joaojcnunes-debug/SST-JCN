import { test } from "node:test";
import assert from "node:assert/strict";
import type { MatrizRisco } from "@/lib/supabase/types";
import { NIVEL_DA_ZONA, ehNivelAntigo, nivelDoRisco, nivelMaximo, pontuacao, pxsPadrao, semPxS, temPxS } from "./nivel-risco";

// A matriz AIHA ativa do sistema (matrizes_risco, 16/12/2026).
const AIHA = {
  nome: "AIHA",
  probabilidades: ["Não há exposição", "Exposição a níveis baixos", "Exposição moderada", "Exposição elevada", "Exposição elevadíssima"],
  severidades: ["Pouca importância", "Preocupantes", "Severos", "Irreversíveis", "Ameaça"],
  pesos_prob: [0, 1, 2, 3, 4],
  pesos_sev: [0, 1, 2, 3, 4],
  faixas: [
    { min: 0, max: 0, nivel: "Trivial" }, { min: 1, max: 2, nivel: "Baixo" }, { min: 3, max: 6, nivel: "Moderado" },
    { min: 7, max: 10, nivel: "Alto" }, { min: 11, max: 999, nivel: "Muito Alto" },
  ],
  lookup: [],
} as unknown as MatrizRisco;

test("nível sai da matriz: P × S nas faixas da AIHA", () => {
  const n = (p: number, s: number) => nivelDoRisco({ probabilidade: AIHA.probabilidades[p], severidade: AIHA.severidades[s] }, AIHA);
  assert.equal(n(0, 4), "Trivial");
  assert.equal(n(1, 2), "Baixo");
  assert.equal(n(2, 2), "Moderado");
  assert.equal(n(3, 3), "Alto");
  assert.equal(n(4, 3), "Muito Alto");
  assert.equal(pontuacao({ probabilidade: AIHA.probabilidades[3], severidade: AIHA.severidades[3] }, AIHA), 9);
});

test("a matriz manda: o nível gravado à mão não vale quando há P × S", () => {
  const r = { probabilidade: "Exposição elevadíssima", severidade: "Ameaça", classificacao_risco: "Trivial" };
  assert.equal(nivelDoRisco(r, AIHA), "Muito Alto");
});

test("laudo antigo (sem P × S) mantém o nível gravado, inclusive De Atenção e Crítico", () => {
  assert.equal(nivelDoRisco({ classificacao_risco: "Crítico" }, AIHA), "Crítico");
  assert.equal(nivelDoRisco({ classificacao_risco: "De Atenção" }, AIHA), "De Atenção");
  assert.equal(nivelDoRisco({ classificacao_risco: "" }, AIHA), null);
  assert.equal(ehNivelAntigo("Crítico"), true);
  assert.equal(ehNivelAntigo("Muito Alto"), false);
});

test("P ou S que a matriz não conhece não calcula (cai no gravado)", () => {
  const r = { probabilidade: "Frequente", severidade: "Severos", classificacao_risco: "Alto" };
  assert.equal(temPxS(r, AIHA), false);
  assert.equal(nivelDoRisco(r, AIHA), "Alto");
  assert.equal(nivelDoRisco({ probabilidade: "Exposição moderada", severidade: "Severos" }, null), null);
});

test("maior nível com as duas escalas misturadas", () => {
  assert.equal(nivelMaximo(["Moderado", "Baixo", "De Atenção"]), "Moderado");
  assert.equal(nivelMaximo(["Alto", "Muito Alto"]), "Muito Alto");
  assert.equal(nivelMaximo(["Muito Alto", "Crítico"]), "Crítico");
  assert.equal(nivelMaximo([null, "", "x"]), null);
});

test("risco novo começa no meio da matriz (Moderado, o padrão de antes)", () => {
  const p = pxsPadrao(AIHA);
  assert.deepEqual(p, { probabilidade: "Exposição moderada", severidade: "Severos" });
  assert.equal(nivelDoRisco(p, AIHA), "Moderado");
});

test("risco avaliado antes da matriz: qualquer nível sem P e S, não só os da escala antiga", () => {
  assert.equal(semPxS({ classificacao_risco: "Moderado" }), true);
  assert.equal(semPxS({ probabilidade: "Exposição moderada", severidade: "Severos" }), false);
});

test("zona dos fatores psicossociais na mesma escala", () => {
  assert.equal(NIVEL_DA_ZONA.vermelha, "Muito Alto");
  assert.equal(NIVEL_DA_ZONA.verde, "Trivial");
});
