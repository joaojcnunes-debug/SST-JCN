"use client";

// Comercial › Orçamentos › Catálogo de modelos (0.3.342, banco v377): os modelos prontos que a equipe salvou a partir
// de um orçamento ("Salvar como modelo"). Daqui: usar (abre um orçamento novo já preenchido), renomear, desativar e
// excluir. Para mudar o conteúdo: use o modelo, ajuste e salve de novo com o mesmo nome (substitui).

import { useMemo, useState } from "react";
import Link from "next/link";
import { Check, FilePlus2, LayoutTemplate, Loader2, Pencil, Search, Trash2, X } from "lucide-react";
import { useExcluirModeloPronto, useModelosProntos, useSalvarModeloPronto } from "@/lib/hooks/useOrcamentos";
import { usePermissoesComercial } from "@/lib/hooks/usePrecificacao";
import { buscar } from "@/lib/busca/texto";
import { MARCAS } from "@/lib/orcamentos/marcas";
import { rotuloDoModelo, ehMensal, fmtBRL, totalOrcamento, type ModeloPronto } from "@/lib/orcamentos/modelo";
import { confirmar, ConfirmHost } from "@/components/ui/confirm";
import LoadingSkeleton from "@/components/ui/LoadingSkeleton";
import { cn } from "@/lib/utils";
import { inp } from "./estilos";

