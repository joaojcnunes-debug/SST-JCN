import { test } from "node:test";
import assert from "node:assert/strict";
import {
  cadeiaDoRecurso,
  equipesDoRecurso,
  listasCobertas,
  rotuloHeranca,
  resumoDoRecurso,
  pessoasDoRecurso,
  chaveRecurso,
  descreverOrigem,
  ehGrupoSemEspaco,
  filtrarArvore,
  indiceRecursos,
  lerChave,
  montarArvore,
  origensComEfeito,
  planoCopia,
  type GrantPessoa,
} from "./acessos";

const espacos = [
  { id: "E2", nome: "Setores", ordem: 2 },
  { id: "E1", nome: "Unidades", ordem: 1 },
];
const pastas = [{ id: "P1", id_espaco: "E1", nome: "Serra", ordem: 0 }];
const listas = [
  { id_quadro: "Q1", nome: "Teresópolis", id_espaco: "E1", id_pasta: "P1" },
  { id_quadro: "Q2", nome: "Campos", id_espaco: "E1", id_pasta: null },
  { id_quadro: "Q3", nome: "Comercial", id_espaco: "E2", id_pasta: null },
  { id_quadro: "Q4", nome: "Solta", id_espaco: null, id_pasta: null },
  { id_quadro: "Q5", nome: "Meu Quadro — Ana", id_espaco: null, id_pasta: null, dono_email: "ana@x.com" },
];

test("árvore: espaços na ordem, pasta com as listas dela, lista sem espaço à parte e sem quadro pessoal", () => {
  const arv = montarArvore(espacos, pastas, listas);
  assert.deepEqual(arv.map((e) => e.nome), ["Unidades", "Setores", "Sem espaço"]);
  assert.deepEqual(arv[0].pastas[0].listas.map((l) => l.id), ["Q1"]);
  assert.deepEqual(arv[0].listas.map((l) => l.id), ["Q2"]);
  assert.equal(ehGrupoSemEspaco(arv[2]), true);
  assert.deepEqual(arv[2].listas.map((l) => l.id), ["Q4"], "o Meu Quadro não entra");
});

test("busca: casa no espaço mantém tudo; casa na lista mantém só o caminho até ela (sem acento)", () => {
  const arv = montarArvore(espacos, pastas, listas);
  assert.equal(filtrarArvore(arv, "unidades")[0].pastas[0].listas.length, 1);
  const r = filtrarArvore(arv, "teresopolis");
  assert.equal(r.length, 1);
  assert.deepEqual(r[0].pastas[0].listas.map((l) => l.id), ["Q1"]);
  assert.equal(r[0].listas.length, 0);
  assert.equal(filtrarArvore(arv, "nada disso").length, 0);
});

test("índice dá nome e caminho; chave vai e volta", () => {
  const ix = indiceRecursos(montarArvore(espacos, pastas, listas));
  assert.equal(ix.get(chaveRecurso("list", "Q1"))?.caminho, "Unidades › Serra › Teresópolis");
  assert.equal(ix.get(chaveRecurso("folder", "P1"))?.caminho, "Unidades › Serra");
  assert.equal(ix.get(chaveRecurso("list", "Q4"))?.caminho, "Solta");
  assert.deepEqual(lerChave("folder:abc:1"), { tipo: "folder", id: "abc:1" });
});

test("v383: origem aberta sempre vale e se descreve", () => {
  const r = origensComEfeito([
    { tipo: "equipe", equipe: "T", recurso: "list", nome_recurso: "Q1", nivel: "edit_all" },
    { tipo: "aberta", recurso: "space", nome_recurso: "Unidades", nivel: "view_all" },
  ]);
  assert.deepEqual(r.map((o) => o.efeito), ["vale", "vale"]);
  assert.equal(descreverOrigem(r[1]), "Aberta para toda a Gestão (espaço Unidades)");
});

test("origem que manda: a lista vale mais que o espaço; restritivo é teto; gestor vale", () => {
  const r = origensComEfeito([
    { tipo: "equipe", equipe: "Serra", recurso: "list", nome_recurso: "Teresópolis", nivel: "comment" },
    { tipo: "direto", recurso: "space", nome_recurso: "Unidades", nivel: "view_all" },
    { tipo: "direto", recurso: "space", nome_recurso: "Unidades", nivel: "view", restritivo: true },
  ]);
  assert.deepEqual(r.map((o) => o.efeito), ["vale", "sem_efeito", "teto"]);
  assert.equal(origensComEfeito([{ tipo: "gestor" }])[0].efeito, "vale");
  assert.equal(descreverOrigem(r[0]), "Equipe Serra · na lista Teresópolis");
  assert.equal(descreverOrigem(r[1]), "Direto no espaço Unidades");
});

