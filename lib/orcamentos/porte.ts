/**
 * Comercial › Orçamentos › Tabela por porte (0.3.372, precificação Fase 4 — docs/precificacao/FASE4.md).
 *
 * Para cada faixa de vidas, o mensal sugerido do Plano Essencial (os serviços padrão; o Designado CIPA fica de fora, como
 * no orçamento "quando houver") com a base de custos vigente da marca — a mesma conta do orçamento (comercial_precificar,
 * v390). As faixas são as da aba "Faixas por porte" da planilha (decisão 4 da Fase 1): trabalhadores de referência 20, 50,
 * 100, 250 e 500; locais 1, 1, 2, 3 e 4; setores = máx(3, arredondar(trabalhadores ÷ 10)); complexidade média; 30 km.
 *
 * Módulo puro, testado em `porte.test.ts`.
 */

import type { Direcionadores } from "@/lib/precificacao/calcular";
import { NOME_PLANO_PADRAO, SERVICOS_ESSENCIAL, TITULO_CIPA, type DadosOrcamento, type PlanoDoOrcamento, type PrecificacaoOrcamento } from "@/lib/orcamentos/modelo";

export interface FaixaPorte {
  id: string;
  /** "até 20", "21–50"… */
  rotulo: string;
  trabalhadores: number;
  locais: number;
}

export const KM_PORTE = 30;

export const FAIXAS_PORTE: readonly FaixaPorte[] = [
  { id: "ate20", rotulo: "até 20", trabalhadores: 20, locais: 1 },
  { id: "21a50", rotulo: "21–50", trabalhadores: 50, locais: 1 },
  { id: "51a100", rotulo: "51–100", trabalhadores: 100, locais: 2 },
  { id: "101a250", rotulo: "101–250", trabalhadores: 250, locais: 3 },
  { id: "251a500", rotulo: "251–500", trabalhadores: 500, locais: 4 },
];

/** Setores (GHE) de referência da faixa: máx(3, arredondar(trabalhadores ÷ 10)). */
export const setoresDaFaixa = (trabalhadores: number) => Math.max(3, Math.round(trabalhadores / 10));

export function direcionadoresDaFaixa(f: FaixaPorte): Direcionadores {
  return { trabalhadores: f.trabalhadores, setores: setoresDaFaixa(f.trabalhadores), unidades: f.locais, km_por_unidade: KM_PORTE, complexidade: "media" };
}

/**
 * Os dados de um orçamento do plano padrão para a faixa (o que vai para comercial_precificar). 0.3.411 (v420): com o plano
 * padrão do cadastro (Comercial › Planos); sem ele, o Plano Essencial fixo.
 */
export function dadosDaFaixa(f: FaixaPorte, plano?: PlanoDoOrcamento | null): DadosOrcamento {
  return {
    data: "",
    essencial: { valorMensal: 0, limiteFuncionarios: null, valorExcedente: 0, cipa: "quando", servicosRemovidos: [], servicosExtras: [], ...(plano ? { plano } : {}) },
    funcionarios: f.trabalhadores,
    direcionadores: direcionadoresDaFaixa(f),
  };
}

/** Os serviços que a tabela precifica: os do plano (padrão: o Essencial), menos o Designado CIPA (só entra quando incluído no plano). */
export const servicosDoPorte = (plano?: PlanoDoOrcamento | null): string[] =>
  (plano?.servicos ?? SERVICOS_ESSENCIAL).map((s) => s.titulo).filter((t) => t !== TITULO_CIPA);
export const SERVICOS_DO_PORTE: readonly string[] = servicosDoPorte();
/** O nome que a tabela mostra. */
export const nomePlanoDoPorte = (plano?: PlanoDoOrcamento | null) => plano?.nome?.trim() || NOME_PLANO_PADRAO;

export interface LinhaPorte {
  faixa: FaixaPorte;
  setores: number;
  mensal: number;
  piso: number;
  porVida: number | null;
  pisoPorVida: number | null;
  implantacao: number;
  pisoImplantacao: number;
  erro: string | null;
  erros: string[];
}

export function linhaPorte(f: FaixaPorte, p: PrecificacaoOrcamento | null | undefined): LinhaPorte {
  const m = p?.mensal;
  return {
    faixa: f,
    setores: setoresDaFaixa(f.trabalhadores),
    mensal: m?.sugerido ?? 0,
    piso: m?.piso ?? 0,
    porVida: m?.porVida ?? null,
    pisoPorVida: m?.pisoPorVida ?? null,
    implantacao: m?.implantacao ?? 0,
    pisoImplantacao: m?.pisoImplantacao ?? 0,
    erro: p?.erro ?? null,
    erros: p?.erros ?? [],
  };
}

