/**
 * Personalizar os Indicadores (0.3.384, banco v401): o que fica escondido na tela Indicadores e na Apresentação.
 * Uma configuração única (tabela `indicadores_config`), igual para todos que têm o módulo Indicadores.
 *
 * Guarda o que foi ESCONDIDO (não o que aparece): o que surgir numa versão nova já entra visível, e sem configuração
 * tudo aparece. Código puro, testado em `config.test.ts`.
 *
 * Ferramenta escondida:
 *  - some das tabelas (Situação por módulo, Produção por ferramenta), dos gráficos e dos pontos de atenção dela;
 *  - sai dos totais (pendências, atrasados, taxa de conclusão, documentos de todas as ferramentas, rodapé do card):
 *    `aplicarFerramentas` zera os números dela no retorno da função do banco e refaz os totais;
 *  - os cartões que só existem por ela somem também (ex.: "NCs abertas" sem Não Conformidade).
 */
import type { IndicadoresSeguranca, ModuloIndicador } from "./tipos";

export type GrupoConfig = "cartoes" | "ferramentas" | "resumo" | "secoes";

export type ConfigIndicadores = Record<GrupoConfig, string[]>;

export const CONFIG_VAZIA: ConfigIndicadores = { cartoes: [], ferramentas: [], resumo: [], secoes: [] };

export interface OpcaoConfig {
  chave: string;
  rotulo: string;
  /** Linha de apoio no painel Personalizar. */
  dica?: string;
}

/** As ferramentas: os 12 cards de Segurança e Psicossocial e o Plano de Ação 5W2H. */
export const OPCOES_FERRAMENTAS: readonly OpcaoConfig[] = [
  { chave: "inspecoes", rotulo: "Inspeções" },
  { chave: "conformidade", rotulo: "Relatório de Conformidade" },
  { chave: "nao_conformidade", rotulo: "Relatório de Não Conformidade" },
  { chave: "apreciacao_maquinas", rotulo: "Apreciação de Máquinas" },
  { chave: "analise_quimicos", rotulo: "Análise de Químicos" },
  { chave: "aet", rotulo: "AET" },
  { chave: "aep", rotulo: "AEP" },
  { chave: "investigacao_acidente", rotulo: "Investigação de Acidente", dica: "Também os acidentes e os dias sem acidente" },
  { chave: "epi", rotulo: "EPI", dica: "Também os C.A. vencidos e vencendo" },
  { chave: "drps", rotulo: "DRPS" },
  { chave: "qps", rotulo: "Questionários Psicossociais" },
  { chave: "sinalizacao", rotulo: "Sinalização (consolidação)" },
  { chave: "acoes_5w2h", rotulo: "Plano de Ação 5W2H" },
];

/** Os cartões do topo da tela Indicadores (ids de `kpis()` em tela.ts). */
export const OPCOES_CARTOES: readonly OpcaoConfig[] = [
  { chave: "taxa_conclusao", rotulo: "Taxa de conclusão geral" },
  { chave: "pendencias", rotulo: "Pendências totais" },
  { chave: "acoes_vencidas", rotulo: "Ações 5W2H vencidas" },
  { chave: "nc_abertas", rotulo: "NCs abertas" },
  { chave: "acidentes", rotulo: "Acidentes no período" },
  { chave: "dias_sem_acidente", rotulo: "Dias sem acidente com afastamento" },
  { chave: "ca_30", rotulo: "C.A. vencendo em 30 dias" },
  { chave: "indice_conformidade", rotulo: "Índice de conformidade" },
];

/** Os cartões do Resumo executivo da Apresentação (chaves de `montarResumo()` em lib/apresentacao/resumo.ts). */
export const OPCOES_RESUMO: readonly OpcaoConfig[] = [
  { chave: "inspecoes", rotulo: "Inspeções concluídas" },
  { chave: "visitas_novas", rotulo: "Visitas novas" },
  { chave: "documentos", rotulo: "Documentos concluídos e enviados" },
  { chave: "documentos_todas", rotulo: "Documentos concluídos (todas as ferramentas)" },
  { chave: "associados", rotulo: "Documentos associados" },
  { chave: "horas_campo", rotulo: "Horas de campo" },
  { chave: "horas_documentos", rotulo: "Horas em documentos" },
  { chave: "pendencias", rotulo: "Pendências abertas (todas as ferramentas)" },
  { chave: "prazo_vencido", rotulo: "Prazo vencido" },
  { chave: "pulso", rotulo: "Pulso de Segurança" },
  { chave: "dias_sem_acidente", rotulo: "Dias sem acidente com afastamento" },
];

