/**
 * Precificação (0.3.369, Fase 1 — docs/precificacao/FASE1.md): o preço de um serviço a partir dos custos.
 *
 *   preço = custo ÷ (1 − impostos − comissão − margem)        piso = preço × (1 − desconto máximo)
 *   custo = Σ horas da etapa × custo da hora da função + unidades × km × R$/km + custos diretos (+ material, fase 3)
 *   horas da etapa = (fixas + por trabalhador × trab. + por setor × setores + por unidade × unidades + por turma × turmas) × fator
 *   0.3.371 (Fase 3): na etapa com `soma_horas_encontro`, cada turma soma também as horas do encontro (padrão 2 h; o item do
 *   orçamento pode mudar). Encontro psicossocial: turmas × (encontro + 0,5 h de registro).
 *   fator de complexidade: baixa 1,00 · média 1,15 · alta 1,30 (não entra no km)
 *   0.3.409 (v418): o km virou "deslocamento" — visitas × ida, com o tempo de viagem de quem vai:
 *     deslocamento = visitas por unidade × Σ ida(unidade) + (visitas fixas + visitas por turma × turmas) × média das idas
 *     ida(u) = km × R$/km + pedágio + extras por visita + diária (km > limite) + km ÷ velocidade × custo da hora de quem vai
 *     (sem `locais`, todas as unidades com o km por unidade; × fator_visitas quando o orçamento junta visitas)
 *   0.3.410 (v419): a função tem `forma` — clt (salário…), pj (valor/hora) ou producao (valor por atendimento). Na etapa de uma
 *     função por produção, a conta das horas vira a QUANTIDADE (sem a complexidade): custo = quantidade × valor × (1 + overhead),
 *     fora das horas do item. Na produção, o valor/hora (opcional) é só o do tempo de viagem.
 *   custo da hora = PJ > 0 ? PJ × (1 + overhead) : (salário × (1 + encargos) + benefícios) ÷ horas produtivas × (1 + overhead)
 *   0.3.414 (v423): equipamentos — dias = fixos + por setor × setores + por unidade × unidades (sem a complexidade);
 *     custo = dias × custo de 1 dia (próprio: (compra ÷ vida útil + calibração/ano + manutenção/ano) ÷ dias de uso/ano;
 *     alugado: a diária). Fora das horas, sem overhead.
 *
 * Função pura, sem banco. É a mesma conta de `comercial_calculo_interno` (banco v389), que a vendedora usa sem ver os custos;
 * esta serve à tela do gestor (prévia ao editar) e aos testes (planilha Calculadora-Precificacao-SST.xlsx).
 */

export type Complexidade = "baixa" | "media" | "alta";

export const FATOR_COMPLEXIDADE: Record<Complexidade, number> = { baixa: 1, media: 1.15, alta: 1.3 };

export const ROTULO_COMPLEXIDADE: Record<Complexidade, string> = { baixa: "Baixa", media: "Média", alta: "Alta" };

/** 0.3.410 (v419): como a função é paga. */
export type FormaPagamento = "clt" | "pj" | "producao";

export const ROTULO_FORMA: Record<FormaPagamento, string> = { clt: "CLT (salário)", pj: "PJ por hora", producao: "Por produção" };

export interface FuncaoCusto {
  nome: string;
  salario: number;
  encargos_pct: number;
  beneficios: number;
  horas_produtivas_mes: number;
  valor_hora_pj: number;
  /** Ausente (dado antigo): PJ quando há valor/hora, senão CLT — a regra de antes. */
  forma?: FormaPagamento;
  /** Na produção: o valor por atendimento e o nome dele (ASO, consulta…). */
  valor_por_producao?: number;
  unidade_producao?: string | null;
}

export const formaDaFuncao = (f: Pick<FuncaoCusto, "forma" | "valor_hora_pj">): FormaPagamento =>
  f.forma ?? (num(f.valor_hora_pj) > 0 ? "pj" : "clt");

