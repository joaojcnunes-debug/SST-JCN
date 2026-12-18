import { test } from "node:test";
import assert from "node:assert/strict";
import { CLIENTE_REFERENCIA, ErroPreco, calcular, custoDiaEquipamento, custoHora, custoKmDoCarro, formaDaFuncao, precoHoraTecnica, dePct, paraPct, turmas, type EtapaCusto, type FuncaoCusto, type ParametrosCusto } from "./calcular";

// A base estimada do seed (v389) e da planilha Calculadora-Precificacao-SST.xlsx.
const parametros: ParametrosCusto = {
  impostos_pct: 0.11, comissao_pct: 0.05, margem_pct: 0.25, desconto_max_pct: 0.1, overhead_pct: 0.3,
  custo_km: 1.2, material_por_participante: 3, tamanho_max_turma: 30,
};
const f = (nome: string, salario: number, pj = 0): FuncaoCusto => ({ nome, salario, encargos_pct: 0.8, beneficios: salario ? 900 : 0, horas_produtivas_mes: salario ? 130 : 0, valor_hora_pj: pj });
const funcoes = [f("Psicólogo(a)", 5000), f("Técnico(a) SST", 3500), f("Engenheiro(a) SST", 9000), f("Administrativo", 2500), f("Médico(a) do trabalho", 0)];
const e = (nome: string, funcao: string, fixas: number, trab: number, setor: number, unid: number): EtapaCusto =>
  ({ nome, funcao, horas_fixas: fixas, horas_por_trabalhador: trab, horas_por_setor: setor, horas_por_unidade: unid });
const diagnostico = [
  e("Planejamento e abertura", "Engenheiro(a) SST", 3, 0, 0, 0),
  e("Aplicação do questionário", "Técnico(a) SST", 0, 0.1, 0, 2),
  e("Observação por setor (AEP)", "Técnico(a) SST", 0, 0, 1.5, 0),
  e("Tabulação e análise", "Psicólogo(a)", 2, 0.02, 1, 0),
  e("Relatório e plano de ação", "Psicólogo(a)", 6, 0, 1, 0),
  e("Revisão, PGR e assinatura", "Engenheiro(a) SST", 2, 0, 0.25, 0),
  e("Devolutiva", "Psicólogo(a)", 2, 0, 0, 0),
  e("Deslocamento", "Técnico(a) SST", 0, 0, 0, 1),
  e("Lançamentos no sistema", "Administrativo", 2, 0.01, 0, 0),
];
const genesis = { trabalhadores: 120, setores: 14, unidades: 4, km_por_unidade: 30, complexidade: "media" as const };

test("custo da hora: CLT com overhead, PJ com overhead, sem custo", () => {
  assert.equal(Math.round(custoHora(funcoes[0], 0.3) * 100) / 100, 99);
  assert.equal(Math.round(custoHora(funcoes[1], 0.3) * 100) / 100, 72);
  assert.equal(Math.round(custoHora(funcoes[2], 0.3) * 100) / 100, 171);
  assert.equal(Math.round(custoHora(funcoes[3], 0.3) * 100) / 100, 54);
  assert.equal(custoHora(f("Médico", 0, 200), 0.3), 260);
  assert.equal(custoHora(funcoes[4], 0.3), 0);
});

test("referência da planilha: Diagnóstico psicossocial do Gênesis (120 trab., 14 setores, 4 unidades, 30 km, média)", () => {
  const r = calcular({ etapas: diagnostico, funcoes, parametros, dir: genesis });
  assert.equal(r.horas, 111.665);
  assert.equal(r.custo, 10339.79); // conta exata 10.339,785 (o prompt arredondou para baixo: ≈ 10.339,78)
  assert.equal(r.preco, 17525.06);
  assert.equal(r.piso, 15772.55);
  assert.equal(r.impostos, 1927.76);
  assert.equal(r.comissao, 876.25);
  assert.equal(r.margem, 4381.26);
  assert.deepEqual(r.etapas.map((x) => x.horas), [3.45, 23, 24.15, 21.16, 23, 6.325, 2.3, 4.6, 3.68]);
  // o mesmo valor que o banco devolveu no ensaio da v389
});

