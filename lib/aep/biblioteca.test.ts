import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { existeNaBiblioteca, idsPadrao, itensDe, montarBiblioteca, textosDoTopico } from "./biblioteca";
import { idsSelecionados } from "./inventario";

const b = montarBiblioteca(
  [
    { fator: "assedio", ordem: 1, meio_propagacao: "Interação social", situacao_padrao: "Normal", tempo_exposicao_padrao: "Habitual" },
    { fator: "sobrecarga", ordem: 2, meio_propagacao: " interação SOCIAL ", situacao_padrao: "Normal", tempo_exposicao_padrao: "Intermitente" },
    { fator: "isolamento", ordem: 3, meio_propagacao: "Organização do trabalho", situacao_padrao: "Anormal", tempo_exposicao_padrao: "Habitual" },
  ],
  [
    { id_item: "M1", fator: null, topico: "meio", texto: "Interação social", status: "ativo" },
    { id_item: "P1", fator: "assedio", topico: "perigo", texto: "Assédio moral", status: "ativo", padrao: true },
  ],
);

describe("meio, situação e tempo por fator (0.3.361)", () => {
  test("cada fator tem a sua lista e o padrão é a marca da opção, como nos outros tópicos", () => {
    const bf = montarBiblioteca(
      [{ fator: "assedio", ordem: 1 }, { fator: "sobrecarga", ordem: 2 }],
      [
        { id_item: "C1", fator: null, topico: "meio", texto: "Lista comum antiga", status: "ativo" },
        { id_item: "A1", fator: "assedio", topico: "meio", texto: "Não aplicável", status: "ativo", padrao: true },
        { id_item: "A2", fator: "assedio", topico: "meio", texto: "Relações interpessoais", status: "ativo", padrao: false },
        { id_item: "A3", fator: "assedio", topico: "tempo", texto: "Permanente", status: "ativo", padrao: true },
        { id_item: "S1", fator: "sobrecarga", topico: "situacao", texto: "Controlado", status: "ativo", padrao: true },
      ],
    );
    assert.deepEqual(itensDe(bf, "assedio", "meio").map((i) => i.id_item), ["A1", "A2"], "a lista comum antiga não aparece");
    assert.deepEqual(idsPadrao(bf, "assedio", "meio"), ["A1"]);
    assert.deepEqual(idsPadrao(bf, "assedio", "tempo"), ["A3"]);
    assert.deepEqual(idsPadrao(bf, "sobrecarga", "situacao"), ["S1"]);
    assert.deepEqual(idsPadrao(bf, "sobrecarga", "meio"), [], "cada fator só vê as suas");
  });
});

describe("opção bloqueada (0.3.348)", () => {
  const bb = montarBiblioteca([], [
    { id_item: "A", fator: "assedio", topico: "perigo", texto: "Ativa", status: "ativo", padrao: true },
    { id_item: "B", fator: "assedio", topico: "perigo", texto: "Bloqueada", status: "bloqueado", padrao: true },
  ]);
  test("sai da seleção e do padrão, mas segue onde já foi marcada", () => {
    assert.deepEqual(itensDe(bb, "assedio", "perigo").map((i) => i.id_item), ["A"]);
    assert.deepEqual(idsPadrao(bb, "assedio", "perigo"), ["A"]);
    assert.deepEqual(idsSelecionados({}, "assedio", "perigo", bb), ["A"]);
    assert.deepEqual(idsSelecionados({ inventario: { assedio: { sel: { perigo: ["A", "B"] } } } }, "assedio", "perigo", bb), ["A", "B"]);
    assert.equal(existeNaBiblioteca(bb, "assedio", "perigo", " bloqueada ")?.status, "bloqueado");
  });
});

describe("textosDoTopico (0.3.361)", () => {
  test("junta as opções ativas de todos os fatores e da lista comum antiga, sem repetir, em ordem", () => {
    const bt = montarBiblioteca([], [
      { id_item: "1", fator: "assedio", topico: "meio", texto: "Não aplicável", status: "ativo" },
      { id_item: "2", fator: "sobrecarga", topico: "meio", texto: " Não aplicável ", status: "ativo" },
      { id_item: "3", fator: null, topico: "meio", texto: "Relações interpessoais", status: "ativo" },
      { id_item: "4", fator: "assedio", topico: "meio", texto: "Bloqueada", status: "bloqueado" },
      { id_item: "5", fator: "assedio", topico: "tempo", texto: "Permanente", status: "ativo" },
    ]);
    assert.deepEqual(textosDoTopico(bt, "meio"), ["Não aplicável", "Relações interpessoais"]);
    assert.deepEqual(textosDoTopico(bt, "tempo"), ["Permanente"]);
    assert.deepEqual(textosDoTopico(null, "meio"), []);
  });
});