export interface ParametrosCusto {
  impostos_pct: number;
  comissao_pct: number;
  margem_pct: number;
  desconto_max_pct: number;
  overhead_pct: number;
  custo_km: number;
  material_por_participante: number;
  tamanho_max_turma: number;
  /** 0.3.409 (v418): o R$/km sai do carro quando há consumo (preço do litro ÷ km/l + manutenção por km). */
  km_preco_litro?: number;
  km_consumo?: number;
  km_manutencao?: number;
  /** Velocidade média (km/h): o tempo de viagem vira horas de quem vai. 0/ausente = não cobra o tempo. */
  velocidade_media_kmh?: number;
  /** Alimentação, estacionamento… por visita (R$). */
  extra_por_visita?: number;
  /** Acima desta distância (km ida e volta) cada visita soma a diária. 0 = sem diária. */
  diaria_acima_km?: number;
  valor_diaria?: number;
  /** 0.3.410 (v419): quem faz a hora técnica avulsa e a visita extra (nome da função) e as horas de uma visita extra. */
  hora_tecnica_funcao?: string | null;
  horas_visita_extra?: number;
  /** 0.3.412 (v421): a margem dos exames (clínicas e atendimento próprio). Nula = a mesma margem dos serviços. */
  margem_exames_pct?: number | null;
  /** 0.3.417 (v425): impostos na venda de mercadoria e margem de revenda dos produtos. Nulos = produtos sem sugerido. */
  impostos_produtos_pct?: number | null;
  margem_produtos_pct?: number | null;
}

/**
 * 0.3.417 (v425): o preço sugerido de um produto de revenda — (custo de compra + frete) × quantidade ÷ (1 − impostos de produtos
 * − comissão − margem de revenda); piso = sugerido × (1 − desconto máximo). Igual ao `comercial_precificar_interno`. Null quando
 * a base de custos ainda não tem os campos de produtos, quando eles passam de 100% ou quando o produto está sem custo.
 */
export function precoProduto(
  custoUnitario: number,
  quantidade: number,
  v: Pick<ParametrosCusto, "comissao_pct" | "desconto_max_pct" | "impostos_produtos_pct" | "margem_produtos_pct">,
): { preco: number; piso: number; custo: number; margem: number } | null {
  if (v.impostos_produtos_pct == null || v.margem_produtos_pct == null) return null;
  const div = 1 - num(v.impostos_produtos_pct) - num(v.comissao_pct) - num(v.margem_produtos_pct);
  const unit = num(custoUnitario);
  if (div <= 0 || unit <= 0) return null;
  const q = Math.max(0, num(quantidade));
  const r2 = (x: number) => Math.round(x * 100) / 100;
  const preco = r2((unit * q) / div);
  return { preco, piso: r2(preco * (1 - num(v.desconto_max_pct))), custo: r2(unit * q), margem: r2(preco * num(v.margem_produtos_pct)) };
}

/** O R$/km: do carro (preço do litro ÷ consumo + manutenção) quando há consumo; senão o digitado. Igual ao gatilho da v418. */
export function custoKmDoCarro(p: Pick<ParametrosCusto, "custo_km" | "km_preco_litro" | "km_consumo" | "km_manutencao">): number {
  const consumo = num(p.km_consumo);
  if (consumo > 0) return Math.round((num(p.km_preco_litro) / consumo + num(p.km_manutencao)) * 10000) / 10000;
  return num(p.custo_km);
}

export interface EtapaCusto {
  nome: string;
  funcao: string;
  horas_fixas: number;
  horas_por_trabalhador: number;
  horas_por_setor: number;
  horas_por_unidade: number;
  /** Fase 3 (encontros por turma). */
  horas_por_turma?: number;
  /** 0.3.371 (v391): cada turma soma também as horas do encontro (`Direcionadores.horas_encontro`, padrão 2 h). */
  soma_horas_encontro?: boolean;
}

