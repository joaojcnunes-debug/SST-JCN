import { test } from "node:test";
import assert from "node:assert/strict";
import { apontaTempoNoLaudo, podeDesfazerConclusao, statusReaberto } from "./tempo";

test("aponta tempo: responsável pela elaboração (nome sem acento/maiúsculas) ou quem criou o laudo", () => {
  const rel = { responsavel_elaboracao: "José  da Silva", usuario: "uid-1" };
  assert.equal(apontaTempoNoLaudo(rel, { nome: "jose da silva" }, null), true);
  assert.equal(apontaTempoNoLaudo(rel, { nome: "Outra Pessoa" }, "uid-1"), true);
  assert.equal(apontaTempoNoLaudo(rel, { nome: "Outra Pessoa" }, "uid-2"), false);
  assert.equal(apontaTempoNoLaudo({ responsavel_elaboracao: "", usuario: null }, { nome: "" }, "uid-1"), false);
  assert.equal(apontaTempoNoLaudo(rel, null, null), false);
});

test("desfazer conclusão: só quem concluiu, concluído, em até 10 min", () => {
  const agora = Date.parse("2026-11-30T12:10:00Z");
  const rel = { status: "CONCLUIDO", concluido_em: "2026-11-30T12:01:00Z", concluido_por: "Ana@x.com" };
  assert.equal(podeDesfazerConclusao(rel, "ana@x.com", agora), true);
  assert.equal(podeDesfazerConclusao(rel, "bia@x.com", agora), false);
  assert.equal(podeDesfazerConclusao({ ...rel, concluido_em: "2026-11-30T11:59:00Z" }, "ana@x.com", agora), false);
  assert.equal(podeDesfazerConclusao({ ...rel, status: "EM_ANDAMENTO" }, "ana@x.com", agora), false);
  assert.equal(podeDesfazerConclusao({ ...rel, concluido_por: null }, "ana@x.com", agora), false);
  // O relógio da tela atrasado alguns segundos em relação à conclusão ainda vale.
  assert.equal(podeDesfazerConclusao({ ...rel, concluido_em: "2026-11-30T12:10:20Z" }, "ana@x.com", agora), true);
});

test("reabrir: AEP volta a Em andamento; AET, a Rascunho", () => {
  assert.equal(statusReaberto("aep"), "EM_ANDAMENTO");
  assert.equal(statusReaberto("aet"), "RASCUNHO");
});
