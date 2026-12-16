import { test } from "node:test";
import assert from "node:assert/strict";
import { dataBr, tempoDeCasa } from "./tipos";

test("dataBr formata ISO e trata vazio", () => {
  assert.equal(dataBr("2024-11-04"), "04/11/2024");
  assert.equal(dataBr("2024-11-04T10:00:00Z"), "04/11/2024");
  assert.equal(dataBr(null), "—");
});

test("tempoDeCasa conta anos e meses completos", () => {
  const hoje = new Date(2026, 11, 16); // 16/12/2026
  assert.equal(tempoDeCasa("2024-11-04", hoje), "2 anos e 1 mês");
  assert.equal(tempoDeCasa("2026-09-16", hoje), "3 meses");
  assert.equal(tempoDeCasa("2026-09-17", hoje), "2 meses");
  assert.equal(tempoDeCasa("2026-12-10", hoje), "menos de 1 mês");
  assert.equal(tempoDeCasa("2025-12-16", hoje), "1 ano");
  assert.equal(tempoDeCasa(null, hoje), "—");
});