export interface ComposicaoCusto {
  custo_direto_fixo: number;
  custo_direto_por_trabalhador: number;
  /** Fase 3: trabalhadores × material por participante. */
  usa_material?: boolean;
  /** Padrão true; o encontro psicossocial (fase 3) não usa. */
  aplica_complexidade?: boolean;
  /** 0.3.409 (v418): as visitas ao cliente. Padrão: 1 por unidade (como era). */
  visitas_fixas?: number;
  visitas_por_unidade?: number;
  visitas_por_turma?: number;
  /** Quem vai (nome da função); vazio = a função da 1ª etapa. */
  funcao_visita?: string | null;
}

/** 0.3.414 (v423): um equipamento do cadastro (comercial_equipamentos). */
export type FormaEquipamento = "proprio" | "alugado";
export const ROTULO_FORMA_EQUIPAMENTO: Record<FormaEquipamento, string> = { proprio: "Próprio", alugado: "Alugado" };

export interface Equipamento {
  id_equipamento: string;
  nome: string;
  tipo: string | null;
  forma: FormaEquipamento;
  valor_compra: number;
  vida_util_anos: number;
  calibracao_ano: number;
  manutencao_ano: number;
  dias_uso_ano: number;
  diaria_locacao: number;
  observacao: string | null;
  ativo: boolean;
}

/** O custo de 1 dia de uso (igual a comercial_custo_dia_equipamento). 0 = sem custo. */
export function custoDiaEquipamento(
  e: Pick<Equipamento, "forma" | "valor_compra" | "vida_util_anos" | "calibracao_ano" | "manutencao_ano" | "dias_uso_ano" | "diaria_locacao">,
): number {
  if (e.forma === "alugado") return Math.max(0, num(e.diaria_locacao));
  const dias = num(e.dias_uso_ano);
  if (dias <= 0) return 0;
  const depreciacao = num(e.vida_util_anos) > 0 ? num(e.valor_compra) / num(e.vida_util_anos) : 0;
  return (depreciacao + num(e.calibracao_ano) + num(e.manutencao_ano)) / dias;
}

/** 0.3.414 (v423): um equipamento na ficha de composição do serviço (comercial_catalogo_equipamentos), com o custo do dia. */
export interface EquipamentoUso {
  nome: string;
  custo_dia: number;
  dias_fixos: number;
  dias_por_setor: number;
  dias_por_unidade: number;
}

export interface EquipamentoCalculado {
  nome: string;
  dias: number;
  custo_dia: number;
  custo: number;
}

/** 0.3.409 (v418): uma unidade/obra do cliente com a sua distância. */
export interface LocalCliente {
  nome: string;
  /** Km ida e volta a partir da sede. */
  km: number;
  /** Pedágio ida e volta (R$). */
  pedagio?: number;
}

export interface Direcionadores {
  trabalhadores: number;
  setores: number;
  unidades: number;
  km_por_unidade: number;
  complexidade: Complexidade;
  /** 0.3.371 (v391): a duração do encontro (h) nas etapas com `soma_horas_encontro`. Sem ela, HORAS_ENCONTRO_PADRAO. */
  horas_encontro?: number;
  /** 0.3.409 (v418): as unidades com a distância de cada uma (com a lista, `unidades` = quantas e o km por unidade não vale). */
  locais?: LocalCliente[];
  /** Visitas do orçamento quando a equipe junta serviços na mesma ida (vazio = as calculadas). */
  visitas_total?: number | null;
  /** Interno (o banco põe): visitas_total ÷ visitas calculadas. */
  fator_visitas?: number;
}

/** A duração padrão do encontro psicossocial (h), igual à do banco (v391). */
export const HORAS_ENCONTRO_PADRAO = 2;

