import { test } from "node:test";
import assert from "node:assert/strict";
import { cartoesDoVendedor, empresasSemVenda, ehCartaoGrupo } from "./grupo-vendedor";
import { empresaBase, type EmpresaComercial, type Oportunidade } from "./oportunidades";
import type { AtendimentoGrupo } from "./liberacao";

const venda = { por: "Vendedor", porEmail: "v@x", em: "2026-11-30", observacao: null };

const psico = (itens: { id: string; setor: string; vendida?: boolean }[]): Oportunidade => ({
  produto: "Intervenção psicossocial",
  situacao: "aberta",
  origens: ["Conciliação"],
  detalhes: itens.map((i) => `${i.setor} · Treinamento`),
  setores: [],
  setoresIndicados: itens.map((i) => i.setor),
  intervencoes: itens.map((i) => ({
    idItem: i.id, setor: i.setor, risco: "Sobrecarga", intervencao: "Treinamento Gestão de Estresse", modalidade: "Presencial", responsavel: null, prazoDias: null,
    ...(i.vendida ? { venda } : {}),
  })),
});

const aetInspecao: Oportunidade = { produto: "AET", situacao: "aberta", origens: ["Inspeção"], detalhes: ["Setor A"], setores: [], setoresIndicados: ["Setor A"] };

const empresa = (id: string, oportunidades: Oportunidade[]): EmpresaComercial => ({
  empresa: empresaBase(id, { nome_empresa: `Empresa ${id}` }),
  telefone: null, email: null, oportunidades, expostosAet: 0, temAep: false, inspecao: null, aepLiberadaEm: null, aepLiberadaPor: null,
  parecerEquipe: "Parecer do grupo", liberadaPeloGrupo: "Grupo Teste",
});

const grupo = (status: AtendimentoGrupo["status"] = "CONCLUIDO", fechada = true): AtendimentoGrupo => ({
  id_grupo: "GRP-1", nome_grupo: "Grupo Teste", status, parecer: "Parecer do grupo", concluido_em: "2026-11-30", concluido_por: "Equipe", fechada,
  empresas: [{ id_empresa: "A", nome_empresa: "Empresa A", cnpj: "1" }, { id_empresa: "B", nome_empresa: "Empresa B", cnpj: "2" }],
  intervencoes: [], itens: [],
});

test("Grupo liberado: um cartão do grupo com as intervenções juntas; a empresa fica só com o que é dela", () => {
  const lista = [
    empresa("A", [aetInspecao, psico([{ id: "CGI-1", setor: "Obra" }, { id: "CGI-2", setor: "Escritório" }])]),
    empresa("B", [psico([{ id: "CGI-1", setor: "Obra" }])]),
    { ...empresa("C", [aetInspecao]), parecerEquipe: null, liberadaPeloGrupo: null },
  ];
  const r = cartoesDoVendedor(lista, [grupo()]);
  assert.deepEqual(r.map((c) => c.empresa.idEmpresa), ["grupo:GRP-1", "A", "C"]);
  const g = r[0];
  assert.ok(ehCartaoGrupo(g.empresa.idEmpresa));
  assert.equal(g.empresa.nome, "Grupo Teste");
  assert.equal(g.parecerEquipe, "Parecer do grupo");
  assert.deepEqual(g.grupo!.empresas.map((e) => e.idEmpresa), ["A", "B"]);
  assert.equal(g.oportunidades.length, 1);
  const linhas = g.oportunidades[0].intervencoes!;
  assert.deepEqual(linhas.map((l) => [l.idItem, l.empresas]), [["CGI-2", ["A"]], ["CGI-1", ["A", "B"]]]);
  // A empresa A fica com a AET da inspeção, sem o parecer nem o selo do grupo; a B (só do grupo) some.
  assert.deepEqual(r[1].oportunidades.map((o) => o.produto), ["AET"]);
  assert.equal(r[1].parecerEquipe, undefined);
  assert.equal(r[1].liberadaPeloGrupo, undefined);
});

test("Grupo: a venda da linha conta por empresa; só fica vendida quando todas as empresas têm a venda", () => {
  const lista = [empresa("A", [psico([{ id: "CGI-1", setor: "Obra", vendida: true }])]), empresa("B", [psico([{ id: "CGI-1", setor: "Obra" }])])];
  const g = cartoesDoVendedor(lista, [grupo()])[0];
  const l = g.oportunidades[0].intervencoes![0];
  assert.deepEqual(l.vendidaEm, ["A"]);
  assert.deepEqual(empresasSemVenda(l), ["B"]);
  assert.equal(g.oportunidades[0].situacao, "aberta");
  const tudo = cartoesDoVendedor([empresa("A", [psico([{ id: "CGI-1", setor: "Obra", vendida: true }])]), empresa("B", [psico([{ id: "CGI-1", setor: "Obra", vendida: true }])])], [grupo()])[0];
  assert.equal(tudo.oportunidades[0].situacao, "vendida");
  assert.deepEqual(empresasSemVenda(tudo.oportunidades[0].intervencoes![0]), []);
});

test("Grupo não liberado (ou conciliação reaberta): nada muda", () => {
  const lista = [empresa("A", [psico([{ id: "CGI-1", setor: "Obra" }])])];
  assert.deepEqual(cartoesDoVendedor(lista, [grupo("EM_ANDAMENTO")]), lista);
  assert.deepEqual(cartoesDoVendedor(lista, [grupo("CONCLUIDO", false)]), lista);
  assert.deepEqual(cartoesDoVendedor(lista, []), lista);
});
