import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DIVISORIA, LAYOUT_PADRAO, herancaLayout, inserirDepois, limparDivisorias, mover, moverPara, obrigatoriosVazios, paraGravar, preencherVazios, resolverLayout, valoresPadrao,
} from "./layout-tarefa";

const campos = [{ id: "a", nome: "Tipo de cliente" }, { id: "b", nome: "Serviço à parte" }];

test("sem layout gravado: o padrão de sempre, com os campos da lista no fim", () => {
  const l = resolverLayout(null, campos);
  assert.deepEqual(l.slice(0, LAYOUT_PADRAO.length).map((x) => x.k), LAYOUT_PADRAO.map((x) => x.k));
  assert.deepEqual(l.slice(-2).map((x) => x.k), ["campo:a", "campo:b"]);
  assert.equal(l.find((x) => x.k === "regiao")?.o, true);
  assert.equal(paraGravar(l, campos), null);
});

test("layout gravado: tira campo excluído e repetido, completa o que falta e trava a Região", () => {
  const l = resolverLayout(
    [{ k: "campo:a" }, { k: "campo:zz" }, { k: "regiao", v: false }, { k: "campo:a" }, { k: "pontos", v: false, o: true }],
    campos,
  );
  assert.deepEqual(l.slice(0, 3), [{ k: "campo:a" }, { k: "regiao", o: true }, { k: "pontos", v: false, o: true }]);
  assert.ok(l.some((x) => x.k === "responsavel"));
  assert.equal(l[l.length - 1].k, "campo:b");
  assert.equal(l.filter((x) => x.k === "campo:a").length, 1);
});

test("inserir depois, mover e limpar divisórias", () => {
  const base = resolverLayout(null, campos);
  const l = inserirDepois(base, { k: "campo:a" }, "produtos");
  const i = l.findIndex((x) => x.k === "produtos");
  assert.equal(l[i + 1].k, "campo:a");
  assert.equal(l.filter((x) => x.k === "campo:a").length, 1);
  assert.equal(inserirDepois(base, { k: "campo:b" }, null).at(-1)?.k, "campo:b");
  assert.deepEqual(mover(["x", "y", "z"], 0, 2), ["y", "z", "x"]);
  assert.deepEqual(
    limparDivisorias([{ k: DIVISORIA }, { k: "a" }, { k: DIVISORIA }, { k: DIVISORIA }, { k: "b" }, { k: DIVISORIA }]).map((x) => x.k),
    ["a", DIVISORIA, "b"],
  );
});

test("herança Espaço › Pasta › Lista: vale o mais próximo; o herdado é o que Voltar ao padrão devolve", () => {
  const esp = [{ k: "pontos", v: false }];
  const pas = [{ k: "empresa", o: true }];
  const lis = [{ k: "campo:a" }];
  let h = herancaLayout([{ tipo: "lista", layout: null }, { tipo: "pasta", layout: null }, { tipo: "espaco", layout: esp, nome: "Geral" }]);
  assert.equal(h.origem, "espaco");
  assert.deepEqual(h.efetivo, esp);
  assert.equal(h.proprio, null);
  assert.equal(h.nomeHerdado, "Geral");
  h = herancaLayout([{ tipo: "lista", layout: null }, { tipo: "pasta", layout: pas, nome: "P" }, { tipo: "espaco", layout: esp }]);
  assert.equal(h.origem, "pasta");
  assert.deepEqual(h.efetivo, pas);
  h = herancaLayout([{ tipo: "lista", layout: lis }, { tipo: "pasta", layout: pas }, { tipo: "espaco", layout: esp }]);
  assert.equal(h.origem, "lista");
  assert.deepEqual(h.herdado, pas);
  assert.equal(h.origemHerdada, "pasta");
  h = herancaLayout([{ tipo: "lista", layout: [] }, { tipo: "espaco", layout: null }]);
  assert.equal(h.origem, "padrao");
  assert.equal(h.efetivo, null);
});

test("paraGravar: igual ao herdado vira null (continua seguindo o de cima)", () => {
  const herdado = [{ k: "pontos", v: false }];
  const igualAoHerdado = resolverLayout(herdado, campos);
  assert.equal(paraGravar(igualAoHerdado, campos, herdado), null);
  // igual ao padrão de sempre, mas o de cima é outro: grava (a lista quer o padrão de sempre)
  const padrao = resolverLayout(null, campos);
  assert.notEqual(paraGravar(padrao, campos, herdado), null);
});

test("obrigatórios vazios: só os visíveis e que existem na janela", () => {
  const l = [{ k: "campo:a", o: true }, { k: "pontos", o: true, v: false }, { k: "empresa", o: true }, { k: "etiquetas", o: true }];
  const vazio = (k: string) => k !== "etiquetas";
  assert.deepEqual(obrigatoriosVazios(l, campos, vazio), ["Tipo de cliente", "Empresa"]);
  assert.deepEqual(obrigatoriosVazios(l, campos, vazio, (k) => k !== "empresa"), ["Tipo de cliente"]);
});

test("valor padrão (v408): guarda só nos campos que aceitam e só os que aparecem viram padrão", () => {
  const l = resolverLayout(
    [{ k: "prioridade", d: "Alta" }, { k: "etiquetas", d: ["campo", ""] }, { k: "pontos", d: 5 }, { k: "campo:a", d: "PJ" }, { k: "campo:b", d: "x", v: false }, { k: "regiao", d: "RJ" }],
    campos,
  );
  assert.equal(l.find((x) => x.k === "pontos")?.d, undefined);
  assert.equal(l.find((x) => x.k === "regiao")?.d, undefined);
  const p = valoresPadrao(l);
  assert.equal(p.prioridade, "Alta");
  assert.deepEqual(p.etiquetas, ["campo"]);
  assert.deepEqual(p.campos, { a: "PJ" });
  assert.deepEqual(valoresPadrao(resolverLayout([{ k: "campo:a", d: "" }], campos)).campos, {});
});

test("preencherVazios: não apaga o que já tem valor", () => {
  assert.deepEqual(preencherVazios({ a: "meu", b: "", c: [] }, { a: "PJ", b: "x", c: ["y"], d: true }), { a: "meu", b: "x", c: ["y"], d: true });
});

test("moverPara (0.3.392): antes/depois do alvo, para cima e para baixo", () => {
  const l = ["a", "b", "c", "d"];
  assert.deepEqual(moverPara(l, 3, 0, false), ["d", "a", "b", "c"]);
  assert.deepEqual(moverPara(l, 3, 0, true), ["a", "d", "b", "c"]);
  assert.deepEqual(moverPara(l, 0, 2, false), ["b", "a", "c", "d"]);
  assert.deepEqual(moverPara(l, 0, 2, true), ["b", "c", "a", "d"]);
  assert.deepEqual(moverPara(l, 0, 3, true), ["b", "c", "d", "a"]);
  assert.deepEqual(moverPara(l, 1, 1, true), l);
});
