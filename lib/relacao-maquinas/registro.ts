/**
 * Relação de Máquinas e Equipamentos (0.3.421, banco v428): o que vai para a tabela `relacao_maquinas`.
 * Puro (sem Supabase), testado em registro.test.ts. Sem ligação com o inventário de equipamentos da JCN.
 *
 * Cada máquina guarda os dados de identificação da NR-12 (itens 12.12.7 e 12.12.7.1). Em cada campo dá para marcar a
 * ORIGEM do dado: "*" = obtido no manual do fabricante; "**" = obtido na etiqueta de outra máquina do mesmo fabricante.
 * As notas do rodapé do PDF só aparecem quando a marca é usada.
 */

export type StatusRelacao = "rascunho" | "finalizado";
export type OrigemDado = "manual" | "outra_maquina";

export const NAO_IDENTIFICADO = "Não identificado";

/** Campos de texto de cada máquina, na ordem das linhas do PDF. */
export const CAMPOS_MAQUINA = [
  { chave: "setor", rotulo: "Setor" },
  { chave: "fabricante", rotulo: "Razão social do fabricante" },
  { chave: "cnpj_fabricante", rotulo: "CNPJ do fabricante" },
  { chave: "endereco_fabricante", rotulo: "Endereço do fabricante" },
  { chave: "tipo", rotulo: "Tipo" },
  { chave: "modelo", rotulo: "Modelo" },
  { chave: "capacidade", rotulo: "Capacidade" },
  { chave: "numero_serie", rotulo: "Nº de série" },
  { chave: "ano_fabricacao", rotulo: "Ano de fabricação" },
  { chave: "registro_crea", rotulo: "Registro no CREA" },
  { chave: "peso", rotulo: "Peso" },
] as const;

export type CampoMaquina = (typeof CAMPOS_MAQUINA)[number]["chave"];

/** Campos que o botão "Copiar fabricante de outra máquina" leva junto. */
export const CAMPOS_FABRICANTE: CampoMaquina[] = ["fabricante", "cnpj_fabricante", "endereco_fabricante", "registro_crea"];

export interface Maquina {
  id: string;
  tag: string;
  nome: string;
  /** Caminho da foto no bucket `fotos` (relacao-maquinas/...). */
  foto: string | null;
  setor: string;
  fabricante: string;
  cnpj_fabricante: string;
  endereco_fabricante: string;
  tipo: string;
  modelo: string;
  capacidade: string;
  numero_serie: string;
  ano_fabricacao: string;
  registro_crea: string;
  peso: string;
  /** Origem marcada por campo (sem chave = dado lido na própria máquina). */
  origem: Partial<Record<CampoMaquina, OrigemDado>>;
  /** 0.3.422: máquina trazida da aba Máquinas da inspeção (id_maquina_inspecao), para não trazer duas vezes. */
  id_origem_inspecao?: string | null;
}

export interface RelacaoMaquinas {
  id: string;
  empresa_id: string;
  unidade: string;
  revisao: number;
  status: StatusRelacao;
  endereco: string | null;
  data_levantamento: string;
  responsavel_tecnico: string | null;
  observacoes: string | null;
  maquinas: Maquina[];
  qtd_maquinas: number;
  finalizado_em: string | null;
  criado_por: string | null;
  criado_em: string;
  atualizado_por: string | null;
  atualizado_em: string;
}

export const MARCA_ORIGEM: Record<OrigemDado, string> = { manual: "*", outra_maquina: "**" };

export const NOTA_ORIGEM: Record<OrigemDado, string> = {
  manual: "* Informação obtida no manual do fabricante.",
  outra_maquina: "** Dado do fabricante obtido nas etiquetas de outras máquinas do mesmo fabricante.",
};

export const RODAPE_NR12 = "Dados de identificação conforme NR-12, itens 12.12.7 e 12.12.7.1.";

/** TAG no formato MQ-01, MQ-02… */
export const formatarTag = (n: number) => `MQ-${String(n).padStart(2, "0")}`;

