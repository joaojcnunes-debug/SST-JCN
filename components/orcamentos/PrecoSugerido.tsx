"use client";

// Comercial › Orçamentos — preço sugerido (0.3.370, banco v390 — docs/precificacao/FASE2.md): os dados do cliente que entram na
// conta, o quadro do sugerido/piso e o semáforo do valor digitado. A conta é do banco (comercial_precificar); custo e margem
// só chegam para o gestor de preços. O PDF não muda.
// 0.3.409 (v418): a distância de cada unidade (nome, km e pedágio), as visitas do orçamento (quando a equipe junta serviços na
// mesma ida) e o resumo do deslocamento no quadro (visitas, km e horas de viagem; o custo só o gestor).
// 0.3.410 (v419): o quadro "Fora do escopo" (hora técnica e visita extra, com o sugerido da base), que sai no fim do PDF.

import { Calculator, Car, Loader2, Plus, Stethoscope, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { ROTULO_COMPLEXIDADE, type Complexidade, type Direcionadores, type LocalCliente } from "@/lib/precificacao/calcular";
import { fmtBRL, type ForaDoEscopo, type ModeloOrcamento, type PrecificacaoOrcamento, type PrecoDoItem, type Semaforo } from "@/lib/orcamentos/modelo";
import SeloEstimado from "./SeloEstimado";
import { inp, rot } from "./estilos";

const COR: Record<Semaforo, { ponto: string; caixa: string; texto: string }> = {
  verde: { ponto: "bg-emerald-500", caixa: "border-emerald-200 bg-emerald-50 text-emerald-900", texto: "No sugerido ou acima" },
  amarelo: { ponto: "bg-amber-400", caixa: "border-amber-200 bg-amber-50 text-amber-900", texto: "Abaixo do sugerido, dentro do desconto permitido" },
  vermelho: { ponto: "bg-red-500", caixa: "border-red-200 bg-red-50 text-red-900", texto: "Abaixo do piso: o PDF fica bloqueado" },
};

export function SeloSemaforo({ s, curto }: { s: Semaforo | null | undefined; curto?: boolean }) {
  if (!s) return null;
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold", COR[s].caixa)} title={COR[s].texto}>
      <span className={cn("size-2 rounded-full", COR[s].ponto)} />
      {curto ? s[0].toUpperCase() + s.slice(1) : COR[s].texto}
    </span>
  );
}

/** Com a lista das unidades, "unidades" e "km por unidade" acompanham (quantas e a média), para quem lê só os dois. */
export function comLocais(d: Direcionadores, locais: LocalCliente[]): Direcionadores {
  if (locais.length === 0) {
    const { locais: _fora, ...resto } = d;
    void _fora;
    return resto;
  }
  const media = locais.reduce((s, l) => s + (Number(l.km) || 0), 0) / locais.length;
  return { ...d, locais, unidades: locais.length, km_por_unidade: Math.round(media * 10) / 10 };
}