test("complexidade multiplica as horas (inclusive deslocamento), não o km", () => {
  const baixa = calcular({ etapas: diagnostico, funcoes, parametros, dir: { ...genesis, complexidade: "baixa" } });
  const alta = calcular({ etapas: diagnostico, funcoes, parametros, dir: { ...genesis, complexidade: "alta" } });
  assert.equal(baixa.horas, 97.1);
  assert.equal(alta.horas, 126.23);
  const soKm = calcular({ etapas: [], funcoes, parametros, dir: { ...genesis, complexidade: "alta" } });
  assert.equal(soKm.custo, 144); // 4 unidades × 30 km × R$ 1,20
  const semFator = calcular({ etapas: diagnostico, composicao: { aplica_complexidade: false }, funcoes, parametros, dir: { ...genesis, complexidade: "alta" } });
  assert.equal(semFator.horas, 97.1);
});

test("custos diretos e material entram no custo", () => {
  const r = calcular({ etapas: [], composicao: { custo_direto_fixo: 100, custo_direto_por_trabalhador: 2, usa_material: true }, funcoes, parametros, dir: { ...CLIENTE_REFERENCIA, km_por_unidade: 0 } });
  assert.equal(r.custo, 100 + 2 * 50 + 3 * 50);
  assert.equal(r.preco, Math.round((350 / 0.59) * 100) / 100);
});

test("turmas: uma por unidade, mais quando passa do tamanho da turma", () => {
  assert.equal(turmas({ trabalhadores: 120, unidades: 4 }, 30), 4);
  assert.equal(turmas({ trabalhadores: 200, unidades: 2 }, 30), 7);
  assert.equal(turmas({ trabalhadores: 0, unidades: 0 }, 30), 0);
});

test("erros: divisor ≤ 0,2, função sem custo e função que não existe", () => {
  assert.throws(() => calcular({ etapas: diagnostico, funcoes, parametros: { ...parametros, margem_pct: 0.65 }, dir: genesis }), ErroPreco);
  assert.throws(() => calcular({ etapas: [e("Consulta", "Médico(a) do trabalho", 1, 0, 0, 0)], funcoes, parametros, dir: genesis }), /sem custo/);
  assert.throws(() => calcular({ etapas: [e("X", "Fonoaudiólogo", 1, 0, 0, 0)], funcoes, parametros, dir: genesis }), /não existe/);
  // função sem custo com 0 hora não atrapalha
  assert.doesNotThrow(() => calcular({ etapas: [e("Consulta", "Médico(a) do trabalho", 0, 0, 0, 0)], funcoes, parametros, dir: genesis }));
});

test("percentual na tela ↔ fração no banco", () => {
  assert.equal(paraPct(0.11), 11);
  assert.equal(dePct(12.5), 0.125);
});

// 0.3.371 (Fase 3, banco v391): o item "Treinamento psicossocial – encontro" do seed.
const encontro: EtapaCusto[] = [
  { ...e("Preparação", "Psicólogo(a)", 4, 0, 0, 0) },
  { ...e("Encontro", "Psicólogo(a)", 0, 0, 0, 0), horas_por_turma: 0.5, soma_horas_encontro: true },
  { ...e("Deslocamento", "Psicólogo(a)", 0, 0, 0, 1) },
];
const compEncontro = { usa_material: true, aplica_complexidade: false };

