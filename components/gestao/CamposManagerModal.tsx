"use client";

import Dica from "@/components/ui/Dica";
import { DICAS_GESTAO_LISTA } from "@/lib/dicas/gestao";
import { useState } from "react";
import { Plus, Trash2, ChevronUp, ChevronDown, Package, Minus, RotateCcw, Layers, Folder, Wand2, GripVertical } from "lucide-react";
import ValorPadraoCampo from "@/components/gestao/ValorPadraoCampo";
import { formatarCampoValor } from "@/components/gestao/CampoInput";
import Modal from "@/components/ui/Modal";
import MultiChipInput from "@/components/ui/MultiChipInput";
import { confirmar } from "@/components/ui/confirm";
import {
  useSalvarCampo, useExcluirCampo, useLayoutTarefa, useSalvarLayoutTarefa, useLayoutPadrao, useSalvarLayoutPadrao,
  useCamposEspaco, type GestaoCampo, type TipoCampo,
} from "@/lib/hooks/useGestao";
import { CAMPO_PRODUTOS_ID } from "@/lib/gestao/regiao-produtos";
import {
  DIVISORIA, FIXOS, FIXOS_COM_PADRAO, TIPOS_CAMPO, TRAVADOS, idDoCampo, temValor, mover, moverPara, paraGravar, resolverLayout, type ItemLayout, type OrigemLayout,
} from "@/lib/gestao/layout-tarefa";

/** v407: Campos da tarefa de um Espaço ou de uma Pasta (o padrão das listas dele/dela). */
export interface NivelCampos {
  tipo: "space" | "folder";
  id: string;
  /** O espaço (da própria pasta, ou o próprio espaço): os campos do espaço valem nos dois. */
  idEspaco: string;
  nome: string;
}

const NOME_ORIGEM: Record<OrigemLayout, string> = { lista: "desta lista", pasta: "da pasta", espaco: "do espaço", padrao: "de sempre" };

/**
 * Campos da tarefa (v405, 0.3.388; antes "Campos personalizados"): a tarefa padrão da lista. Numa lista só, os campos
 * fixos e os personalizados, na ordem em que aparecem na coluna da direita da tarefa; em cada um, mostrar/esconder e
 * obrigatório. Os personalizados também se criam, renomeiam, mudam de tipo/opções e se excluem aqui.
 *
 * v407 (0.3.390): herança Espaço › Pasta › Lista. Com `nivel`, a tela é a do Espaço ou da Pasta (o padrão das listas
 * que não têm o seu). Na lista, mostra de onde vem o padrão; mudar algo cria o padrão próprio da lista e "Voltar ao
 * padrão" volta a seguir o de cima. Campos do espaço aparecem em todas as listas dele (e só se editam no espaço).
 */
