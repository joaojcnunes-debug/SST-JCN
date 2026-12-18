import { test } from "node:test";
import assert from "node:assert/strict";
import {
  planoParaOrcamento,
  marcarExamesInclusos,
  porVidaDosExames,
  projecaoPcmso,
  limparInclusos,
  aplicarSugeridos,
  examesAbaixoDoPiso,
  sugeridoDoExame,
  type ExamesSugeridos,
  dadosDoModelo,
  dadosParaModelo,
  modeloComNome,
  categoriaDoExame,
  cipaVazia,
  condicoesCipa,
  dataPorExtenso,
  descontoGrupo,
  distribuicaoGrupo,
  examesPorCategoria,
  faturamentoMinimo,
  mensalPorVida,
  novaMensalidadeCipa,
  paginarExames,
  somaIndividual,
  valorPorColaborador,
  vidasCobradas,
  vidasInformadas,
  essencialVazio,
  fmtBRL,
  modeloSugerido,
  pendencias,
  precoDoCatalogo,
  produtosDosItens,
  rotuloNumero,
  servicosDoEssencial,
  sugerirItens,
  abreFaixa,
  totalOrcamento,
  semaforo,
  piorSemaforo,
  semaforosDaTela,
  direcionadoresSugeridos,
  temPrecoSugerido,
  SERVICOS_ESSENCIAL,
  type DadosOrcamento,
  type PrecificacaoOrcamento,
  type PrecoCatalogo,
} from "./modelo";

const preco = (tipo: PrecoCatalogo["tipo"], nome: string, valor: number, unidade = "unidade"): PrecoCatalogo =>
  ({ id_preco: nome, tipo, nome, descricao: null, unidade, valor, ativo: true, ordem: 0 });

test("Plano Essencial: 20 serviços; CIPA quando aplicável, incluído ou fora; removidos e extras", () => {
  const e = essencialVazio();
  assert.equal(servicosDoEssencial(e).length, 20);
  assert.equal(servicosDoEssencial({ ...e, cipa: "incluido" }).find((s) => s.titulo.startsWith("Designado"))!.descricao, "Incluído no plano");
  assert.equal(servicosDoEssencial({ ...e, cipa: "sem" }).some((s) => s.titulo.includes("CIPA")), false);
  const r = servicosDoEssencial({ ...e, servicosRemovidos: ["AEP", "PAE"], servicosExtras: [{ titulo: "Visita técnica", descricao: "1 vez ao mês" }, { titulo: " ", descricao: "" }] });
  assert.equal(r.length, 19);
  assert.equal(r.at(-1)!.titulo, "Visita técnica");
});

test("contas e formatos", () => {
  assert.equal(totalOrcamento("essencial", { data: "2026-11-27", essencial: { ...essencialVazio(), valorMensal: 250 } }), 250);
  assert.equal(totalOrcamento("treinamentos", { data: "2026-11-27", itens: [
    { id: "1", descricao: "NR-01", quantidade: 12, unidade: "por participante", valor: 30 },
    { id: "2", descricao: "NR-06", quantidade: 6, unidade: "por participante", valor: 60 },
  ] }), 720);
  assert.equal(fmtBRL(1234.5), "R$ 1.234,50");
  assert.equal(dataPorExtenso("Teresópolis", "2026-11-27"), "Teresópolis, 27 de novembro de 2026.");
  assert.equal(dataPorExtenso("", "2026-03-05"), "5 de março de 2026.");
  assert.equal(rotuloNumero({ numero: 12, versao: 1 }), "Nº 0012");
  assert.equal(rotuloNumero({ numero: 12, versao: 3 }), "Nº 0012 · v3");
});

test("pendências: nada é gerado sem valor", () => {
  assert.deepEqual(pendencias("essencial", "Cliente", { data: "x", essencial: essencialVazio() }), ["Informe o valor mensal."]);
  assert.deepEqual(pendencias("treinamentos", "", { data: "x", itens: [{ id: "1", descricao: "NR-01", quantidade: 0, unidade: "", valor: 0 }] }),
    ["Informe o cliente.", "1 item está sem valor.", "Há treinamento sem número de participantes."]);
  assert.deepEqual(pendencias("avulso", "C", { data: "x", itens: [{ id: "1", descricao: "AET", quantidade: 1, unidade: "", valor: 1250 }] }), []);
});

test("sugestão a partir das oportunidades, com o preço do catálogo quando o nome casa", () => {
  const cat = [preco("treinamento", "NR-35 Trabalho em Altura", 150, "por participante"), preco("servico", "AET", 1250), preco("treinamento", "Inativo", 9)];
  cat[2].ativo = false;
  const itens = sugerirItens([
    { produto: "Treinamentos NR", nomeProduto: "Treinamentos NR", detalhes: ["NR-35 trabalho em altura", "NR-10 Eletricidade"], setores: [] },
    { produto: "AET", nomeProduto: "AET – Análise Ergonômica do Trabalho", detalhes: [], setores: [{ nome: "Açougue", expostos: 15 }] },
    { produto: "Intervenção psicossocial", nomeProduto: "Intervenção psicossocial", detalhes: [], setores: [],
      intervencoes: [{ idItem: "CAI-1", setor: "Adm", risco: "Assédio", intervencao: "Treinamento Assédio", modalidade: "EAD" }] },
  ], cat);
  assert.deepEqual(itens.map((i) => [i.descricao, i.valor, i.quantidade, i.unidade]), [
    ["NR-35 Trabalho em Altura", 150, 1, "por participante"],
    ["NR-10 Eletricidade", 0, 1, "por participante"],
    ["AET – Análise Ergonômica do Trabalho", 1250, 1, "por setor"],
    ["Treinamento Assédio", 0, 1, "unidade"],
  ]);
  assert.equal(itens[2].detalhe, "Açougue · 15 trabalhadores expostos");
  assert.equal(itens[3].idItem, "CAI-1");
  assert.equal(itens[3].grupo, "Setor: Adm");
  assert.equal(itens[3].detalhe, "Risco: Assédio · EAD");
  assert.equal(precoDoCatalogo(cat, "Inativo"), undefined);
  assert.equal(modeloSugerido([{ produto: "Treinamentos NR" }]), "treinamentos");
  assert.equal(modeloSugerido([{ produto: "Treinamentos NR" }, { produto: "AET" }]), "avulso");
  assert.deepEqual(produtosDosItens(itens), [
    { produto: "Treinamentos NR", idItens: [] },
    { produto: "AET", idItens: [] },
    { produto: "Intervenção psicossocial", idItens: ["CAI-1"] },
  ]);
});

test("notas internas da equipe não vão para o orçamento", () => {
  const itens = sugerirItens([{ produto: "Apreciação NR-12", nomeProduto: "Apreciação de Máquinas (NR-12)", setores: [],
    detalhes: ["Prensa Hidráulica 50T (grau alto)", "Há 4 rascunhos de Apreciação parados — não conta como em andamento"] },
  { produto: "DRPS/Questionário", nomeProduto: "DRPS", setores: [], detalhes: ["DRPS concluído em 30/06/2026, antes da indicação de 07/10/2026"] }], []);
  assert.equal(itens[0].detalhe, "Prensa Hidráulica 50T (grau alto)");
  assert.equal(itens[1].detalhe, null);
});


