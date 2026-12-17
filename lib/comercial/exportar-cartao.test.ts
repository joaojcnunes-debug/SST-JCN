import { test } from "node:test";
import assert from "node:assert/strict";
import { dadosDoCartao, gruposDeIntervencoes, nomeArquivoCartao, planilhaDoCartao, validarCartao } from "./exportar-cartao";
import { empresaBase, type EmpresaComercial, type Oportunidade } from "./oportunidades";

const venda = { por: "Vendedor", porEmail: "v@x", em: "2026-11-30", observacao: null };
const metodo = { forma: "Curso gravado", duracao: "2 horas", avaliacao: "Questionário", certificado: null };

const psico: Oportunidade = {
  produto: "Intervenção psicossocial",
  situacao: "aberta",
  origens: ["Conciliação"],
  detalhes: [],
  setores: [],
  setoresIndicados: ["Obra", "Escritório"],
  intervencoes: [
    { idItem: "1", setor: "Obra", risco: "Assédio", intervencao: "Treinamento Assédio", modalidade: "EAD", responsavel: "Equipe EAD", prazoDias: null, metodo, empresas: ["A", "B"], vendidaEm: ["A"], venda },
    { idItem: "2", setor: "Escritório", risco: "Sobrecarga", intervencao: "Gestão de Estresse", modalidade: null, responsavel: null, prazoDias: null, empresas: ["A", "B"], vendidaEm: ["A", "B"], venda },
  ],
  plano: {
    planejamento: "tema_por_mes", gravado: false, inicio: null, meses: 2, continuos: [],
    linhas: [{ intervencao: "Treinamento Assédio", risco: "Assédio", metodo: "EAD", mes: "Mês 1" }],
    cronograma: [{ rotulo: "Mês 1", intervencoes: ["Treinamento Assédio (Assédio)"] }, { rotulo: "Mês 2", intervencoes: [] }],
  },
};

const aet: Oportunidade = {
  produto: "AET", situacao: "aberta", origens: ["Inspeção"], detalhes: ["Montagem (Conciliação: aprofundar)", "Há 1 rascunho parado"],
  setores: [{ nome: "Montagem", expostos: 4, cargos: 1 }], setoresIndicados: ["Montagem"],
};

const cartaoGrupo: EmpresaComercial = {
  empresa: empresaBase("grupo:GRP-1", { nome_empresa: "Grupo Teste" }),
  telefone: null, email: null, oportunidades: [psico], expostosAet: 0, temAep: false, inspecao: null, aepLiberadaEm: null, aepLiberadaPor: null,
  parecerEquipe: "Parecer do grupo", liberadaPeloGrupo: "Grupo Teste",
  grupo: { idGrupo: "GRP-1", empresas: [{ idEmpresa: "A", nome: "Empresa A", cnpj: "12345678000190" }, { idEmpresa: "B", nome: "Empresa B", cnpj: null }] },
};

