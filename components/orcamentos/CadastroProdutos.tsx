"use client";

// Comercial › Orçamentos › Produtos (0.3.417, banco v425 — Etapa 5 do orçamento). Os produtos de revenda e o custo de compra.
// Preço sugerido = (custo de compra + frete) ÷ (1 − impostos de produtos − comissão − margem de revenda), pela Base de custos
// vigente de cada marca. Só o gestor de preços vê esta tela (a RLS também só deixa ele ler e gravar).

import { useState } from "react";
import Link from "next/link";
import { Loader2, Lock, Package, Pencil, Plus, Save, Trash2, X } from "lucide-react";
import { usePode, useVersoesCustos } from "@/lib/hooks/usePrecificacao";
import {
  CATEGORIAS_PRODUTO, useExcluirProdutoRevenda, useProdutosRevenda, useSalvarProdutoRevenda,
  type ProdutoParaGravar, type ProdutoRevenda,
} from "@/lib/hooks/useProdutosRevenda";
import { precoProduto } from "@/lib/precificacao/calcular";
import { MARCAS } from "@/lib/orcamentos/marcas";
import { fmtBRL } from "@/lib/orcamentos/modelo";
import { confirmar, ConfirmHost } from "@/components/ui/confirm";
import LoadingSkeleton from "@/components/ui/LoadingSkeleton";
import { cn } from "@/lib/utils";
import SoLeitura from "./SoLeitura";
import { inp, rot } from "./estilos";

const caixa = "space-y-3 rounded-xl border border-gray-200 bg-white p-4 shadow-sm";
const btn = "inline-flex items-center gap-1.5 rounded-md border border-gray-300 bg-white px-2.5 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50";

const novo = (): ProdutoParaGravar => ({
  id_produto: null, nome: "", categoria: "", unidade: "unidade", ca_numero: "", fornecedor: "", custo_compra: 0, frete_unidade: 0,
  prazo_dias: null, observacao: "", ativo: true,
});

export default function CadastroProdutos() {
  return <SoLeitura chave="cadastros"><CadastroProdutosConteudo /></SoLeitura>;
}