// ── Fase 2 (0.3.340) ──

const emp = (id: string, valorIndividual: number, funcionarios: number | null = null) => ({ id, nome: `Empresa ${id}`, cnpj: null, funcionarios, valorIndividual });

test("Grupo: desconto mensal e anual, distribuição proporcional que fecha nos centavos e pendências", () => {
  const g = { empresas: [emp("A", 160, 1), emp("B", 160, 1), emp("C", 160, 1)], valorGrupo: 390, anexoDistribuicao: true };
  assert.equal(somaIndividual(g), 480);
  assert.deepEqual(descontoGrupo(g), { mensal: 90, anual: 1080 });
  assert.equal(totalOrcamento("grupo", { data: "2026-11-27", grupo: g }), 390);
  const d = distribuicaoGrupo({ ...g, valorGrupo: 100 })!;
  assert.deepEqual(d.map((x) => x.valor), [33.33, 33.33, 33.34]);
  assert.equal(distribuicaoGrupo({ ...g, empresas: [emp("A", 1, 3), emp("B", 1, null)] }), null);
  assert.deepEqual(pendencias("grupo", "Grupo X", { data: "2026-11-27", grupo: g }), []);
  assert.ok(pendencias("grupo", "Grupo X", { data: "2026-11-27", grupo: { ...g, valorGrupo: 480 } }).some((x) => x.includes("menor que a soma")));
  assert.ok(pendencias("grupo", "", { data: "2026-11-27", grupo: { ...g, empresas: [g.empresas[0]] } }).includes("Inclua ao menos duas empresas no grupo."));
});

test("Valor por vida: vidas das funções ou dos funcionários, nunca abaixo do mínimo", () => {
  const v = { valorPorVida: 25, minimoVidas: 10, funcoes: [{ id: "1", funcao: "Motorista", colaboradores: 4 }, { id: "2", funcao: "Auxiliar", colaboradores: 3 }] };
  assert.equal(vidasInformadas(v), 7);
  assert.equal(vidasCobradas(v), 10);
  assert.equal(faturamentoMinimo(v), 250);
  assert.equal(totalOrcamento("vida", { data: "2026-11-27", vida: v }), 250);
  assert.equal(mensalPorVida({ ...v, funcoes: [] }, 14), 350);
  assert.ok(pendencias("vida", "Cliente", { data: "2026-11-27", vida: { valorPorVida: 25, minimoVidas: 0, funcoes: [] } }).some((x) => x.includes("mínimo de vidas")));
});

test("Inclusão do Designado CIPA: atual + R$ 15,00 e as 4 condições", () => {
  const c = cipaVazia();
  assert.equal(c.acrescimo, 15);
  const d = { mensalidadeAtual: 250, acrescimo: 15 };
  assert.equal(novaMensalidadeCipa(d), 265);
  assert.equal(totalOrcamento("cipa", { data: "2026-11-27", cipa: d }), 265);
  const cond = condicoesCipa(d);
  assert.equal(cond.length, 4);
  assert.ok(cond[1].includes("R$ 250,00") && cond[1].includes("R$ 265,00"));
  assert.ok(pendencias("cipa", "Cliente", { data: "2026-11-27", cipa: c }).includes("Informe a mensalidade atual."));
});

test("Tabela de exames: categoria pelo nome, valor por colaborador sem os isentos, pendências e anexo", () => {
  assert.equal(categoriaDoExame("Exame Clínico"), "Clínicos");
  assert.equal(categoriaDoExame("Raio X Tórax (OIT)"), "Imagem");
  assert.equal(categoriaDoExame("Audiometria"), "Complementares");
  assert.equal(categoriaDoExame("ECG"), "Complementares");
  assert.equal(categoriaDoExame("Hemograma Completo"), "Laboratoriais");
  const exames = [
    { id: "c", nome: "Exame Clínico", categoria: "Clínicos", valor: 0, isento: true },
    { id: "a", nome: "Audiometria", categoria: "Complementares", valor: 30, isento: false },
    { id: "h", nome: "Hemograma", categoria: "Laboratoriais", valor: 13, isento: false },
  ];
  assert.equal(valorPorColaborador({ id: "s", setor: "Motoristas", exames: ["c", "a", "h"] }, exames), 43);
  assert.equal(valorPorColaborador({ id: "s", setor: "Administrativo", exames: ["c"] }, exames), 0);
  assert.deepEqual(examesPorCategoria([exames[2], exames[0], exames[1]]).map((g) => g.categoria), ["Clínicos", "Complementares", "Laboratoriais"]);
  const t = { exames, setores: [] };
  assert.deepEqual(pendencias("exames", "Cliente", { data: "2026-11-27", tabelaExames: t }), []);
  assert.equal(totalOrcamento("exames", { data: "2026-11-27", tabelaExames: t }), 0);
  const sem = { exames: [{ ...exames[1], valor: 0 }], setores: [] };
  assert.ok(pendencias("exames", "Cliente", { data: "2026-11-27", tabelaExames: sem })[0].includes("sem valor"));
  // Anexo: só conta quando marcado.
  const ess = { data: "2026-11-27", essencial: { ...essencialVazio(), valorMensal: 300 }, tabelaExames: sem };
  assert.deepEqual(pendencias("essencial", "Cliente", ess), []);
  assert.ok(pendencias("essencial", "Cliente", { ...ess, anexarExames: true }).some((x) => x.includes("sem valor")));
});

test("Paginar exames: 2 colunas por página, categoria longa continua na coluna seguinte", () => {
  const muitos = Array.from({ length: 30 }, (_, i) => ({ id: String(i), nome: `Exame ${i}`, categoria: "Laboratoriais", valor: 10, isento: false }));
  const p = paginarExames([{ categoria: "Laboratoriais", exames: muitos }], 12, 20);
  // 1ª página: 2 colunas de 10 (12 − 1,5 de título); 2ª: os 10 restantes equilibrados em 5 + 5.
  const porColuna = (pg: typeof p[number]) => pg.map((c) => c.reduce((s, g) => s + g.exames.length, 0));
  assert.equal(p.length, 2);
  assert.deepEqual(porColuna(p[0]), [10, 10]);
  assert.deepEqual(porColuna(p[1]), [5, 5]);
  // Lista curta: uma categoria em cada coluna.
  const dois = paginarExames([{ categoria: "Complementares", exames: muitos.slice(0, 1) }, { categoria: "Laboratoriais", exames: muitos.slice(1, 2) }], 30, 36);
  assert.deepEqual(dois[0].map((c) => c.map((g) => g.categoria)), [["Complementares"], ["Laboratoriais"]]);
  assert.equal(p.flat(2).reduce((s, g) => s + g.exames.length, 0), 30);
  assert.equal(paginarExames([], 12, 20).length, 1);
});

