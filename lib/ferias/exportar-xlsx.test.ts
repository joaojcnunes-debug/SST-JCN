import { test } from "node:test";
import assert from "node:assert/strict";
import * as XLSX from "xlsx";
import { resumirPeriodo } from "./regras";
import {
  CABECALHO_ESCALA, CABECALHO_FERIAS, linhasEscala, linhasFerias, linhasResumoEscala, montarXlsxEscala, montarXlsxFerias, serialExcel,
} from "./exportar-xlsx";
import type { Escala } from "./escala";

const pessoa = { gestor: "Joao Jefferson", colaborador: "Ana Souza", unidade: "Teresópolis", setor: "Segurança do Trabalho" };
const periodo = { id_periodo: "p1", id_colaborador: "a", inicio: "2025-03-01", fim: "2026-02-28", dias_direito: 30, observacao: null };
const parcelas = [
  { id_parcela: "x1", id_periodo: "p1", inicio: "2027-01-25", dias: 20, observacao: null },
  { id_parcela: "x2", id_periodo: "p1", inicio: "2027-06-07", dias: 10, observacao: null },
];

test("número de série do Excel", () => {
  assert.equal(serialExcel("1900-03-01"), 61);
  assert.equal(serialExcel("2027-01-25"), 46412);
});

test("aba Férias: uma linha por parcela, com datas, dia da semana, fim e retorno", () => {
  const foco = resumirPeriodo(periodo, parcelas, "2026-12-16");
  const l = linhasFerias([{ ...pessoa, admissao: "2025-03-01", foco }]);
  assert.deepEqual(l[0], CABECALHO_FERIAS);
  assert.equal(l.length, 3);
  const [linha] = l.slice(1);
  assert.equal(linha[1], "Ana Souza");
  assert.deepEqual(linha[5], { data: "2025-03-01" });
  assert.deepEqual(linha[11], { data: "2027-01-25" });
  assert.equal(linha[12], "segunda");
  assert.equal(linha[13], 20);
  assert.deepEqual(linha[14], { data: "2027-02-13" });
  assert.deepEqual(linha[15], { data: "2027-02-14" });
  assert.equal(linha[16], 0);
  assert.equal(linha[17], "Programado");
});

test("aba Férias: sem parcela e sem período", () => {
  const foco = resumirPeriodo(periodo, [], "2026-12-16");
  const l = linhasFerias([{ ...pessoa, admissao: "2025-03-01", foco }, { ...pessoa, colaborador: "Novo", admissao: null, foco: null }]);
  assert.equal(l[1][11], null);
  assert.equal(l[1][16], 30);
  assert.equal(l[2][17], "Sem data de admissão");
  assert.equal(l[2].length, CABECALHO_FERIAS.length);
});

const escala: Escala = { id_escala: "e", id_colaborador: "a", vale_desde: "2026-12-16", tipo: "5x2", entrada: "07:00", saida: "16:24", almoco: "12:30", almoco_livre: false, combinado: true, observacao: null };

test("aba Escala e resumo do almoço", () => {
  const pessoas = [
    { ...pessoa, escala },
    { ...pessoa, colaborador: "Bia", escala: { ...escala, almoco: null, almoco_livre: true, combinado: false } },
    { ...pessoa, colaborador: "Caio", escala: null },
  ];
  const l = linhasEscala(pessoas);
  assert.deepEqual(l[0], CABECALHO_ESCALA);
  assert.deepEqual(l[1].slice(4, 10), ["5x2", "07h às 16h24", "12h30", "8h24", "Sim", { data: "2026-12-16" }]);
  assert.equal(l[2][6], "Sem horário fixo");
  assert.equal(l[3][4], "Sem escala");
  const r = linhasResumoEscala(pessoas);
  assert.deepEqual(r[1], ["07h às 16h24", 2]);
  assert.ok(r.some((x) => x[0] === "Sem horário fixo" && x[1] === 1));
});

test("planilha montada: data vira célula de data e número fica número", () => {
  const foco = resumirPeriodo(periodo, parcelas, "2026-12-16");
  const wb = montarXlsxFerias([{ ...pessoa, admissao: "2025-03-01", foco }]);
  const ws = wb.Sheets["Férias"];
  assert.equal(ws["L2"].t, "n");
  assert.equal(ws["L2"].v, 46412);
  assert.equal(ws["L2"].z, "dd/mm/yyyy");
  assert.equal(ws["N2"].v, 20);
  const back = XLSX.read(XLSX.write(wb, { type: "buffer", bookType: "xlsx" }), { cellDates: true });
  const d = back.Sheets["Férias"]["L2"].v as Date;
  assert.equal(d.toISOString().slice(0, 10) <= "2027-01-25", true);
  const we = montarXlsxEscala([{ ...pessoa, escala }]);
  assert.deepEqual(we.SheetNames, ["Escala 5x2", "Resumo"]);
});
