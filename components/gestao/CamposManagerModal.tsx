"use client";

import Dica from "@/components/ui/Dica";
import { DICAS_GESTAO_LISTA } from "@/lib/dicas/gestao";
import { Plus, Trash2, ChevronUp, ChevronDown, Package, Minus, RotateCcw } from "lucide-react";
import Modal from "@/components/ui/Modal";
import MultiChipInput from "@/components/ui/MultiChipInput";
import { confirmar } from "@/components/ui/confirm";
import {
  useSalvarCampo, useExcluirCampo, useLayoutTarefa, useSalvarLayoutTarefa, type GestaoCampo, type TipoCampo,
} from "@/lib/hooks/useGestao";
import { CAMPO_PRODUTOS_ID } from "@/lib/gestao/regiao-produtos";
import {
  DIVISORIA, FIXOS, TIPOS_CAMPO, TRAVADOS, idDoCampo, mover, paraGravar, resolverLayout, type ItemLayout,
} from "@/lib/gestao/layout-tarefa";

/**
 * Campos da tarefa (v405, 0.3.388; antes "Campos personalizados"): a tarefa padrão da lista. Numa lista só, os campos
 * fixos e os personalizados, na ordem em que aparecem na coluna da direita da tarefa; em cada um, mostrar/esconder e
 * obrigatório. Os personalizados também se criam, renomeiam, mudam de tipo/opções e se excluem aqui.
 */
