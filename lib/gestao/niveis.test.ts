import { test } from "node:test";
import assert from "node:assert/strict";
import {
  NIVEIS_ORDENADOS,
  eixosDoNivel,
  nivelDosEixos,
  nivelPodeComentar,
  nivelPodeEditar,
  nivelPodeVer,
  nivelPodeConfigurar,
  nivelVeTodas,
  nivelDoPapel,
  papelDoNivel,
  rotuloNivel,
  type AcaoNivel,
  type AlcanceNivel,
} from "./niveis";

test("níveis antigos mantêm o significado do banco (full edita e vê todas; edit vê só as dele)", () => {
  assert.deepEqual(eixosDoNivel("full"), { alcance: "todas", acao: "gerir" });
  assert.deepEqual(eixosDoNivel("edit"), { alcance: "proprias", acao: "editar" });
  assert.deepEqual(eixosDoNivel("view"), { alcance: "proprias", acao: "ver" });
  assert.deepEqual(eixosDoNivel("comment"), { alcance: "proprias", acao: "comentar" });
});

test("os dois eixos cobrem as 6 combinações, cada uma num nível só", () => {
  const vistos = new Set<string>();
  for (const alcance of ["todas", "proprias"] as AlcanceNivel[]) {
    for (const acao of ["ver", "comentar", "editar"] as AcaoNivel[]) {
      const n = nivelDosEixos(alcance, acao);
      assert.deepEqual(eixosDoNivel(n), { alcance, acao });
      vistos.add(n);
    }
  }
  assert.equal(vistos.size, 6);
  // v381: e o Gestor da lista (gerir), que só existe vendo todas.
  assert.equal(nivelDosEixos("todas", "gerir"), "full");
  assert.equal(nivelDosEixos("proprias", "gerir"), "full");
  assert.deepEqual([...vistos, "full"].sort(), [...NIVEIS_ORDENADOS].sort());
});

test("v381: papéis com nome e a chave só as próprias", () => {
  assert.equal(nivelDoPapel("editor", false), "edit_all");
  assert.equal(nivelDoPapel("editor", true), "edit");
  assert.equal(nivelDoPapel("leitor", false), "view_all");
  assert.equal(nivelDoPapel("comentarista", true), "comment");
  assert.equal(nivelDoPapel("gestor", true), "full", "Gestor da lista sempre vê todas");
  assert.equal(papelDoNivel("edit_all"), "editor");
  assert.equal(papelDoNivel("full"), "gestor");
  assert.equal(nivelVeTodas("edit_all"), true);
  assert.equal(nivelPodeEditar("edit_all"), true);
  assert.equal(nivelPodeConfigurar("edit_all"), false, "Editor de todas não configura a lista");
  assert.equal(nivelPodeConfigurar("full"), true);
  assert.equal(nivelPodeEditar("full"), true);
  assert.equal(nivelPodeComentar("full"), true);
});

test("capacidades: view_all vê tudo mas não comenta nem edita; comment_all comenta", () => {
  assert.equal(nivelVeTodas("view_all"), true);
  assert.equal(nivelPodeEditar("view_all"), false);
  assert.equal(nivelPodeComentar("view_all"), false);
  assert.equal(nivelPodeComentar("comment_all"), true);
  assert.equal(nivelPodeEditar("comment_all"), false);
  assert.equal(nivelVeTodas("edit"), false);
  assert.equal(nivelPodeEditar("edit"), true);
  assert.equal(nivelPodeVer(null), false);
  assert.equal(nivelPodeEditar(undefined), false);
});

test("rótulo curto diz o alcance e a ação", () => {
  assert.equal(rotuloNivel("full"), "Gestor da lista");
  assert.equal(rotuloNivel("edit_all"), "Editor · todas as tarefas");
  assert.equal(rotuloNivel("view"), "Leitor · só as próprias");
});