// ── Catálogo de modelos prontos (0.3.342) ──

test("Modelo pronto: guarda sem data nem dados do cliente; ao usar, data de hoje e ids novos", () => {
  const d = {
    data: "2026-11-27",
    funcionarios: 20,
    grupo: { empresas: [emp("A", 160, 10)], valorGrupo: 390, anexoDistribuicao: true },
    itens: [{ id: "IT1", descricao: "Intervenção X", quantidade: 1, unidade: "unidade", valor: 100, produto: "Intervenção psicossocial", idItem: "ITEM-EMPRESA" }],
  };
  const g = dadosParaModelo(d);
  assert.equal(g.data, "");
  assert.equal(g.funcionarios, 20);
  assert.deepEqual(g.grupo, { empresas: [], valorGrupo: 0, anexoDistribuicao: true });
  assert.equal("idItem" in g.itens![0], false);
  assert.equal(g.itens![0].produto, "Intervenção psicossocial");
  assert.equal(d.grupo.empresas.length, 1, "não mexe no original");
  const u = dadosDoModelo({ dados: g }, "2026-11-30");
  assert.equal(u.data, "2026-11-30");
  assert.notEqual(u.itens![0].id, "IT1");
  const lista = [{ id_modelo: "M1", nome: "Essencial até 20 func.", descricao: null, marca: "chabra" as const, modelo: "essencial" as const, dados: g, ativo: true, ordem: 0, criado_por: null, atualizado_em: "" }];
  assert.equal(modeloComNome(lista, "  essencial ATÉ 20 func. ")?.id_modelo, "M1");
  assert.equal(modeloComNome(lista, "Outro"), undefined);
});

test("0.3.368: intervenções no orçamento por setor ou por risco, com a faixa do grupo", () => {
  const op = [{ produto: "Intervenção psicossocial", nomeProduto: "Intervenção psicossocial", detalhes: [], setores: [],
    intervencoes: [
      { idItem: "1", setor: "Obra", risco: "Sobrecarga", intervencao: "Pausas", modalidade: null },
      { idItem: "2", setor: "Adm", risco: "Sobrecarga", intervencao: "Gestão do tempo", modalidade: "EAD" },
      { idItem: "3", setor: "Obra", risco: "Assédio", intervencao: "Treinamento Assédio", modalidade: "Presencial" },
    ] }];
  const s = sugerirItens(op, []);
  assert.deepEqual(s.map((i) => [i.grupo, i.descricao, i.detalhe]), [
    ["Setor: Adm", "Gestão do tempo", "Risco: Sobrecarga · EAD"],
    ["Setor: Obra", "Treinamento Assédio", "Risco: Assédio · Presencial"],
    ["Setor: Obra", "Pausas", "Risco: Sobrecarga"],
  ]);
  assert.deepEqual(s.map((_, n) => abreFaixa(s, n)), ["Setor: Adm", "Setor: Obra", null]);
  const r = sugerirItens(op, [], "risco");
  assert.deepEqual(r.map((i) => [i.grupo, i.descricao, i.detalhe]), [
    ["Risco: Assédio", "Treinamento Assédio", "Setor: Obra · Presencial"],
    ["Risco: Sobrecarga", "Gestão do tempo", "Setor: Adm · EAD"],
    ["Risco: Sobrecarga", "Pausas", "Setor: Obra"],
  ]);
  assert.deepEqual(r.map((_, n) => abreFaixa(r, n)), ["Risco: Assédio", "Risco: Sobrecarga", null]);
  assert.equal(abreFaixa([{ grupo: null }, { grupo: "" }], 1), null);
});

// ── 0.3.370 (precificação, Fase 2): preço sugerido ──────────────────────────────────────────────────────────────────────

test("semáforo: verde no sugerido ou acima, amarelo até o piso, vermelho abaixo; sem valor ou sem sugerido, sem cor", () => {
  assert.equal(semaforo(1460.42, 1460.42, 1314.38), "verde");
  assert.equal(semaforo(1500, 1460.42, 1314.38), "verde");
  assert.equal(semaforo(1460.41, 1460.42, 1314.38), "amarelo");
  assert.equal(semaforo(1314.38, 1460.42, 1314.38), "amarelo");
  assert.equal(semaforo(1314.37, 1460.42, 1314.38), "vermelho");
  assert.equal(semaforo(0, 1460.42, 1314.38), null);
  assert.equal(semaforo(1000, 0, 0), null);
  assert.equal(piorSemaforo(["verde", null, "amarelo"]), "amarelo");
  assert.equal(piorSemaforo(["verde", "vermelho", "amarelo"]), "vermelho");
  assert.equal(piorSemaforo([null, undefined]), null);
});

test("semáforo da tela: mensal (Essencial e por vida) e itens calculados pelo subtotal", () => {
  const p: PrecificacaoOrcamento = {
    mensal: { sugerido: 1460.42, piso: 1314.38, implantacao: 0, pisoImplantacao: 0, porVida: 12.17, pisoPorVida: 10.95 },
    itens: { IT1: { preco: 17525.06, piso: 15772.55 } },
  };
  const ess: DadosOrcamento = { data: "", essencial: { ...essencialVazio(), valorMensal: 1000 } };
  assert.equal(semaforosDaTela("essencial", ess, p).pior, "vermelho");
  assert.equal(semaforosDaTela("vida", { data: "", vida: { valorPorVida: 11, minimoVidas: 0, funcoes: [] } }, p).mensal, "amarelo");
  const av: DadosOrcamento = { data: "", itens: [
    { id: "IT1", descricao: "Diagnóstico", quantidade: 2, unidade: "unidade", valor: 8800 },
    { id: "IT2", descricao: "Livre", quantidade: 1, unidade: "unidade", valor: 1 },
  ] };
  const s = semaforosDaTela("avulso", av, p);
  assert.deepEqual(s.itens, { IT1: "verde" });
  assert.equal(s.pior, "verde");
  // Sem conta (orçamento antigo) ou com erro: sem cor.
  assert.equal(semaforosDaTela("essencial", ess, null).pior, null);
  assert.equal(semaforosDaTela("essencial", ess, { erro: "sem base" }).pior, null);
  assert.equal(temPrecoSugerido("cipa"), false);
  assert.equal(temPrecoSugerido("exames"), false);
  assert.equal(temPrecoSugerido("grupo"), true);
});

test("dados do cliente sugeridos: soma dos expostos por setor (o mesmo setor conta uma vez, pelo maior), unidades e padrões", () => {
  const d = direcionadoresSugeridos([
    [{ nome: "Produção", expostos: 40 }, { nome: "Administrativo", expostos: 10 }],
    [{ nome: "produção ", expostos: 45 }, { nome: "Expedição", expostos: 0 }],
  ], 3);
  assert.deepEqual(d, { trabalhadores: 55, setores: 3, unidades: 3, km_por_unidade: 30, complexidade: "media" });
  assert.equal(direcionadoresSugeridos([], 0).unidades, 1);
});

