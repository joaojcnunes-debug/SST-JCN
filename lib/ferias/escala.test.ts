import { test } from "node:test";
import assert from "node:assert/strict";
import {
  cargaDiaria, contar, escalaVigente, horaBr, horaDaCelula, horarioBr, lerHorario, lerPlanilhaEscala, sugerirGestor,
  valeDesdeDoNomeDaAba, type Escala,
} from "./escala";

test("horas: célula do Excel, textos e formato", () => {
  assert.equal(horaDaCelula(0.5208333333333334), "12:30");
  assert.equal(horaDaCelula(0.4791666666666667), "11:30");
  assert.equal(horaDaCelula("12:00"), "12:00");
  assert.equal(horaDaCelula("07h36"), "07:36");
  assert.equal(horaDaCelula("17h"), "17:00");
  assert.equal(horaDaCelula("SEM HORÁRIO FIXO"), null);
  assert.equal(horaBr("07:36:00"), "07h36");
  assert.equal(horaBr("17:00"), "17h");
  assert.equal(horarioBr("07:00", "16:24"), "07h às 16h24");
  assert.equal(cargaDiaria("07:00", "16:24"), "8h24");
  assert.equal(cargaDiaria("08:00", "19:00"), "10h");
});

test("horário da planilha", () => {
  assert.deepEqual(lerHorario("07h36 - 17h"), { entrada: "07:36", saida: "17:00" });
  assert.deepEqual(lerHorario("08h - 17h24"), { entrada: "08:00", saida: "17:24" });
  assert.deepEqual(lerHorario("07:00 às 16:24"), { entrada: "07:00", saida: "16:24" });
  assert.equal(lerHorario("17h - 08h"), null);
  assert.equal(lerHorario(0.47), null);
});

test("vale a partir de, pelo nome da aba", () => {
  assert.equal(valeDesdeDoNomeDaAba("Escala 5x2 - A partir de 1612", "2026-12-16"), "2026-12-16");
  assert.equal(valeDesdeDoNomeDaAba("Escala a partir de 05/01/2027", "2026-12-16"), "2027-01-05");
  assert.equal(valeDesdeDoNomeDaAba("Escala 5x2", "2026-12-16"), null);
});

test("lê a aba Escala 5x2", () => {
  const r = lerPlanilhaEscala([
    ["GESTOR", "COLABORADOR", "ESCALA ", "ALMOÇO", null],
    ["Julianna", "Amanda  Fernandes da Silva", "07h36 - 17h", 0.5208333333333334, "ok"],
    ["Phelipe", "Stefani Amorim Francisco ", "07h - 16h24", "SEM HORÁRIO FIXO ", null],
    ["João ", "Joao Jefferson ", "08h - 17h24", 0.25, null],
    ["Julianna", "Quebrado", "manhã", 0.5, null],
    [null, "Saída de Almoço ", 0.4791666666666667, 5, null],
  ], "Escala 5x2 - A partir de 1612", "2026-12-16");
  assert.equal(r.erro, undefined);
  assert.equal(r.valeDesde, "2026-12-16");
  assert.equal(r.pessoas.length, 3);
  assert.deepEqual(r.ignoradas, ['Quebrado: horário "manhã" não reconhecido.']);
  const amanda = r.pessoas.find((p) => p.nome.startsWith("Amanda"))!;
  assert.deepEqual(
    { ...amanda },
    { nome: "Amanda Fernandes da Silva", gestorTexto: "Julianna", entrada: "07:36", saida: "17:00", almoco: "12:30", almoco_livre: false, combinado: true, problemas: [] },
  );
  const stefani = r.pessoas.find((p) => p.nome.startsWith("Stefani"))!;
  assert.equal(stefani.almoco_livre, true);
  assert.deepEqual(stefani.problemas, []);
  const jj = r.pessoas.find((p) => p.nome === "Joao Jefferson")!;
  assert.equal(jj.almoco_livre, true, "06h fora do horário de trabalho");
  assert.match(jj.problemas.join(), /fora do horário/);
});

test("sem cabeçalho devolve erro", () => {
  assert.match(lerPlanilhaEscala([["a", "b"]]).erro ?? "", /COLABORADOR/);
});

test("sugerir gestor pelo primeiro nome", () => {
  const nomes = ["Gabriela Torres de Faria", "Gabriella de Matos da Silva", "João Marcos Sobrinho", "Joao Jefferson", "Julianna Affonso Oliveira"];
  assert.equal(sugerirGestor("Gabriela", nomes), "Gabriela Torres de Faria");
  assert.equal(sugerirGestor("Julianna ", nomes), "Julianna Affonso Oliveira");
  assert.equal(sugerirGestor("João", nomes), null, "dois Joões: o RH escolhe");
  assert.equal(sugerirGestor("Joao Jefferson", nomes), "Joao Jefferson");
  assert.equal(sugerirGestor(null, nomes), null);
});

test("escala vigente e contagem", () => {
  const e = (id: string, vale_desde: string): Escala => ({
    id_escala: id, id_colaborador: "c", vale_desde, tipo: "5x2", entrada: "07:00", saida: "16:24", almoco: "12:00",
    almoco_livre: false, combinado: false, observacao: null,
  });
  assert.equal(escalaVigente([e("a", "2026-01-01"), e("b", "2026-12-16"), e("c", "2027-03-01")], "2026-12-20")?.id_escala, "b");
  assert.equal(escalaVigente([e("c", "2027-03-01"), e("d", "2027-02-01")], "2026-12-20")?.id_escala, "d");
  assert.equal(escalaVigente([], "2026-12-20"), null);
  assert.deepEqual(contar(["12:30", "12:00", "12:30"], (x) => x), [{ valor: "12:00", qtd: 1 }, { valor: "12:30", qtd: 2 }]);
});
