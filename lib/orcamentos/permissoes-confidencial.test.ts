// 0.3.425 (v432): o Comercial confidencial — marcar e desmarcar as permissões na tela.
import { test } from "node:test";
import assert from "node:assert/strict";
import { marcarPermissao, SEM_PERMISSAO } from "@/lib/orcamentos/permissoes";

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

test("Gerenciar permissões não muda pela tela", () => {
  assert.equal(marcarPermissao(SEM_PERMISSAO, "permissoes", true).permissoes, false);
});

test("Mudar preços do catálogo continua ligando Ver custo e margem", () => {
  const p = marcarPermissao(SEM_PERMISSAO, "catalogo", true);
  assert.equal(p.ver_custos, true);
  assert.equal(p.acessar, true);
});
