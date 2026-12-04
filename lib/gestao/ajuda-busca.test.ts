import { test } from "node:test";
import assert from "node:assert/strict";
import { filtrarAjuda, type TopicoAjuda } from "./ajuda-busca";

const topicos: TopicoAjuda[] = [
  { id: "a", grupo: "Tarefas", titulo: "Subtarefas", blocos: [{ tipo: "p", texto: "Divida a tarefa em **etapas**." }] },
  { id: "b", grupo: "Acessos", titulo: "Equipes", resumo: "Quem vê o quê", blocos: [{ tipo: "tabela", cabecalho: ["Papel"], linhas: [["Gestor da lista"]] }] },
];

test("busca vazia devolve tudo", () => {
  assert.equal(filtrarAjuda(topicos, "  ").length, 2);
});

test("busca sem acento, sem caixa, em título, texto e tabela; todas as palavras", () => {
  assert.deepEqual(filtrarAjuda(topicos, "ETAPAS").map((t) => t.id), ["a"]);
  assert.deepEqual(filtrarAjuda(topicos, "quem ve").map((t) => t.id), ["b"]);
  assert.deepEqual(filtrarAjuda(topicos, "gestor lista").map((t) => t.id), ["b"]);
  assert.deepEqual(filtrarAjuda(topicos, "gestor etapas").map((t) => t.id), []);
});

test("o conteúdo real: ids únicos, todo tópico com texto e grupo; a busca acha equipes e prazo", async () => {
  const { AJUDA_GESTAO, PERGUNTAS_GESTAO } = await import("./ajuda-conteudo");
  const todos = [...AJUDA_GESTAO, ...PERGUNTAS_GESTAO];
  assert.equal(new Set(todos.map((t) => t.id)).size, todos.length, "ids repetidos");
  for (const t of todos) assert.ok(t.grupo && t.titulo && t.blocos.length, t.id);
  assert.ok(filtrarAjuda(AJUDA_GESTAO, "papel padrao").some((t) => t.id === "acessos-equipes"));
  assert.ok(filtrarAjuda(AJUDA_GESTAO, "google agenda").some((t) => t.id === "agenda"));
  assert.ok(filtrarAjuda(AJUDA_GESTAO, "por espaco e lista").some((t) => t.id === "acessos-por-lugar"), "0.3.358");
  assert.ok(filtrarAjuda(AJUDA_GESTAO, "acesso direto").some((t) => t.id === "acessos-compartilhar"), "0.3.359");
  assert.ok(filtrarAjuda(AJUDA_GESTAO, "buscar equipe").some((t) => t.id === "acessos-equipes"), "0.3.363");
  assert.ok(filtrarAjuda(AJUDA_GESTAO, "pular equipe").some((t) => t.id === "acessos-equipes"), "0.3.365");
  assert.ok(filtrarAjuda(AJUDA_GESTAO, "manter so as proprias").some((t) => t.id === "acessos-equipes"), "0.3.366");
  assert.ok(filtrarAjuda(AJUDA_GESTAO, "tira o acesso direto").some((t) => t.id === "acessos-equipes"), "0.3.367");
});
