import { test } from "node:test";
import assert from "node:assert/strict";
import { FAIXAS_PORTE, KM_PORTE, SERVICOS_DO_PORTE, dadosDaFaixa, direcionadoresDaFaixa, linhaPorte, servicosDaTabela, setoresDaFaixa } from "./porte";
import { bloqueadoPeloPiso } from "./modelo";

test("faixas por porte = aba da planilha (20/50/100/250/500; locais 1,1,2,3,4; setores máx(3, t÷10))", () => {
  assert.deepEqual(FAIXAS_PORTE.map((f) => f.trabalhadores), [20, 50, 100, 250, 500]);
  assert.deepEqual(FAIXAS_PORTE.map((f) => f.locais), [1, 1, 2, 3, 4]);
  assert.deepEqual(FAIXAS_PORTE.map((f) => setoresDaFaixa(f.trabalhadores)), [3, 5, 10, 25, 50]);
  assert.deepEqual(direcionadoresDaFaixa(FAIXAS_PORTE[2]), { trabalhadores: 100, setores: 10, unidades: 2, km_por_unidade: KM_PORTE, complexidade: "media" });
});

test("dados da faixa: Plano Essencial padrão, CIPA 'quando houver' (fora do preço)", () => {
  const d = dadosDaFaixa(FAIXAS_PORTE[0]);
  assert.equal(d.essencial?.cipa, "quando");
  assert.deepEqual(d.essencial?.servicosRemovidos, []);
  assert.equal(d.direcionadores?.trabalhadores, 20);
  assert.ok(!SERVICOS_DO_PORTE.some((t) => t.startsWith("Designado CIPA")));
  assert.equal(SERVICOS_DO_PORTE.length, 19);
});

test("linha e serviços: sem item calculado, tudo fora e R$ 0", () => {
  const p = { mensal: { sugerido: 0, piso: 0, implantacao: 0, pisoImplantacao: 0, porVida: 0, pisoPorVida: 0 }, semPreco: [...SERVICOS_DO_PORTE], erros: [] };
  const l = linhaPorte(FAIXAS_PORTE[1], p);
  assert.equal(l.mensal, 0);
  assert.equal(l.setores, 5);
  assert.deepEqual(servicosDaTabela(p), { dentro: [], fora: [...SERVICOS_DO_PORTE] });
});

test("linha e serviços: PGR com preço, PCMSO com erro", () => {
  const p = {
    mensal: { sugerido: 500, piso: 450, implantacao: 0, pisoImplantacao: 0, porVida: 10, pisoPorVida: 9 },
    semPreco: SERVICOS_DO_PORTE.filter((t) => t !== "PGR" && t !== "PCMSO"),
    erros: ["PCMSO: A função \"Médico\" está sem custo"],
  };
  const l = linhaPorte(FAIXAS_PORTE[1], p);
  assert.equal(l.mensal, 500);
  assert.equal(l.porVida, 10);
  const s = servicosDaTabela(p);
  assert.deepEqual(s.dentro, ["PGR"]);
  assert.ok(s.fora.includes("PCMSO"));
});

test("bloqueio pelo piso: vermelho bloqueia, menos com o desconto aprovado", () => {
  assert.equal(bloqueadoPeloPiso(null), false);
  assert.equal(bloqueadoPeloPiso({ semaforo: "amarelo" }), false);
  assert.equal(bloqueadoPeloPiso({ semaforo: "vermelho" }), true);
  assert.equal(bloqueadoPeloPiso({ semaforo: "vermelho", aprovacao: { id: "a", por: "Gestor", em: "2026-12-04T12:00:00Z" } }), false);
});

test("HTML da tabela: faixas, valores e serviços fora", async () => {
  const { htmlTabelaPorte } = await import("./porte");
  const p = { mensal: { sugerido: 1234.5, piso: 1100, implantacao: 0, pisoImplantacao: 0, porVida: 24.69, pisoPorVida: 22 }, semPreco: ["PCMSO"], erros: [] };
  const linhas = FAIXAS_PORTE.map((f) => linhaPorte(f, p));
  const html = htmlTabelaPorte(
    { nome: "JCN", razaoSocial: "JCN LTDA", cores: { principal: "#0ea5e9", escura: "#0369a1", grafite: "#111", cinza: "#666", fundo: "#f0f9ff", borda: "#ddd" } },
    linhas, servicosDaTabela(p), { estimado: true, data: "04/12/2026", logo: null });
  assert.match(html, /até 20/);
  assert.match(html, /251–500/);
  assert.match(html, /R\$ 1\.234,50/);
  assert.match(html, /base de custos ESTIMADA/);
  assert.match(html, /Fora do preço \(1/);
});

// 0.3.411 (v420): a tabela segue o plano padrão do cadastro.
import { nomePlanoDoPorte, servicosDoPorte } from "./porte";

test("porte: com o plano padrão do cadastro, a conta leva a cópia dele e lista os serviços dele (sem o CIPA)", () => {
  const plano = { id: "PLA-1", nome: "Plano Completo", servicos: [{ titulo: "PGR", descricao: "" }, { titulo: "Designado CIPA – NR-5", descricao: "" }, { titulo: "Visita", descricao: "" }], exclusoes: [] };
  assert.deepEqual(dadosDaFaixa(FAIXAS_PORTE[0], plano).essencial?.plano, plano);
  assert.equal(dadosDaFaixa(FAIXAS_PORTE[0]).essencial?.plano, undefined);
  assert.deepEqual(servicosDoPorte(plano), ["PGR", "Visita"]);
  assert.deepEqual(servicosDoPorte(null), [...SERVICOS_DO_PORTE]);
  assert.equal(nomePlanoDoPorte(plano), "Plano Completo");
  assert.equal(nomePlanoDoPorte(null), "Plano Essencial");
  const p = { mensal: { sugerido: 0, piso: 0, implantacao: 0, pisoImplantacao: 0, porVida: 0, pisoPorVida: 0 }, semPreco: ["Visita"], erros: [] };
  assert.deepEqual(servicosDaTabela(p as never, servicosDoPorte(plano)), { dentro: ["PGR"], fora: ["Visita"] });
});