test("modelo pronto não leva os dados do cliente nem o preço calculado para ele", () => {
  const d = dadosParaModelo({
    data: "2026-12-04",
    direcionadores: { trabalhadores: 120, setores: 14, unidades: 4, km_por_unidade: 30, complexidade: "media" },
    precificacao: { sugerido: 1, semaforo: "verde" },
    itens: [{ id: "A", descricao: "x", quantidade: 1, unidade: "unidade", valor: 1, idPreco: "PRC-1" }],
  });
  assert.equal("direcionadores" in d, false);
  assert.equal("precificacao" in d, false);
  assert.equal(d.itens![0].idPreco, "PRC-1");
});

test("itens sugeridos guardam o item do catálogo de onde vieram (para o preço sugerido)", () => {
  const cat = [preco("treinamento", "NR-35", 100), preco("servico", "Diagnóstico psicossocial", 8634.85)];
  const itens = sugerirItens([
    { produto: "Treinamentos NR", nomeProduto: "Treinamentos NR", detalhes: ["NR-35", "NR-99"], setores: [] },
    { produto: "Outro", nomeProduto: "Diagnóstico psicossocial", detalhes: [], setores: [] },
  ], cat);
  assert.deepEqual(itens.map((i) => i.idPreco), ["NR-35", null, "Diagnóstico psicossocial"]);
});

test("os serviços do Plano Essencial são os mesmos que o banco conhece (comercial_servicos_essencial_padrao, v390)", () => {
  assert.deepEqual(SERVICOS_ESSENCIAL.map((s) => s.titulo), [
    "PGR", "Riscos Psicossociais – NR-1", "PCMSO", "Relatório Analítico do PCMSO", "LTCAT", "PPP", "Laudo de Insalubridade",
    "Laudo de Periculosidade", "AEP", "PAE", "Avaliações de Ruído e Calor", "Exames Clínicos Ocupacionais", "Gestão de Exames",
    "Exames Toxicológicos", "Designado CIPA – NR-5", "CAT", "eSocial", "Portal do Cliente", "Credenciamento", "Suporte Multidisciplinar",
  ]);
});

// ── 0.3.371 (Fase 3): orçamento por tema ──────────────────────────────────────────────────────────────────────────────────
import { ID_PRECO_ENCONTRO, mesDoTemaNoPlano, mesesDoOrcamento, soTemas, temasDeFora, totalItens, type OportunidadeSugestao } from "./modelo";
import type { PlanoDoVendedor } from "@/lib/comercial/plano";

const SETORES = ["Produção", "Expedição", "Administrativo"];
const RISCOS = ["Assédio", "Sobrecarga", "Conflito"];
const TEMAS = ["Liderança", "Comunicação não violenta", "Gestão do estresse", "Assédio moral", "Pausas", "Ergonomia cognitiva", "Conflitos", "Saúde mental"];
// Gênesis: 71 linhas setor × risco × intervenção, 8 temas.
const linhas = Array.from({ length: 71 }, (_, k) => ({
  idItem: `CGI-${k + 1}`,
  setor: SETORES[k % 3],
  risco: RISCOS[Math.floor(k / 3) % 3],
  intervencao: TEMAS[k % 8],
  modalidade: k % 2 ? "Presencial" : "Ao vivo",
  idIntervencao: `INT-${k % 8}`,
}));
const planoGenesis: PlanoDoVendedor = {
  planejamento: "tema_por_mes", gravado: true, inicio: "2027-01-01", meses: 10,
  linhas: TEMAS.slice(0, 6).map((t, k) => ({ intervencao: t, risco: "Assédio", metodo: "Presencial", mes: ["jan/2027", "fev/2027", "mar/2027", "mar/2027", "mai/2027", "jun/2027"][k] })),
  continuos: [],
  cronograma: ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out"].map((m) => ({ rotulo: `${m}/2027`, intervencoes: [] })),
};
const opGenesis: OportunidadeSugestao = { produto: "Intervenção psicossocial", nomeProduto: "Intervenção psicossocial", detalhes: [], setores: [], intervencoes: linhas, plano: planoGenesis };
const catEncontro = [{ id_preco: ID_PRECO_ENCONTRO, tipo: "treinamento" as const, nome: "Treinamento psicossocial – encontro", descricao: null, unidade: "por mês", valor: 1993.22, ativo: true, ordem: 0, modo: "calculado" as const, periodicidade_meses: 1 }];

test("por tema: as 71 linhas do Gênesis viram 8 itens, cada um com todas as suas linhas e o preço do encontro", () => {
  const itens = sugerirItens([opGenesis], catEncontro, "tema");
  assert.equal(itens.length, 8);
  assert.deepEqual(itens.map((i) => i.descricao), [...TEMAS].sort((a, b) => a.localeCompare(b, "pt-BR")));
  assert.equal(itens.reduce((n, i) => n + (i.idItens?.length ?? 0), 0), 71);
  const lid = itens.find((i) => i.descricao === "Liderança")!;
  assert.deepEqual(lid.idItens, linhas.filter((l) => l.intervencao === "Liderança").map((l) => l.idItem));
  assert.equal(lid.tema, "INT-0");
  assert.equal(lid.idPreco, ID_PRECO_ENCONTRO);
  assert.equal(lid.valor, 1993.22);
  assert.equal(lid.quantidade, 1);
  assert.equal(lid.horasEncontro, 2);
  assert.equal(lid.detalhe, "Setores: Produção, Administrativo, Expedição · Riscos: Assédio, Conflito, Sobrecarga · Online (ao vivo)");
  assert.equal(lid.mes, 1);
  assert.equal(itens.find((i) => i.descricao === "Saúde mental")!.mes, null); // fora do plano
  assert.ok(soTemas(itens));
  // sem o item no catálogo: R$ 0,00, sem idPreco (a tela avisa)
  assert.equal(sugerirItens([opGenesis], [], "tema")[0].valor, 0);
});

test("por tema: a venda ao aprovar marca todas as linhas de cada tema ('71 de 71')", () => {
  const itens = sugerirItens([opGenesis], catEncontro, "tema");
  const [v] = produtosDosItens(itens);
  assert.equal(v.produto, "Intervenção psicossocial");
  assert.equal(v.idItens.length, 71);
  assert.equal(new Set(v.idItens).size, 71);
  // tirar um tema: as linhas dele não são vendidas
  const sem = produtosDosItens(itens.filter((i) => i.descricao !== "Liderança"));
  assert.equal(sem[0].idItens.length, 71 - linhas.filter((l) => l.intervencao === "Liderança").length);
});