test("referência do Prompt 3: encontro psicossocial com 120 trab., 4 locais, 30 km e 2 h → R$ 3.874,58 por mês", () => {
  const r = calcular({ etapas: encontro, composicao: compEncontro, funcoes, parametros, dir: { ...genesis, horas_encontro: 2 } });
  // turmas = máx(4, ⌈120 ÷ 30⌉) = 4; horas = 4 + 4 × (2 + 0,5) + 4 × 1 = 18; custo = 18 × 99 + 4 × 30 × 1,20 + 120 × 3 = 2.286
  assert.equal(r.horas, 18);
  assert.equal(r.custo, 2286);
  assert.equal(r.preco, 3874.58);
  assert.equal(r.piso, 3487.12);
  // sem horas_encontro vale o padrão (2 h); a complexidade não entra
  assert.equal(calcular({ etapas: encontro, composicao: compEncontro, funcoes, parametros, dir: { ...genesis, complexidade: "alta" } }).preco, 3874.58);
});

test("encontro: a duração muda as horas de cada turma; mais trabalhadores, mais turmas", () => {
  const tres = calcular({ etapas: encontro, composicao: compEncontro, funcoes, parametros, dir: { ...genesis, horas_encontro: 3 } });
  assert.equal(tres.horas, 22); // 4 + 4 × 3,5 + 4
  const grande = calcular({ etapas: encontro, composicao: compEncontro, funcoes, parametros, dir: { ...genesis, trabalhadores: 200, horas_encontro: 2 } });
  assert.equal(grande.horas, 4 + 7 * 2.5 + 4); // 7 turmas
  // etapa sem a marca não soma o encontro
  assert.equal(calcular({ etapas: [{ ...encontro[1], soma_horas_encontro: false }], funcoes, parametros, dir: { ...genesis, km_por_unidade: 0 } }).horas, 2 * 1.15);
});

// ── 0.3.409 (v418): deslocamento ─────────────────────────────────────────────────────────────────────────────────────────
const comViagem: ParametrosCusto = { ...parametros, velocidade_media_kmh: 60 };

test("custo do km sai do carro quando há consumo", () => {
  assert.equal(custoKmDoCarro({ custo_km: 1.2, km_preco_litro: 6.3, km_consumo: 10, km_manutencao: 0.35 }), 0.98);
  assert.equal(custoKmDoCarro({ custo_km: 1.2, km_preco_litro: 6.3, km_consumo: 0, km_manutencao: 0.35 }), 1.2);
});

test("sem velocidade e sem lista de unidades: igual a antes (unidades × km × R$/km)", () => {
  const r = calcular({ etapas: [], funcoes, parametros, dir: genesis });
  assert.equal(r.custo, 144);
  assert.deepEqual(r.deslocamento, { visitas: 4, km: 120, horas_viagem: 0, custo: 144 });
});

test("tempo de viagem: km ÷ velocidade × custo da hora de quem vai (1ª etapa ou a escolhida)", () => {
  const etapas = [e("Visita", "Técnico(a) SST", 1, 0, 0, 0)];
  const dir = { trabalhadores: 10, setores: 1, unidades: 1, km_por_unidade: 60, complexidade: "baixa" as const };
  const r = calcular({ etapas, funcoes, parametros: comViagem, dir });
  // trabalho 1 h × 72 + km 60 × 1,20 + 1 h de viagem × 72
  assert.equal(r.custo, 216);
  assert.equal(r.deslocamento.horas_viagem, 1);
  const eng = calcular({ etapas, composicao: { funcao_visita: "Engenheiro(a) SST" }, funcoes, parametros: comViagem, dir });
  assert.equal(eng.custo, 72 + 72 + 171);
  assert.throws(() => calcular({ etapas, composicao: { funcao_visita: "Motorista" }, funcoes, parametros: comViagem, dir }), ErroPreco);
});

test("cada unidade com o seu km, pedágio, extras e diária acima do limite", () => {
  const p: ParametrosCusto = { ...parametros, extra_por_visita: 40, diaria_acima_km: 300, valor_diaria: 250 };
  const dir = { trabalhadores: 0, setores: 0, unidades: 99, km_por_unidade: 999, complexidade: "media" as const,
    locais: [{ nome: "Matriz", km: 30 }, { nome: "Filial", km: 400, pedagio: 50 }] };
  const r = calcular({ etapas: [], funcoes, parametros: p, dir });
  // matriz 30 × 1,2 + 40 = 76 · filial 400 × 1,2 + 50 + 40 + 250 = 820
  assert.equal(r.custo, 896);
  assert.deepEqual(r.deslocamento, { visitas: 2, km: 430, horas_viagem: 0, custo: 896 });
});

