import { test } from "node:test";
import assert from "node:assert/strict";
import { calendarioDoMes, diasDoMes, mesValido, nomeDoMes, somarMeses } from "./calendario";

test("dias do mês: quantidade, dia da semana e fim de semana", () => {
  const fev = diasDoMes("2028-02");
  assert.equal(fev.length, 29);
  const jan = diasDoMes("2027-01");
  assert.equal(jan.length, 31);
  assert.equal(jan[0].semana, 5); // 01/01/2027 é sexta
  assert.equal(jan[1].fimDeSemana, true);
  assert.equal(jan[3].fimDeSemana, false);
});

test("navegar entre meses e validar o parâmetro", () => {
  assert.equal(somarMeses("2027-01", -1), "2026-12");
  assert.equal(somarMeses("2026-12", 1), "2027-01");
  assert.equal(somarMeses("2027-05", 14), "2028-07");
  assert.equal(nomeDoMes("2027-03"), "março de 2027");
  assert.equal(mesValido("2027-13", "2027-01"), "2027-01");
  assert.equal(mesValido("2027-02", "2027-01"), "2027-02");
  assert.equal(mesValido(null, "2027-01"), "2027-01");
});

test("férias que cruzam o mês contam só os dias dentro dele; contagem por dia", () => {
  const periodos = [
    { id_periodo: "pa", id_colaborador: "a" },
    { id_periodo: "pb", id_colaborador: "b" },
    { id_periodo: "pc", id_colaborador: "c" },
  ];
  const parcelas = [
    { id_parcela: "1", id_periodo: "pa", inicio: "2026-12-20", dias: 20 }, // 20/12 a 08/01
    { id_parcela: "2", id_periodo: "pb", inicio: "2027-01-05", dias: 10 }, // 05/01 a 14/01
    { id_parcela: "3", id_periodo: "pc", inicio: "2027-02-01", dias: 30 }, // fora do mês
    { id_parcela: "4", id_periodo: "zz", inicio: "2027-01-01", dias: 5 },  // período desconhecido
  ];
  const { linhas, porDia } = calendarioDoMes(["a", "b", "c"], periodos, parcelas, "2027-01");
  assert.equal(linhas[0].diasDeFerias.size, 8);
  assert.equal(linhas[0].faixas[0].fim, "2027-01-08");
  assert.equal(linhas[1].diasDeFerias.size, 10);
  assert.equal(linhas[2].faixas.length, 0);
  assert.equal(porDia.get("2027-01-01"), 1);
  assert.equal(porDia.get("2027-01-06"), 2);
  assert.equal(porDia.get("2027-01-20"), 0);
});

test("só os colaboradores pedidos entram (respeita os filtros da tela)", () => {
  const { linhas, porDia } = calendarioDoMes(["b"], [{ id_periodo: "pa", id_colaborador: "a" }],
    [{ id_parcela: "1", id_periodo: "pa", inicio: "2027-01-02", dias: 10 }], "2027-01");
  assert.equal(linhas.length, 1);
  assert.equal(porDia.get("2027-01-03"), 0);
});