test("meses do cronograma: vazios destacados, temas de fora sugeridos, item sem mês à parte", () => {
  const itens = sugerirItens([opGenesis], catEncontro, "tema").filter((i) => i.descricao !== "Pausas");
  const m = mesesDoOrcamento(planoGenesis, itens);
  assert.equal(m.meses.length, 10);
  assert.deepEqual(m.meses[2].itens.map((i) => i.descricao).sort(), ["Assédio moral", "Gestão do estresse"]);
  assert.deepEqual(m.vazios, [4, 5, 7, 8, 9, 10]); // maio era o de Pausas, que saiu
  assert.deepEqual(m.semMes.map((i) => i.descricao).sort(), ["Conflitos", "Saúde mental"]);
  const fora = temasDeFora([opGenesis], itens);
  assert.deepEqual(fora.map((t) => t.nome), ["Pausas"]);
  assert.equal(fora[0].idItens.length, linhas.filter((l) => l.intervencao === "Pausas").length);
  assert.equal(mesDoTemaNoPlano(planoGenesis, "pausas"), 5);
  assert.equal(mesDoTemaNoPlano(null, "Pausas"), null);
  assert.deepEqual(mesesDoOrcamento(null, itens), { meses: [], vazios: [], semMes: itens });
});

test("modelo sugerido por tema: só intervenções/treinamentos → Treinamentos; grupo com documento → Grupo de empresas", () => {
  assert.equal(modeloSugerido([{ produto: "Intervenção psicossocial" }], { porTema: true, grupo: true }), "treinamentos");
  assert.equal(modeloSugerido([{ produto: "Intervenção psicossocial" }, { produto: "AET" }], { porTema: true, grupo: true }), "grupo");
  assert.equal(modeloSugerido([{ produto: "Intervenção psicossocial" }, { produto: "AET" }], { porTema: true }), "avulso");
  assert.equal(modeloSugerido([{ produto: "Intervenção psicossocial" }]), "avulso"); // por setor/risco, como antes
  assert.equal(modeloSugerido([{ produto: "Intervenção psicossocial" }], { porTema: true }), "treinamentos");
});

test("grupo com a seção dos treinamentos: pendências dos itens, total à parte e semáforo dos itens", () => {
  const itens = sugerirItens([opGenesis], catEncontro, "tema").slice(0, 2);
  const g = { empresas: [{ id: "1", nome: "A", cnpj: null, funcionarios: 10, valorIndividual: 500 }, { id: "2", nome: "B", cnpj: null, funcionarios: 10, valorIndividual: 500 }], valorGrupo: 900, anexoDistribuicao: false };
  const d = { data: "2026-12-04", grupo: g, itens };
  assert.deepEqual(pendencias("grupo", "Grupo Gênesis", d), []);
  assert.deepEqual(pendencias("grupo", "Grupo Gênesis", { ...d, itens: [{ ...itens[0], valor: 0 }] }), ["1 item está sem valor."]);
  assert.equal(totalOrcamento("grupo", d), 900); // o mensal; os treinamentos ficam à parte
  assert.equal(totalItens(itens), 3986.44);
  const p = { itens: { [itens[0].id]: { preco: 3874.58, piso: 3487.12 } } };
  assert.equal(semaforosDaTela("grupo", d, p).itens[itens[0].id], "vermelho");
  // modelo pronto não leva as linhas nem o mês nem o grupo das Oportunidades
  const mp = dadosParaModelo({ ...d, idGrupoComercial: "GRP-1" });
  assert.equal(mp.idGrupoComercial, undefined);
  assert.equal(mp.itens![0].idItens, undefined);
  assert.equal(mp.itens![0].mes, undefined);
  assert.equal(mp.itens![0].tema, itens[0].tema);
});

// ── 0.3.406: por tema com as condições; a troca refaz os itens; a tabela do PDF continua na página seguinte ─────────────────
import { CAMPOS_CONDICAO, alturaItemPdf, condicoesComTexto, ehItemDeIntervencao, paginarItens, reorganizarIntervencoes, type ItemOrcamento } from "./modelo";

const met = (forma: string, duracao: string | null = null) => ({ forma, duracao, avaliacao: "Lista de presença", certificado: "Emitido ao final" });
const opCond: OportunidadeSugestao = {
  produto: "Intervenção psicossocial", nomeProduto: "Intervenção psicossocial", detalhes: [], setores: [],
  intervencoes: [
    { idItem: "L1", setor: "Administrativo", risco: "Assédio", intervencao: "Treinamento Assédio", modalidade: "Presencial", idIntervencao: "INT-A", metodo: met("Encontro presencial") },
    { idItem: "L2", setor: "Escritório", risco: "Assédio", intervencao: "Treinamento Assédio", modalidade: "Presencial", idIntervencao: "INT-A", metodo: met("Outro texto", "1 a 2 horas") },
    { idItem: "L3", setor: "Obra", risco: "Assédio", intervencao: "Treinamento Assédio", modalidade: "EAD", idIntervencao: "INT-A", metodo: met("Curso gravado") },
    { idItem: "L4", setor: "Obra", risco: "Sobrecarga", intervencao: "Pausas", modalidade: "Presencial", idIntervencao: "INT-B", metodo: null },
  ],
};

test("0.3.406: o item por tema traz as condições de cada modalidade (o campo vazio é completado pela outra linha)", () => {
  const itens = sugerirItens([opCond], catEncontro, "tema");
  const ass = itens.find((i) => i.descricao === "Treinamento Assédio")!;
  assert.deepEqual(ass.condicoes, [
    { modalidade: "Presencial", forma: "Encontro presencial", avaliacao: "Lista de presença", duracao: "1 a 2 horas", certificado: "Emitido ao final" },
    { modalidade: "EAD", forma: "Curso gravado", avaliacao: "Lista de presença", duracao: null, certificado: "Emitido ao final" },
  ]);
  assert.equal(ass.detalhe, "Setores: Administrativo, Escritório, Obra · Riscos: Assédio · Presencial + EAD");
  // sem método descrito: sem condições (o PDF fica como antes)
  assert.equal(itens.find((i) => i.descricao === "Pausas")!.condicoes, undefined);
  assert.equal(CAMPOS_CONDICAO.length, 4);
});

test("0.3.406: por setor e por risco, cada linha leva a condição dela", () => {
  const itens = sugerirItens([opCond], [], "setor");
  assert.deepEqual(itens.find((i) => i.idItem === "L3")!.condicoes, [{ modalidade: "EAD", forma: "Curso gravado", avaliacao: "Lista de presença", duracao: null, certificado: "Emitido ao final" }]);
  assert.equal(itens.find((i) => i.idItem === "L4")!.condicoes, undefined);
  assert.deepEqual(condicoesComTexto({ condicoes: [{ modalidade: "X", forma: " ", avaliacao: null, duracao: null, certificado: null }] }), []);
});

