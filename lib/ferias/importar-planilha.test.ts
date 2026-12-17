import { test } from "node:test";
import assert from "node:assert/strict";
import { dataDaCelula, lerPlanilhaFerias, nomeParecido } from "./importar-planilha";

// Série do Excel: 45644 = 18/12/2024 (dia 0 = 30/12/1899).
const serie = (iso: string) => Math.round((Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) - Date.UTC(1899, 11, 30)) / 86_400_000);

test("dataDaCelula: série, texto e data quebrada", () => {
  assert.equal(dataDaCelula(serie("2025-12-18")), "2025-12-18");
  assert.equal(dataDaCelula("04/11/2024"), "2024-11-04");
  assert.equal(dataDaCelula("2024-11-04"), "2024-11-04");
  assert.equal(dataDaCelula(16), null, "1900 é data quebrada");
  assert.equal(dataDaCelula("Verificando"), null);
  assert.equal(dataDaCelula(null), null);
});

const CAB = ["GESTOR", "COLABORADOR", "DT ADMISSÃO", "PERÍODO AQU. INICIAL", "PERÍODO AQU. FINAL", "DATA LÍMITE\nIDEAL",
  "DATA LÍMITE P/\nGESTOR", "DATA LÍMITE MÁXIMA", "ÍNICIO DAS FÉRIAS", "DIA DA SEMANA", "QTD DE DIAS", "FIM DAS FÉRIAS", "RETORNO AO TRABALHO"];

test("lê a planilha no formato Férias - 2027", () => {
  const s = serie;
  const r = lerPlanilhaFerias([
    ["título qualquer"],
    CAB,
    ["Julianna", "Amanda  Fernandes da Silva", s("2024-11-04"), s("2025-12-18"), s("2026-12-17"), 0, 0, 0, s("2027-06-07"), "sábado", 16, 16, 17],
    ["Julianna", "Amanda Fernandes da Silva", s("2024-11-04"), s("2026-12-18"), s("2027-12-17")],
    ["Julianna", "Emilia Goncalves dos Reis", s("2024-06-03"), s("2025-12-18"), s("2026-12-17"), 0, 0, 0, "Verificando ", "sábado", 16],
    ["João ", "João Marcos", s("2026-06-16"), null, 363],
    ["João ", "Joao Jefferson"],
    [null, null],
  ]);
  assert.equal(r.erro, undefined);
  assert.equal(r.linhas, 5);
  assert.equal(r.pessoas.length, 4);
  const amanda = r.pessoas.find((p) => p.nome.startsWith("Amanda"))!;
  assert.equal(amanda.admissao, "2024-11-04");
  assert.equal(amanda.periodos.length, 2);
  assert.deepEqual(amanda.periodos[0], { inicio: "2025-12-18", fim: "2026-12-17", parcelas: [{ inicio: "2027-06-07", dias: 16 }] });
  assert.deepEqual(amanda.problemas, []);
  const emilia = r.pessoas.find((p) => p.nome.startsWith("Emilia"))!;
  assert.equal(emilia.periodos[0].parcelas.length, 0);
  assert.match(emilia.problemas.join(), /Verificando/);
  const jm = r.pessoas.find((p) => p.nome === "João Marcos")!;
  assert.equal(jm.periodos.length, 0);
  assert.match(jm.problemas.join(), /começa pela admissão/);
  const jj = r.pessoas.find((p) => p.nome === "Joao Jefferson")!;
  assert.match(jj.problemas.join(), /Sem data de admissão/);
});

test("sem cabeçalho devolve erro", () => {
  assert.match(lerPlanilhaFerias([["a", "b"]]).erro ?? "", /COLABORADOR/);
});

test("nomeParecido: acha o nome curto do cadastro, ignora o igual e quem só divide o primeiro nome", () => {
  const cad = ["Maria Exemplo", "José Teste da Silva", "Ana Paula Modelo"];
  assert.equal(nomeParecido("Maria Clara Exemplo dos Santos", cad), "Maria Exemplo");
  assert.equal(nomeParecido("Jose Teste", cad), "José Teste da Silva");
  assert.equal(nomeParecido("ANA PAULA MODELO", cad), null);
  assert.equal(nomeParecido("Maria Outra Pessoa", cad), null);
});
