import { test } from "node:test";
import assert from "node:assert/strict";
import { diaSP, doInputLocal, erroNovaData, paraInputLocal, pendente, ultimaRecusa, type SolicitacaoConclusao } from "./correcao-conclusao";

const AGORA = new Date("2026-12-08T15:00:00Z").getTime();

test("data: futuro, antes da inspeção, igual à atual e texto curto", () => {
  const base = { texto: "data do e-mail ao cliente", agora: AGORA };
  assert.equal(erroNovaData({ ...base, novaIso: "" }), "Informe a data e a hora.");
  assert.equal(erroNovaData({ ...base, novaIso: "2026-12-10T10:00:00Z" }), "A data não pode estar no futuro.");
  assert.equal(erroNovaData({ ...base, novaIso: "2026-10-20T13:00:00Z", dataInspecao: "2026-10-21" }), "A data não pode ser antes da data da inspeção.");
  // 21/10 00:30 em São Paulo = 21/10 03:30 UTC: mesmo dia da inspeção, pode
  assert.equal(erroNovaData({ ...base, novaIso: "2026-10-21T03:30:00Z", dataInspecao: "2026-10-21" }), null);
  assert.equal(erroNovaData({ ...base, novaIso: "2026-10-23T17:00:00Z", atualIso: "2026-10-23T17:00:20Z" }), "É a mesma data de hoje.");
  assert.equal(erroNovaData({ novaIso: "2026-10-20T13:00:00Z", texto: "x", agora: AGORA }), "Escreva a justificativa (5 letras ou mais).");
  assert.equal(erroNovaData({ novaIso: "2026-10-20T13:00:00Z", texto: "ok", rotuloTexto: "o motivo", agora: AGORA }), "Escreva o motivo (5 letras ou mais).");
  assert.equal(erroNovaData({ ...base, novaIso: "2026-10-20T13:00:00Z", atualIso: "2026-10-23T17:00:00Z", dataInspecao: "2026-10-01" }), null);
});

test("dia em São Paulo e ida e volta do datetime-local", () => {
  assert.equal(diaSP("2026-10-21T02:00:00Z"), "2026-10-20"); // 23h do dia 20 em SP
  const iso = doInputLocal("2026-10-23T14:00");
  assert.equal(paraInputLocal(iso), "2026-10-23T14:00");
  assert.equal(doInputLocal(""), "");
  assert.equal(paraInputLocal(null), "");
});

test("pendente e última recusa", () => {
  const s = (id: string, status: SolicitacaoConclusao["status"], em: string) =>
    ({ id_solicitacao: id, status, solicitado_em: em }) as SolicitacaoConclusao;
  const lista = [s("a", "RECUSADA", "2026-12-01"), s("b", "PENDENTE", "2026-12-02")];
  assert.equal(pendente(lista)?.id_solicitacao, "b");
  assert.equal(ultimaRecusa(lista), null);
  assert.equal(ultimaRecusa([s("a", "ATENDIDA", "2026-12-01"), s("c", "RECUSADA", "2026-12-03")])?.id_solicitacao, "c");
  assert.equal(pendente([]), null);
});