test("0.3.406: trocar a organização refaz só os itens de intervenção, no lugar deles, e guarda o valor digitado", () => {
  const nr: ItemOrcamento = { id: "NR", descricao: "NR-35", quantidade: 10, unidade: "por participante", valor: 80, produto: "Treinamentos NR" };
  const livre: ItemOrcamento = { id: "LV", descricao: "Item livre", quantidade: 1, unidade: "unidade", valor: 5 };
  const porSetor = sugerirItens([opCond], [], "setor").map((i) => (i.idItem === "L1" ? { ...i, valor: 300 } : i));
  const itens = [nr, ...porSetor, livre];
  assert.equal(itens.filter(ehItemDeIntervencao).length, 4);

  const t = reorganizarIntervencoes(itens, [opCond], catEncontro, "tema");
  assert.deepEqual(t.itens.map((i) => i.descricao), ["NR-35", "Pausas", "Treinamento Assédio", "Item livre"]);
  assert.equal(t.novos.length, 2); // os temas são novos: recebem o preço sugerido
  assert.ok(t.itens.find((i) => i.descricao === "Treinamento Assédio")!.condicoes?.length);

  // de volta por risco: a linha L1 volta com o valor que foi digitado por setor
  const tAjustado = t.itens.map((i) => (i.descricao === "Pausas" ? { ...i, valor: 999 } : i));
  const r = reorganizarIntervencoes(porSetor.map((i) => i), [opCond], [], "risco");
  assert.equal(r.itens.find((i) => i.idItem === "L1")!.valor, 300);
  assert.equal(r.itens[0].grupo, "Risco: Assédio");
  // tema → tema mantém o valor do tema
  assert.equal(reorganizarIntervencoes(tAjustado, [opCond], catEncontro, "tema").itens.find((i) => i.descricao === "Pausas")!.valor, 999);
  // sem itens de intervenção, nada muda
  assert.deepEqual(reorganizarIntervencoes([nr, livre], [opCond], [], "tema").itens, [nr, livre]);
});

test("0.3.406: a tabela do PDF continua na página seguinte quando passa da altura; curta, fica numa parte só", () => {
  const curto = sugerirItens([opCond], catEncontro, "tema");
  const p1 = paginarItens(curto);
  assert.equal(p1.partes.length, 1);
  assert.equal(p1.rodapeSozinho, false);

  const longo = Array.from({ length: 30 }, () => sugerirItens([opCond], catEncontro, "tema")).flat();
  const p2 = paginarItens(longo);
  assert.ok(p2.partes.length > 1);
  assert.deepEqual(p2.partes.flat(), longo); // nenhum item some nem repete
  assert.ok(alturaItemPdf(longo[1]) > alturaItemPdf({ descricao: "X" }));
  // cada parte respeita a altura (com a faixa repetida no começo da parte)
  for (const [k, parte] of p2.partes.entries()) {
    const h = parte.reduce((s, i, n) => s + alturaItemPdf(i, !!i.grupo && n === 0), 0);
    assert.ok(h <= (k === 0 ? 190 : 225), `parte ${k}: ${h}`);
  }
});

// ── 0.3.411 (banco v420): planos cadastrados ──────────────────────────────────────────────────────────────────────────────
import { readFileSync } from "node:fs";
import {
  EXCLUSOES_ESSENCIAL,
  aplicarPlano,
  errosDoPlano,
  exclusoesDoPlano,
  fraseExclusoes,
  nomeDoPlano,
  planoTemCipa,
  rotuloDoModelo,
  servicosDosPlanos,
  type PlanoCadastrado,
} from "./modelo";

const PLANO_COMPLETO: PlanoCadastrado = {
  id_plano: "PLA-1", nome: " Plano Completo ", descricao: null, padrao: false, ativo: true, ordem: 1,
  servicos: [{ titulo: "PGR", descricao: "Programa" }, { titulo: " ", descricao: "linha vazia" }, { titulo: "Visita técnica mensal", descricao: "1 vez ao mês" }],
  exclusoes: [{ titulo: "Exames complementares", descricao: "à parte" }],
  limite_funcionarios: 50, valor_excedente: 15,
};

test("planos: sem cópia do plano, o orçamento segue o Plano Essencial de antes", () => {
  const e = essencialVazio();
  assert.equal(nomeDoPlano(e), "Plano Essencial");
  assert.equal(servicosDoEssencial(e).length, 20);
  assert.deepEqual(exclusoesDoPlano(e), EXCLUSOES_ESSENCIAL);
  assert.ok(planoTemCipa(e));
  assert.equal(rotuloDoModelo("essencial", { essencial: e }), "Plano Essencial");
  assert.equal(rotuloDoModelo("avulso", null), "Avulso");
});

test("planos: a frase das exclusões repete a de antes (3 do Essencial; no grupo, 'do grupo … de cada empresa')", () => {
  assert.equal(fraseExclusoes(EXCLUSOES_ESSENCIAL), "O valor mensal não inclui exames complementares, avaliações ambientais e intervenções psicossociais.");
  assert.equal(fraseExclusoes(EXCLUSOES_ESSENCIAL, true), "O valor mensal do grupo não inclui exames complementares, avaliações ambientais e intervenções psicossociais de cada empresa.");
  assert.equal(fraseExclusoes([{ titulo: "Exames complementares", descricao: "" }]), "O valor mensal não inclui exames complementares.");
  assert.equal(fraseExclusoes([]), "");
});

test("planos: escolher o plano traz a cópia (sem linhas vazias), os serviços todos marcados, o limite e o excedente", () => {
  const e = aplicarPlano({ ...essencialVazio(), valorMensal: 900, servicosRemovidos: ["PPP"] }, PLANO_COMPLETO);
  assert.deepEqual(e.plano, { id: "PLA-1", nome: "Plano Completo", servicos: [{ titulo: "PGR", descricao: "Programa" }, { titulo: "Visita técnica mensal", descricao: "1 vez ao mês" }], exclusoes: [{ titulo: "Exames complementares", descricao: "à parte" }] });
  assert.equal(e.valorMensal, 900);
  assert.deepEqual(e.servicosRemovidos, []);
  assert.equal(e.limiteFuncionarios, 50);
  assert.equal(e.valorExcedente, 15);
  assert.equal(nomeDoPlano(e), "Plano Completo");
  assert.ok(!planoTemCipa(e));
  assert.equal(rotuloDoModelo("essencial", { essencial: e }), "Plano Completo");
  // Removidos e extras continuam valendo sobre a lista do plano.
  const f = { ...e, servicosRemovidos: ["PGR"], servicosExtras: [{ titulo: "Treinamento NR-35", descricao: "anual" }] };
  assert.deepEqual(servicosDoEssencial(f).map((s) => s.titulo), ["Visita técnica mensal", "Treinamento NR-35"]);
});