/** Quais serviços entraram no preço e quais ficaram de fora (sem item calculado ligado no catálogo, ou com erro na conta). */
export function servicosDaTabela(p: PrecificacaoOrcamento | null | undefined, servicos: readonly string[] = SERVICOS_DO_PORTE): { dentro: string[]; fora: string[] } {
  const semPreco = new Set(p?.semPreco ?? []);
  const comErro = new Set((p?.erros ?? []).map((e) => e.split(":")[0].trim()));
  const fora = servicos.filter((t) => semPreco.has(t) || comErro.has(t));
  return { dentro: servicos.filter((t) => !fora.includes(t)), fora };
}

// ── PDF da tabela (HTML puro, usado pela rota /api/pdf/orcamento-porte) ──

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const brl = (v: number | null) =>
  v == null ? "—" : `R$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export interface MarcaDoPdf {
  nome: string;
  razaoSocial: string;
  cores: { principal: string; escura: string; grafite: string; cinza: string; fundo: string; borda: string };
}

/** O documento da tabela por porte de uma marca (A4 deitado, uma página). */
export function htmlTabelaPorte(marca: MarcaDoPdf, linhas: LinhaPorte[], servicos: { dentro: string[]; fora: string[] }, extra: { estimado: boolean; data: string; logo: string | null; plano?: string }): string {
  const c = marca.cores;
  const corpo = linhas
    .map(
      (l, i) => `<tr style="background:${i % 2 ? c.fundo : "#fff"}">
  <td><strong>${esc(l.faixa.rotulo)}</strong><br><span class="cinza">ref. ${l.faixa.trabalhadores} vidas · ${l.faixa.locais} ${l.faixa.locais === 1 ? "local" : "locais"} · ${l.setores} setores</span></td>
  <td class="num"><strong>${brl(l.mensal)}</strong></td><td class="num">${brl(l.piso)}</td>
  <td class="num">${brl(l.porVida)}</td><td class="num">${brl(l.pisoPorVida)}</td>
  <td class="num">${brl(l.implantacao)}</td></tr>`,
    )
    .join("");
  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"><title>Tabela por porte — ${esc(marca.nome)}</title>
<style>
@page { size: A4 landscape; margin: 14mm; }
body { font-family: Poppins, Arial, sans-serif; color: ${c.grafite}; font-size: 11px; }
h1 { font-size: 20px; color: ${c.escura}; margin: 0; }
.cinza { color: ${c.cinza}; font-size: 10px; }
table { width: 100%; border-collapse: collapse; margin-top: 12px; }
th { background: ${c.principal}; color: #fff; text-align: left; padding: 7px 8px; font-size: 10px; text-transform: uppercase; letter-spacing: .03em; }
td { padding: 7px 8px; border-bottom: 1px solid ${c.borda}; vertical-align: top; }
.num { text-align: right; white-space: nowrap; }
th.num { text-align: right; }
.topo { display: flex; justify-content: space-between; align-items: center; border-bottom: 3px solid ${c.principal}; padding-bottom: 8px; }
.nota { margin-top: 10px; font-size: 10px; color: ${c.cinza}; line-height: 1.5; }
</style></head><body>
<div class="topo"><div><h1>Tabela de preços por porte</h1><div class="cinza">${esc(extra.plano || NOME_PLANO_PADRAO)} · valores mensais sugeridos · ${esc(extra.data)}${extra.estimado ? " · base de custos ESTIMADA" : ""}</div></div>
${extra.logo ? `<img src="${extra.logo}" alt="${esc(marca.nome)}" style="height:38px">` : `<strong style="font-size:18px;color:${c.principal}">${esc(marca.nome)}</strong>`}</div>
<table><thead><tr><th>Faixa de vidas</th><th class="num">Mensal sugerido</th><th class="num">Piso mensal</th><th class="num">Por vida</th><th class="num">Piso por vida</th><th class="num">Implantação</th></tr></thead>
<tbody>${corpo}</tbody></table>
<p class="nota"><strong>Serviços no preço (${servicos.dentro.length}):</strong> ${servicos.dentro.length ? esc(servicos.dentro.join(" · ")) : "nenhum ainda"}.<br>
${servicos.fora.length ? `<strong>Fora do preço (${servicos.fora.length}, sem composição de custo no catálogo):</strong> ${esc(servicos.fora.join(" · "))}.<br>` : ""}
Referência de cada faixa: complexidade média, ${KM_PORTE} km por local. O orçamento de cada cliente usa os dados dele e pode sair diferente.
Implantação = serviços avulsos (cobrados uma vez). Uso interno · ${esc(marca.razaoSocial)}.</p>
</body></html>`;
}
