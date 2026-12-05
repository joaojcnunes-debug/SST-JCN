import { test } from "node:test";
import assert from "node:assert/strict";
import { periodoAnterior, periodoPronto, variacao } from "./variacao";

test("variação: subir é bom ou ruim conforme o indicador", () => {
  assert.deepEqual(variacao(12, 10, true), { pct: 20, sentido: "subiu", melhorou: true });
  // acidentes: subir é ruim
  assert.deepEqual(variacao(12, 10, false), { pct: 20, sentido: "subiu", melhorou: false });
  assert.deepEqual(variacao(5, 10, false), { pct: -50, sentido: "caiu", melhorou: true });
  assert.deepEqual(variacao(7, 7, true), { pct: 0, sentido: "igual", melhorou: null });
});

test("variação: anterior 0 ou sem dado não vira 0 % falso", () => {
  assert.deepEqual(variacao(3, 0, true), { pct: null, sentido: "subiu", melhorou: true });
  assert.deepEqual(variacao(null, 4, true), { pct: null, sentido: null, melhorou: null });
  assert.deepEqual(variacao(4, undefined, true), { pct: null, sentido: null, melhorou: null });
});

test("períodos prontos em São Paulo", () => {
  const agora = new Date("2026-12-06T02:30:00Z"); // 05/12 23:30 em SP
  assert.deepEqual(periodoPronto("mes", agora), { inicio: "2026-12-01", fim: "2026-12-05" });
  assert.deepEqual(periodoPronto("trimestre", agora), { inicio: "2026-10-01", fim: "2026-12-05" });
  assert.deepEqual(periodoPronto("ano", agora), { inicio: "2026-01-01", fim: "2026-12-05" });
  assert.deepEqual(periodoPronto("trimestre", new Date("2026-02-10T12:00:00Z")), { inicio: "2026-01-01", fim: "2026-02-10" });
});

test("período anterior tem o mesmo nº de dias (regra da função do banco)", () => {
  assert.deepEqual(periodoAnterior("2026-12-01", "2026-12-31"), { inicio: "2026-10-31", fim: "2026-11-30", dias: 31 });
  assert.deepEqual(periodoAnterior("2026-03-01", "2026-03-01"), { inicio: "2026-02-28", fim: "2026-02-28", dias: 1 });
});