test("planos: o que impede de gravar", () => {
  const ok = { nome: "Plano Básico", servicos: [{ titulo: "PGR", descricao: "" }], exclusoes: [], limite_funcionarios: null, valor_excedente: 20 };
  assert.deepEqual(errosDoPlano(ok, [{ nome: "Plano Essencial" }]), []);
  assert.deepEqual(errosDoPlano({ ...ok, nome: " plano essencial " }, [{ nome: "Plano Essencial" }]), ["Já existe um plano com esse nome."]);
  assert.deepEqual(errosDoPlano({ ...ok, nome: "" }), ["Dê um nome ao plano."]);
  assert.deepEqual(errosDoPlano({ ...ok, servicos: [{ titulo: " ", descricao: "x" }] }), ["O plano precisa de ao menos um serviço."]);
  assert.deepEqual(errosDoPlano({ ...ok, servicos: [{ titulo: "PGR", descricao: "" }, { titulo: "pgr", descricao: "" }] }), ['O serviço "pgr" está repetido.']);
  assert.equal(errosDoPlano({ ...ok, limite_funcionarios: 0 }).length, 1);
});

test("planos: os serviços de todos os planos para o Catálogo de preços (sem repetir; os 20 de antes sempre)", () => {
  const l = servicosDosPlanos([PLANO_COMPLETO]);
  assert.deepEqual(l.slice(0, 2), ["PGR", "Visita técnica mensal"]);
  assert.equal(l.length, 21);
});

test("planos: a semente da v420 é o Plano Essencial do código (os PDFs não mudam)", () => {
  const sql = readFileSync("supabase/historico/v420_comercial_planos.sql", "utf8");
  const json = [...sql.matchAll(/'(\[\{"titulo".*?\])'::jsonb/g)].map((m) => JSON.parse(m[1].replace(/''/g, "'")));
  assert.equal(json.length, 2);
  assert.deepEqual(json[0], SERVICOS_ESSENCIAL);
  assert.deepEqual(json[1], EXCLUSOES_ESSENCIAL);
});

// ── 0.3.412 (v421): clínicas e exames ──

const SUG: ExamesSugeridos = {
  idVersao: "CUS-1",
  estimado: false,
  exames: {
    "PRC-AUD": { preco: 33.9, piso: 30.51, idPrestador: "PRE-1", prestador: "Clínica A", tipoPrestador: "credenciada" },
    "PRC-ACU": { preco: 50, piso: 45, idPrestador: "PRE-2", prestador: "Próprio", tipoPrestador: "propria" },
  },
};
const CAT = [
  { id_preco: "PRC-AUD", nome: "Audiometria", tipo: "exame" },
  { id_preco: "PRC-ACU", nome: "Acuidade visual", tipo: "exame" },
  { id_preco: "PRC-SRV", nome: "Hemograma", tipo: "servico" },
];

test("sugeridoDoExame: pelo idPreco ou, nos antigos, pelo nome do catálogo (sem acento e caixa)", () => {
  assert.equal(sugeridoDoExame({ nome: "qualquer", idPreco: "PRC-AUD" }, SUG, CAT)?.preco, 33.9);
  assert.equal(sugeridoDoExame({ nome: "  ACUIDADE   visual " }, SUG, CAT)?.preco, 50);
  assert.equal(sugeridoDoExame({ nome: "Acuidade Visual" }, SUG, CAT)?.prestador, "Próprio");
  assert.equal(sugeridoDoExame({ nome: "Hemograma" }, SUG, CAT), null, "item que não é exame não conta");
  assert.equal(sugeridoDoExame({ nome: "Audiometria" }, null, CAT), null);
  assert.equal(sugeridoDoExame({ nome: "" }, SUG, CAT), null);
});

test("aplicarSugeridos troca o valor (menos dos isentos) e liga o idPreco", () => {
  const r = aplicarSugeridos([
    { id: "1", nome: "Audiometria", categoria: "Complementares", valor: 10, isento: false },
    { id: "2", nome: "Acuidade visual", categoria: "Complementares", valor: 0, isento: true },
    { id: "3", nome: "Raio X", categoria: "Imagem", valor: 80, isento: false },
  ], SUG, CAT);
  assert.deepEqual(r.map((e) => [e.valor, e.idPreco ?? null]), [[33.9, "PRC-AUD"], [0, "PRC-ACU"], [80, null]]);
});

test("examesAbaixoDoPiso: só os não isentos com valor (> 0) menor que o piso", () => {
  const r = examesAbaixoDoPiso([
    { id: "1", nome: "Audiometria", categoria: "C", valor: 30, isento: false },
    { id: "2", nome: "Audiometria", categoria: "C", valor: 30.51, isento: false, idPreco: "PRC-AUD" },
    { id: "3", nome: "Acuidade visual", categoria: "C", valor: 0, isento: true },
    { id: "4", nome: "Raio X", categoria: "C", valor: 1, isento: false },
    { id: "5", nome: "Audiometria", categoria: "C", valor: 0, isento: false },
  ], SUG, CAT);
  assert.deepEqual(r.map((e) => e.id), ["1"]);
});

// ── 0.3.413 (v422): projeção do PCMSO ──

const TAB = {
  rotatividadePct: 0.2,
  exames: [
    { id: "cli", nome: "Exame clínico", categoria: "Clínicos", valor: 50, isento: false },
    { id: "aud", nome: "Audiometria", categoria: "Complementares", valor: 40, isento: false, periodicidadeMeses: 6, idPreco: "PRC-AUD" },
    { id: "acu", nome: "Acuidade visual", categoria: "Complementares", valor: 30, isento: true, admissional: false },
  ],
  setores: [
    { id: "s1", setor: "Produção", exames: ["cli", "aud", "acu"], colaboradores: 10 },
    { id: "s2", setor: "Escritório", exames: ["cli"], colaboradores: 5 },
    { id: "s3", setor: "Sem gente", exames: ["cli", "aud"] },
  ],
};

test("projecaoPcmso: periódicos pela periodicidade, admissional/demissional pela rotatividade", () => {
  const p = projecaoPcmso(TAB);
  assert.equal(p.vidas, 15);
  const [cli, aud, acu] = p.exames;
  // clínico: 15 periódicos + 15×0,2 admissionais + 15×0,2 demissionais (clínico entra no demissional)
  assert.deepEqual([cli.periodicos, cli.admissionais, cli.demissionais, cli.quantidade], [15, 3, 3, 21]);
  assert.equal(cli.valorAno, 1050);
  // audiometria semestral: 10 × 2 = 20 periódicos + 2 admissionais; complementar não entra no demissional
  assert.deepEqual([aud.periodicos, aud.admissionais, aud.demissionais, aud.quantidade], [20, 2, 0, 22]);
  assert.equal(aud.valorAno, 880);
  // acuidade: isenta, sem admissional
  assert.deepEqual([acu.quantidade, acu.valorAno], [10, 0]);
  assert.equal(p.valorAno, 1930);
  assert.equal(p.quantidade, 53);
});

test("projecaoPcmso: sem colaboradores nos setores, nada; periodicidade 0 = sem periódico", () => {
  assert.equal(projecaoPcmso({ ...TAB, setores: TAB.setores.map((s) => ({ ...s, colaboradores: 0 })) }).quantidade, 0);
  const p = projecaoPcmso({ ...TAB, rotatividadePct: 0, exames: TAB.exames.map((e) => ({ ...e, periodicidadeMeses: 0 })) });
  assert.equal(p.quantidade, 0);
});