test("copiar acessos: só os diretos da origem, sem restritivo/tarefa/equipe, pulando o que o alvo já tem", () => {
  const grants: GrantPessoa[] = [
    { usuario_email: "Ana@x.com", recurso_tipo: "space", recurso_id: "E1", nivel: "view_all" },
    { usuario_email: "ana@x.com", recurso_tipo: "list", recurso_id: "Q3", nivel: "edit" },
    { usuario_email: "ana@x.com", recurso_tipo: "list", recurso_id: "Q2", nivel: "view", restritivo: true },
    { usuario_email: "ana@x.com", recurso_tipo: "task", recurso_id: "T1", nivel: "edit" },
    { usuario_email: null, id_equipe: "EQ", recurso_tipo: "list", recurso_id: "Q1", nivel: "full" },
    { usuario_email: "bia@x.com", recurso_tipo: "list", recurso_id: "Q3", nivel: "edit" },
  ];
  const p = planoCopia("ana@x.com", ["bia@x.com", "ana@x.com", "caio@x.com"], grants);
  assert.deepEqual(
    p.map((x) => `${x.alvo} ${x.tipo}:${x.id} ${x.nivel}`),
    ["bia@x.com space:E1 view_all", "caio@x.com space:E1 view_all", "caio@x.com list:Q3 edit"],
  );
});

// ── 0.3.351: Compartilhar a partir do recurso ────────────────────────────────────────────────────

test("cadeia do recurso: lista › pasta › espaço; lista solta só com o espaço; desconhecido fica sozinho", () => {
  const arv = montarArvore(espacos, pastas, listas);
  assert.deepEqual(cadeiaDoRecurso(arv, "list", "Q1").map((r) => `${r.tipo}:${r.id}`), ["list:Q1", "folder:P1", "space:E1"]);
  assert.deepEqual(cadeiaDoRecurso(arv, "list", "Q2").map((r) => `${r.tipo}:${r.id}`), ["list:Q2", "space:E1"]);
  assert.deepEqual(cadeiaDoRecurso(arv, "list", "Q4").map((r) => `${r.tipo}:${r.id}`), ["list:Q4"], "lista sem espaço");
  assert.deepEqual(cadeiaDoRecurso(arv, "folder", "P1").map((r) => r.id), ["P1", "E1"]);
  assert.deepEqual(cadeiaDoRecurso(arv, "list", "Q5").map((r) => r.id), ["Q5"], "Meu Quadro não está na árvore");
});

test("listas cobertas: o espaço cobre as soltas e as das pastas", () => {
  const arv = montarArvore(espacos, pastas, listas);
  assert.deepEqual(listasCobertas(arv, "space", "E1").map((l) => l.id).sort(), ["Q1", "Q2"]);
  assert.deepEqual(listasCobertas(arv, "folder", "P1").map((l) => l.id), ["Q1"]);
  assert.deepEqual(listasCobertas(arv, "list", "Q3").map((l) => l.id), ["Q3"]);
});

test("equipes do recurso: aqui e herdadas, a mais específica vence, restritivo e pessoa ficam de fora", () => {
  const arv = montarArvore(espacos, pastas, listas);
  const grants = [
    { id: "g1", id_equipe: "T1", recurso_tipo: "space", recurso_id: "E1" },
    { id: "g2", id_equipe: "T2", recurso_tipo: "list", recurso_id: "Q1" },
    { id: "g3", id_equipe: "T1", recurso_tipo: "list", recurso_id: "Q1" },
    { id: "g4", id_equipe: "T3", recurso_tipo: "folder", recurso_id: "P1", restritivo: true },
    { id: "g5", id_equipe: null, recurso_tipo: "list", recurso_id: "Q1" },
    { id: "g6", id_equipe: "T4", recurso_tipo: "space", recurso_id: "E2" },
  ];
  const r = equipesDoRecurso(arv, "list", "Q1", grants);
  assert.deepEqual(r.map((x) => [x.id_equipe, x.aqui, x.grant.id]), [["T2", true, "g2"], ["T1", true, "g3"]]);
  const r2 = equipesDoRecurso(arv, "list", "Q2", grants);
  assert.deepEqual(r2.map((x) => [x.id_equipe, x.aqui, rotuloHeranca(x.de)]), [["T1", false, "herdado do espaço Unidades"]]);
});

