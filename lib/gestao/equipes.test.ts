import { test } from "node:test";
import assert from "node:assert/strict";
import { contagemPadrao, nivelMaisComum, padraoDaEquipe } from "./equipes";

const membros = [
  { id_equipe: "T1", usuario_email: "a@x", nivel: "edit_all" as const },
  { id_equipe: "T1", usuario_email: "b@x", nivel: "edit_all" as const },
  { id_equipe: "T1", usuario_email: "c@x", nivel: null },
  { id_equipe: "T2", usuario_email: "d@x", nivel: "view_all" as const },
];

test("o papel mais comum da equipe (nível vazio conta como full); sem membros, Editor de todas", () => {
  assert.equal(nivelMaisComum("T1", membros), "edit_all");
  assert.equal(nivelMaisComum("T2", membros), "view_all");
  assert.equal(nivelMaisComum("T9", membros), "edit_all");
});

test("o padrão gravado vale; sem ele, o mais comum", () => {
  assert.equal(padraoDaEquipe({ id: "T1", nivel_padrao: "comment_all" }, membros), "comment_all");
  assert.equal(padraoDaEquipe({ id: "T1" }, membros), "edit_all");
});

test("quem está no padrão e quem é exceção", () => {
  assert.deepEqual(contagemPadrao({ id: "T1", nivel_padrao: "edit_all" }, membros), { padrao: "edit_all", noPadrao: 2, excecoes: 1 });
  assert.deepEqual(contagemPadrao({ id: "T1", nivel_padrao: "full" }, membros), { padrao: "full", noPadrao: 1, excecoes: 2 });
});