/** O cliente de referência do Catálogo de preços (Fase 1). */
export const CLIENTE_REFERENCIA: Direcionadores = { trabalhadores: 50, setores: 5, unidades: 1, km_por_unidade: 30, complexidade: "media" };

export interface EtapaCalculada {
  nome: string;
  funcao: string;
  /** 0.3.410: etapa de função por produção — a quantidade de atendimentos e o nome deles (horas = 0; custo_hora = valor por atendimento). */
  producao?: number;
  unidade?: string;
  horas: number;
  custo_hora: number;
  custo: number;
}

export interface Deslocamento {
  visitas: number;
  km: number;
  horas_viagem: number;
  custo: number;
}

export interface ResultadoPreco {
  /** 0.3.409: visitas, km, horas de viagem e o custo do deslocamento (já dentro do custo). */
  deslocamento: Deslocamento;
  horas: number;
  custo: number;
  preco: number;
  piso: number;
  impostos: number;
  comissao: number;
  margem: number;
  etapas: EtapaCalculada[];
  /** 0.3.414 (v423): os equipamentos (já dentro do custo); vazio quando o serviço não usa. */
  equipamentos: EquipamentoCalculado[];
  custo_equipamentos: number;
}

const norm = (s: string) => s.trim().toLowerCase();
const r2 = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100;
const r3 = (v: number) => Math.round((v + Number.EPSILON) * 1000) / 1000;
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : Number(v) || 0);

/** O custo de 1 hora da função (com o overhead da versão). 0 = função sem custo. Na produção: o valor/hora (só da viagem). */
export function custoHora(f: FuncaoCusto, overhead: number): number {
  if (formaDaFuncao(f) !== "clt") return Math.max(0, num(f.valor_hora_pj)) * (1 + num(overhead));
  const horas = num(f.horas_produtivas_mes);
  if (horas <= 0 || (num(f.salario) <= 0 && num(f.beneficios) <= 0)) return 0;
  // Multiplica antes de dividir: 17.100 × 1,3 ÷ 130 = 171 exato (dividir antes deixa uma dízima e o centavo muda).
  return ((num(f.salario) * (1 + num(f.encargos_pct)) + num(f.beneficios)) * (1 + num(overhead))) / horas;
}

/** Turmas = pelo menos uma por unidade; mais quando os trabalhadores passam do tamanho máximo da turma. */
export function turmas(d: Pick<Direcionadores, "trabalhadores" | "unidades">, tamanhoMaxTurma: number): number {
  return Math.max(num(d.unidades), Math.ceil(num(d.trabalhadores) / Math.max(1, num(tamanhoMaxTurma))));
}

export class ErroPreco extends Error {}