test("resumo do recurso (0.3.358): equipes ativas, pessoas sem repetir e aberto próprio ou do espaço", () => {
  const arv = montarArvore(espacos, pastas, listas);
  const grants = [
    { id: "g1", id_equipe: "T1", recurso_tipo: "space", recurso_id: "E1" },
    { id: "g2", id_equipe: "T2", recurso_tipo: "list", recurso_id: "Q1" },
    { id: "g3", id_equipe: "T9", recurso_tipo: "list", recurso_id: "Q1" },
  ];
  const ativas = new Set(["T1", "T2"]);
  const membros = [
    { id_equipe: "T1", usuario_email: "ana@x.com" },
    { id_equipe: "T2", usuario_email: "ANA@x.com" },
    { id_equipe: "T2", usuario_email: "bia@x.com" },
    { id_equipe: "T9", usuario_email: "caio@x.com" },
  ];
  const abertos = new Map([["space:E1", "view_all" as const], ["list:Q3", "edit_all" as const]]);
  assert.deepEqual(resumoDoRecurso(arv, "list", "Q1", grants, ativas, membros, abertos), { equipes: 2, diretas: 0, pessoas: 2, aberta: "view_all", abertaHerdada: true });
  assert.deepEqual(resumoDoRecurso(arv, "space", "E1", grants, ativas, membros, abertos), { equipes: 1, diretas: 0, pessoas: 1, aberta: "view_all", abertaHerdada: false });
  assert.deepEqual(resumoDoRecurso(arv, "list", "Q3", grants, ativas, membros, abertos), { equipes: 0, diretas: 0, pessoas: 0, aberta: "edit_all", abertaHerdada: false });
  assert.deepEqual(resumoDoRecurso(arv, "folder", "P1", grants, ativas, membros, new Map()), { equipes: 1, diretas: 0, pessoas: 1, aberta: null, abertaHerdada: false });
});

test("pessoas com acesso direto (0.3.359): aqui e herdadas, a mais específica vence; equipe e restritivo ficam de fora; entram no resumo", () => {
  const arv = montarArvore(espacos, pastas, listas);
  const grants = [
    { id: "d1", usuario_email: "Ana@x.com", recurso_tipo: "space", recurso_id: "E1", nivel: "view_all" as const },
    { id: "d2", usuario_email: "ana@x.com", recurso_tipo: "list", recurso_id: "Q1", nivel: "edit_all" as const },
    { id: "d3", usuario_email: "bia@x.com", recurso_tipo: "folder", recurso_id: "P1", nivel: "comment_all" as const },
    { id: "d4", usuario_email: "caio@x.com", recurso_tipo: "list", recurso_id: "Q1", nivel: "view" as const, restritivo: true },
    { id: "g1", id_equipe: "T1", recurso_tipo: "list", recurso_id: "Q1" },
  ];
  const r = pessoasDoRecurso(arv, "list", "Q1", grants);
  assert.deepEqual(r.map((x) => [x.email, x.aqui, x.grant.id]), [["ana@x.com", true, "d2"], ["bia@x.com", false, "d3"]]);
  assert.equal(rotuloHeranca(r[1].de), "herdado da pasta Serra");
  assert.deepEqual(pessoasDoRecurso(arv, "list", "Q2", grants).map((x) => [x.email, x.aqui]), [["ana@x.com", false]]);
  const membros = [{ id_equipe: "T1", usuario_email: "ana@x.com" }, { id_equipe: "T1", usuario_email: "davi@x.com" }];
  assert.deepEqual(resumoDoRecurso(arv, "list", "Q1", grants, new Set(["T1"]), membros, new Map()), { equipes: 1, diretas: 2, pessoas: 3, aberta: null, abertaHerdada: false });
  assert.deepEqual(resumoDoRecurso(arv, "list", "Q3", grants, new Set(["T1"]), membros, new Map()), { equipes: 0, diretas: 0, pessoas: 0, aberta: null, abertaHerdada: false });
});
