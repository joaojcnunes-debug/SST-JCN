/**
 * Brigada de Incêndio — tabelas da NT 2-11 do CBMERJ (Portaria CBMERJ nº 1071/2019, versão 01, vigência 04/09/2019).
 *
 * Transcrição dos Anexos C (Brigadista Voluntário de Incêndio — BVI) e D (Bombeiro Civil — BC). A NT continua em
 * vigor: a Portaria 1151/2021 revogou só a NT 1-01 Parte 2; a 1179/2022 não toca na 2-11 (auditoria de 07/12/2026,
 * Documents/Brigada-Incendio-RJ-Auditoria-Legislacao-e-Planilha.md).
 *
 * ATENÇÃO À NUMERAÇÃO: a NT 2-11 usa a numeração do COSCIP de 2018. O COSCIP compilado (Decreto 42/2018 com o
 * Decreto 46.925/2020) renumerou várias divisões (ex.: posto de combustível é G-4 na NT e G-3 no COSCIP; hospital é
 * H-1 na NT e H-3 no COSCIP). Por isso a escolha é pela DESCRIÇÃO da atividade, e `coscip` traz a correspondência
 * sugerida com a tabela atual — conferir com o projeto aprovado no CBMERJ.
 */

/** Regra do Anexo C (brigadista voluntário), por turno, incluindo terceirizados. */
export type RegraBvi =
  | { tipo: "nao_exigivel" }
  /** F-7 e M-6: a NT manda ver a NT 5-04 (eventos e estruturas temporárias). */
  | { tipo: "nt_504" }
  /** 1 a 20 pessoas: `ate20` brigadistas; acima de 20: `percentual`% da população fixa (arredondado para baixo). */
  | { tipo: "calcula"; ate20: number; percentual: number; percentualHistorica?: number };

/** O que vale acima de 30.000 m² no Anexo D. */
export type AcimaDe30 =
  | { tipo: "nao_exigivel" }
  /** Obs2 a Obs5: o número da faixa de 10.000 a 30.000 m² + 1 a cada `m2` (a fração conta — decisão de 07/12/2026). */
  | { tipo: "mais_um_a_cada"; m2: number; obs: string }
  /** Obs1, Obs7 e Obs8: 1 bombeiro civil a cada `m2` da área total (a fração conta). */
  | { tipo: "um_a_cada"; m2: number; obs: string };

/** Regra do Anexo D (bombeiro civil), por turno, pela área total construída (ATC). */
export type RegraBc =
  | { tipo: "nao_exigivel" }
  | { tipo: "nt_504" }
  /** D-5 (Obs6): bombeiro civil não exigido; todos os agentes carcerários fazem o treinamento de brigada voluntária. */
  | { tipo: "obs6" }
  | { tipo: "faixas"; de5a10: number | null; de10a30: number | null; acima30: AcimaDe30 };

export interface OcupacaoNt {
  /** Divisão na NT 2-11 (numeração do COSCIP de 2018). */
  divisao: string;
  grupo: string;
  descricao: string;
  /** Exemplos para ajudar a escolher (do COSCIP). */
  exemplos?: string;
  /** Divisão correspondente no COSCIP atual (compilado), quando há. Sugestão: conferir com o projeto aprovado. */
  coscip: string[];
  bvi: RegraBvi;
  bc: RegraBc;
  /** Aviso específico da divisão (ambiguidade da própria NT). */
  aviso?: string;
}

const NE = { tipo: "nao_exigivel" } as const;
const B2 = (percentual = 10): RegraBvi => ({ tipo: "calcula", ate20: 2, percentual });
const f = (de5a10: number | null, de10a30: number | null, acima30: AcimaDe30): RegraBc => ({ tipo: "faixas", de5a10, de10a30, acima30 });
const mais = (m2: number, obs: string): AcimaDe30 => ({ tipo: "mais_um_a_cada", m2, obs });
const um = (m2: number, obs: string): AcimaDe30 => ({ tipo: "um_a_cada", m2, obs });
const O2 = mais(15000, "Obs2");
const O3 = mais(30000, "Obs3");
const O4 = mais(45000, "Obs4");
const O5 = mais(60000, "Obs5");

export const GRUPOS_NT: Record<string, string> = {
  A: "Residencial",
  B: "Serviços de hospedagem",
  C: "Comercial",
  D: "Serviço profissional e institucional",
  E: "Escolar e cultura física",
  F: "Local de reunião de público",
  G: "Serviço automotivo e assemelhado",
  H: "Serviço de saúde",
  I: "Industrial",
  J: "Depósito",
  L: "Explosivos ou munições",
  M: "Especial",
};