/** O preço do item. Lança ErroPreco com a mensagem para a tela (divisor, função ausente ou sem custo). */
export function calcular(entrada: {
  etapas: readonly EtapaCusto[];
  composicao?: Partial<ComposicaoCusto> | null;
  funcoes: readonly FuncaoCusto[];
  /** 0.3.414 (v423) */
  equipamentos?: readonly EquipamentoUso[];
  parametros: ParametrosCusto;
  dir: Direcionadores;
}): ResultadoPreco {
  const { etapas, funcoes, parametros: p, dir } = entrada;
  const c = entrada.composicao ?? {};
  const trab = Math.max(0, num(dir.trabalhadores));
  const setores = Math.max(0, num(dir.setores));
  const locais = Array.isArray(dir.locais) && dir.locais.length > 0 ? dir.locais : null;
  const unidades = locais ? locais.length : Math.max(0, num(dir.unidades));
  const km = Math.max(0, num(dir.km_por_unidade));
  const fator = c.aplica_complexidade === false ? 1 : FATOR_COMPLEXIDADE[dir.complexidade] ?? FATOR_COMPLEXIDADE.media;
  const nTurmas = turmas({ trabalhadores: trab, unidades }, p.tamanho_max_turma);
  const encontro = dir.horas_encontro == null ? HORAS_ENCONTRO_PADRAO : Math.max(0, num(dir.horas_encontro));

  let horas = 0;
  let custo = 0;
  const calculadas: EtapaCalculada[] = [];
  for (const e of etapas) {
    const q =
      num(e.horas_fixas) + num(e.horas_por_trabalhador) * trab + num(e.horas_por_setor) * setores + num(e.horas_por_unidade) * unidades +
      (num(e.horas_por_turma) + (e.soma_horas_encontro ? encontro : 0)) * nTurmas;
    const f = funcoes.find((x) => norm(x.nome) === norm(e.funcao));
    if (!f) throw new ErroPreco(`A etapa "${e.nome}" usa a função "${e.funcao}", que não existe na base de custos da marca.`);
    if (formaDaFuncao(f) === "producao") {
      // 0.3.410: por produção — a quantidade de atendimentos, sem a complexidade, fora das horas.
      const unidade = (f.unidade_producao ?? "").trim() || "atendimento";
      if (num(f.valor_por_producao) <= 0 && q > 0) throw new ErroPreco(`A função "${f.nome}" é paga por produção e está sem o valor por ${unidade} na base de custos.`);
      const vu = num(f.valor_por_producao) * (1 + num(p.overhead_pct));
      custo += q * vu;
      calculadas.push({ nome: e.nome, funcao: f.nome, producao: r2(q), unidade, horas: 0, custo_hora: r2(vu), custo: r2(q * vu) });
      continue;
    }
    const h = q * fator;
    const ch = custoHora(f, p.overhead_pct);
    if (ch <= 0 && h > 0) throw new ErroPreco(`A função "${f.nome}" está sem custo na base de custos: preencha o salário ou o valor/hora PJ.`);
    horas += h;
    custo += h * ch;
    calculadas.push({ nome: e.nome, funcao: f.nome, horas: r3(h), custo_hora: r2(ch), custo: r2(h * ch) });
  }

  // 0.3.414 (v423): os equipamentos, fora das horas e sem a complexidade.
  let custoEq = 0;
  const eqs: EquipamentoCalculado[] = [];
  for (const q of entrada.equipamentos ?? []) {
    const dias = num(q.dias_fixos) + num(q.dias_por_setor) * setores + num(q.dias_por_unidade) * unidades;
    const cd = num(q.custo_dia);
    if (cd <= 0 && dias > 0) throw new ErroPreco(`O equipamento "${q.nome}" está sem custo: preencha a compra, a vida útil e os dias de uso por ano (ou a diária, se for alugado).`);
    custoEq += dias * cd;
    eqs.push({ nome: q.nome, dias: r2(dias), custo_dia: r2(cd), custo: r2(dias * cd) });
  }

  const desl = deslocamento({ etapas, composicao: c, funcoes, parametros: p, locais, unidades, km, turmas: nTurmas, fatorVisitas: dir.fator_visitas });
  custo +=
    desl.custo +
    custoEq +
    num(c.custo_direto_fixo) +
    num(c.custo_direto_por_trabalhador) * trab +
    (c.usa_material ? trab * num(p.material_por_participante) : 0);

  const divisor = 1 - num(p.impostos_pct) - num(p.comissao_pct) - num(p.margem_pct);
  if (divisor <= 0.2) throw new ErroPreco("Impostos + comissão + margem passam de 80% na base de custos: o preço não fecha.");
  const preco = custo / divisor;
  return {
    deslocamento: { ...desl, custo: r2(desl.custo) },
    horas: r3(horas),
    custo: r2(custo),
    preco: r2(preco),
    piso: r2(preco * (1 - num(p.desconto_max_pct))),
    impostos: r2(preco * num(p.impostos_pct)),
    comissao: r2(preco * num(p.comissao_pct)),
    margem: r2(preco * num(p.margem_pct)),
    etapas: calculadas,
    equipamentos: eqs,
    custo_equipamentos: r2(custoEq),
  };
}

