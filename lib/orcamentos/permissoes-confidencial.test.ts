// 0.3.425 (v432): o Comercial confidencial — marcar e desmarcar as permissões na tela.
import { test } from "node:test";
import assert from "node:assert/strict";
import { marcarPermissao, podeMexerNaLinha, SEM_PERMISSAO } from "@/lib/orcamentos/permissoes";

test("marcar Editar já liga Acessar", () => {
  const p = marcarPermissao(SEM_PERMISSAO, "editar", true);
  assert.equal(p.editar, true);
  assert.equal(p.acessar, true);
  assert.equal(p.excluir, false);
});

test("desmarcar Acessar tira tudo, menos Gerenciar permissões", () => {
  const cheio = { ...SEM_PERMISSAO, acessar: true, editar: true, excluir: true, ver_custos: true, painel: true, permissoes: true };
  const p = marcarPermissao(cheio, "acessar", false);
  assert.equal(p.acessar, false);
  assert.equal(p.editar, false);
  assert.equal(p.excluir, false);
  assert.equal(p.ver_custos, false);
  assert.equal(p.painel, false);
  assert.equal(p.permissoes, true);
});

test("Gerenciar permissões não muda pela tela para quem não é o dono", () => {
  assert.equal(marcarPermissao(SEM_PERMISSAO, "permissoes", true).permissoes, false);
});

test("Mudar preços do catálogo continua ligando Ver custo e margem", () => {
  const p = marcarPermissao(SEM_PERMISSAO, "catalogo", true);
  assert.equal(p.ver_custos, true);
  assert.equal(p.acessar, true);
});

// 0.3.429 (v435): o dono passa "Gerenciar permissões" a pessoas de confiança.
test("o dono marca Gerenciar permissões e já liga Acessar", () => {
  const p = marcarPermissao(SEM_PERMISSAO, "permissoes", true, true);
  assert.equal(p.permissoes, true);
  assert.equal(p.acessar, true);
  assert.equal(marcarPermissao(p, "permissoes", false, true).permissoes, false);
});

test("o dono desmarca Acessar e tira também Gerenciar permissões", () => {
  const p = marcarPermissao({ ...SEM_PERMISSAO, acessar: true, permissoes: true }, "acessar", false, true);
  assert.equal(p.permissoes, false);
});

test("linha do dono nunca muda; de outro gestor só o dono muda", () => {
  assert.equal(podeMexerNaLinha({ dono: true, permissoes: true }, true), false);
  assert.equal(podeMexerNaLinha({ dono: false, permissoes: true }, true), true);
  assert.equal(podeMexerNaLinha({ dono: false, permissoes: true }, false), false);
  assert.equal(podeMexerNaLinha({ dono: false, permissoes: false }, false), true);
});