export default function CamposManagerModal({
  open,
  onClose,
  idQuadro,
  campos: camposLista = [],
  nivel,
  podeEditar,
  onProdutos,
}: {
  open: boolean;
  onClose: () => void;
  /** Lista (sem `nivel`). */
  idQuadro?: string;
  /** Campos da lista (já com os do espaço). */
  campos?: GestaoCampo[];
  /** v407: Espaço ou Pasta, no lugar da lista. */
  nivel?: NivelCampos | null;
  podeEditar: boolean;
  /** 0.3.350: abre a tela Produtos (só para gestores; sem ela, o botão não aparece). */
  onProdutos?: () => void;
}) {
  const salvar = useSalvarCampo();
  const excluir = useExcluirCampo();
  const ehLista = !nivel;
  const { data: daLista } = useLayoutTarefa(open && ehLista ? idQuadro : null);
  const { data: doNivel } = useLayoutPadrao(nivel?.tipo ?? "space", open && nivel ? nivel.id : null);
  const { data: camposDoEspaco = [] } = useCamposEspaco(open && nivel ? nivel.idEspaco : null);
  const salvarLayoutLista = useSalvarLayoutTarefa();
  const salvarLayoutNivel = useSalvarLayoutPadrao();
  const heranca = ehLista ? daLista : doNivel;
  const campos = ehLista ? camposLista : camposDoEspaco;
  // O Produtos da lista Comercial é a linha fixa "Produtos" (mantida na tela Produtos).
  const camposGrade = campos.filter((c) => c.id !== CAMPO_PRODUTOS_ID);
  const temCampoProdutos = campos.some((c) => c.id === CAMPO_PRODUTOS_ID);
  const herdado = heranca?.herdado ?? null;
  const layout = resolverLayout(heranca?.efetivo ?? null, camposGrade);
  const ocupado = salvarLayoutLista.isPending || salvarLayoutNivel.isPending;

  function gravarLayout(novo: ItemLayout[] | null) {
    if (nivel) salvarLayoutNivel.mutate({ tipo: nivel.tipo, id: nivel.id, layout: novo });
    else if (idQuadro) salvarLayoutLista.mutate({ idQuadro, layout: novo });
  }
  function gravar(novo: ItemLayout[]) {
    gravarLayout(paraGravar(novo, camposGrade, herdado));
  }
  const alterar = (i: number, patch: Partial<ItemLayout>) =>
    gravar(layout.map((x, j) => {
      if (j !== i) return x;
      const n = { ...x, ...patch };
      if (n.v !== false) delete n.v;
      if (!n.o) delete n.o;
      if (!temValor(n.d)) delete n.d;
      return n;
    }));
  // v408 (0.3.391): a linha com o editor do valor padrão aberto.
  const [padraoAberto, setPadraoAberto] = useState<string | null>(null);
  // 0.3.392: arrastar as linhas (além das setas).
  const [arrastando, setArrastando] = useState<number | null>(null);
  const [soltarEm, setSoltarEm] = useState<{ i: number; depois: boolean } | null>(null);
  const arrastavel = (i: number) => (podeEditar && !ocupado ? {
    onDragOver: (e: React.DragEvent<HTMLDivElement>) => {
      if (arrastando == null) return;
      e.preventDefault();
      const r = e.currentTarget.getBoundingClientRect();
      const depois = e.clientY > r.top + r.height / 2;
      if (soltarEm?.i !== i || soltarEm.depois !== depois) setSoltarEm({ i, depois });
    },
    onDrop: (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      const de = arrastando;
      setArrastando(null);
      setSoltarEm(null);
      if (de != null && de !== i) gravar(moverPara(layout, de, i, soltarEm?.depois ?? false));
    },
  } : {});
  const marcaSoltar = (i: number) =>
    soltarEm?.i === i && arrastando !== i ? (soltarEm.depois ? " border-b-2 border-b-marca-primary" : " border-t-2 border-t-marca-primary") : arrastando === i ? " opacity-40" : "";
  const alca = (i: number) => podeEditar && (
    <span
      draggable={!ocupado}
      onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", String(i)); setArrastando(i); }}
      onDragEnd={() => { setArrastando(null); setSoltarEm(null); }}
      title="Arraste para mudar a ordem"
      aria-label="Arrastar para mudar a ordem"
      className="shrink-0 cursor-grab rounded p-0.5 text-gray-300 hover:bg-gray-100 hover:text-gray-500 active:cursor-grabbing"
    >
      <GripVertical className="size-4" />
    </span>
  );

  // Campo novo: na lista, é da lista; no espaço, do espaço. Na pasta não se cria campo (só se arruma o padrão).
  const podeCriar = podeEditar && (ehLista ? !!idQuadro : nivel?.tipo === "space");
  function adicionarCampo() {
    const maxOrdem = campos.reduce((m, c) => Math.max(m, c.ordem), -1);
    if (nivel) salvar.mutate({ id_espaco: nivel.idEspaco, nome: "Novo campo", tipo: "texto", ordem: maxOrdem + 1 });
    else if (idQuadro) salvar.mutate({ id_quadro: idQuadro, nome: "Novo campo", tipo: "texto", ordem: maxOrdem + 1 });
  }
  /** O campo se edita aqui? Campo do espaço só na tela do espaço. */
  const editavel = (c: GestaoCampo) => podeEditar && (ehLista ? !c.id_espaco : nivel?.tipo === "space");

  const titulo = nivel ? `Campos da tarefa — ${nivel.tipo === "space" ? "Espaço" : "Pasta"} ${nivel.nome}` : "Campos da tarefa";
  const origem = heranca?.origem ?? "padrao";
  const voltarPara = heranca?.origemHerdada ?? "padrao";

  return (
    <Modal open={open} onClose={onClose} title={titulo} size="lg">
      <div className="space-y-3">
        <p className="text-xs text-gray-500">
          {nivel
            ? `A tarefa padrão de todas as listas ${nivel.tipo === "space" ? "deste espaço" : "desta pasta"} que não têm a sua: a ordem dos campos na coluna da direita da tarefa, o que aparece e o que é obrigatório para salvar.`
            : "A tarefa padrão desta lista: a ordem dos campos na coluna da direita da tarefa, o que aparece e o que é obrigatório para salvar."}{" "}
          Quadro e Status ficam sempre no topo; a Região é sempre obrigatória. Um campo escondido que já tem valor numa tarefa
          continua aparecendo nela.
        </p>
        {/* v407: de onde vem o padrão que está valendo aqui. */}
        {heranca && (
          <div className={`flex items-start gap-2 rounded-md border px-2.5 py-2 text-[11px] ${origem === (ehLista ? "lista" : nivel?.tipo === "space" ? "espaco" : "pasta") ? "border-marca-primary/30 bg-marca-light/30 text-marca-primary" : "border-amber-200 bg-amber-50 text-amber-800"}`}>
            {origem === "espaco" ? <Layers className="mt-0.5 size-3.5 shrink-0" /> : <Folder className="mt-0.5 size-3.5 shrink-0" />}
            <span>
              {heranca.proprio
                ? <>Este é o padrão próprio {ehLista ? "desta lista" : nivel?.tipo === "space" ? "do espaço" : "da pasta"}.{heranca.herdado || !ehLista ? <> Sem ele, valeria o padrão {NOME_ORIGEM[voltarPara]}{heranca.nomeHerdado ? ` (${heranca.nomeHerdado})` : ""}.</> : null}</>
                : origem === "padrao"
                  ? <>Segue o padrão de sempre. {ehLista ? "O Espaço e a Pasta também podem ter um padrão (menu ao lado do nome, na barra lateral)." : "Mudar algo aqui cria o padrão."}</>
                  : <>Segue o padrão {NOME_ORIGEM[origem]}{heranca.nomeHerdado ? ` (${heranca.nomeHerdado})` : ""}. Mudar algo aqui cria o padrão próprio {ehLista ? "desta lista" : "desta pasta"}; o de cima deixa de valer {ehLista ? "nela" : "nela e nas listas dela que não têm o seu"}.</>}
            </span>
          </div>
        )}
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
                <div key={chaveLinha} {...arrastavel(i)} className={`flex items-center gap-2 rounded-lg border border-dashed border-gray-200 px-2.5 py-1${marcaSoltar(i)}`}>
                  {alca(i)}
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
            const podeCampo = !!c && editavel(c);
            const dono = c ? (c.id_espaco ? { id_espaco: c.id_espaco } : { id_quadro: c.id_quadro }) : {};
            const aceitaPadrao = visivel && (!!c || FIXOS_COM_PADRAO.has(it.k));
            const resumoPadrao = !temValor(it.d)
              ? null
              : c ? formatarCampoValor(c, it.d) : Array.isArray(it.d) ? (it.d as string[]).join(", ") : it.k === "prioridade" && it.d === "Media" ? "Média" : String(it.d);
            return (
              <div key={chaveLinha} {...arrastavel(i)} className={`rounded-lg border p-2.5 ${visivel ? "border-gray-200 bg-white" : "border-gray-200 bg-gray-50"}${marcaSoltar(i)}`}>
                <div className="flex flex-wrap items-center gap-2">
                  {alca(i)}
                  {setas}
                  {c ? (
                    <>
                      <input
                        defaultValue={c.nome}
                        disabled={!podeCampo}
                        aria-label="Nome do campo"
                        onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== c.nome) salvar.mutate({ id: c.id, ...dono, nome: v }); }}
                        className="min-w-0 flex-1 rounded-md border border-gray-200 px-2 py-1 text-sm focus:border-marca-primary focus:outline-none"
                      />
                      {c.id_espaco && (
                        <span className="shrink-0 rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-indigo-600" title={ehLista ? "Campo do espaço: aparece em todas as listas dele e se edita em Campos da tarefa do espaço" : "Campo do espaço: aparece em todas as listas dele"}>
                          do espaço
                        </span>
                      )}
                      <select
                        value={c.tipo}
                        disabled={!podeCampo}
                        aria-label="Tipo do campo"
                        onChange={(e) => salvar.mutate({ id: c.id, ...dono, tipo: e.target.value as TipoCampo })}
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
                  {podeCampo && c && (
                    <button type="button" onClick={async () => { if (await confirmar({ title: `Excluir campo "${c.nome}"?`, description: c.id_espaco ? "O campo sai de todas as listas do espaço; o valor dele nas tarefas deixa de aparecer." : "O valor desse campo nas tarefas deixa de aparecer." })) excluir.mutate(c.id); }} className="rounded p-1 text-gray-300 hover:bg-red-50 hover:text-red-600" title="Excluir campo" aria-label={`Excluir campo ${c.nome}`}><Trash2 className="size-4" /></button>
                  )}
                </div>
                {c && (c.tipo === "selecao" || c.tipo === "multi") && (
                  <div className="mt-2">
                    <label className="mb-1 block text-[11px] font-medium text-gray-500"><Dica texto={DICAS_GESTAO_LISTA.campo_opcoes}>Opções</Dica></label>
                    <MultiChipInput value={c.opcoes} onChange={(v) => salvar.mutate({ id: c.id, ...dono, opcoes: v })} placeholder="Adicionar opção…" ro={!podeCampo} />
                  </div>
                )}
                {/* v408 (0.3.391): o valor que a Nova tarefa já traz preenchido. */}
                {aceitaPadrao && (podeEditar || resumoPadrao) && (
                  <div className="mt-1.5">
                    <button
                      type="button"
                      disabled={!podeEditar}
                      onClick={() => setPadraoAberto((a) => (a === it.k ? null : it.k))}
                      className={`inline-flex items-center gap-1 rounded px-1 text-[11px] ${resumoPadrao ? "font-medium text-marca-primary" : "text-gray-400 hover:text-gray-600"}`}
                    >
                      <Wand2 className="size-3" /> Valor padrão: {resumoPadrao ?? "nenhum"}
                    </button>
                    {padraoAberto === it.k && podeEditar && (
                      <div className="mt-1 max-w-md">
                        <ValorPadraoCampo
                          campo={c}
                          fixo={c ? undefined : (it.k as "prioridade" | "etiquetas")}
                          value={it.d}
                          disabled={ocupado}
                          onCommit={(v) => alterar(i, { d: v })}
                        />
                        <p className="mt-1 text-[10px] text-gray-400">A Nova tarefa já abre com este valor (dá para trocar antes de salvar).</p>
                      </div>
                    )}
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
            {podeCriar && (
              <button type="button" onClick={adicionarCampo} className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-marca-primary ring-1 ring-dashed ring-marca-primary/40 hover:bg-marca-light/40">
                <Plus className="size-4" /> {nivel ? "Criar campo do espaço" : "Criar campo"}
              </button>
            )}
            <button type="button" disabled={ocupado} onClick={() => gravar([...layout, { k: DIVISORIA }])} className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm text-gray-600 ring-1 ring-gray-200 hover:bg-gray-50">
              <Minus className="size-4" /> Divisória
            </button>
            {heranca?.proprio && (
              <button
                type="button"
                disabled={ocupado}
                onClick={async () => {
                  const para = voltarPara === "padrao" ? "o padrão de sempre" : `o padrão ${NOME_ORIGEM[voltarPara]}${heranca.nomeHerdado ? ` (${heranca.nomeHerdado})` : ""}`;
                  if (await confirmar({ title: "Voltar ao padrão?", description: `A ordem e as marcações voltam para ${para}. Os campos personalizados continuam.`, confirmLabel: "Voltar", variant: "primary" })) gravarLayout(null);
                }}
                className="ml-auto inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm text-gray-500 hover:bg-gray-50"
              >
                <RotateCcw className="size-4" /> {voltarPara === "padrao" ? "Voltar ao padrão" : `Seguir o padrão ${NOME_ORIGEM[voltarPara]}`}
              </button>
            )}
          </div>
        )}
        {nivel?.tipo === "folder" && podeEditar && (
          <p className="text-[11px] text-gray-400">Campos novos se criam no espaço (valem em todas as listas dele) ou na própria lista.</p>
        )}
      </div>
    </Modal>
  );
}