/** Próxima TAG livre: maior número MQ-nn já usado + 1 (TAGs fora do padrão não contam). */
export function proximaTag(maquinas: Pick<Maquina, "tag">[]): string {
  const nums = maquinas.map((m) => /^MQ-(\d+)$/i.exec(m.tag.trim())?.[1]).filter(Boolean).map(Number);
  return formatarTag(nums.length ? Math.max(...nums) + 1 : 1);
}

export function novaMaquina(existentes: Pick<Maquina, "tag">[], id: string, setor = ""): Maquina {
  return {
    id,
    tag: proximaTag(existentes),
    nome: "",
    foto: null,
    setor,
    fabricante: "",
    cnpj_fabricante: "",
    endereco_fabricante: "",
    tipo: "",
    modelo: "",
    capacidade: "",
    numero_serie: "",
    ano_fabricacao: "",
    registro_crea: "",
    peso: "",
    origem: {},
  };
}

/** Cópia de uma máquina com TAG nova e sem foto (máquinas iguais lado a lado). */
export function duplicarMaquina(m: Maquina, existentes: Pick<Maquina, "tag">[], id: string): Maquina {
  return { ...m, id, tag: proximaTag(existentes), foto: null, origem: { ...m.origem }, id_origem_inspecao: null };
}

/** Copia os dados do fabricante de outra máquina e marca a origem "**" (quando o destino não tem a etiqueta). */
export function copiarFabricante(destino: Maquina, origem: Maquina, marcar = true): Maquina {
  const out: Maquina = { ...destino, origem: { ...destino.origem } };
  for (const c of CAMPOS_FABRICANTE) {
    out[c] = origem[c];
    if (marcar && origem[c].trim() && origem[c].trim() !== NAO_IDENTIFICADO) out.origem[c] = "outra_maquina";
  }
  return out;
}

/** Valor como sai no PDF: texto + marca de origem ("23 kg*"); vazio vira "—". */
export function valorComMarca(m: Maquina, campo: CampoMaquina): string {
  const v = (m[campo] ?? "").trim();
  if (!v) return "—";
  const o = m.origem?.[campo];
  return o && v !== NAO_IDENTIFICADO ? `${v}${MARCA_ORIGEM[o]}` : v;
}

/** Notas do rodapé: a da NR-12 sempre; "*" e "**" só se alguma máquina usar. */
export function notasRodape(maquinas: Maquina[]): string[] {
  const usadas = new Set<OrigemDado>();
  for (const m of maquinas) {
    for (const [c, o] of Object.entries(m.origem ?? {})) {
      const v = (m[c as CampoMaquina] ?? "").trim();
      if (o && v && v !== NAO_IDENTIFICADO) usadas.add(o);
    }
  }
  return [RODAPE_NR12, ...(["manual", "outra_maquina"] as const).filter((o) => usadas.has(o)).map((o) => NOTA_ORIGEM[o])];
}

