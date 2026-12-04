import { test } from "node:test";
import assert from "node:assert/strict";
import { contagemPadrao, diretosQueLimitam, filtrarEquipes, listasQuePerde, nivelMaisComum, padraoDaEquipe } from "./equipes";
import { montarArvore } from "./acessos";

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

test("listas que a pessoa deixa de ver ao sair da equipe (0.3.366): só as que nenhuma outra equipe dela nem acesso direto cobre", () => {
  const arv = montarArvore(
    [{ id: "E1", nome: "Geral", ordem: 1 }],
    [{ id: "P1", id_espaco: "E1", nome: "Chabra", ordem: 0 }],
    [
      { id_quadro: "Q1", nome: "Teresópolis", id_espaco: "E1", id_pasta: "P1" },
      { id_quadro: "Q2", nome: "Agenda Teresópolis", id_espaco: "E1", id_pasta: "P1" },
      { id_quadro: "Q3", nome: "Friburgo", id_espaco: "E1", id_pasta: "P1" },
    ],
  );
  const grants = [
    { id: "g1", id_equipe: "TERE", recurso_tipo: "folder", recurso_id: "P1" },
    { id: "g2", id_equipe: "AGENDA", recurso_tipo: "list", recurso_id: "Q2" },
    { id: "d1", usuario_email: "Claudia@x.com", recurso_tipo: "list", recurso_id: "Q3", nivel: "edit" as const },
  ];
  assert.deepEqual(listasQuePerde(arv, "TERE", "claudia@x.com", grants, new Set(["AGENDA"])).map((l) => l.id), ["Q1"]);
  assert.deepEqual(listasQuePerde(arv, "TERE", "claudia@x.com", grants, new Set()).map((l) => l.id).sort(), ["Q1", "Q2"], "equipe inativa/sem a pessoa não segura");
  assert.deepEqual(listasQuePerde(arv, "OUTRA", "claudia@x.com", grants, new Set()), []);
});

test("acesso direto que limita quem entra na equipe (0.3.367): só o mais específico que o da equipe", () => {
  const arv = montarArvore(
    [{ id: "E1", nome: "Geral", ordem: 1 }],
    [{ id: "P1", id_espaco: "E1", nome: "Chabra", ordem: 0 }],
    [
      { id_quadro: "Q1", nome: "Teresópolis", id_espaco: "E1", id_pasta: "P1" },
      { id_quadro: "Q2", nome: "Friburgo", id_espaco: "E1", id_pasta: "P1" },
      { id_quadro: "Q3", nome: "Solta", id_espaco: null, id_pasta: null },
    ],
  );
  const grants = [
    { id: "g1", id_equipe: "NOVA", recurso_tipo: "folder", recurso_id: "P1" },
    { id: "g2", id_equipe: "NOVA", recurso_tipo: "list", recurso_id: "Q2" },
    { id: "d1", usuario_email: "Claudia@x.com", recurso_tipo: "list", recurso_id: "Q1", nivel: "edit" as const },
    { id: "d2", usuario_email: "claudia@x.com", recurso_tipo: "list", recurso_id: "Q2", nivel: "edit" as const },
    { id: "d3", usuario_email: "claudia@x.com", recurso_tipo: "list", recurso_id: "Q3", nivel: "edit" as const },
  ];
  // Q1: equipe pela pasta, direto na lista → limita. Q2: equipe também na lista → somam. Q3: equipe não alcança.
  assert.deepEqual(diretosQueLimitam(arv, "NOVA", "claudia@x.com", grants).map((x) => [x.id, x.nome, x.nivel]), [["Q1", "Teresópolis", "edit"]]);
  assert.deepEqual(diretosQueLimitam(arv, "OUTRA", "claudia@x.com", grants), []);
});
