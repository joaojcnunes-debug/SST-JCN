import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { AJUDA_ORCAMENTOS, PERGUNTAS_ORCAMENTOS, GRUPO_GESTOR, filtrarAjuda } from "./ajuda-conteudo";

// Ajuda do Orçamentos (0.3.419).

test("ids únicos e todo tópico com grupo, título e texto", () => {
  const todos = [...AJUDA_ORCAMENTOS, ...PERGUNTAS_ORCAMENTOS];
  assert.equal(new Set(todos.map((t) => t.id)).size, todos.length, "ids repetidos");
  for (const t of todos) assert.ok(t.grupo && t.titulo && t.blocos.length, t.id);
});

test("todo item do menu do Orçamentos tem um tópico na Ajuda (tela nova = tópico novo)", () => {
  const layout = readFileSync(join(process.cwd(), "app", "(comercial)", "layout.tsx"), "utf8");
  const rotulos = [...layout.matchAll(/href: "\/comercial-orcamentos[^"]*", label: "([^"]+)"/g)].map((m) => m[1]).filter((r) => r !== "Ajuda");
  assert.ok(rotulos.length >= 12, `menu lido: ${rotulos.join(", ")}`);
  const titulos = AJUDA_ORCAMENTOS.map((t) => t.titulo.toLowerCase());
  const semTopico = rotulos.filter((r) => !titulos.some((t) => t.startsWith(r.toLowerCase())));
  assert.deepEqual(semTopico, [], "tela do menu sem tópico na Ajuda");
});

test("as telas do gestor ficam no grupo com cadeado", () => {
  for (const id of ["base-custos", "clinicas", "equipamentos", "laboratorios", "produtos", "painel", "assistente-ia", "permissoes"]) {
    assert.equal(AJUDA_ORCAMENTOS.find((t) => t.id === id)?.grupo, GRUPO_GESTOR, id);
  }
});

test("a busca acha os assuntos que a equipe procura", () => {
  assert.ok(filtrarAjuda(AJUDA_ORCAMENTOS, "pedir aprovacao").some((t) => t.id === "desconto"));
  assert.ok(filtrarAjuda(AJUDA_ORCAMENTOS, "piso semaforo").some((t) => t.id === "preco-sugerido"));
  assert.ok(filtrarAjuda(AJUDA_ORCAMENTOS, "versao nova").some((t) => t.id === "pdf-situacoes"));
  assert.ok(filtrarAjuda(AJUDA_ORCAMENTOS, "isento").some((t) => t.id === "tabela-exames"));
  assert.ok(filtrarAjuda(PERGUNTAS_ORCAMENTOS, "estimados").some((t) => t.id === "faq-estimado"));
});