/** Os dados do cliente para o preço. Trabalhadores só aparece no grupo (nos outros modelos é o campo do quadro do cliente). */
export function DadosDoCliente({ d, onMudar, comTrabalhadores, somenteLeitura, comVisitas, visitasCalculadas }: {
  d: Direcionadores;
  onMudar: (d: Direcionadores) => void;
  comTrabalhadores: boolean;
  somenteLeitura: boolean;
  /** 0.3.409: Treinamentos, Avulso e Grupo (itens) — as visitas do orçamento. */
  comVisitas?: boolean;
  visitasCalculadas?: number | null;
}) {
  const n = (campo: "trabalhadores" | "setores" | "unidades" | "km_por_unidade", travado = false) => (
    <input type="number" min={0} value={d[campo] || ""} disabled={somenteLeitura || travado}
      onChange={(e) => onMudar({ ...d, [campo]: e.target.value ? Math.max(0, Number(e.target.value)) : 0 })} className={cn(inp, "mt-1")} />
  );
  const locais = d.locais ?? [];
  const detalhado = locais.length > 0;
  const mudarLocal = (i: number, m: Partial<LocalCliente>) => onMudar(comLocais(d, locais.map((l, j) => (j === i ? { ...l, ...m } : l))));
  const detalhar = () => {
    const qtd = Math.max(1, Math.round(Number(d.unidades) || 1));
    onMudar(comLocais(d, Array.from({ length: qtd }, (_, i) => ({ nome: qtd === 1 ? "Unidade principal" : `Unidade ${i + 1}`, km: Number(d.km_por_unidade) || 0, pedagio: 0 }))));
  };
  return (
    <div className="space-y-3">
      <div className={cn("grid gap-3", comTrabalhadores ? "md:grid-cols-5" : "md:grid-cols-4")}>
        {comTrabalhadores && <label className="block"><span className={rot}>Trabalhadores</span>{n("trabalhadores")}</label>}
        <label className="block"><span className={rot}>Setores/GHE</span>{n("setores")}</label>
        <label className="block" title={detalhado ? "Quantas unidades há na lista abaixo" : undefined}><span className={rot}>Unidades/obras</span>{n("unidades", detalhado)}</label>
        {detalhado ? (
          <div className="block">
            <span className={rot}>Km por unidade (ida e volta)</span>
            <p className="mt-1 rounded-md border border-gray-200 bg-gray-50 px-2 py-1.5 text-sm text-gray-600">Cada unidade com o seu km (abaixo)</p>
          </div>
        ) : (
          <label className="block"><span className={rot}>Km por unidade (ida e volta)</span>{n("km_por_unidade")}</label>
        )}
        <label className="block">
          <span className={rot}>Complexidade</span>
          <select value={d.complexidade} disabled={somenteLeitura} onChange={(e) => onMudar({ ...d, complexidade: e.target.value as Complexidade })} className={cn(inp, "mt-1")}>
            {(Object.keys(ROTULO_COMPLEXIDADE) as Complexidade[]).map((k) => <option key={k} value={k}>{ROTULO_COMPLEXIDADE[k]}</option>)}
          </select>
        </label>
      </div>

      {detalhado ? (
        <div className="space-y-1.5 rounded-lg border border-gray-200 bg-white p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-gray-700"><Car className="size-3.5 text-gray-500" /> Distância de cada unidade (ida e volta a partir da sede)</p>
            {!somenteLeitura && (
              <button type="button" onClick={() => onMudar(comLocais(d, []))} className="text-xs font-medium text-gray-500 hover:text-gray-800 hover:underline">
                Usar o mesmo km para todas
              </button>
            )}
          </div>
          <table className="w-full text-sm">
            <thead className="text-left text-[11px] font-semibold uppercase tracking-wide text-gray-500">
              <tr><th className="pb-1 pr-2">Unidade/obra</th><th className="w-32 pb-1 pr-2">Km ida e volta</th><th className="w-36 pb-1 pr-2">Pedágio ida e volta (R$)</th><th className="w-8" /></tr>
            </thead>
            <tbody>
              {locais.map((l, i) => (
                <tr key={i} className="border-t border-gray-100">
                  <td className="py-1 pr-2"><input value={l.nome} disabled={somenteLeitura} onChange={(e) => mudarLocal(i, { nome: e.target.value })} className={inp} aria-label={`Nome da unidade ${i + 1}`} placeholder="Ex.: Fábrica de Resende" /></td>
                  <td className="py-1 pr-2"><input type="number" min={0} value={l.km || ""} disabled={somenteLeitura} onChange={(e) => mudarLocal(i, { km: Math.max(0, Number(e.target.value) || 0) })} className={inp} aria-label={`Km de ${l.nome || `unidade ${i + 1}`}`} /></td>
                  <td className="py-1 pr-2"><input type="number" min={0} step={0.01} value={l.pedagio || ""} disabled={somenteLeitura} onChange={(e) => mudarLocal(i, { pedagio: Math.max(0, Number(e.target.value) || 0) })} className={inp} aria-label={`Pedágio de ${l.nome || `unidade ${i + 1}`}`} /></td>
                  <td className="py-1 text-right">
                    {!somenteLeitura && locais.length > 1 && (
                      <button type="button" onClick={() => onMudar(comLocais(d, locais.filter((_, j) => j !== i)))} aria-label={`Tirar ${l.nome || `unidade ${i + 1}`}`} className="rounded p-1 text-gray-400 hover:bg-red-50 hover:text-red-700">
                        <Trash2 className="size-3.5" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!somenteLeitura && (
            <button type="button" onClick={() => onMudar(comLocais(d, [...locais, { nome: `Unidade ${locais.length + 1}`, km: 0, pedagio: 0 }]))}
              className="inline-flex items-center gap-1 rounded-md border border-gray-300 px-2 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50">
              <Plus className="size-3.5" /> Unidade
            </button>
          )}
        </div>
      ) : (
        !somenteLeitura && (
          <button type="button" onClick={detalhar} className="inline-flex items-center gap-1 text-xs font-medium text-marca-primary hover:underline">
            <Car className="size-3.5" /> Detalhar a distância e o pedágio de cada unidade
          </button>
        )
      )}

      {comVisitas && (
        <label className="block max-w-md">
          <span className={rot}>Visitas no orçamento (opcional)</span>
          <input type="number" min={0} step={1} value={d.visitas_total || ""} disabled={somenteLeitura}
            placeholder={visitasCalculadas ? `Calculadas: ${visitasCalculadas.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}` : "As calculadas"}
            onChange={(e) => onMudar({ ...d, visitas_total: e.target.value ? Math.max(0, Number(e.target.value)) : null })} className={cn(inp, "mt-1")} />
          <span className="mt-0.5 block text-[11px] text-gray-500">
            Preencha só quando a equipe fizer vários serviços na mesma ida: o deslocamento dos itens é ajustado para esse número de visitas.
          </span>
        </label>
      )}
    </div>
  );
}

const fmtN = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });

function Numero({ rotulo, valor, forte, cinza }: { rotulo: string; valor: string; forte?: boolean; cinza?: boolean }) {
  return (
    <div className={cn("rounded-lg border px-3 py-2", forte ? "border-marca-primary/40 bg-marca-light/40" : "border-gray-200 bg-white")}>
      <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">{rotulo}</p>
      <p className={cn("mt-0.5 tabular-nums", forte ? "text-lg font-bold text-gray-900" : "text-sm font-semibold", cinza ? "text-gray-500" : "text-gray-900")}>{valor}</p>
    </div>
  );
}

/** O quadro "Preço sugerido": mensal (Essencial, Grupo, Valor por vida) ou o resumo dos itens calculados (Treinamentos, Avulso). */
export function QuadroPrecoSugerido({ modelo, p, carregando, gestor, semaforoTela, onUsarSugerido, somenteLeitura }: {
  modelo: ModeloOrcamento;
  p: PrecificacaoOrcamento | null | undefined;
  carregando: boolean;
  gestor: boolean;
  semaforoTela: Semaforo | null;
  onUsarSugerido?: (valor: number) => void;
  somenteLeitura: boolean;
}) {
  const vida = modelo === "vida";
  const mensal = modelo === "essencial" || modelo === "grupo" || vida;
  const m = p?.mensal;
  const nItens = Object.keys(p?.itens ?? {}).length;
  const sugeridoComparado = vida ? m?.porVida ?? 0 : m?.sugerido ?? 0;
  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <Calculator className="size-4 text-amber-700" />
        <h3 className="text-sm font-semibold text-gray-900">Preço sugerido</h3>
        {carregando && <Loader2 className="size-3.5 animate-spin text-gray-400" />}
        {p?.estimado && <SeloEstimado />}
        <span className="ml-auto"><SeloSemaforo s={semaforoTela} /></span>
      </div>
      {p?.erro ? (
        <p className="rounded-md bg-red-50 px-3 py-2 text-xs text-red-800">{p.erro}</p>
      ) : !p ? (
        <p className="text-xs text-gray-500">{carregando ? "Calculando…" : "Preencha os dados do cliente para ver o preço sugerido."}</p>
      ) : mensal ? (
        <>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            <Numero rotulo={vida ? "Sugerido por vida" : "Mensal sugerido"} valor={vida ? (m?.porVida != null ? fmtBRL(m.porVida) : "—") : fmtBRL(m?.sugerido ?? 0)} forte />
            <Numero rotulo={vida ? "Piso por vida" : "Piso mensal"} valor={vida ? (m?.pisoPorVida != null ? fmtBRL(m.pisoPorVida) : "—") : fmtBRL(m?.piso ?? 0)} />
            {vida ? <Numero rotulo="Mensal sugerido (todos)" valor={fmtBRL(m?.sugerido ?? 0)} cinza /> : <Numero rotulo="Valor por vida" valor={m?.porVida != null ? fmtBRL(m.porVida) : "—"} cinza />}
            {(m?.implantacao ?? 0) > 0
              ? <Numero rotulo="Implantação (avulsos)" valor={`${fmtBRL(m!.implantacao)} · piso ${fmtBRL(m!.pisoImplantacao)}`} cinza />
              : gestor && <Numero rotulo="Custo · margem / mês" valor={`${fmtBRL(m?.custo ?? 0)} · ${fmtBRL(m?.margem ?? 0)}`} cinza />}
          </div>
          {gestor && (m?.implantacao ?? 0) > 0 && (
            <p className="text-xs text-gray-600">Só quem tem “Ver custo e margem” vê: custo {fmtBRL(m?.custo ?? 0)} e margem {fmtBRL(m?.margem ?? 0)} por mês.</p>
          )}
          {/* 0.3.371 (Fase 3): a seção dos treinamentos do grupo tem o seu sugerido (fora do mensal). */}
          {modelo === "grupo" && nItens > 0 && (
            <p className="text-xs text-gray-700">
              Treinamentos da seção ({nItens} com preço calculado): sugerido <b>{fmtBRL(p.sugeridoItens ?? 0)}</b> · piso {fmtBRL(p.pisoItens ?? 0)}
              {gestor && p.custoItens != null ? ` · custo ${fmtBRL(p.custoItens)} · margem ${fmtBRL(p.margemItens ?? 0)}` : ""}
            </p>
          )}
          {!somenteLeitura && onUsarSugerido && sugeridoComparado > 0 && (
            <button type="button" onClick={() => onUsarSugerido(sugeridoComparado)} className="text-xs font-medium text-marca-primary hover:underline">
              Usar o sugerido ({fmtBRL(sugeridoComparado)}{vida ? " por vida" : ""})
            </button>
          )}
        </>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <Numero rotulo="Itens com preço calculado" valor={String(nItens)} />
          <Numero rotulo="Sugerido desses itens" valor={fmtBRL(p.sugerido ?? 0)} forte />
          <Numero rotulo="Piso desses itens" valor={fmtBRL(p.piso ?? 0)} />
          {gestor && <Numero rotulo="Custo · margem" valor={`${fmtBRL(p.custo ?? 0)} · ${fmtBRL(p.margem ?? 0)}`} cinza />}
        </div>
      )}
      {p && !p.erro && p.deslocamento && p.deslocamento.visitas > 0 && (
        <p className="flex flex-wrap items-center gap-x-1.5 text-xs text-gray-600">
          <Car className="size-3.5 text-gray-400" />
          Deslocamento{p.deslocamento.porMes ? " por mês" : ""}: <b className="tabular-nums">{fmtN(p.deslocamento.visitas)}</b> visita(s) ·{" "}
          {fmtN(p.deslocamento.km)} km · {fmtN(p.deslocamento.horasViagem)} h de viagem — já dentro do sugerido
          {p.deslocamento.preco != null ? ` (${fmtBRL(p.deslocamento.preco)})` : ""}
          {gestor && p.deslocamento.custo != null ? <span className="text-gray-400"> · custo {fmtBRL(p.deslocamento.custo)}</span> : null}
          {!p.deslocamento.porMes && p.deslocamento.visitasCalculadas !== p.deslocamento.visitas && (
            <span className="text-gray-500"> · ajustado de {fmtN(p.deslocamento.visitasCalculadas)} visitas calculadas</span>
          )}
        </p>
      )}
      {/* 0.3.413 (v422): os exames inclusos no plano */}
      {p && !p.erro && mensal && m?.examesInclusos && (
        <p className="flex flex-wrap items-center gap-x-1.5 text-xs text-gray-600">
          <Stethoscope className="size-3.5 text-gray-400" />
          {m.examesInclusos.anexada && m.examesInclusos.quantidadeAno > 0
            ? <>Exames inclusos no plano: <b className="tabular-nums">{fmtN(m.examesInclusos.quantidadeAno)}</b> no ano pela projeção — já dentro do sugerido ({fmtBRL(m.examesInclusos.porMes)}/mês)
                {gestor && m.examesInclusos.custoPorMes != null ? <span className="text-gray-400"> · custo {fmtBRL(m.examesInclusos.custoPorMes)}</span> : null}</>
            : <span className="text-amber-800">O plano inclui exames: anexe a tabela de exames, com eles isentos e os colaboradores de cada setor, para o custo deles entrar no sugerido.</span>}
          {m.examesInclusos.semCusto.length > 0 && <span className="text-amber-800"> · sem custo nas clínicas: {m.examesInclusos.semCusto.join(", ")}</span>}
        </p>
      )}
      {p && !p.erro && mensal && (p.semPreco?.length ?? 0) > 0 && (
        <details className="rounded-md border border-amber-200 bg-amber-50/60 px-3 py-1.5 text-xs text-amber-900">
          <summary className="cursor-pointer font-medium">Sugerido incompleto: {p.semPreco!.length} serviço(s) do plano ainda sem preço na base de custos</summary>
          <p className="mt-1">{p.semPreco!.join(" · ")}</p>
          <p className="mt-1 text-amber-800">Eles ficam fora do sugerido até quem muda os preços do catálogo ligar cada um a um item calculado do catálogo.</p>
        </details>
      )}
      {p && !p.erro && !mensal && nItens === 0 && (
        <p className="text-xs text-gray-500">Nenhum item veio de um item calculado do catálogo: os valores ficam como digitados, sem semáforo.</p>
      )}
      {(p?.erros?.length ?? 0) > 0 && (
        <ul className="list-disc space-y-0.5 pl-5 text-xs text-red-700">{p!.erros!.map((e) => <li key={e}>{e}</li>)}</ul>
      )}
      {semaforoTela === "vermelho" && !somenteLeitura && (
        <p className="rounded-md bg-red-50 px-3 py-2 text-xs text-red-800">
          O valor está abaixo do piso. Dá para salvar o rascunho, mas o PDF e o envio só saem com o valor no piso ou acima, ou com o desconto aprovado
          por quem tem “Aprovar desconto” (salve e use “Pedir aprovação do desconto”, no alto da página).
        </p>
      )}
    </div>
  );
}

/** Abaixo do valor do item calculado: sugerido, piso e o semáforo do subtotal. */
export function PrecoDoItemLinha({ x, s, quantidade, gestor, onUsar, somenteLeitura }: {
  x: PrecoDoItem | undefined;
  s: Semaforo | null | undefined;
  quantidade: number;
  gestor: boolean;
  onUsar: (valorUnitario: number) => void;
  somenteLeitura: boolean;
}) {
  if (!x) return null;
  const q = quantidade > 0 ? quantidade : 1;
  return (
    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-gray-500">
      <SeloSemaforo s={s} curto />
      <span title="Para o total do item (quantidade × valor), com os dados do cliente">Sugerido {fmtBRL(x.preco)} · piso {fmtBRL(x.piso)}</span>
      {gestor && x.custo != null && <span className="text-gray-400">custo {fmtBRL(x.custo)}</span>}
      {!somenteLeitura && (
        <button type="button" onClick={() => onUsar(Math.round((x.preco / q) * 100) / 100)} className="font-medium text-marca-primary hover:underline">usar</button>
      )}
    </div>
  );
}

/** 0.3.410: hora técnica e visita extra fora do escopo (saem no fim do PDF). */
export function QuadroForaDoEscopo({ valor, onMudar, sugerido, somenteLeitura }: {
  valor: ForaDoEscopo | null;
  onMudar: (v: ForaDoEscopo | null) => void;
  sugerido: PrecificacaoOrcamento["foraDoEscopo"] | undefined;
  somenteLeitura: boolean;
}) {
  const ligar = () => onMudar({ horaTecnica: sugerido?.horaTecnica ?? 0, visitaExtra: sugerido?.visitaExtra ?? 0 });
  const campo = (k: keyof ForaDoEscopo, rotulo: string, sug: number | undefined) => (
    <label className="block">
      <span className={rot}>{rotulo}</span>
      <input type="number" min={0} step={0.01} value={valor?.[k] || ""} disabled={somenteLeitura}
        onChange={(e) => valor && onMudar({ ...valor, [k]: Math.max(0, Number(e.target.value) || 0) })} className={cn(inp, "mt-1")} />
      {sug != null && sug > 0 && !somenteLeitura && valor?.[k] !== sug && (
        <button type="button" onClick={() => valor && onMudar({ ...valor, [k]: sug })} className="mt-0.5 text-[11px] font-medium text-marca-primary hover:underline">
          usar o sugerido ({fmtBRL(sug)})
        </button>
      )}
    </label>
  );
  return (
    <div className="space-y-2 rounded-lg border border-gray-200 bg-white p-3">
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" className="mt-1" checked={!!valor} disabled={somenteLeitura} onChange={(e) => (e.target.checked ? ligar() : onMudar(null))} />
        <span>
          <span className="font-medium text-gray-900">Oferecer hora técnica e visita extra (fora do escopo)</span>
          <span className="block text-[11px] text-gray-500">
            Sai no fim do PDF: o preço do que o cliente pedir a mais. O sugerido vem da base de custos
            {sugerido ? ` (${sugerido.funcao}; a visita extra tem ${fmtN(sugerido.horasVisitaExtra)} h de trabalho e a ida média até as unidades)` : ""}.
          </span>
        </span>
      </label>
      {valor && (
        <div className="grid gap-3 sm:grid-cols-2 md:max-w-xl">
          {campo("horaTecnica", "Hora técnica adicional (R$ por hora)", sugerido?.horaTecnica)}
          {campo("visitaExtra", "Visita técnica extra (R$ por visita)", sugerido?.visitaExtra)}
        </div>
      )}
    </div>
  );
}