/** As seções da Apresentação. A Capa fica sempre (não entra aqui). */
export const OPCOES_SECOES: readonly OpcaoConfig[] = [
  { chave: "resumo", rotulo: "Resumo executivo" },
  { chave: "producao", rotulo: "Produção por ferramenta" },
  { chave: "campo", rotulo: "Produção de campo" },
  { chave: "escritorio", rotulo: "Produção do escritório" },
  { chave: "tempo", rotulo: "Tempo nas atividades" },
  { chave: "pendencias", rotulo: "Pendências" },
  { chave: "atrasos", rotulo: "Atrasos e vencimentos" },
  { chave: "evolucao", rotulo: "Evolução" },
  { chave: "recordes", rotulo: "Melhor mês e recordes" },
  { chave: "conquistas", rotulo: "Conquistas" },
  { chave: "tecnicos", rotulo: "Indicadores técnicos" },
  { chave: "programa", rotulo: "Evolução do Programa" },
  { chave: "conclusao", rotulo: "Conclusão" },
];

export const OPCOES: Record<GrupoConfig, readonly OpcaoConfig[]> = {
  cartoes: OPCOES_CARTOES,
  ferramentas: OPCOES_FERRAMENTAS,
  resumo: OPCOES_RESUMO,
  secoes: OPCOES_SECOES,
};

/** O cartão do topo que só existe por uma ferramenta (some junto com ela). */
export const FERRAMENTA_DO_CARTAO: Readonly<Record<string, string>> = {
  acoes_vencidas: "acoes_5w2h",
  nc_abertas: "nao_conformidade",
  acidentes: "investigacao_acidente",
  dias_sem_acidente: "investigacao_acidente",
  ca_30: "epi",
  indice_conformidade: "conformidade",
};

/** O cartão do Resumo executivo que só existe por uma ferramenta. */
export const FERRAMENTA_DO_RESUMO: Readonly<Record<string, string>> = {
  inspecoes: "inspecoes",
  visitas_novas: "inspecoes",
  dias_sem_acidente: "investigacao_acidente",
};

/** Lê o que veio do banco: só listas de textos conhecidos (o resto é ignorado). */
export function normalizarConfig(bruto: unknown): ConfigIndicadores {
  const o = bruto && typeof bruto === "object" && !Array.isArray(bruto) ? (bruto as Record<string, unknown>) : {};
  const lista = (g: GrupoConfig) => {
    const v = o[g];
    const validas = new Set(OPCOES[g].map((x) => x.chave));
    return Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === "string" && validas.has(x)))] : [];
  };
  return { cartoes: lista("cartoes"), ferramentas: lista("ferramentas"), resumo: lista("resumo"), secoes: lista("secoes") };
}

export function oculto(cfg: ConfigIndicadores, grupo: GrupoConfig, chave: string): boolean {
  return cfg[grupo].includes(chave);
}

export function ferramentaVisivel(cfg: ConfigIndicadores, chave: string | undefined): boolean {
  return !chave || !cfg.ferramentas.includes(chave);
}

/** Cartão do topo aparece? (escondido direto ou pela ferramenta dele) */
export function cartaoVisivel(cfg: ConfigIndicadores, id: string): boolean {
  return !oculto(cfg, "cartoes", id) && ferramentaVisivel(cfg, FERRAMENTA_DO_CARTAO[id]);
}

/** Cartão do Resumo executivo aparece? */
export function resumoVisivel(cfg: ConfigIndicadores, chave: string): boolean {
  return !oculto(cfg, "resumo", chave) && ferramentaVisivel(cfg, FERRAMENTA_DO_RESUMO[chave]);
}

export function secaoVisivel(cfg: ConfigIndicadores, id: string): boolean {
  return id === "capa" || !oculto(cfg, "secoes", id);
}

export function totalOcultos(cfg: ConfigIndicadores): number {
  return cfg.cartoes.length + cfg.ferramentas.length + cfg.resumo.length + cfg.secoes.length;
}

/** Alterna uma chave no grupo (escondida ↔ visível). */
export function alternar(cfg: ConfigIndicadores, grupo: GrupoConfig, chave: string): ConfigIndicadores {
  const l = cfg[grupo];
  return { ...cfg, [grupo]: l.includes(chave) ? l.filter((x) => x !== chave) : [...l, chave] };
}

const MODULOS_DA_FUNCAO: readonly ModuloIndicador[] = [
  "inspecoes", "conformidade", "nao_conformidade", "aep", "aet", "apreciacao_maquinas", "investigacao_acidente", "acoes_5w2h", "drps", "qps",
];

