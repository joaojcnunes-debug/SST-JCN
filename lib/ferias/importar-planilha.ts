/**
 * Férias e Escala (0.3.398, v411): lê a planilha de férias (modelo "Férias - 2027") já convertida em linhas
 * (array de arrays, como o XLSX devolve com `header: 1`) e monta o que a RPC `rh_importar_ferias` grava.
 *
 * Colunas reconhecidas pelo cabeçalho (sem acento e sem diferenciar maiúsculas): COLABORADOR, GESTOR,
 * DT ADMISSAO, PERIODO AQU. INICIAL, PERIODO AQU. FINAL, INICIO DAS FERIAS (ou ÍNICIO), QTD DE DIAS.
 * As colunas de prazos, "dia da semana", FIM e RETORNO são ignoradas: o sistema calcula (na planilha estavam quebradas).
 * Datas: número de série do Excel, Date ou texto "dd/mm/aaaa"/"aaaa-mm-dd". Ano antes de 1950 = data quebrada.
 */

export interface ParcelaImport { inicio: string; dias: number }
export interface PeriodoImport { inicio: string; fim: string; parcelas: ParcelaImport[] }
export interface PessoaImport {
  nome: string;
  gestor: string | null;
  admissao: string | null;
  periodos: PeriodoImport[];
  problemas: string[];
}

export interface LeituraFerias {
  pessoas: PessoaImport[];
  /** Linhas com nome lidas da planilha. */
  linhas: number;
  /** Mensagem quando nem o cabeçalho foi achado. */
  erro?: string;
}

const semAcento = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "");
const chaveCab = (v: unknown) => semAcento(String(v ?? "")).toUpperCase().replace(/\s+/g, " ").trim();
export const chaveNome = (s: string) => semAcento(s).toLowerCase().replace(/\s+/g, " ").trim();

const partesDoNome = (s: string) => chaveNome(s).split(/[^a-z]+/).filter((x) => x.length > 1 && !["de", "da", "do", "das", "dos"].includes(x));

/**
 * Alguém do cadastro que parece ser a mesma pessoa com o nome mais curto ou mais comprido ("Phelipe Klein" e
 * "Phelipe Klein da Silva"). A importação só reconhece o nome igual: sem este aviso, a pessoa entraria em dobro.
 */
export function nomeParecido(nome: string, cadastrados: string[]): string | null {
  const a = partesDoNome(nome);
  for (const c of cadastrados) {
    if (chaveNome(c) === chaveNome(nome)) return null;
  }
  return cadastrados.find((c) => {
    const b = partesDoNome(c);
    const [menor, maior] = a.length <= b.length ? [a, b] : [b, a];
    return menor.length >= 2 && menor.every((x) => maior.includes(x));
  }) ?? null;
}

function doisDigitos(n: number) {
  return String(n).padStart(2, "0");
}

/** Converte o valor da célula em "AAAA-MM-DD", ou null se vazio/quebrado. */
export function dataDaCelula(v: unknown): string | null {
  if (v === null || v === undefined || v === "") return null;
  let a: number, m: number, d: number;
  if (v instanceof Date) {
    if (isNaN(v.getTime())) return null;
    a = v.getFullYear(); m = v.getMonth() + 1; d = v.getDate();
  } else if (typeof v === "number") {
    const dt = new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 86_400_000);
    a = dt.getUTCFullYear(); m = dt.getUTCMonth() + 1; d = dt.getUTCDate();
  } else {
    const t = String(v).trim();
    let r = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (r) { d = +r[1]; m = +r[2]; a = +r[3]; }
    else if ((r = t.match(/^(\d{4})-(\d{2})-(\d{2})/))) { a = +r[1]; m = +r[2]; d = +r[3]; }
    else return null;
  }
  if (a < 1950 || a > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return null;
  return `${a}-${doisDigitos(m)}-${doisDigitos(d)}`;
}

function numero(v: unknown): number | null {
  if (typeof v === "number" && isFinite(v)) return Math.round(v);
  const n = Number(String(v ?? "").replace(",", ".").trim());
  return String(v ?? "").trim() !== "" && isFinite(n) ? Math.round(n) : null;
}