test("visitas fixas e por turma usam a média das idas; o fator do orçamento ajusta tudo", () => {
  const dir = { trabalhadores: 60, setores: 0, unidades: 1, km_por_unidade: 0, complexidade: "media" as const,
    locais: [{ nome: "A", km: 10 }, { nome: "B", km: 30 }] };
  const composicao = { visitas_por_unidade: 0, visitas_fixas: 1, visitas_por_turma: 1 };
  // turmas = máx(2 unidades, 60 ÷ 30) = 2 → 3 visitas × média (12 + 36) ÷ 2 = 72
  const r = calcular({ etapas: [], composicao, funcoes, parametros, dir });
  assert.deepEqual(r.deslocamento, { visitas: 3, km: 60, horas_viagem: 0, custo: 72 });
  const junto = calcular({ etapas: [], composicao, funcoes, parametros, dir: { ...dir, fator_visitas: 0.5 } });
  assert.deepEqual(junto.deslocamento, { visitas: 1.5, km: 30, horas_viagem: 0, custo: 36 });
});

// ── 0.3.410 (v419): mão de obra ──────────────────────────────────────────────────────────────────────────────────────────
test("forma: CLT ignora o valor/hora; PJ usa o valor/hora; sem forma, a regra antiga (PJ > 0 ganha)", () => {
  const base = f("X", 5000, 100);
  assert.equal(custoHora({ ...base, forma: "clt" }, 0.3), 99);
  assert.equal(custoHora({ ...base, forma: "pj" }, 0.3), 130);
  assert.equal(custoHora(base, 0.3), 130);
  assert.equal(formaDaFuncao({ valor_hora_pj: 0 }), "clt");
});

test("por produção: quantidade × valor × (1 + overhead), sem complexidade e fora das horas", () => {
  const medico: FuncaoCusto = { ...f("Médico(a) do trabalho", 0), forma: "producao", valor_por_producao: 25, unidade_producao: "ASO" };
  const etapas = [e("ASO", "Médico(a) do trabalho", 0, 1, 0, 0)];
  const dir = { trabalhadores: 40, setores: 2, unidades: 1, km_por_unidade: 30, complexidade: "alta" as const };
  const r = calcular({ etapas, funcoes: [...funcoes.slice(0, 4), medico], parametros: comViagem, dir });
  assert.equal(r.horas, 0);
  assert.deepEqual(r.etapas[0], { nome: "ASO", funcao: "Médico(a) do trabalho", producao: 40, unidade: "ASO", horas: 0, custo_hora: 32.5, custo: 1300 });
  // viagem: 30 km × 1,20 e o tempo sem custo (médico por produção sem valor/hora)
  assert.equal(r.custo, 1336);
  assert.throws(() => calcular({ etapas, funcoes: [...funcoes.slice(0, 4), { ...medico, valor_por_producao: 0 }], parametros, dir }), /sem o valor por ASO/);
});

test("hora técnica: custo da hora ÷ (1 − impostos − comissão − margem)", () => {
  assert.equal(precoHoraTecnica(funcoes[1], parametros), 122.03);
  assert.equal(precoHoraTecnica(undefined, parametros), 0);
});

// ── 0.3.414 (v423): equipamentos ─────────────────────────────────────────────────────────────────────────────────────────
const dosimetro = { forma: "proprio" as const, valor_compra: 12000, vida_util_anos: 5, calibracao_ano: 800, manutencao_ano: 400, dias_uso_ano: 150, diaria_locacao: 0 };