function CadastroProdutosConteudo() {
  const { data: gestor, isLoading: carregandoGestor } = usePode("ver_custos");
  const { data: produtos = [], isLoading } = useProdutosRevenda(!!gestor);
  const { data: versoes = [] } = useVersoesCustos(!!gestor);
  const [edit, setEdit] = useState<ProdutoParaGravar | null>(null);
  const salvar = useSalvarProdutoRevenda();
  const excluir = useExcluirProdutoRevenda();

  if (carregandoGestor || (gestor && isLoading)) return <LoadingSkeleton />;
  if (!gestor) {
    return (
      <p className="flex items-center gap-2 rounded-xl border border-gray-200 bg-white p-6 text-sm text-gray-600">
        <Lock className="size-4 text-gray-400" /> Só quem tem “Ver custo e margem” (ou um cadastro de custo) vê os produtos e os custos de compra.
      </p>
    );
  }

  // O sugerido de 1 unidade em cada marca, pela base de custos vigente.
  const vigentes = versoes.filter((v) => v.vigente);
  const semCampos = vigentes.filter((v) => v.impostos_produtos_pct == null || v.margem_produtos_pct == null);
  const unit = (p: Pick<ProdutoRevenda, "custo_compra" | "frete_unidade">) => Number(p.custo_compra || 0) + Number(p.frete_unidade || 0);
  const nomeMarca = (m: string) => MARCAS[m as keyof typeof MARCAS]?.nome ?? m;

  const gravar = () => {
    if (!edit || !edit.nome.trim()) return;
    salvar.mutate(edit, { onSuccess: () => setEdit(null) });
  };
  const tirar = async (p: ProdutoRevenda) => {
    const ok = await confirmar({
      title: `Excluir "${p.nome}"?`,
      description: "Orçamentos que já têm este produto vão pedir para escolher de novo. Para só parar de oferecer, desmarque \"Ativo\".",
      confirmLabel: "Excluir",
    });
    if (ok) excluir.mutate(p.id_produto);
  };
  const num = (k: "custo_compra" | "frete_unidade", r: string, dica: string) =>
    edit && (
      <label className="block">
        <span className={rot}>{r}</span>
        <input type="number" min={0} step={0.01} value={edit[k]} onChange={(e) => setEdit({ ...edit, [k]: Number(e.target.value) })} className={cn(inp, "mt-1")} aria-label={r} />
        <span className="mt-0.5 block text-[11px] text-gray-500">{dica}</span>
      </label>
    );

  return (
    <section className={caixa}>
      <ConfirmHost />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-1.5 text-sm font-semibold text-gray-900"><Package className="size-4 text-gray-500" /> Produtos de revenda</h2>
          <p className="max-w-3xl text-xs text-gray-500">
            Preço sugerido = (custo de compra + frete) ÷ (1 − impostos de produtos − comissão − margem de revenda), pela Base de custos de
            cada marca. No orçamento, &quot;+ Produto…&quot; traz o produto com esse preço; no PDF, os produtos saem num bloco próprio.
          </p>
        </div>
        {!edit && (
          <button type="button" className={btn} onClick={() => setEdit(novo())}>
            <Plus className="size-3.5" /> Produto
          </button>
        )}
      </div>

      {semCampos.length > 0 && (
        <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          Sem preço sugerido em {semCampos.map((v) => nomeMarca(v.marca)).join(", ")}: preencha &quot;Impostos na venda de produtos&quot; e
          &quot;Margem de revenda&quot; na <Link href="/comercial-orcamentos/custos" className="font-medium underline">Base de custos</Link>.
        </p>
      )}

      {edit && (
        <div className="space-y-3 rounded-lg border border-marca-primary/30 bg-marca-light/40 p-3">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="block lg:col-span-2">
              <span className={rot}>Nome</span>
              <input value={edit.nome} onChange={(e) => setEdit({ ...edit, nome: e.target.value })} placeholder="Ex.: Luva nitrílica tam. G" className={cn(inp, "mt-1")} autoFocus />
            </label>
            <label className="block">
              <span className={rot}>Categoria</span>
              <input value={edit.categoria ?? ""} list="categorias-produto" onChange={(e) => setEdit({ ...edit, categoria: e.target.value })} placeholder="Escolha ou digite" className={cn(inp, "mt-1")} />
              <datalist id="categorias-produto">{CATEGORIAS_PRODUTO.map((t) => <option key={t} value={t} />)}</datalist>
            </label>
            <label className="block">
              <span className={rot}>Unidade</span>
              <input value={edit.unidade} onChange={(e) => setEdit({ ...edit, unidade: e.target.value })} placeholder="unidade, par, caixa…" className={cn(inp, "mt-1")} />
            </label>
            <label className="block">
              <span className={rot}>Nº do CA</span>
              <input value={edit.ca_numero ?? ""} onChange={(e) => setEdit({ ...edit, ca_numero: e.target.value })} placeholder="Para EPI" className={cn(inp, "mt-1")} />
            </label>
            <label className="block">
              <span className={rot}>Fornecedor</span>
              <input value={edit.fornecedor ?? ""} onChange={(e) => setEdit({ ...edit, fornecedor: e.target.value })} className={cn(inp, "mt-1")} />
            </label>
            {num("custo_compra", "Custo de compra (R$)", "Quanto pagamos por 1 unidade.")}
            {num("frete_unidade", "Frete / embalagem (R$)", "Por unidade, até o cliente.")}
            <label className="block">
              <span className={rot}>Prazo de entrega (dias)</span>
              <input type="number" min={0} step={1} value={edit.prazo_dias ?? ""}
                onChange={(e) => setEdit({ ...edit, prazo_dias: e.target.value === "" ? null : Number(e.target.value) })} className={cn(inp, "mt-1")} aria-label="Prazo de entrega (dias)" />
            </label>
            <label className="block lg:col-span-2">
              <span className={rot}>Observação</span>
              <input value={edit.observacao ?? ""} onChange={(e) => setEdit({ ...edit, observacao: e.target.value })} className={cn(inp, "mt-1")} />
            </label>
            <label className="flex items-end gap-2 pb-2 text-sm">
              <input type="checkbox" checked={edit.ativo} onChange={(e) => setEdit({ ...edit, ativo: e.target.checked })} /> Ativo
            </label>
          </div>
          <div className="rounded-md bg-white/70 px-2 py-1.5 text-sm text-gray-700">
            Custo de 1 unidade: <b className="tabular-nums">{fmtBRL(unit(edit))}</b>
            {vigentes.map((v) => {
              const r = precoProduto(unit(edit), 1, v);
              return (
                <span key={v.id_versao} className="ml-3">
                  {nomeMarca(v.marca)}: {r ? <b className="tabular-nums">{fmtBRL(r.preco)}</b> : <span className="text-amber-700">sem sugerido</span>}
                  {r && <span className="text-xs text-gray-500"> (piso {fmtBRL(r.piso)})</span>}
                </span>
              );
            })}
          </div>
          <div className="flex gap-2">
            <button type="button" disabled={!edit.nome.trim() || salvar.isPending} onClick={gravar}
              className="inline-flex items-center gap-1.5 rounded-md bg-marca-primary px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50">
              {salvar.isPending ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />} Salvar
            </button>
            <button type="button" className={btn} onClick={() => setEdit(null)}><X className="size-3.5" /> Cancelar</button>
          </div>
        </div>
      )}

      {produtos.length === 0 ? (
        <p className="rounded-lg border border-dashed border-gray-300 p-5 text-center text-sm text-gray-500">
          Nenhum produto. Cadastre os produtos que a empresa revende (EPI, extintores, placas, kits) para eles entrarem no orçamento com preço sugerido.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[48rem] text-sm">
            <thead className="text-left text-xs font-semibold text-gray-500">
              <tr>
                <th className="pb-1 pr-2">Produto</th><th className="pb-1 pr-2">Categoria</th><th className="pb-1 pr-2 text-right">Custo (compra + frete)</th>
                {vigentes.map((v) => <th key={v.id_versao} className="pb-1 pr-2 text-right">Sugerido {nomeMarca(v.marca)}</th>)}
                <th className="pb-1 pr-2">Situação</th><th className="w-16" />
              </tr>
            </thead>
            <tbody>
              {produtos.map((p) => (
                <tr key={p.id_produto} className="border-t border-gray-100">
                  <td className="py-1.5 pr-2 font-medium text-gray-900">
                    {p.nome}
                    <span className="block text-[11px] font-normal text-gray-500">
                      {[p.unidade, p.ca_numero && `CA ${p.ca_numero}`, p.fornecedor, p.prazo_dias != null && `${p.prazo_dias} dia(s)`].filter(Boolean).join(" · ")}
                    </span>
                  </td>
                  <td className="py-1.5 pr-2 text-gray-600">{p.categoria || "—"}</td>
                  <td className="py-1.5 pr-2 text-right tabular-nums">{unit(p) > 0 ? fmtBRL(unit(p)) : <span className="text-amber-700">sem custo</span>}</td>
                  {vigentes.map((v) => {
                    const r = precoProduto(unit(p), 1, v);
                    return <td key={v.id_versao} className="py-1.5 pr-2 text-right tabular-nums">{r ? fmtBRL(r.preco) : "—"}</td>;
                  })}
                  <td className="py-1.5 pr-2">{p.ativo ? <span className="text-emerald-700">Ativo</span> : <span className="text-gray-400">Inativo</span>}</td>
                  <td className="py-1.5 text-right whitespace-nowrap">
                    <button type="button" aria-label={`Editar ${p.nome}`} onClick={() => setEdit({ ...p })} className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700"><Pencil className="size-4" /></button>
                    <button type="button" aria-label={`Excluir ${p.nome}`} onClick={() => tirar(p)} className="rounded p-1 text-gray-400 hover:bg-red-50 hover:text-red-700"><Trash2 className="size-4" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
