/**
 * Férias e Escala (0.3.398, v411), Etapa 2: regras das férias, sem banco e sem tela (testadas em regras.test.ts).
 *
 * Datas sempre como texto "AAAA-MM-DD" e contas em UTC, para não pular dia por fuso horário.
 * Prazos contados a partir do FIM do período aquisitivo (padrão da planilha: ideal +59, gestor +242, máxima +318 dias).
 * O limite da CLT (art. 134/137) é 12 meses depois do fim do período: passou disso, as férias são pagas em dobro.
 */

export interface FeriasConfig {
  dias_ideal: number;
  dias_gestor: number;
  dias_maxima: number;
}

export const CONFIG_PADRAO: FeriasConfig = { dias_ideal: 59, dias_gestor: 242, dias_maxima: 318 };

export interface Periodo {
  id_periodo: string;
  id_colaborador: string;
  inicio: string;
  fim: string;
  dias_direito: number;
  observacao: string | null;
}

export interface Parcela {
  id_parcela: string;
  id_periodo: string;
  inicio: string;
  dias: number;
  observacao: string | null;
}

const DIA = 86_400_000;

function utc(iso: string): number {
  const [a, m, d] = iso.slice(0, 10).split("-").map(Number);
  return Date.UTC(a, m - 1, d);
}