function texto(v: unknown): string {
  return String(v ?? "").replace(/\s+/g, " ").trim();
}

export function lerPlanilhaFerias(linhas: unknown[][]): LeituraFerias {
  const iCab = linhas.findIndex((l) => Array.isArray(l) && l.some((c) => chaveCab(c) === "COLABORADOR"));
  if (iCab < 0) return { pessoas: [], linhas: 0, erro: "Não achei a coluna COLABORADOR no cabeçalho da planilha." };
  const cab = linhas[iCab].map(chaveCab);
  const col = (...nomes: string[]) => cab.findIndex((c) => nomes.some((n) => c.startsWith(n)));
  const c = {
    nome: col("COLABORADOR"),
    gestor: col("GESTOR"),
    admissao: col("DT ADMISSAO", "DATA DE ADMISSAO", "ADMISSAO"),
    perIni: col("PERIODO AQU. INICIAL", "PERIODO AQUISITIVO INICIAL", "INICIO DO PERIODO"),
    perFim: col("PERIODO AQU. FINAL", "PERIODO AQUISITIVO FINAL", "FIM DO PERIODO"),
    ferIni: col("INICIO DAS FERIAS", "INICIO FERIAS"),
    dias: col("QTD DE DIAS", "DIAS"),
  };
  const pega = (l: unknown[], i: number) => (i >= 0 ? l[i] : undefined);

  const porNome = new Map<string, PessoaImport>();
  let lidas = 0;
  for (const l of linhas.slice(iCab + 1)) {
    if (!Array.isArray(l)) continue;
    const nome = texto(pega(l, c.nome));
    if (!nome) continue;
    lidas++;
    const k = chaveNome(nome);
    let p = porNome.get(k);
    if (!p) {
      p = { nome, gestor: texto(pega(l, c.gestor)) || null, admissao: null, periodos: [], problemas: [] };
      porNome.set(k, p);
    }
    const adm = dataDaCelula(pega(l, c.admissao));
    if (adm && !p.admissao) p.admissao = adm;

    const ini = dataDaCelula(pega(l, c.perIni));
    let fim = dataDaCelula(pega(l, c.perFim));
    const ferBruto = pega(l, c.ferIni);
    const ferIni = dataDaCelula(ferBruto);
    const dias = numero(pega(l, c.dias));
    if (!ini) {
      if (ferIni) p.problemas.push(`Férias de ${br(ferIni)} sem período aquisitivo na planilha (não importadas).`);
      else if (texto(pega(l, c.perIni)) || texto(pega(l, c.perFim))) p.problemas.push("Linha sem início de período válido (ignorada).");
      continue;
    }
    if (!fim || fim <= ini) {
      const [a, m, d] = ini.split("-").map(Number);
      const f = new Date(Date.UTC(a + 1, m - 1, d) - 86_400_000);
      fim = f.toISOString().slice(0, 10);
    }
    let per = p.periodos.find((x) => x.inicio === ini);
    if (!per) {
      per = { inicio: ini, fim, parcelas: [] };
      p.periodos.push(per);
    }
    if (ferIni && dias && dias > 0 && dias <= 30) {
      if (!per.parcelas.some((x) => x.inicio === ferIni)) per.parcelas.push({ inicio: ferIni, dias });
    } else if (texto(ferBruto)) {
      p.problemas.push(`Férias do período ${br(ini)} marcadas como "${texto(ferBruto)}" (não importadas).`);
    } else if (ferIni && !dias) {
      p.problemas.push(`Férias de ${br(ferIni)} sem a quantidade de dias (não importadas).`);
    }
  }

  const pessoas = [...porNome.values()].map((p) => {
    p.periodos.sort((a, b) => a.inicio.localeCompare(b.inicio));
    if (!p.admissao) p.problemas.push("Sem data de admissão.");
    if (p.periodos.length === 0) {
      p.problemas.push(p.admissao ? "Sem período na planilha: o sistema começa pela admissão." : "Sem período e sem admissão: complete depois.");
    }
    p.problemas = [...new Set(p.problemas)];
    return p;
  });
  pessoas.sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  return { pessoas, linhas: lidas };
}

function br(iso: string) {
  const [a, m, d] = iso.split("-");
  return `${d}/${m}/${a}`;
}