/**
 * O retorno da função `indicadores_seguranca` sem as ferramentas escondidas: os números delas viram null (como "sem
 * dado") e os totais de hoje (pendências e atrasados) são refeitos só com as que ficaram. A lista "Empresas com mais
 * pendências" vem pronta do banco e continua contando todas. Sem nada escondido, devolve o mesmo objeto.
 */
export function aplicarFerramentas(d: IndicadoresSeguranca, cfg: ConfigIndicadores): IndicadoresSeguranca {
  const fora = new Set(cfg.ferramentas);
  if (!fora.size) return d;
  const semMod = <T extends { modulos: Record<string, unknown> | null }>(b: T): T =>
    b.modulos ? { ...b, modulos: Object.fromEntries(Object.entries(b.modulos).map(([k, v]) => [k, fora.has(k) ? null : v])) as T["modulos"] } : b;

  const bloco = (b: IndicadoresSeguranca["atual"]): IndicadoresSeguranca["atual"] => ({
    ...semMod(b),
    analise_quimicos: fora.has("analise_quimicos") ? null : b.analise_quimicos,
    acoes_5w2h: fora.has("acoes_5w2h") ? null : b.acoes_5w2h,
    top_riscos: fora.has("inspecoes") ? null : b.top_riscos,
    conformidade: fora.has("conformidade") ? null : b.conformidade,
    nao_conformidade: fora.has("nao_conformidade") ? null : b.nao_conformidade,
    ergonomia: {
      ...b.ergonomia,
      ...(fora.has("aep") ? { aep: null, setores_avaliados: null, aeps_com_indicacao_aet: null, aiha: null } : {}),
      ...(fora.has("aet") ? { aet_concluidas: null, aet_pendentes: null } : {}),
    },
    apreciacao: fora.has("apreciacao_maquinas") ? null : b.apreciacao,
    acidentes: fora.has("investigacao_acidente") ? null : b.acidentes,
    epi: fora.has("epi") ? null : b.epi,
  });

  const hm = semMod({ modulos: (d.hoje.modulos ?? null) as Record<string, unknown> | null }).modulos as BlocoHojeModulos;
  let pend = 0;
  let atr = 0;
  for (const m of MODULOS_DA_FUNCAO) {
    const v = hm?.[m];
    if (!v) continue;
    pend += v.pendentes;
    atr += v.atrasados ?? 0;
  }
  const h = d.hoje;
  const hoje: IndicadoresSeguranca["hoje"] = {
    ...h,
    modulos: hm,
    pendencias_total: pend,
    atrasados_total: atr,
    nc_abertas: fora.has("nao_conformidade") ? null : h.nc_abertas,
    nc_vencidas: fora.has("nao_conformidade") ? null : h.nc_vencidas,
    acoes_abertas: fora.has("acoes_5w2h") ? null : h.acoes_abertas,
    acoes_vencidas: fora.has("acoes_5w2h") ? null : h.acoes_vencidas,
    investigacoes_abertas: fora.has("investigacao_acidente") ? null : h.investigacoes_abertas,
    ultimo_acidente_com_afastamento: fora.has("investigacao_acidente") ? null : h.ultimo_acidente_com_afastamento,
    dias_sem_acidente_com_afastamento: fora.has("investigacao_acidente") ? null : h.dias_sem_acidente_com_afastamento,
    epi: fora.has("epi") ? null : h.epi,
    psicossocial: fora.has("sinalizacao") ? null : h.psicossocial,
    atencao: {
      ...h.atencao,
      empresas_mais_nc_abertas: fora.has("nao_conformidade") ? null : h.atencao.empresas_mais_nc_abertas,
      nc_vencidas_mais_antigas: fora.has("nao_conformidade") ? null : h.atencao.nc_vencidas_mais_antigas,
      ca_vencidos: fora.has("epi") ? null : h.atencao.ca_vencidos,
    },
  };

  const series = (d.series ?? []).map((p) => ({
    ...p,
    inspecoes: fora.has("inspecoes") ? null : p.inspecoes,
    ncs: fora.has("nao_conformidade") ? null : p.ncs,
    ncs_tratadas: fora.has("nao_conformidade") ? null : p.ncs_tratadas,
    acidentes: fora.has("investigacao_acidente") ? null : p.acidentes,
    acidentes_com_afastamento: fora.has("investigacao_acidente") ? null : p.acidentes_com_afastamento,
  }));

  return { ...d, atual: bloco(d.atual), anterior: bloco(d.anterior), hoje, series, ocultas: [...fora] };
}

type BlocoHojeModulos = IndicadoresSeguranca["hoje"]["modulos"];