test("custo de 1 dia: próprio = (compra ÷ vida útil + calibração + manutenção) ÷ dias de uso; alugado = a diária", () => {
  // (12.000 ÷ 5 + 800 + 400) ÷ 150 = 24
  assert.equal(custoDiaEquipamento(dosimetro), 24);
  assert.equal(custoDiaEquipamento({ ...dosimetro, forma: "alugado", diaria_locacao: 90 }), 90);
  assert.equal(custoDiaEquipamento({ ...dosimetro, dias_uso_ano: 0 }), 0);
  assert.equal(custoDiaEquipamento({ ...dosimetro, vida_util_anos: 0 }), 8);
});

test("equipamentos: dias fixos + por setor + por unidade (sem complexidade) × custo do dia, dentro do custo", () => {
  const dir = { ...CLIENTE_REFERENCIA, km_por_unidade: 0, complexidade: "alta" as const };
  const equipamentos = [
    { nome: "Dosímetro", custo_dia: 24, dias_fixos: 1, dias_por_setor: 0.5, dias_por_unidade: 0 },
    { nome: "Bomba alugada", custo_dia: 90, dias_fixos: 0, dias_por_setor: 0, dias_por_unidade: 2 },
  ];
  const sem = calcular({ etapas: [], funcoes, parametros, dir });
  const com = calcular({ etapas: [], funcoes, parametros, dir, equipamentos });
  // 5 setores, 1 unidade: dosímetro 3,5 dias × 24 = 84; bomba 2 × 90 = 180
  assert.deepEqual(com.equipamentos, [
    { nome: "Dosímetro", dias: 3.5, custo_dia: 24, custo: 84 },
    { nome: "Bomba alugada", dias: 2, custo_dia: 90, custo: 180 },
  ]);
  assert.equal(com.custo_equipamentos, 264);
  assert.equal(com.custo, sem.custo + 264);
  assert.equal(com.horas, 0);
  assert.deepEqual(sem.equipamentos, []);
  assert.equal(sem.custo_equipamentos, 0);
});

test("equipamento sem custo com dias de uso: erro; sem dias, não atrapalha", () => {
  const dir = { ...CLIENTE_REFERENCIA, km_por_unidade: 0 };
  assert.throws(() => calcular({ etapas: [], funcoes, parametros, dir, equipamentos: [{ nome: "Luxímetro", custo_dia: 0, dias_fixos: 1, dias_por_setor: 0, dias_por_unidade: 0 }] }), /Luxímetro" está sem custo/);
  assert.doesNotThrow(() => calcular({ etapas: [], funcoes, parametros, dir, equipamentos: [{ nome: "Luxímetro", custo_dia: 0, dias_fixos: 0, dias_por_setor: 0, dias_por_unidade: 0 }] }));
});

// 0.3.417 (v425): produtos de revenda (igual ao comercial_precificar_interno)
import { precoProduto } from "./calcular";

test("precoProduto: (custo + frete) × qtd ÷ (1 − impostos − comissão − margem); piso com o desconto máximo", () => {
  const v = { comissao_pct: 0.05, desconto_max_pct: 0.1, impostos_produtos_pct: 0.1, margem_produtos_pct: 0.2 };
  // 10 × 55 = 550 ÷ 0,65 = 846,15; piso 761,54 (mesmo resultado do banco, conferido na v425)
  assert.deepEqual(precoProduto(55, 10, v), { preco: 846.15, piso: 761.54, custo: 550, margem: 169.23 });
});

test("precoProduto: sem os campos de produtos, passando de 100% ou sem custo, não há sugerido", () => {
  const v = { comissao_pct: 0.05, desconto_max_pct: 0.1, impostos_produtos_pct: null, margem_produtos_pct: 0.2 };
  assert.equal(precoProduto(55, 1, v), null);
  assert.equal(precoProduto(55, 1, { ...v, impostos_produtos_pct: 0.5, margem_produtos_pct: 0.5 }), null);
  assert.equal(precoProduto(0, 1, { ...v, impostos_produtos_pct: 0.1 }), null);
});
