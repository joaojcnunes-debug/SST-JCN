"use client";

// Comercial › Orçamentos › Catálogo de preços (0.3.339, banco v375): serviços, treinamentos e exames com o valor padrão.
// Começa vazio (decisão do João: os valores variam por cliente); em cada orçamento o valor pode ser trocado.
// 0.3.369 (precificação, Fase 1 — banco v389): o item pode ser Calculado (pela base de custos: preço do cliente de referência,
// com o piso, por marca) ou Manual (exige o motivo). "Ver composição": o gestor de preços edita etapas e custos e vê custo e
// margem; a vendedora vê só o preço e o piso.

import { useMemo, useState } from "react";
import { Calculator, Loader2, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useCatalogoPrecos, useExcluirPreco, useSalvarPreco } from "@/lib/hooks/useOrcamentos";
import { buscar } from "@/lib/busca/texto";
import { ROTULO_TIPO_PRECO, fmtBRL, servicosDosPlanos, type PrecoCatalogo, type TipoPreco } from "@/lib/orcamentos/modelo";
import { usePlanos } from "@/lib/hooks/usePlanos";
import { confirmar, ConfirmHost } from "@/components/ui/confirm";
import LoadingSkeleton from "@/components/ui/LoadingSkeleton";
import { cn } from "@/lib/utils";
import { LISTA_MARCAS, MARCAS, type MarcaOrcamento } from "@/lib/orcamentos/marcas";
import { PERIODICIDADES, ROTULO_PERIODICIDADE } from "@/lib/precificacao/calcular";
import { usePode, usePrecosReferencia } from "@/lib/hooks/usePrecificacao";
import FichaComposicao from "./FichaComposicao";
import SeloEstimado from "./SeloEstimado";

const inp = "w-full rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-sm focus:border-marca-primary focus:outline-none";
const UNIDADE_PADRAO: Record<TipoPreco, string> = { servico: "unidade", treinamento: "por participante", exame: "por exame" };
type Forma = Partial<PrecoCatalogo> & { tipo: TipoPreco; nome: string; unidade: string; valor: number };