test("porVidaDosExames: tabela e sugerido por colaborador por mês; isentos fora", () => {
  const sug: ExamesSugeridos = { idVersao: "C", estimado: false, exames: { "PRC-AUD": { preco: 36, piso: 32.4, idPrestador: "P", prestador: "A", tipoPrestador: "credenciada" } } };
  const r = porVidaDosExames(TAB, sug, [{ id_preco: "PRC-AUD", nome: "Audiometria", tipo: "exame" }])!;
  assert.equal(r.vidas, 15);
  assert.equal(r.pelaTabela, 10.72); // 1930 ÷ 12 ÷ 15
  assert.equal(r.sugerido, 4.4); // 22 × 36 ÷ 12 ÷ 15
  assert.equal(r.piso, 3.96);
  assert.deepEqual(r.semSugerido, ["Exame clínico"]);
  assert.equal(porVidaDosExames({ ...TAB, setores: [] }, sug, []), null);
  assert.equal(porVidaDosExames(TAB, null, [])!.sugerido, null);
});

test("marcarExamesInclusos: marca isento o que já está e inclui o que falta", () => {
  let n = 0;
  const t = marcarExamesInclusos({ exames: TAB.exames, setores: [] }, [{ idPreco: "PRC-AUD", nome: "Audiometria" }, { idPreco: "PRC-EEG", nome: "Eletroencefalograma" }], () => `novo${++n}`);
  assert.equal(t.exames.find((e) => e.id === "aud")!.isento, true);
  const novo = t.exames.find((e) => e.id === "novo1")!;
  assert.deepEqual([novo.nome, novo.isento, novo.idPreco, novo.valor], ["Eletroencefalograma", true, "PRC-EEG", 0]);
  assert.equal(t.exames.length, 4);
  assert.equal(marcarExamesInclusos({ exames: [], setores: [] }, [], () => "x").exames.length, 0);
});

test("limparInclusos e a cópia do plano: sem exames, a cópia fica igual à de antes", () => {
  assert.deepEqual(limparInclusos([{ idPreco: "A", nome: " X " }, { idPreco: "A", nome: "X" }, { idPreco: "", nome: "Y" }] as never), [{ idPreco: "A", nome: "X" }]);
  assert.deepEqual(limparInclusos(null), []);
});

test("planoParaOrcamento: os exames inclusos vão na cópia só quando há", () => {
  const base = { id_plano: "PLA-1", nome: "Completo", descricao: null, servicos: [{ titulo: "PGR", descricao: "x" }], exclusoes: [], limite_funcionarios: null, valor_excedente: 20, padrao: false, ativo: true, ordem: 1 };
  assert.equal("examesInclusos" in planoParaOrcamento(base), false);
  assert.equal("examesInclusos" in planoParaOrcamento({ ...base, exames_inclusos: [] }), false);
  assert.deepEqual(planoParaOrcamento({ ...base, exames_inclusos: [{ idPreco: "PRC-AUD", nome: "Audiometria" }] }).examesInclusos, [{ idPreco: "PRC-AUD", nome: "Audiometria" }]);
});

// ── 0.3.416 (v424): análises de laboratório no item ──────────────────────────────────────────────────────────────────────
import { amostrasDoItem, fraseLaboratorio, nomeDaAnalise } from "./modelo";

test("nomeDaAnalise: agente (método), sem parênteses quando não há método", () => {
  assert.equal(nomeDaAnalise({ agente: " Sílica cristalina ", metodo: "NIOSH 7500" }), "Sílica cristalina (NIOSH 7500)");
  assert.equal(nomeDaAnalise({ agente: "Tolueno", metodo: "  " }), "Tolueno");
});

test("fraseLaboratorio: só as amostras com quantidade; sem amostras, nada (o PDF fica como antes)", () => {
  const i = { amostras: [
    { idAnalise: "A1", nome: "Sílica cristalina (NIOSH 7500)", amostras: 3 },
    { idAnalise: "A2", nome: "Tolueno", amostras: 1 },
    { idAnalise: "A3", nome: "Benzeno", amostras: 0 },
  ] };
  assert.equal(amostrasDoItem(i).length, 2);
  assert.equal(fraseLaboratorio(i), "Inclui análise laboratorial: Sílica cristalina (NIOSH 7500) – 3 amostras; Tolueno – 1 amostra.");
  assert.equal(fraseLaboratorio({ amostras: [] }), null);
  assert.equal(fraseLaboratorio({}), null);
});

test("alturaItemPdf: a linha do laboratório soma como um detalhe", () => {
  const base: ItemOrcamento = { id: "x", descricao: "Avaliação quantitativa", quantidade: 1, unidade: "unidade", valor: 1 };
  const com = { ...base, amostras: [{ idAnalise: "A1", nome: "Tolueno", amostras: 2 }] };
  assert.ok(Math.abs(alturaItemPdf(com) - alturaItemPdf(base) - 3.6) < 1e-9);
  assert.equal(alturaItemPdf({ ...base, amostras: [] }), alturaItemPdf(base));
});

// 0.3.417 (v425): produtos de revenda
import { detalheProduto, FAIXA_PRODUTOS, itensParaPdf, temProduto, type ItemOrcamento as ItemP } from "./modelo";

test("itensParaPdf: sem produto, a mesma lista (o PDF fica como antes)", () => {
  const itens: ItemP[] = [{ id: "a", descricao: "PGR", quantidade: 1, unidade: "unidade", valor: 100 }];
  assert.equal(itensParaPdf(itens), itens);
  assert.equal(temProduto(itens), false);
});

test("itensParaPdf: os produtos vão para o fim, sob a faixa Produtos, sem mudar os serviços", () => {
  const itens: ItemP[] = [
    { id: "p1", descricao: "Luva", quantidade: 10, unidade: "par", valor: 9, idProduto: "PRD-1" },
    { id: "s1", descricao: "PGR", quantidade: 1, unidade: "unidade", valor: 100, grupo: "Setor: Produção" },
    { id: "p2", descricao: "Extintor", quantidade: 2, unidade: "unidade", valor: 150, idProduto: "PRD-2" },
  ];
  const r = itensParaPdf(itens);
  assert.deepEqual(r.map((i) => i.id), ["s1", "p1", "p2"]);
  assert.equal(r[0].grupo, "Setor: Produção");
  assert.equal(r[1].grupo, FAIXA_PRODUTOS);
  assert.equal(itens[0].grupo, undefined, "não altera o item original");
  assert.equal(temProduto(itens), true);
});

test("detalheProduto: CA e prazo quando houver", () => {
  assert.equal(detalheProduto({ ca: "12345", prazoDias: 10 }), "CA 12345 · entrega em 10 dias");
  assert.equal(detalheProduto({ ca: " ", prazoDias: 1 }), "entrega em 1 dia");
  assert.equal(detalheProduto({ ca: null, prazoDias: null }), null);
});