export default function CamposManagerModal({
  open,
  onClose,
  idQuadro,
  campos,
  podeEditar,
  onProdutos,
}: {
  open: boolean;
  onClose: () => void;
  idQuadro: string;
  campos: GestaoCampo[];
  podeEditar: boolean;
  /** 0.3.350: abre a tela Produtos (só para gestores; sem ela, o botão não aparece). */
  onProdutos?: () => void;
}) {
  const salvar = useSalvarCampo();
  const excluir = useExcluirCampo();
  const { data: layoutSalvo = null } = useLayoutTarefa(open ? idQuadro : null);
  const salvarLayout = useSalvarLayoutTarefa();
  // O Produtos da lista Comercial é a linha fixa "Produtos" (mantida na tela Produtos).
  const camposGrade = campos.filter((c) => c.id !== CAMPO_PRODUTOS_ID);
  const temCampoProdutos = campos.some((c) => c.id === CAMPO_PRODUTOS_ID);
  const layout = resolverLayout(layoutSalvo, camposGrade);
  const ocupado = salvarLayout.isPending;

  function gravar(novo: ItemLayout[]) {
    salvarLayout.mutate({ idQuadro, layout: paraGravar(novo, camposGrade) });
  }
  const alterar = (i: number, patch: Partial<ItemLayout>) =>
    gravar(layout.map((x, j) => {
      if (j !== i) return x;
      const n = { ...x, ...patch };
      if (n.v !== false) delete n.v;
      if (!n.o) delete n.o;
      return n;
    }));

  function adicionarCampo() {
    const maxOrdem = campos.reduce((m, c) => Math.max(m, c.ordem), -1);
    salvar.mutate({ id_quadro: idQuadro, nome: "Novo campo", tipo: "texto", ordem: maxOrdem + 1 });
  }

  return (
    <Modal open={open} onClose={onClose} title="Campos da tarefa" size="lg">
      <div className="space-y-3">
        <p className="text-xs text-gray-500">
          A tarefa padrão desta lista: a ordem dos campos na coluna da direita da tarefa, o que aparece e o que é obrigatório
          para salvar. Quadro e Status ficam sempre no topo; a Região é sempre obrigatória. Um campo escondido que já tem valor
          numa tarefa continua aparecendo nela.
        </p>
        <div className="space-y-1.5">
          {layout.map((it, i) => {
            const chaveLinha = it.k === DIVISORIA ? `div-${i}` : it.k;
            const setas = podeEditar && (
              <div className="flex shrink-0 items-center">
                <button type="button" aria-label="Subir" disabled={i === 0 || ocupado} onClick={() => gravar(mover(layout, i, i - 1))} className="rounded p-1 text-gray-400 hover:bg-gray-100 disabled:opacity-30"><ChevronUp className="size-4" /></button>
                <button type="button" aria-label="Descer" disabled={i === layout.length - 1 || ocupado} onClick={() => gravar(mover(layout, i, i + 1))} className="rounded p-1 text-gray-400 hover:bg-gray-100 disabled:opacity-30"><ChevronDown className="size-4" /></button>
              </div>
            );
            if (it.k === DIVISORIA) {
              return (
                <div key={chaveLinha} className="flex items-center gap-2 rounded-lg border border-dashed border-gray-200 px-2.5 py-1">
                  {setas}
                  <span className="flex-1 text-center text-[11px] uppercase tracking-wide text-gray-400">divisória</span>
                  {podeEditar && (
                    <button type="button" aria-label="Tirar a divisória" onClick={() => gravar(layout.filter((_, j) => j !== i))} className="rounded p-1 text-gray-300 hover:bg-red-50 hover:text-red-600"><Trash2 className="size-4" /></button>
                  )}
                </div>
              );
            }
            const id = idDoCampo(it.k);
            const c = id ? campos.find((x) => x.id === id) : null;
            const fixo = FIXOS.find((f) => f.chave === it.k);
            const travado = TRAVADOS.has(it.k);
            const obrigavel = !!c || !!fixo?.obrigavel;
            const visivel = it.v !== false;
            return (
              <div key={chaveLinha} className={`rounded-lg border p-2.5 ${visivel ? "border-gray-200 bg-white" : "border-gray-200 bg-gray-50"}`}>
                <div className="flex flex-wrap items-center gap-2">
                  {setas}
                  {c ? (
                    <>
                      <input
                        defaultValue={c.nome}
                        disabled={!podeEditar}
                        aria-label="Nome do campo"
                        onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== c.nome) salvar.mutate({ id: c.id, id_quadro: idQuadro, nome: v }); }}
                        className="min-w-0 flex-1 rounded-md border border-gray-200 px-2 py-1 text-sm focus:border-marca-primary focus:outline-none"
                      />
                      <select
                        value={c.tipo}
                        disabled={!podeEditar}
                        aria-label="Tipo do campo"
                        onChange={(e) => salvar.mutate({ id: c.id, id_quadro: idQuadro, tipo: e.target.value as TipoCampo })}
                        className="shrink-0 rounded-md border border-gray-200 px-2 py-1 text-xs text-gray-600 focus:border-marca-primary focus:outline-none"
                      >
                        {TIPOS_CAMPO.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                      </select>
                    </>
                  ) : (
                    <span className={`min-w-0 flex-1 text-sm font-medium ${visivel ? "text-gray-800" : "text-gray-400"}`}>
                      {fixo?.rotulo}
                      <span className="ml-2 rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-gray-500">fixo</span>
                    </span>
                  )}
                  <label className={`flex shrink-0 items-center gap-1 text-xs ${travado ? "text-gray-400" : "text-gray-600"}`} title={travado ? "A Região sempre aparece" : undefined}>
                    <input type="checkbox" checked={visivel} disabled={!podeEditar || travado || ocupado} onChange={(e) => alterar(i, { v: e.target.checked, ...(e.target.checked ? {} : { o: false }) })} className="size-3.5 rounded border-gray-300 text-marca-primary" />
                    Mostrar
                  </label>
                  <label className={`flex shrink-0 items-center gap-1 text-xs ${!obrigavel || travado ? "text-gray-400" : "text-gray-600"}`} title={travado ? "A Região é sempre obrigatória" : !obrigavel ? "Este campo não pode ser obrigatório" : undefined}>
                    <input type="checkbox" checked={!!it.o} disabled={!podeEditar || travado || !obrigavel || !visivel || ocupado} onChange={(e) => alterar(i, { o: e.target.checked })} className="size-3.5 rounded border-gray-300 text-marca-primary" />
                    Obrigatório
                  </label>
                  {podeEditar && c && (
                    <button type="button" onClick={async () => { if (await confirmar({ title: `Excluir campo "${c.nome}"?`, description: "O valor desse campo nas tarefas deixa de aparecer." })) excluir.mutate(c.id); }} className="rounded p-1 text-gray-300 hover:bg-red-50 hover:text-red-600" title="Excluir campo" aria-label={`Excluir campo ${c.nome}`}><Trash2 className="size-4" /></button>
                  )}
                </div>
                {c && (c.tipo === "selecao" || c.tipo === "multi") && (
                  <div className="mt-2">
                    <label className="mb-1 block text-[11px] font-medium text-gray-500"><Dica texto={DICAS_GESTAO_LISTA.campo_opcoes}>Opções</Dica></label>
                    <MultiChipInput value={c.opcoes} onChange={(v) => salvar.mutate({ id: c.id, id_quadro: idQuadro, opcoes: v })} placeholder="Adicionar opção…" ro={!podeEditar} />
                  </div>
                )}
                {/* 0.3.350: o Produtos é mantido na tela Produtos (formulários, cartões e automações juntos). */}
                {it.k === "produtos" && temCampoProdutos && (
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-md border border-sky-200 bg-sky-50 px-2.5 py-2 text-[11px] text-sky-800">
                    <span>
                      As opções de Produtos são mantidas na tela <strong>Produtos</strong>: lá, incluir, renomear e excluir valem também
                      para os formulários, os cartões e as automações.
                      {!onProdutos && " Peça a um gestor da Gestão."}
                    </span>
                    {onProdutos && (
                      <button type="button" onClick={onProdutos} className="inline-flex shrink-0 items-center gap-1 rounded-md border border-sky-300 bg-white px-2 py-1 font-semibold text-sky-700 hover:bg-sky-100">
                        <Package className="size-3.5" /> Gerenciar em Produtos
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
        {podeEditar && (
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={adicionarCampo} className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-marca-primary ring-1 ring-dashed ring-marca-primary/40 hover:bg-marca-light/40">
              <Plus className="size-4" /> Criar campo
            </button>
            <button type="button" disabled={ocupado} onClick={() => gravar([...layout, { k: DIVISORIA }])} className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm text-gray-600 ring-1 ring-gray-200 hover:bg-gray-50">
              <Minus className="size-4" /> Divisória
            </button>
            {layoutSalvo && (
              <button
                type="button"
                disabled={ocupado}
                onClick={async () => { if (await confirmar({ title: "Voltar ao padrão?", description: "A ordem e as marcações voltam ao padrão de sempre. Os campos personalizados continuam, no fim." })) salvarLayout.mutate({ idQuadro, layout: null }); }}
                className="ml-auto inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm text-gray-500 hover:bg-gray-50"
              >
                <RotateCcw className="size-4" /> Voltar ao padrão
              </button>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
