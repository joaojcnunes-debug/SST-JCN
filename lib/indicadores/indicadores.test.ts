import { test } from "node:test";
import assert from "node:assert/strict";
import {
  STATUS_APRECIACAO, STATUS_INSPECAO, STATUS_NC_TRATATIVA, STATUS_AEP, ehConcluido, ehExcluido, ehPendente,
  plural, rotuloDoCard, ROTULO_PADRAO,
} from "./status";
import { inicioJanelaSP, mesSP, somarDias } from "./datas";

test("status vazio não é pendente nem concluído (decisão D)", () => {
  for (const s of [null, undefined, ""]) {
    assert.equal(ehPendente(STATUS_INSPECAO, s), false);
    assert.equal(ehConcluido(STATUS_INSPECAO, s), false);
  }
});

test("grafia exata: CONCLUIDA na inspeção, CONCLUIDO na AEP", () => {
  assert.equal(ehConcluido(STATUS_INSPECAO, "CONCLUIDA"), true);
  assert.equal(ehConcluido(STATUS_INSPECAO, "CONCLUIDO"), false);
  assert.equal(ehConcluido(STATUS_AEP, "CONCLUIDO"), true);
  assert.equal(ehPendente(STATUS_AEP, "EM_ANDAMENTO"), true);
  assert.equal(ehPendente(STATUS_INSPECAO, "rascunho"), false);
});

test("exclusão lógica e apreciação só conclui ao finalizar", () => {
  assert.equal(ehExcluido(STATUS_INSPECAO, "DELETADA"), true);
  assert.equal(ehPendente(STATUS_INSPECAO, "DELETADA"), false);
  assert.equal(ehExcluido(STATUS_APRECIACAO, "DELETADA"), false);
  assert.equal(ehPendente(STATUS_APRECIACAO, "RASCUNHO"), true);
  assert.equal(ehConcluido(STATUS_APRECIACAO, "FINALIZADO"), true);
});

test("tratativa de NC: aberta e em tratamento são pendentes", () => {
  assert.equal(ehPendente(STATUS_NC_TRATATIVA, "ABERTA"), true);
  assert.equal(ehPendente(STATUS_NC_TRATATIVA, "EM_TRATAMENTO"), true);
  assert.equal(ehPendente(STATUS_NC_TRATATIVA, "ENCERRADA"), false);
});

test("rótulos dos cards", () => {
  assert.equal(plural(1, rotuloDoCard("conformidade").pendente), "1 em rascunho");
  assert.equal(plural(7, rotuloDoCard("nao_conformidade").pendente), "7 NCs abertas");
  assert.equal(plural(1, rotuloDoCard("nao_conformidade").pendente), "1 NC aberta");
  assert.equal(plural(39, rotuloDoCard("analise_quimicos").recente), "39 analisados (30d)");
  assert.equal(rotuloDoCard("psicossocial"), ROTULO_PADRAO);
  assert.equal(ROTULO_PADRAO.selo, "Total de registros");
});

test("janela de 30 dias começa à meia-noite de São Paulo", () => {
  // 05/12/2026 às 23:30 em SP = 06/12 02:30 UTC: o "hoje" ainda é 05/12.
  const agora = new Date("2026-12-06T02:30:00Z");
  assert.equal(inicioJanelaSP(30, agora), "2026-11-05T00:00:00-03:00");
  assert.equal(inicioJanelaSP(0, agora), "2026-12-05T00:00:00-03:00");
});

test("somarDias atravessa mês e ano", () => {
  assert.equal(somarDias("2026-03-01", -1), "2026-02-28");
  assert.equal(somarDias("2026-12-31", 1), "2027-01-01");
});

test("mês em São Paulo", () => {
  assert.equal(mesSP("2026-12-01T01:00:00Z"), "2026-11"); // 30/11 22h em SP
  assert.equal(mesSP("2026-12-01"), "2026-12");
});

test("escopo: Técnico x unidade ativa", async () => {
  const { idsDoEscopo } = await import("./escopo");
  assert.equal(idsDoEscopo(null, null), null);
  assert.deepEqual(idsDoEscopo(["A", "B"], null), ["A", "B"]);
  assert.deepEqual(idsDoEscopo(null, ["B", "C"]), ["B", "C"]);
  assert.deepEqual(idsDoEscopo(["A", "B"], ["B", "C"]), ["B"]);
  assert.deepEqual(idsDoEscopo(["A"], ["C"]), []);
});