export default function CatalogoModelos() {
  const { data: modelos = [], isLoading } = useModelosProntos();
  const salvar = useSalvarModeloPronto();
  const excluir = useExcluirModeloPronto();
  // 0.3.425 (v432): renomear pede "Editar"; apagar pede "Excluir".
  const { data: perm } = usePermissoesComercial();
  const [busca, setBusca] = useState("");
  const [editando, setEditando] = useState<{ id: string; nome: string; descricao: string } | null>(null);

  const visiveis = useMemo(
    () => (busca.trim() ? buscar(modelos, busca, (m) => [m.nome, m.descricao ?? "", rotuloDoModelo(m.modelo, m.dados)]).itens : modelos),
    [modelos, busca],
  );

  const valor = (m: ModeloPronto) => {
    if (m.modelo === "exames") return `${m.dados.tabelaExames?.exames.length ?? 0} exame(s)`;
    const t = totalOrcamento(m.modelo, m.dados);
    return t > 0 ? `${fmtBRL(t)}${ehMensal(m.modelo) ? "/mês" : ""}` : "—";
  };

  if (isLoading) return <LoadingSkeleton />;
  return (
    <div className="space-y-3">
      <ConfirmHost />
      <label className="relative block max-w-sm">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-gray-400" />
        <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar modelo…" aria-label="Buscar modelo" className={cn(inp, "py-2 pl-8")} />
      </label>

      {modelos.length === 0 ? (
        <div className="rounded-xl border border-dashed border-gray-300 bg-white p-8 text-center text-sm text-gray-500">
          <LayoutTemplate className="mx-auto mb-2 size-6 text-gray-400" />
          Nenhum modelo ainda. Monte um orçamento e use <b>Salvar como modelo</b> (no rodapé do orçamento): ele aparece aqui e no campo
          Modelo dos próximos orçamentos.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white shadow-sm">
          <table className="w-full min-w-[48rem] text-sm">
            <thead className="bg-gray-50 text-left text-xs font-semibold text-gray-500">
              <tr>
                <th className="px-3 py-2">Modelo pronto</th>
                <th className="px-3 py-2">Tipo</th>
                <th className="px-3 py-2">Marca</th>
                <th className="px-3 py-2 text-right">Valor</th>
                <th className="px-3 py-2 text-center">Ativo</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {visiveis.map((m) => (
                <tr key={m.id_modelo} className={cn("border-t border-gray-100 align-top", !m.ativo && "opacity-60")}>
                  <td className="px-3 py-2">
                    {editando?.id === m.id_modelo ? (
                      <div className="space-y-1">
                        <input value={editando.nome} onChange={(e) => setEditando({ ...editando, nome: e.target.value })} className={inp} aria-label="Nome do modelo" />
                        <input value={editando.descricao} onChange={(e) => setEditando({ ...editando, descricao: e.target.value })} placeholder="Descrição (opcional)" className={cn(inp, "text-xs")} aria-label="Descrição do modelo" />
                      </div>
                    ) : (
                      <>
                        <span className="font-medium text-gray-900">{m.nome}</span>
                        {m.descricao && <span className="block text-xs text-gray-500">{m.descricao}</span>}
                        {m.criado_por && <span className="block text-[11px] text-gray-400">por {m.criado_por}</span>}
                      </>
                    )}
                  </td>
                  <td className="px-3 py-2 text-gray-700">{rotuloDoModelo(m.modelo, m.dados)}</td>
                  <td className="px-3 py-2 text-gray-700">{MARCAS[m.marca]?.nome ?? m.marca}</td>
                  <td className="px-3 py-2 text-right tabular-nums text-gray-900">{valor(m)}</td>
                  <td className="px-3 py-2 text-center">
                    <input type="checkbox" checked={m.ativo} aria-label={`Modelo ${m.nome} ativo`} disabled={!perm?.editar}
                      title={perm?.editar ? undefined : "Ativar ou desativar pede a permissão Editar"}
                      onChange={(e) => salvar.mutate({ id_modelo: m.id_modelo, nome: m.nome, descricao: m.descricao, ativo: e.target.checked, soCabecalho: true })} />
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex justify-end gap-1">
                      {editando?.id === m.id_modelo ? (
                        <>
                          <button type="button" disabled={!editando.nome.trim() || salvar.isPending} aria-label="Gravar"
                            onClick={() => salvar.mutateAsync({ id_modelo: m.id_modelo, nome: editando.nome, descricao: editando.descricao, ativo: m.ativo, soCabecalho: true }).then(() => setEditando(null)).catch(() => undefined)}
                            className="rounded p-1.5 text-emerald-700 hover:bg-emerald-50 disabled:opacity-40">
                            {salvar.isPending ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
                          </button>
                          <button type="button" onClick={() => setEditando(null)} aria-label="Cancelar" className="rounded p-1.5 text-gray-500 hover:bg-gray-100"><X className="size-4" /></button>
                        </>
                      ) : (
                        <>
                          <Link href={`/comercial-orcamentos/novo?modelo=${encodeURIComponent(m.id_modelo)}`}
                            className="inline-flex items-center gap-1 rounded-md border border-marca-primary px-2 py-1 text-xs font-medium text-marca-primary hover:bg-marca-light">
                            <FilePlus2 className="size-3.5" /> Usar
                          </Link>
                          {perm?.editar && <button type="button" onClick={() => setEditando({ id: m.id_modelo, nome: m.nome, descricao: m.descricao ?? "" })} aria-label={`Renomear ${m.nome}`} className="rounded p-1.5 text-gray-500 hover:bg-gray-100"><Pencil className="size-4" /></button>}
                          {perm?.excluir && <button type="button" aria-label={`Excluir ${m.nome}`} className="rounded p-1.5 text-gray-400 hover:bg-red-50 hover:text-red-700"
                            onClick={async () => {
                              if (await confirmar({ title: "Excluir o modelo?", description: `"${m.nome}" sai do catálogo. Os orçamentos feitos com ele não mudam.`, confirmLabel: "Excluir", variant: "danger" })) excluir.mutate(m.id_modelo);
                            }}>
                            <Trash2 className="size-4" />
                          </button>}
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-xs text-gray-500">
        Para mudar o conteúdo de um modelo: clique em Usar, ajuste e use <b>Salvar como modelo</b> com o mesmo nome (o modelo é substituído).
        O modelo não guarda a data nem os dados do cliente (no grupo, as empresas ficam de fora).
      </p>
    </div>
  );
}