test("Cartão do grupo: empresas, intervenções com 'N de M', venda parcial, método e plano", () => {
  const d = dadosDoCartao(cartaoGrupo, "", new Date(2026, 10, 30, 9, 5));
  assert.equal(d.tipo, "grupo");
  assert.equal(d.cnpj, null);
  assert.deepEqual(d.empresasGrupo, [{ nome: "Empresa A", cnpj: "12.345.678/0001-90" }, { nome: "Empresa B", cnpj: null }]);
  assert.equal(d.geradoEm, "30/11/2026 09:05");
  // Ordem: setor, risco, intervenção.
  assert.deepEqual(d.intervencoes.map((x) => x.setor), ["Escritório", "Obra"]);
  const [esc, obra] = d.intervencoes;
  assert.equal(esc.empresas, "Todas as empresas do grupo");
  assert.equal(esc.situacao, "Vendida");
  assert.equal(esc.venda, "Vendida por Vendedor em 30/11/2026");
  assert.equal(esc.modalidade, "—");
  assert.equal(obra.situacao, "Oportunidade aberta");
  assert.equal(obra.venda, "Já vendida em 1 de 2 empresas");
  assert.equal(obra.metodo.forma, "Curso gravado");
  assert.equal(obra.metodo.certificado, "");
  // A linha do serviço resume as intervenções.
  assert.equal(d.servicos.length, 1);
  assert.equal(d.servicos[0].servico, "Intervenções psicossociais");
  assert.equal(d.servicos[0].venda, "1 de 2 vendidas");
  assert.match(d.plano!.resumo, /Um tema por mês · 2 meses \(sugestão padrão/);
  assert.deepEqual(d.plano!.cronograma, [{ mes: "Mês 1", intervencoes: "Treinamento Assédio (Assédio)" }, { mes: "Mês 2", intervencoes: "—" }]);
  assert.equal(d.liberacao, "Conciliação liberada para o grupo");
  assert.equal(d.parecer, "Parecer do grupo");
});

test("Cartão da empresa: AET com setores, aprofundar e nota; inspeção nas origens", () => {
  const c: EmpresaComercial = {
    empresa: { ...empresaBase("E1", { nome_empresa: "Empresa Um", cnpj: "12345678000190" }), municipio: "Teresópolis", uf: "RJ" },
    telefone: "21 0000-0000", email: null, oportunidades: [aet], expostosAet: 4, temAep: false,
    inspecao: { idInspecao: "INS-1", concluidaEm: "2026-11-20", responsavel: "Técnico", liberadoEm: "2026-11-21", liberadoPor: "Gestor" },
    aepLiberadaEm: null, aepLiberadaPor: null,
  };
  const d = dadosDoCartao(c, "Unidade X");
  assert.equal(d.tipo, "empresa");
  assert.equal(d.cnpj, "12.345.678/0001-90");
  assert.equal(d.unidade, "Unidade X");
  assert.equal(d.regiao, "Teresópolis/RJ");
  assert.deepEqual(d.informacoes, ["Inspeção INS-1 concluída 20/11/2026 · feita por Técnico", "Inspeção liberada para o Comercial em 21/11/2026 por Gestor"]);
  assert.deepEqual(d.servicos[0].origens, ["Inspeção (INS-1)"]);
  assert.deepEqual(d.servicos[0].justificativa, [
    "1 setor indicado · 4 trabalhadores expostos",
    "Setores: Montagem (4)",
    "Aprofundar (Conciliação): Montagem",
    "Há 1 rascunho parado",
  ]);
  assert.equal(d.servicos[0].venda, "A vender");
  assert.deepEqual(d.intervencoes, []);
  assert.equal(d.plano, null);
  assert.equal(d.liberacao, null);
});

test("nomeArquivoCartao tira acento e símbolo", () => {
  assert.equal(nomeArquivoCartao({ nome: "Padaria São João & Cia." }), "Oportunidades-Padaria-Sao-Joao-Cia");
});

test("validarCartao: aceita o que dadosDoCartao monta e descarta o que não é do formato", () => {
  const d = dadosDoCartao(cartaoGrupo, "");
  assert.deepEqual(validarCartao(JSON.parse(JSON.stringify(d))), d);
  assert.equal(validarCartao(null), null);
  assert.equal(validarCartao({ nome: "" }), null);
  const v = validarCartao({ nome: "X", tipo: "outro", servicos: [{ servico: 1, extra: "y" }, "lixo"], plano: "z", script: "<b>" })!;
  assert.equal(v.tipo, "empresa");
  assert.deepEqual(v.servicos, [{ servico: "1", setores: [], origens: [], justificativa: [], situacao: "", venda: "" }]);
  assert.equal(v.plano, null);
  assert.equal("script" in v, false);
});

test("planilhaDoCartao gera as abas Resumo, Serviços, Intervenções por setor e Plano", async () => {
  const Excel = (await import("exceljs")).default;
  const buf = await planilhaDoCartao(dadosDoCartao(cartaoGrupo, ""));
  const wb = new Excel.Workbook();
  await wb.xlsx.load(buf);
  assert.deepEqual(wb.worksheets.map((w) => w.name), ["Resumo", "Serviços", "Intervenções por setor", "Plano"]);
  const int = wb.getWorksheet("Intervenções por setor")!;
  assert.equal(int.getCell(1, 4).value, "Empresas");
  assert.equal(int.getCell(2, 1).value, "Escritório");
  assert.equal(wb.getWorksheet("Resumo")!.getCell(1, 2).value, "Grupo Teste");
});

test("0.3.368: por risco — a ordem, os grupos do PDF, a aba do Excel e o nome do arquivo seguem o risco", async () => {
  const s = dadosDoCartao(cartaoGrupo, "");
  assert.equal(s.organizarPor, "setor");
  assert.deepEqual(s.intervencoes.map((x) => x.setor), ["Escritório", "Obra"]);
  assert.deepEqual(gruposDeIntervencoes(s).map((g) => [g.nome, g.outros]), [["Escritório", ["Sobrecarga"]], ["Obra", ["Assédio"]]]);

  const r = dadosDoCartao(cartaoGrupo, "", new Date(), "risco");
  assert.equal(r.organizarPor, "risco");
  assert.deepEqual(r.intervencoes.map((x) => x.risco), ["Assédio", "Sobrecarga"]);
  assert.deepEqual(gruposDeIntervencoes(r).map((g) => [g.nome, g.outros]), [["Assédio", ["Obra"]], ["Sobrecarga", ["Escritório"]]]);
  assert.equal(validarCartao(JSON.parse(JSON.stringify(r)))!.organizarPor, "risco");
  assert.equal(validarCartao({ nome: "X", organizarPor: "outro" })!.organizarPor, "setor");
  assert.equal(nomeArquivoCartao(r), "Oportunidades-Grupo-Teste-por-risco");
  assert.equal(nomeArquivoCartao(s), "Oportunidades-Grupo-Teste");

  const Excel = (await import("exceljs")).default;
  const wb = new Excel.Workbook();
  await wb.xlsx.load(await planilhaDoCartao(r));
  const int = wb.getWorksheet("Intervenções por risco")!;
  assert.equal(int.getCell(1, 1).value, "Risco");
  assert.equal(int.getCell(1, 2).value, "Setor");
  assert.equal(int.getCell(2, 1).value, "Assédio");
});

test("0.3.406: por tema — a ordem, a faixa com setores e riscos, a aba do Excel e o nome do arquivo seguem o tema", async () => {
  const t = dadosDoCartao(cartaoGrupo, "", new Date(), "tema");
  assert.equal(t.organizarPor, "tema");
  assert.deepEqual(t.intervencoes.map((x) => x.intervencao), ["Gestão de Estresse", "Treinamento Assédio"]);
  assert.deepEqual(gruposDeIntervencoes(t).map((g) => [g.nome, g.outros, g.riscos]), [
    ["Gestão de Estresse", ["Escritório"], ["Sobrecarga"]],
    ["Treinamento Assédio", ["Obra"], ["Assédio"]],
  ]);
  assert.equal(validarCartao(JSON.parse(JSON.stringify(t)))!.organizarPor, "tema");
  assert.equal(nomeArquivoCartao(t), "Oportunidades-Grupo-Teste-por-tema");

  const Excel = (await import("exceljs")).default;
  const wb = new Excel.Workbook();
  await wb.xlsx.load(await planilhaDoCartao(t));
  const int = wb.getWorksheet("Intervenções por tema")!;
  assert.deepEqual([1, 2, 3].map((c) => int.getCell(1, c).value), ["Intervenção", "Setor", "Risco"]);
  assert.equal(int.getCell(2, 1).value, "Gestão de Estresse");
  assert.equal(wb.getWorksheet("Resumo")!.getRows(1, 20)!.some((r) => r.getCell(2).value === "Por tema"), true);
});