export default function CatalogoPrecos() {
  const { data: precos = [], isLoading } = useCatalogoPrecos();
  const salvar = useSalvarPreco();
  const excluir = useExcluirPreco();
  const [busca, setBusca] = useState("");
  const [tipo, setTipo] = useState<"" | TipoPreco>("");
  const [forma, setForma] = useState<Forma | null>(null);
  const [original, setOriginal] = useState<PrecoCatalogo | null>(null);
  const [marca, setMarca] = useState<MarcaOrcamento>("chabra");
  const [ficha, setFicha] = useState<PrecoCatalogo | null>(null);
  const { data: gestor = false } = usePode("catalogo"); // 0.3.420: “Mudar preços do catálogo”
  const { data: verCustos = false } = usePode("ver_custos");
  // 0.3.428 (v434): criar/alterar pede "Editar"; apagar pede "Excluir" (regra do Comercial confidencial, igual ao banco).
  const { data: podeEditar = false } = usePode("editar");
  const { data: podeExcluir = false } = usePode("excluir");
  // 0.3.411 (v420): os serviços de todos os planos do cadastro (e os do Plano Essencial de antes).
  const { data: planos = [] } = usePlanos();
  const servicosPlano = useMemo(() => servicosDosPlanos(planos), [planos]);
  const { data: referencia = {} } = usePrecosReferencia(marca);
  const estimado = Object.values(referencia).some((r) => r.estimado);
  const abrir = (f: Forma | null, o: PrecoCatalogo | null = null) => { setForma(f); setOriginal(o); };
  // Valor manual exige o motivo quando o item é novo, o valor muda ou o item deixa de ser calculado (o banco confere igual).
  const exigeMotivo = !!forma && (forma.modo ?? "manual") === "manual" && (!original || original.valor !== forma.valor || (original.modo ?? "manual") !== "manual");
  const faltaMotivo = exigeMotivo && !forma?.motivo_valor_manual?.trim();

  const visiveis = useMemo(() => {
    const base = precos.filter((p) => !tipo || p.tipo === tipo);
    return busca.trim() ? buscar(base, busca, (p) => [p.nome, p.descricao ?? ""]).itens : base;
  }, [precos, busca, tipo]);

  const gravar = async () => {
    if (!forma || !forma.nome.trim()) return;
    if (faltaMotivo) return;
    await salvar.mutateAsync(forma).then(() => abrir(null)).catch(() => undefined);
  };

  if (isLoading) return <LoadingSkeleton />;
  return (
    <div className="space-y-3">
      <ConfirmHost />
      <div className="flex flex-wrap items-center gap-2">
        <label className="relative min-w-[14rem] flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-gray-400" />
          <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar no catálogo…" aria-label="Buscar no catálogo" className={cn(inp, "py-2 pl-8")} />
        </label>
        <select value={tipo} onChange={(e) => setTipo(e.target.value as typeof tipo)} className="rounded-md border border-gray-300 bg-white px-2 py-2 text-sm" aria-label="Tipo">
          <option value="">Todos os tipos</option>
          {(Object.keys(ROTULO_TIPO_PRECO) as TipoPreco[]).map((t) => <option key={t} value={t}>{ROTULO_TIPO_PRECO[t]}</option>)}
        </select>
        <select value={marca} onChange={(e) => setMarca(e.target.value as MarcaOrcamento)} className="rounded-md border border-gray-300 bg-white px-2 py-2 text-sm" aria-label="Marca do preço calculado" title="Os itens calculados usam a base de custos desta marca">
          {(Object.keys(MARCAS) as MarcaOrcamento[]).filter((k) => LISTA_MARCAS.includes(MARCAS[k])).map((k) => <option key={k} value={k}>Preços da {MARCAS[k].nome}</option>)}
        </select>
        {estimado && <SeloEstimado />}
        {podeEditar && (
          <button type="button" onClick={() => abrir({ tipo: tipo || "servico", nome: "", unidade: UNIDADE_PADRAO[tipo || "servico"], valor: 0, descricao: "", modo: "manual", periodicidade_meses: 0 })}
            className="ml-auto inline-flex items-center gap-1.5 rounded-md border border-marca-primary px-3 py-2 text-sm font-medium text-marca-primary hover:bg-marca-light">
            <Plus className="size-4" /> Novo item
          </button>
        )}
      </div>

      {forma && (
        <div className="grid gap-3 rounded-xl border border-indigo-100 bg-indigo-50/40 p-4 md:grid-cols-6">
          <label className="block">
            <span className="text-xs font-semibold text-gray-600">Tipo</span>
            <select value={forma.tipo} onChange={(e) => { const t = e.target.value as TipoPreco; setForma({ ...forma, tipo: t, unidade: forma.unidade === UNIDADE_PADRAO[forma.tipo] ? UNIDADE_PADRAO[t] : forma.unidade }); }} className={cn(inp, "mt-1")}>
              {(Object.keys(ROTULO_TIPO_PRECO) as TipoPreco[]).map((t) => <option key={t} value={t}>{ROTULO_TIPO_PRECO[t]}</option>)}
            </select>
          </label>
          <label className="block md:col-span-2">
            <span className="text-xs font-semibold text-gray-600">Nome</span>
            <input autoFocus value={forma.nome} onChange={(e) => setForma({ ...forma, nome: e.target.value })} placeholder="Ex.: NR-35 Trabalho em Altura" className={cn(inp, "mt-1")} />
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-gray-600">Unidade</span>
            <input value={forma.unidade} onChange={(e) => setForma({ ...forma, unidade: e.target.value })} className={cn(inp, "mt-1")} />
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-gray-600">Valor padrão (R$)</span>
            {forma.modo === "calculado" ? (
              <span className="mt-1 block rounded-md border border-gray-200 bg-gray-50 px-2.5 py-1.5 text-sm text-gray-600" title="Vem da base de custos (preço da Chabra para o cliente de referência)">
                Calculado{forma.id_preco ? ` · ${fmtBRL(forma.valor)}` : ""}
              </span>
            ) : (
              <input type="number" min={0} step="0.01" value={forma.valor} onChange={(e) => setForma({ ...forma, valor: Number(e.target.value) })} className={cn(inp, "mt-1")} />
            )}
          </label>
          <label className="flex items-end gap-2 pb-2 text-sm text-gray-700">
            <input type="checkbox" checked={forma.ativo ?? true} onChange={(e) => setForma({ ...forma, ativo: e.target.checked })} /> Ativo
          </label>
          {gestor && (
            <>
              <label className="block md:col-span-2">
                <span className="text-xs font-semibold text-gray-600">Como o valor é definido</span>
                <select value={forma.modo ?? "manual"} onChange={(e) => setForma({ ...forma, modo: e.target.value as "calculado" | "manual" })} className={cn(inp, "mt-1")}>
                  <option value="calculado">Calculado pela base de custos</option>
                  <option value="manual">Manual (digitado, com motivo)</option>
                </select>
              </label>
              <label className="block md:col-span-2">
                <span className="text-xs font-semibold text-gray-600">Periodicidade</span>
                <select value={forma.periodicidade_meses ?? 0} onChange={(e) => setForma({ ...forma, periodicidade_meses: Number(e.target.value) })} className={cn(inp, "mt-1")}>
                  {[...new Set([...PERIODICIDADES, forma.periodicidade_meses ?? 0])].sort((a, b) => a - b).map((m) => <option key={m} value={m}>{ROTULO_PERIODICIDADE(m)}</option>)}
                </select>
              </label>
              {/* 0.3.370 (Fase 2): o item precifica um serviço do plano (entra no mensal sugerido do orçamento). 0.3.411: de qualquer plano. */}
              <label className="block md:col-span-2">
                <span className="text-xs font-semibold text-gray-600">Serviço do plano</span>
                <select value={forma.servico_padrao ?? ""} onChange={(e) => setForma({ ...forma, servico_padrao: e.target.value || null })} className={cn(inp, "mt-1")}
                  title="Os orçamentos de plano mensal, Grupo e Valor por vida somam no mensal sugerido os serviços do plano ligados a itens calculados">
                  <option value="">Nenhum</option>
                  {[...new Set([...servicosPlano, ...(forma.servico_padrao ? [forma.servico_padrao] : [])])].map((t) => {
                    const dono = precos.find((x) => x.servico_padrao === t && x.id_preco !== forma.id_preco);
                    return <option key={t} value={t} disabled={!!dono}>{t}{dono ? ` (já em ${dono.nome})` : ""}</option>;
                  })}
                </select>
              </label>
            </>
          )}
          {(forma.modo ?? "manual") === "manual" && (exigeMotivo || forma.motivo_valor_manual) && (
            <label className={cn("block", gestor ? "md:col-span-2" : "md:col-span-6")}>
              <span className="text-xs font-semibold text-gray-600">Motivo do valor manual{exigeMotivo && " (obrigatório)"}</span>
              <input value={forma.motivo_valor_manual ?? ""} onChange={(e) => setForma({ ...forma, motivo_valor_manual: e.target.value })} placeholder="Ex.: preço da tabela do parceiro, valor negociado" className={cn(inp, "mt-1", faltaMotivo && "border-amber-400 bg-amber-50")} />
            </label>
          )}
          {forma.modo === "calculado" && !forma.id_preco && (
            <p className="text-xs text-gray-600 md:col-span-6">Depois de salvar, abra <b>Ver composição</b> para cadastrar as etapas e os custos do item.</p>
          )}
          <label className="block md:col-span-6">
            <span className="text-xs font-semibold text-gray-600">Descrição (opcional, sai como detalhe no orçamento)</span>
            <input value={forma.descricao ?? ""} onChange={(e) => setForma({ ...forma, descricao: e.target.value })} className={cn(inp, "mt-1")} />
          </label>
          <div className="flex gap-2 md:col-span-6">
            <button type="button" onClick={gravar} disabled={salvar.isPending || !forma.nome.trim() || faltaMotivo} className="inline-flex items-center gap-1.5 rounded-md bg-marca-primary px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50">
              {salvar.isPending && <Loader2 className="size-4 animate-spin" />} Salvar
            </button>
            <button type="button" onClick={() => abrir(null)} className="rounded-md border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50">Cancelar</button>
          </div>
        </div>
      )}

      {precos.length === 0 ? (
        <div className="rounded-xl border border-dashed border-gray-300 bg-white p-8 text-center text-sm text-gray-500">
          O catálogo está vazio. Cadastre os serviços, treinamentos e exames com o valor padrão — em cada orçamento dá para trocar o valor.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
          <table className="w-full min-w-[40rem] text-sm">
            <thead className="bg-gray-50 text-left text-xs font-semibold text-gray-600">
              <tr>
                <th className="px-3 py-2">Tipo</th><th className="px-3 py-2">Nome</th><th className="px-3 py-2">Unidade</th><th className="px-3 py-2">Periodicidade</th>
                <th className="px-3 py-2 text-right" title="Itens calculados: preço para o cliente de referência (50 trabalhadores, 5 setores, 1 unidade, 30 km, complexidade média)">Valor padrão</th>
                <th className="px-3 py-2 text-right">Piso</th><th className="w-28" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {visiveis.map((p) => (
                <tr key={p.id_preco} className={cn(!p.ativo && "opacity-50")}>
                  <td className="px-3 py-2 text-gray-600">{ROTULO_TIPO_PRECO[p.tipo]}</td>
                  <td className="px-3 py-2"><span className="font-medium text-gray-900">{p.nome}</span>{p.descricao && <span className="block text-xs text-gray-500">{p.descricao}</span>}{p.servico_padrao && <span className="block text-[11px] font-medium text-indigo-700">Serviço do plano: {p.servico_padrao}</span>}{!p.ativo && <span className="text-xs text-gray-500"> · inativo</span>}</td>
                  <td className="px-3 py-2 text-gray-600">{p.unidade}</td>
                  <td className="px-3 py-2 text-gray-600">{ROTULO_PERIODICIDADE(p.periodicidade_meses ?? 0)}</td>
                  <ValorDoItem p={p} r={referencia[p.id_preco]} />
                  <td className="px-3 py-2 text-right whitespace-nowrap">
                    {(p.modo === "calculado" || gestor) && (
                      <button type="button" onClick={() => setFicha(p)} aria-label={`Ver composição de ${p.nome}`} title="Ver composição" className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-800"><Calculator className="size-4" /></button>
                    )}
                    {podeEditar && (
                      <button type="button" onClick={() => abrir({ ...p }, p)} aria-label={`Editar ${p.nome}`} className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-800"><Pencil className="size-4" /></button>
                    )}
                    {podeExcluir && (
                      <button type="button" aria-label={`Excluir ${p.nome}`} className="rounded p-1 text-gray-400 hover:bg-red-50 hover:text-red-700"
                        onClick={async () => { if (await confirmar({ title: "Excluir do catálogo?", description: `"${p.nome}" sai do catálogo. Os orçamentos já feitos não mudam.`, confirmLabel: "Excluir", variant: "danger" })) excluir.mutate(p.id_preco); }}>
                        <Trash2 className="size-4" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {ficha && <FichaComposicao item={ficha} marca={marca} gestor={verCustos} podeEditar={gestor} onClose={() => setFicha(null)} />}
    </div>
  );
}

/** Valor e piso do item: calculado = o banco, para o cliente de referência e a marca escolhida; manual = o valor digitado. */
function ValorDoItem({ p, r }: { p: PrecoCatalogo; r?: { preco?: number; piso?: number; erro?: string } }) {
  if (p.modo !== "calculado") {
    return (
      <>
        <td className="px-3 py-2 text-right font-semibold tabular-nums" title={p.motivo_valor_manual ? `Manual: ${p.motivo_valor_manual}` : undefined}>
          {fmtBRL(p.valor)}<span className="block text-[11px] font-normal text-gray-400">manual</span>
        </td>
        <td className="px-3 py-2 text-right tabular-nums text-gray-400">—</td>
      </>
    );
  }
  if (r?.erro) return <td colSpan={2} className="px-3 py-2 text-right text-xs text-red-700">{r.erro}</td>;
  return (
    <>
      <td className="px-3 py-2 text-right font-semibold tabular-nums">
        {r?.preco != null ? fmtBRL(r.preco) : "…"}<span className="block text-[11px] font-normal text-indigo-600">calculado</span>
      </td>
      <td className="px-3 py-2 text-right tabular-nums text-gray-600">{r?.piso != null ? fmtBRL(r.piso) : "…"}</td>
    </>
  );
}