/** CNPJ com máscara quando tem 14 dígitos; senão devolve como digitado. */
export function formatarCnpj(v: string): string {
  const d = v.replace(/\D/g, "");
  if (d.length !== 14) return v;
  return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`;
}

/** Endereço da empresa numa linha ("Rua X, 52, Lojas A e B, Várzea, Teresópolis/RJ"), do cadastro (busca na Receita). */
export function enderecoDaEmpresa(e: {
  logradouro?: string | null; numero?: string | null; complemento?: string | null; bairro?: string | null; municipio?: string | null; uf?: string | null;
} | null | undefined): string {
  if (!e) return "";
  const cidade = [e.municipio, e.uf].map((x) => (x ?? "").trim()).filter(Boolean).join("/");
  return [e.logradouro, e.numero, e.complemento, e.bairro, cidade].map((x) => (x ?? "").trim()).filter(Boolean).join(", ");
}

/** Divide em páginas de N máquinas (colunas do PDF). */
export function emPaginas<T>(itens: T[], porPagina = 4): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < itens.length; i += porPagina) out.push(itens.slice(i, i + porPagina));
  return out;
}

/** Normaliza o nome da unidade para comparar revisões. */
export function chaveUnidade(nome: string): string {
  return nome.trim().replace(/\s+/g, " ").toLocaleLowerCase("pt-BR");
}

export function proximaRevisao(existentes: Pick<RelacaoMaquinas, "empresa_id" | "unidade" | "revisao">[], empresaId: string, unidade: string): number {
  const k = chaveUnidade(unidade);
  const revs = existentes.filter((c) => c.empresa_id === empresaId && chaveUnidade(c.unidade) === k).map((c) => c.revisao);
  return revs.length ? Math.max(...revs) + 1 : 0;
}

export function pendenciasParaSalvar(d: { empresaId: string | null; unidade: string; maquinas: Maquina[] }): string[] {
  const p: string[] = [];
  if (!d.empresaId) p.push("Escolha a empresa.");
  if (!d.unidade.trim()) p.push("Informe a unidade ou local.");
  const tags = d.maquinas.map((m) => m.tag.trim().toUpperCase()).filter(Boolean);
  const repetidas = [...new Set(tags.filter((t, i) => tags.indexOf(t) !== i))];
  if (repetidas.length) p.push(`TAG repetida: ${repetidas.join(", ")}.`);
  return p;
}

export function pendenciasParaFinalizar(d: { empresaId: string | null; unidade: string; responsavel: string; maquinas: Maquina[] }): string[] {
  const p = pendenciasParaSalvar(d);
  if (!d.responsavel.trim()) p.push("Informe o responsável técnico.");
  if (d.maquinas.length === 0) p.push("Inclua ao menos uma máquina.");
  const semNome = d.maquinas.filter((m) => !m.nome.trim()).map((m) => m.tag || "sem TAG");
  if (semNome.length) p.push(`Informe o nome da máquina: ${semNome.join(", ")}.`);
  const semTag = d.maquinas.filter((m) => !m.tag.trim()).length;
  if (semTag) p.push("Toda máquina precisa de TAG.");
  return p;
}

export const rotuloRevisao = (n: number) => `Rev. ${String(n).padStart(2, "0")}`;

/** 0.3.422: máquina como vem da aba Máquinas da inspeção (só o que a relação usa). */
export interface MaquinaInspecao {
  id: string;
  nome: string;
  tipo: string | null;
  marca: string | null;
  modelo: string | null;
  numero_serie: string | null;
  tag: string | null;
  ano_fabricacao: number | null;
  /** 0.3.430 (v436): os mesmos dados da Relação, guardados na máquina da inspeção. */
  cnpj_fabricante?: string | null;
  endereco_fabricante?: string | null;
  capacidade?: string | null;
  registro_crea?: string | null;
  peso?: string | null;
  ano_nao_identificado?: boolean;
  origem_dados?: Partial<Record<CampoMaquina, OrigemDado>> | null;
  setores: string[];
  /** 1ª foto (caminho no bucket `fotos`). */
  foto: string | null;
}

/**
 * Converte as máquinas escolhidas da inspeção em máquinas da relação (cópia: mudar depois na inspeção não muda aqui).
 * TAG da inspeção é mantida quando é livre na relação; vazia ou repetida, ganha a próxima MQ-nn.
 * 0.3.430 (v436): CNPJ e endereço do fabricante, capacidade, CREA, peso, o N/I do ano e as marcas * / ** também vêm.
 */
export function maquinasDaInspecao(escolhidas: MaquinaInspecao[], existentes: Pick<Maquina, "tag">[], novoId: () => string): Maquina[] {
  const usadas: Pick<Maquina, "tag">[] = [...existentes];
  const out: Maquina[] = [];
  for (const mi of escolhidas) {
    const tagInsp = (mi.tag ?? "").trim().toUpperCase();
    const livre = tagInsp && !usadas.some((u) => u.tag.trim().toUpperCase() === tagInsp);
    const m: Maquina = {
      ...novaMaquina(usadas, novoId()),
      tag: livre ? tagInsp : proximaTag(usadas),
      nome: (mi.nome ?? "").trim(),
      foto: mi.foto || null,
      setor: mi.setores.join(", "),
      fabricante: (mi.marca ?? "").trim(),
      tipo: (mi.tipo ?? "").trim(),
      modelo: (mi.modelo ?? "").trim(),
      numero_serie: (mi.numero_serie ?? "").trim(),
      ano_fabricacao: mi.ano_nao_identificado ? NAO_IDENTIFICADO : mi.ano_fabricacao ? String(mi.ano_fabricacao) : "",
      cnpj_fabricante: (mi.cnpj_fabricante ?? "").trim(),
      endereco_fabricante: (mi.endereco_fabricante ?? "").trim(),
      capacidade: (mi.capacidade ?? "").trim(),
      registro_crea: (mi.registro_crea ?? "").trim(),
      peso: (mi.peso ?? "").trim(),
      origem: origemValida(mi.origem_dados),
      id_origem_inspecao: mi.id,
    };
    usadas.push(m);
    out.push(m);
  }
  return out;
}

const semAcento = (s: string | null | undefined) =>
  (s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

/**
 * 0.3.423 (banco v430): quem aponta tempo na relação — mesma regra do banco (relacao_maquinas_aponta): o responsável
 * técnico (pelo nome, sem acento) ou quem criou a relação (criado_por = e-mail do login). Só quem aponta tem o play;
 * sem o play ligado, quem aponta e não é supervisor não edita.
 */
export function apontaTempoNaRelacao(
  rel: { responsavel_tecnico?: string | null; criado_por?: string | null },
  u: { nome?: string | null; email?: string | null } | null | undefined,
): boolean {
  if (!u) return false;
  const nome = semAcento(u.nome);
  if (nome && semAcento(rel.responsavel_tecnico) === nome) return true;
  return !!u.email && !!rel.criado_por && rel.criado_por.trim().toLowerCase() === u.email.trim().toLowerCase();
}

// ── 0.3.424 (banco v431): ligação com a Apreciação de Máquinas ─────────────────────────────────────────────────────────

/** Uma ficha de apreciação resumida, com a situação da apreciação a que pertence. */
export interface FichaApreciacaoResumo {
  id_apreciacao: string;
  id_maquina_relacao: string | null;
  nome: string | null;
  serie: string | null;
  status: "RASCUNHO" | "FINALIZADO";
  data: string | null;
}

export interface SituacaoApreciacao {
  id_apreciacao: string;
  status: "RASCUNHO" | "FINALIZADO";
  data: string | null;
}

const chaveNomeSerie = (nome: string | null | undefined, serie: string | null | undefined) =>
  `${semAcento(nome)}|${semAcento(serie)}`;

/** A ficha é desta máquina? Pela ligação (trazida da relação) ou, sem ligação, pelo mesmo nome + nº de série. */
function fichaDaMaquina(m: Pick<Maquina, "id" | "nome" | "numero_serie">, f: FichaApreciacaoResumo): boolean {
  if (f.id_maquina_relacao) return f.id_maquina_relacao === m.id;
  return !!semAcento(m.nome) && chaveNomeSerie(f.nome, f.serie) === chaveNomeSerie(m.nome, m.numero_serie);
}

/**
 * Situação da apreciação de uma máquina da relação: vale a finalizada mais recente; sem finalizada, o rascunho mais
 * recente; sem nenhuma, null ("sem apreciação").
 */
export function situacaoApreciacao(m: Pick<Maquina, "id" | "nome" | "numero_serie">, fichas: FichaApreciacaoResumo[]): SituacaoApreciacao | null {
  const minhas = fichas.filter((f) => fichaDaMaquina(m, f));
  if (!minhas.length) return null;
  const ordem = (f: FichaApreciacaoResumo) => `${f.status === "FINALIZADO" ? 1 : 0}|${f.data ?? ""}`;
  const melhor = minhas.reduce((a, b) => (ordem(b) > ordem(a) ? b : a));
  return { id_apreciacao: melhor.id_apreciacao, status: melhor.status, data: melhor.data };
}

/** A máquina da relação já está nesta apreciação (trazida antes ou ficha com o mesmo nome + série)? */
export function maquinaJaNaApreciacao(
  m: Pick<Maquina, "id" | "nome" | "numero_serie">,
  fichas: { id_maquina_relacao: string | null; maquina_descricao: string | null; serie: string | null }[],
): boolean {
  return fichas.some((f) =>
    fichaDaMaquina(m, { id_apreciacao: "", id_maquina_relacao: f.id_maquina_relacao, nome: f.maquina_descricao, serie: f.serie, status: "RASCUNHO", data: null }),
  );
}

/**
 * 0.3.426 (v433): variáveis próprias da Relação para o Texto Padrão ({{data_levantamento}}, {{total_maquinas}},
 * {{revisao}}, {{local_relacao}}, {{responsavel}}). As da empresa vêm de montarValoresEmpresa, na rota do PDF.
 */
export function valoresTextoRelacao(
  r: Pick<RelacaoMaquinas, "unidade" | "endereco" | "revisao" | "data_levantamento" | "responsavel_tecnico" | "maquinas">,
): Record<string, string> {
  const data = (r.data_levantamento ?? "").slice(0, 10).split("-").reverse().join("/");
  const local = [r.unidade?.trim(), r.endereco?.trim()].filter(Boolean).join(" - ");
  const total = Array.isArray(r.maquinas) ? r.maquinas.length : 0;
  return {
    data_levantamento: data,
    total_maquinas: String(total),
    revisao: rotuloRevisao(r.revisao),
    local_relacao: local,
    unidade: r.unidade ?? "",
    responsavel: r.responsavel_tecnico ?? "",
    carimbo: r.responsavel_tecnico ?? "",
    numero_revisao: String(r.revisao),
    tipo_relatorio: "Relação de Máquinas e Equipamentos (NR-12, item 12.12.7)",
  };
}

/** 0.3.430 (v436): só as chaves e valores conhecidos da origem do dado (o jsonb do banco pode vir com lixo). */
export function origemValida(o: unknown): Partial<Record<CampoMaquina, OrigemDado>> {
  const out: Partial<Record<CampoMaquina, OrigemDado>> = {};
  if (!o || typeof o !== "object") return out;
  for (const { chave } of CAMPOS_MAQUINA) {
    const v = (o as Record<string, unknown>)[chave];
    if (chave !== "setor" && (v === "manual" || v === "outra_maquina")) out[chave] = v;
  }
  return out;
}

/**
 * 0.3.430 (v436): campos da máquina da INSPEÇÃO que têm marca de origem, com a chave usada na Relação
 * (na inspeção o fabricante fica na coluna `marca`).
 */
export const ORIGEM_CAMPO_INSPECAO = {
  marca: "fabricante",
  cnpj_fabricante: "cnpj_fabricante",
  endereco_fabricante: "endereco_fabricante",
  registro_crea: "registro_crea",
  tipo: "tipo",
  modelo: "modelo",
  numero_serie: "numero_serie",
  ano_fabricacao: "ano_fabricacao",
  capacidade: "capacidade",
  peso: "peso",
} as const satisfies Record<string, CampoMaquina>;
export type CampoOrigemInspecao = keyof typeof ORIGEM_CAMPO_INSPECAO;

/** Os dados do fabricante que "Copiar fabricante de outra máquina" leva na inspeção. */
export const CAMPOS_FABRICANTE_INSPECAO = ["marca", "cnpj_fabricante", "endereco_fabricante", "registro_crea"] as const;

/** Próxima marca ao clicar no botão de origem: nenhuma → * → ** → nenhuma. */
export function proximaOrigem(atual: OrigemDado | null | undefined): OrigemDado | null {
  return atual == null ? "manual" : atual === "manual" ? "outra_maquina" : null;
}