function iso(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/** Hoje em "AAAA-MM-DD" no horário local (o dia que a pessoa vê no calendário). */
export function hojeIso(agora = new Date()): string {
  const m = String(agora.getMonth() + 1).padStart(2, "0");
  const d = String(agora.getDate()).padStart(2, "0");
  return `${agora.getFullYear()}-${m}-${d}`;
}

export function somarDias(data: string, dias: number): string {
  return iso(utc(data) + dias * DIA);
}

/** Mesmo dia, N anos depois (29/02 vira 28/02 em ano não bissexto). */
export function somarAnos(data: string, anos: number): string {
  const [a, m, d] = data.slice(0, 10).split("-").map(Number);
  const alvo = new Date(Date.UTC(a + anos, m - 1, d));
  if (alvo.getUTCMonth() !== m - 1) return iso(Date.UTC(a + anos, m, 0));
  return iso(alvo.getTime());
}

export function diasEntre(de: string, ate: string): number {
  return Math.round((utc(ate) - utc(de)) / DIA);
}

/** Último dia de férias da parcela. */
export function fimParcela(inicio: string, dias: number): string {
  return somarDias(inicio, dias - 1);
}

/** Dia de voltar ao trabalho. */
export function retornoParcela(inicio: string, dias: number): string {
  return somarDias(inicio, dias);
}

const SEMANA = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
export function diaDaSemana(data: string): string {
  return SEMANA[new Date(utc(data)).getUTCDay()];
}

export interface Limites {
  ideal: string;
  gestor: string;
  maxima: string;
  /** 12 meses depois do fim do período: depois disso, férias em dobro (CLT art. 137). */
  clt: string;
}

export function limitesDoPeriodo(fimPeriodo: string, cfg: FeriasConfig = CONFIG_PADRAO): Limites {
  return {
    ideal: somarDias(fimPeriodo, cfg.dias_ideal),
    gestor: somarDias(fimPeriodo, cfg.dias_gestor),
    maxima: somarDias(fimPeriodo, cfg.dias_maxima),
    clt: somarAnos(fimPeriodo, 1),
  };
}

export type Situacao = "aquisicao" | "em_dia" | "ideal" | "gestor" | "maxima" | "dobra" | "programado" | "gozado";

export const ROTULO_SITUACAO: Record<Situacao, string> = {
  aquisicao: "Em aquisição",
  em_dia: "Em dia",
  ideal: "Passou do ideal",
  gestor: "Passou do prazo do gestor",
  maxima: "Passou da data máxima",
  dobra: "Passou do limite da CLT (dobra)",
  programado: "Programado",
  gozado: "Gozado",
};

/** Classes de cor (Tailwind) de cada situação; o texto sempre acompanha a cor. */
export const COR_SITUACAO: Record<Situacao, string> = {
  aquisicao: "bg-gray-100 text-gray-700",
  em_dia: "bg-sky-100 text-sky-800",
  ideal: "bg-yellow-100 text-yellow-800",
  gestor: "bg-orange-100 text-orange-800",
  maxima: "bg-red-100 text-red-800",
  dobra: "bg-red-600 text-white",
  programado: "bg-indigo-100 text-indigo-800",
  gozado: "bg-emerald-100 text-emerald-800",
};

/** Ordem de urgência para ordenar listas (maior = mais urgente). */
export const URGENCIA: Record<Situacao, number> = {
  dobra: 7, maxima: 6, gestor: 5, ideal: 4, em_dia: 3, aquisicao: 2, programado: 1, gozado: 0,
};

export interface ResumoPeriodo {
  periodo: Periodo;
  parcelas: Parcela[];
  limites: Limites;
  programados: number;
  gozados: number;
  saldo: number;
  situacao: Situacao;
  /** Parcela que começa depois da data máxima (ou termina depois do limite da CLT). */
  parcelaForaDoPrazo: boolean;
}

export function resumirPeriodo(periodo: Periodo, parcelas: Parcela[], hoje: string, cfg: FeriasConfig = CONFIG_PADRAO): ResumoPeriodo {
  const minhas = parcelas.filter((p) => p.id_periodo === periodo.id_periodo).sort((a, b) => a.inicio.localeCompare(b.inicio));
  const limites = limitesDoPeriodo(periodo.fim, cfg);
  const programados = minhas.reduce((s, p) => s + p.dias, 0);
  const gozados = minhas.reduce((s, p) => {
    if (p.inicio > hoje) return s;
    const fim = fimParcela(p.inicio, p.dias);
    return s + (fim < hoje ? p.dias : diasEntre(p.inicio, hoje) + 1);
  }, 0);
  const saldo = Math.max(0, periodo.dias_direito - programados);
  let situacao: Situacao;
  if (saldo === 0) situacao = gozados >= periodo.dias_direito ? "gozado" : "programado";
  else if (hoje <= periodo.fim) situacao = "aquisicao";
  else if (hoje > limites.clt) situacao = "dobra";
  else if (hoje > limites.maxima) situacao = "maxima";
  else if (hoje > limites.gestor) situacao = "gestor";
  else if (hoje > limites.ideal) situacao = "ideal";
  else situacao = "em_dia";
  const parcelaForaDoPrazo = minhas.some((p) => p.inicio > limites.maxima || fimParcela(p.inicio, p.dias) > limites.clt);
  return { periodo, parcelas: minhas, limites, programados, gozados, saldo, situacao, parcelaForaDoPrazo };
}

/**
 * O período que pede atenção: o mais antigo já completo que ainda tem dias para programar; se não houver,
 * o que está em andamento (em aquisição); se não houver, o último.
 */
export function periodoEmFoco(resumos: ResumoPeriodo[], hoje: string): ResumoPeriodo | null {
  if (resumos.length === 0) return null;
  const ord = [...resumos].sort((a, b) => a.periodo.inicio.localeCompare(b.periodo.inicio));
  return (
    ord.find((r) => r.saldo > 0 && r.periodo.fim < hoje) ??
    ord.find((r) => r.periodo.inicio <= hoje && hoje <= r.periodo.fim) ??
    ord[ord.length - 1]
  );
}

export interface ParcelaRascunho {
  id_parcela?: string;
  inicio: string;
  dias: number;
}

/**
 * Regras da CLT (art. 134): até 3 parcelas; uma com 14 dias ou mais; as outras com 5 ou mais; soma até o direito;
 * não começar nos 2 dias antes do descanso semanal (sexta e sábado, com folga no domingo) ou de feriado.
 * Erros barram o salvar; avisos só aparecem.
 */
export function validarParcelas(parcelas: ParcelaRascunho[], direito = 30): { erros: string[]; avisos: string[] } {
  const erros: string[] = [];
  const avisos: string[] = [];
  const validas = parcelas.filter((p) => p.inicio && p.dias > 0);
  if (validas.length > 3) erros.push("No máximo 3 parcelas por período.");
  const soma = validas.reduce((s, p) => s + p.dias, 0);
  if (soma > direito) erros.push(`As parcelas somam ${soma} dias; o direito é de ${direito}.`);
  for (const p of validas) {
    if (p.dias < 5) erros.push(`Parcela de ${dataCurta(p.inicio)}: cada parcela tem pelo menos 5 dias.`);
  }
  const temGrande = validas.some((p) => p.dias >= 14);
  if (validas.length > 0 && !temGrande && (validas.length === 3 || direito - soma < 14)) {
    erros.push("Uma das parcelas precisa ter 14 dias ou mais.");
  }
  const ord = [...validas].sort((a, b) => a.inicio.localeCompare(b.inicio));
  for (let i = 1; i < ord.length; i++) {
    if (ord[i].inicio <= fimParcela(ord[i - 1].inicio, ord[i - 1].dias)) {
      erros.push(`As parcelas de ${dataCurta(ord[i - 1].inicio)} e ${dataCurta(ord[i].inicio)} se sobrepõem.`);
    }
  }
  for (const p of validas) {
    const dia = new Date(utc(p.inicio)).getUTCDay();
    if (dia === 5 || dia === 6) {
      avisos.push(`A parcela de ${dataCurta(p.inicio)} começa num(a) ${diaDaSemana(p.inicio)}: a CLT não deixa começar nos 2 dias antes do descanso semanal.`);
    }
  }
  return { erros, avisos };
}

function dataCurta(d: string): string {
  const [a, m, dd] = d.slice(0, 10).split("-");
  return `${dd}/${m}/${a}`;
}