export const OCUPACOES_NT: readonly OcupacaoNt[] = [
  // ── A · Residencial ──
  { divisao: "A-1", grupo: "A", descricao: "Residencial privativa unifamiliar", exemplos: "Casas térreas ou assobradadas", coscip: ["A-1"], bvi: NE, bc: NE },
  { divisao: "A-2", grupo: "A", descricao: "Residencial privativa multifamiliar", exemplos: "Edifícios de apartamentos", coscip: ["A-2"], bvi: NE, bc: NE },
  { divisao: "A-3", grupo: "A", descricao: "Residencial coletiva", exemplos: "Pensionatos, internatos, alojamentos, conventos", coscip: ["A-3"], bvi: NE, bc: f(null, null, um(60000, "Obs1")) },
  { divisao: "A-4", grupo: "A", descricao: "Agrupamento residencial privativo unifamiliar", exemplos: "Duas ou mais casas no mesmo lote", coscip: ["A-4"], bvi: NE, bc: NE },
  { divisao: "A-5", grupo: "A", descricao: "Agrupamento residencial privativo multifamiliar", exemplos: "Condomínio com dois ou mais prédios no mesmo lote", coscip: ["A-5"], bvi: { tipo: "calcula", ate20: 1, percentual: 10 }, bc: f(null, null, um(60000, "Obs1")) },
  // ── B · Hospedagem ──
  { divisao: "B-1", grupo: "B", descricao: "Residencial transitório", exemplos: "Hotéis, motéis, pousadas, albergues", coscip: ["B-1"], bvi: B2(), bc: f(null, 1, O3) },
  { divisao: "B-2", grupo: "B", descricao: "Residencial com serviço", exemplos: "Flats, apart-hotel, hotel residência", coscip: ["B-2"], bvi: B2(), bc: f(null, 1, O3) },
  // ── C · Comercial ──
  { divisao: "C-1", grupo: "C", descricao: "Comercial 1 (risco médio 1)", exemplos: "Lojas, magazines, supermercados, galerias", coscip: ["C-1"], bvi: NE, bc: f(null, 1, O3) },
  { divisao: "C-2", grupo: "C", descricao: "Comercial 2 (risco médio 2)", exemplos: "Atacado de químicos, papel e papelão, espuma, isopor", coscip: ["C-2"], bvi: B2(), bc: f(1, 1, O3) },
  { divisao: "C-3", grupo: "C", descricao: "Shopping centers", coscip: ["C-3"], bvi: B2(), bc: f(null, 1, O2) },
  // ── D · Serviço profissional e institucional ──
  { divisao: "D-1", grupo: "D", descricao: "Prestação de serviço profissional ou condução de negócios", exemplos: "Escritórios, instituições financeiras, repartições", coscip: ["D-1", "D-2"], bvi: NE, bc: f(null, 1, O3) },
  { divisao: "D-2", grupo: "D", descricao: "Clínica médica e laboratório de análises técnicas", coscip: ["H-4", "D-4"], bvi: NE, bc: f(null, 1, O3) },
  { divisao: "D-3", grupo: "D", descricao: "Serviços de manutenção e reparação (exceto G-5 da NT)", exemplos: "Lavanderias, assistência técnica, chaveiros", coscip: ["D-3"], bvi: NE, bc: f(null, 1, O3) },
  {
    divisao: "D-4", grupo: "D", descricao: "Edificação pública", coscip: ["D-5"], bvi: B2(), bc: f(null, 1, O3),
    aviso: "No Anexo D da NT a linha D-4 tem outra descrição (laboratórios de análises clínicas); os números são os mesmos.",
  },
  { divisao: "D-5", grupo: "D", descricao: "Edificação destinada à restrição de liberdade", exemplos: "Prisões, reformatórios, manicômios (com celas)", coscip: ["M-9"], bvi: B2(), bc: { tipo: "obs6" } },
  // ── E · Escolar ──
  { divisao: "E-1", grupo: "E", descricao: "Escolar em geral", exemplos: "Creches, ensino fundamental, médio, superior, técnico", coscip: ["E-1"], bvi: B2(), bc: f(null, 1, O3) },
  { divisao: "E-2", grupo: "E", descricao: "Escolar especial", exemplos: "Escolas de línguas, artes, cultura", coscip: ["E-2"], bvi: NE, bc: f(null, 1, O3) },
  { divisao: "E-3", grupo: "E", descricao: "Espaço para cultura física", exemplos: "Academias, artes marciais, natação (sem arquibancada)", coscip: ["E-3"], bvi: NE, bc: f(null, 1, O3) },
  { divisao: "E-4", grupo: "E", descricao: "Escola para portadores de deficiências", coscip: ["E-1"], bvi: B2(), bc: f(null, 1, O3) },
  // ── F · Reunião de público ──
  {
    divisao: "F-1", grupo: "F", descricao: "Local onde há objeto de valor inestimável", exemplos: "Museus, arquivos, bibliotecas, galerias de arte", coscip: ["F-1"],
    bvi: { tipo: "calcula", ate20: 2, percentual: 30, percentualHistorica: 10 }, bc: f(1, 2, O3),
  },
  { divisao: "F-2", grupo: "F", descricao: "Local religioso e velório", exemplos: "Igrejas, templos, cemitérios, salas de funerais", coscip: ["F-2"], bvi: NE, bc: f(1, 1, O3) },
  { divisao: "F-3", grupo: "F", descricao: "Centro esportivo", exemplos: "Estádios, ginásios, arenas (com arquibancada)", coscip: ["F-3"], bvi: B2(), bc: f(1, 2, O2) },
  { divisao: "F-4", grupo: "F", descricao: "Estação e terminal de passageiro", exemplos: "Rodoviárias, metrô, aeroportos, portos", coscip: ["F-4"], bvi: B2(), bc: f(1, 2, O2) },
  { divisao: "F-5", grupo: "F", descricao: "Arte cênica e auditório", exemplos: "Teatros, cinemas, auditórios", coscip: ["F-5"], bvi: B2(), bc: f(1, 2, O2) },
  { divisao: "F-6", grupo: "F", descricao: "Local de diversões públicas", exemplos: "Boates, casas de show, centros de convenções", coscip: ["F-6"], bvi: B2(), bc: f(1, 2, O3) },
  { divisao: "F-7", grupo: "F", descricao: "Instalações temporárias", exemplos: "Circos, feiras, parques temporários", coscip: ["F-7"], bvi: { tipo: "nt_504" }, bc: { tipo: "nt_504" } },
  { divisao: "F-8", grupo: "F", descricao: "Local para refeição", exemplos: "Restaurantes, lanchonetes, bares, refeitórios", coscip: ["F-8"], bvi: B2(), bc: f(1, 2, O3) },
  { divisao: "F-9", grupo: "F", descricao: "Recreação pública", exemplos: "Parques recreativos", coscip: ["F-9"], bvi: NE, bc: f(null, 1, O4) },
  { divisao: "F-10", grupo: "F", descricao: "Exposição de objetos ou animais", exemplos: "Exposições agropecuárias", coscip: ["F-10"], bvi: NE, bc: f(null, 1, O4) },
  { divisao: "F-11", grupo: "F", descricao: "Centro de exibição", coscip: ["F-11"], bvi: B2(), bc: f(1, 1, O3) },
  // ── G · Serviço automotivo ──
  { divisao: "G-1", grupo: "G", descricao: "Garagem sem acesso de público", exemplos: "Garagens automáticas ou com manobrista", coscip: ["G-1"], bvi: NE, bc: f(null, 1, O4) },
  { divisao: "G-2", grupo: "G", descricao: "Garagem com acesso de público", coscip: ["G-2"], bvi: NE, bc: f(null, 1, O4) },
  {
    divisao: "G-3", grupo: "G", descricao: "Galpão garagem", coscip: ["G-6"], bvi: NE, bc: f(null, 1, O3),
    aviso: "A Obs7 da NT cita \"G3 e I1\" (1 BC a cada 30.000 m²), mas a tabela marca Obs3 nesta linha. Foi seguida a tabela.",
  },
  { divisao: "G-4", grupo: "G", descricao: "Postos de combustível", coscip: ["G-3"], bvi: B2(), bc: f(null, 1, O4) },
  { divisao: "G-5", grupo: "G", descricao: "Serviço de conservação, manutenção e reparos", exemplos: "Oficinas, garagens de ônibus e transportadoras", coscip: ["G-4"], bvi: B2(), bc: f(null, 1, O4) },
  { divisao: "G-6", grupo: "G", descricao: "Hangares", coscip: ["G-5"], bvi: B2(), bc: f(null, 1, O5) },
  // ── H · Saúde ──
  { divisao: "H-1", grupo: "H", descricao: "Hospital e assemelhado", exemplos: "Hospitais, prontos-socorros, clínicas com internação", coscip: ["H-3"], bvi: B2(), bc: f(1, 1, O3) },
  { divisao: "H-2", grupo: "H", descricao: "Local onde pessoas requerem cuidados especiais", exemplos: "Asilos, residências geriátricas, tratamento de dependentes", coscip: ["H-2"], bvi: B2(), bc: f(null, 1, O3) },
  { divisao: "H-3", grupo: "H", descricao: "Hospital veterinário e assemelhados", coscip: ["H-1"], bvi: B2(), bc: f(null, 1, O4) },
  // ── I · Industrial ──
  {
    divisao: "I-1", grupo: "I", descricao: "Industrial 1 (risco médio 1)", coscip: ["I-1"], bvi: B2(), bc: f(null, null, O4),
    aviso: "A Obs7 da NT cita \"G3 e I1\" (1 BC a cada 30.000 m²), mas a tabela marca Obs4 nesta linha. Foi seguida a tabela.",
  },
  { divisao: "I-2", grupo: "I", descricao: "Industrial 2 (risco médio 2)", coscip: ["I-2"], bvi: B2(), bc: f(null, 1, O4) },
  { divisao: "I-3", grupo: "I", descricao: "Industrial 3 (risco grande)", coscip: ["I-3"], bvi: B2(), bc: f(1, 2, O3) },
  // ── J · Depósito ──
  { divisao: "J-1", grupo: "J", descricao: "Depósito de material incombustível", exemplos: "Tijolos, pedras, areia, cimento, metais sem embalagem", coscip: ["J-1"], bvi: B2(), bc: f(null, null, um(45000, "Obs8")) },
  { divisao: "J-2", grupo: "J", descricao: "Depósito com carga de incêndio até 1.000 MJ/m²", coscip: ["J-2"], bvi: B2(), bc: f(null, null, um(45000, "Obs8")) },
  { divisao: "J-3", grupo: "J", descricao: "Depósito com carga de incêndio de 1.000 a 1.200 MJ/m²", coscip: ["J-3"], bvi: B2(), bc: f(1, 1, O4) },
  { divisao: "J-4", grupo: "J", descricao: "Depósito com carga de incêndio acima de 1.200 MJ/m²", coscip: ["J-4"], bvi: B2(), bc: f(1, 2, O4) },
  // ── L · Explosivos ──
  { divisao: "L-1", grupo: "L", descricao: "Comércio de explosivos ou munições", exemplos: "Fogos de artifício, munições", coscip: ["L-1"], bvi: B2(), bc: f(1, 2, O3) },
  { divisao: "L-2", grupo: "L", descricao: "Indústria de explosivos ou munições", coscip: ["L-2"], bvi: B2(), bc: f(1, 2, O3) },
  { divisao: "L-3", grupo: "L", descricao: "Depósito de explosivos ou munições", coscip: ["L-3"], bvi: B2(), bc: f(1, 2, O3) },
  // ── M · Especial ──
  { divisao: "M-1", grupo: "M", descricao: "Túnel", coscip: ["M-1"], bvi: NE, bc: NE },
  { divisao: "M-2", grupo: "M", descricao: "Líquidos ou gases inflamáveis ou combustíveis", exemplos: "Depósito ou revenda de GLP, bases de combustível", coscip: ["M-2"], bvi: B2(), bc: f(null, 1, O4) },
  { divisao: "M-3", grupo: "M", descricao: "Central de comunicação e energia", coscip: ["M-3", "M-6"], bvi: B2(), bc: f(null, 1, O5) },
  { divisao: "M-4", grupo: "M", descricao: "Loteamento e pátios", coscip: ["M-7", "M-8"], bvi: NE, bc: f(null, null, um(60000, "Obs1")) },
  {
    divisao: "M-5", grupo: "M", descricao: "Silos", exemplos: "Armazéns de grãos", coscip: ["M-5"], bvi: B2(), bc: f(null, null, um(30000, "Obs7")),
    aviso: "A tabela marca Obs7 (1 BC a cada 30.000 m²) nesta linha, embora o texto da Obs7 cite G3 e I1.",
  },
  { divisao: "M-6", grupo: "M", descricao: "Estrutura temporária", exemplos: "Canteiros de obras", coscip: ["M-4"], bvi: { tipo: "nt_504" }, bc: { tipo: "nt_504" } },
  { divisao: "M-7", grupo: "M", descricao: "Edificação mista", exemplos: "Apartamentos com lojas ou salas", coscip: ["A-6"], bvi: NE, bc: NE },
  { divisao: "M-8", grupo: "M", descricao: "Quiosque", coscip: ["C-4"], bvi: NE, bc: NE },
  { divisao: "M-9", grupo: "M", descricao: "Áreas e atividades de exploração de recursos naturais", coscip: [], bvi: NE, bc: NE },
];

export function ocupacaoPorDivisao(divisao: string): OcupacaoNt | undefined {
  return OCUPACOES_NT.find((o) => o.divisao === divisao);
}

/** NT 2-11, item 5.6: carga horária e validade dos cursos. */
export const TREINAMENTO = {
  bvi: { formacaoHoras: 16, formacaoDetalhe: "12 h de prevenção e combate a incêndio + 4 h de primeiros socorros", atualizacaoHoras: 8, atualizacaoAnos: 1 },
  bc: { formacaoHoras: 80, atualizacaoHoras: 24, atualizacaoAnos: 2 },
} as const;

/** Limite do Anexo D: a quantidade exigida de BC não passa de 8 (o plano de emergência pode pedir mais). */
export const MAXIMO_BC = 8;
