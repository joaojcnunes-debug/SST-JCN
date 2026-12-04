import { test } from "node:test";
import assert from "node:assert/strict";
import { contagemPadrao, filtrarEquipes, nivelMaisComum, padraoDaEquipe } from "./equipes";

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

test("busca de equipe (0.3.363): pelo nome ou por quem está nela, sem acento nem caixa; vazia = todas", () => {
  const equipes = [
    { id: "E1", nome: "Teresópolis" },
    { id: "E2", nome: "Comercial" },
    { id: "E3", nome: "Fiscalização" },
  ];
  const membros = [
    { id_equipe: "E2", usuario_email: "ana@x.com" },
    { id_equipe: "E3", usuario_email: "ANA@x.com" },
    { id_equipe: "E1", usuario_email: "joao@x.com" },
  ];
  const nomes = new Map([["ana@x.com", "Ana Clara"], ["joao@x.com", "João Marcos"]]);
  assert.deepEqual(filtrarEquipes(equipes, "  ", membros, nomes).map((e) => e.id), ["E1", "E2", "E3"]);
  assert.deepEqual(filtrarEquipes(equipes, "TERESOPOLIS", membros, nomes).map((e) => e.id), ["E1"]);
  assert.deepEqual(filtrarEquipes(equipes, "ana clara", membros, nomes).map((e) => e.id), ["E2", "E3"]);
  assert.deepEqual(filtrarEquipes(equipes, "joao", membros, nomes).map((e) => e.id), ["E1"]);
  assert.deepEqual(filtrarEquipes(equipes, "fisca", membros, nomes).map((e) => e.id), ["E3"]);
  assert.deepEqual(filtrarEquipes(equipes, "zzz", membros, nomes), []);
});