/** O deslocamento do item (mesma conta da v418). Lança ErroPreco se "quem vai" não existe na base. */
export function deslocamento(x: {
  etapas: readonly EtapaCusto[];
  composicao: Partial<ComposicaoCusto>;
  funcoes: readonly FuncaoCusto[];
  parametros: ParametrosCusto;
  locais: readonly LocalCliente[] | null;
  unidades: number;
  km: number;
  turmas: number;
  fatorVisitas?: number;
}): Deslocamento {
  const { composicao: c, parametros: p } = x;
  const vel = num(p.velocidade_media_kmh);
  const quem = (c.funcao_visita ?? "").trim() || x.etapas[0]?.funcao || "";
  let chVis = 0;
  if (quem && vel > 0) {
    const f = x.funcoes.find((y) => norm(y.nome) === norm(quem));
    if (!f) throw new ErroPreco(`Quem vai às visitas é "${quem}", que não existe na base de custos da marca.`);
    chVis = custoHora(f, p.overhead_pct);
  }
  const ck = num(p.custo_km);
  const ida = (km: number, pedagio: number) =>
    km * ck + pedagio + num(p.extra_por_visita) +
    (num(p.diaria_acima_km) > 0 && km > num(p.diaria_acima_km) ? num(p.valor_diaria) : 0) +
    (vel > 0 ? (km / vel) * chVis : 0);
  const lista = (x.locais ?? []).map((l) => ({ km: Math.max(0, num(l.km)), pedagio: Math.max(0, num(l.pedagio)) }));
  // Sem a lista: `unidades` iguais com o km por unidade (como antes).
  const n = x.locais ? lista.length : x.unidades;
  if (n <= 0) return { visitas: 0, km: 0, horas_viagem: 0, custo: 0 };
  const somaIda = x.locais ? lista.reduce((s, l) => s + ida(l.km, l.pedagio), 0) : n * ida(x.km, 0);
  const somaKm = x.locais ? lista.reduce((s, l) => s + l.km, 0) : n * x.km;
  const somaH = vel > 0 ? somaKm / vel : 0;
  const vpu = c.visitas_por_unidade == null ? 1 : num(c.visitas_por_unidade);
  const outras = num(c.visitas_fixas) + num(c.visitas_por_turma) * x.turmas;
  const fv = x.fatorVisitas == null ? 1 : Math.max(0, num(x.fatorVisitas));
  return {
    visitas: r2((vpu * n + outras) * fv),
    km: Math.round((vpu * somaKm + (outras * somaKm) / n) * fv * 10) / 10,
    horas_viagem: r2((vpu * somaH + (outras * somaH) / n) * fv),
    custo: (vpu * somaIda + (outras * somaIda) / n) * fv,
  };
}

/** 0.3.410 (v419): o preço da hora técnica avulsa (custo da hora ÷ divisor). Igual a comercial_fora_do_escopo. */
export function precoHoraTecnica(f: FuncaoCusto | undefined, p: ParametrosCusto): number {
  const divisor = 1 - num(p.impostos_pct) - num(p.comissao_pct) - num(p.margem_pct);
  if (!f || divisor <= 0.2) return 0;
  return r2(custoHora(f, p.overhead_pct) / divisor);
}

/** "11%" ↔ 0,11: os percentuais ficam em fração no banco e em % na tela. */
export const paraPct = (fracao: number) => Math.round(num(fracao) * 10000) / 100;
export const dePct = (pct: number) => Math.round(num(pct) * 100) / 10000;

export const ROTULO_PERIODICIDADE = (meses: number): string =>
  meses === 0 ? "Avulso" : meses === 1 ? "Mensal" : meses === 12 ? "Anual" : meses === 24 ? "Bienal" : `A cada ${meses} meses`;

export const PERIODICIDADES = [0, 1, 6, 12, 24, 36] as const;
