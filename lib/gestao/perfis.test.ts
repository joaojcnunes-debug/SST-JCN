import { test } from "node:test";
import assert from "node:assert/strict";
import { equipesDaPessoa, normalizarPerfil, planoEntrada, sugerirPerfis, type PerfilAcesso } from "./perfis";

const membros = [
  { id_equipe: "T1", usuario_email: "Ana@x.com", papel: "membro" as const, nivel: "edit_all" as const },
  { id_equipe: "T2", usuario_email: "ana@x.com", papel: "supervisor" as const, nivel: null },
  { id_equipe: "T1", usuario_email: "bia@x.com", papel: "membro" as const, nivel: "view_all" as const },
];

test("copiar: as equipes da pessoa com papel e nível (nível vazio = full, o padrão da coluna)", () => {
  assert.deepEqual(equipesDaPessoa("ANA@x.com", membros), [
    { id_equipe: "T1", papel: "membro", nivel: "edit_all" },
    { id_equipe: "T2", papel: "supervisor", nivel: "full" },
  ]);
});

test("plano de entrada: entra, muda só o diferente, igual não grava, não tira de nenhuma equipe", () => {
  const { passos, previa } = planoEntrada("bia@x.com", equipesDaPessoa("ana@x.com", membros), membros);
  assert.deepEqual(previa.map((p) => [p.id_equipe, p.situacao]), [["T1", "muda"], ["T2", "entra"]]);
  assert.deepEqual(previa[0].antes, { papel: "membro", nivel: "view_all" });
  assert.deepEqual(passos, [
    { op: "nivel_membro", id_equipe: "T1", email: "bia@x.com", nivel: "edit_all" },
    { op: "entrar_equipe", id_equipe: "T2", email: "bia@x.com", papel: "supervisor" },
  ]);
  const igual = planoEntrada("ana@x.com", equipesDaPessoa("ana@x.com", membros), membros);
  assert.equal(igual.passos.length, 0);
  assert.deepEqual(igual.previa.map((p) => p.situacao), ["igual", "igual"]);
});

test("plano de entrada: quem entra com nível diferente de full ganha o passo do nível; equipe repetida conta uma vez", () => {
  const { passos } = planoEntrada("caio@x.com", [
    { id_equipe: "T9", papel: "membro", nivel: "comment" },
    { id_equipe: "T9", papel: "membro", nivel: "full" },
  ], membros);
  assert.deepEqual(passos.map((p) => p.op), ["entrar_equipe", "nivel_membro"]);
});

test("sugestão pelo cargo ou função, sem acento e sem caixa", () => {
  const perfis: PerfilAcesso[] = [
    { id: "1", nome: "Técnico", descricao: null, equipes: [], unidades: null, cargos: ["Técnico de Segurança"] },
    { id: "2", nome: "Comercial", descricao: null, equipes: [], unidades: null, cargos: ["vendedor"] },
  ];
  assert.deepEqual(sugerirPerfis(perfis, "tecnico de seguranca", null).map((p) => p.id), ["1"]);
  assert.deepEqual(sugerirPerfis(perfis, null, " Vendedor ").map((p) => p.id), ["2"]);
  assert.deepEqual(sugerirPerfis(perfis, null, null), []);
});

test("perfil do banco: equipe sem id sai; papel e nível têm padrão", () => {
  const p = normalizarPerfil({ id: "x", nome: "N", equipes: [{ id_equipe: "T1" }, { papel: "membro" }, { id_equipe: "T2", papel: "supervisor", nivel: "view" }], unidades: null, cargos: null });
  assert.deepEqual(p.equipes, [
    { id_equipe: "T1", papel: "membro", nivel: "edit_all" },
    { id_equipe: "T2", papel: "supervisor", nivel: "view" },
  ]);
  assert.deepEqual(p.cargos, []);
});
