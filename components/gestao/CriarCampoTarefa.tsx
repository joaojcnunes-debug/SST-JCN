"use client";

// v405 (0.3.388): "+ Criar campo" no fim da coluna da direita da tarefa. O Gestor da lista cria o campo personalizado
// e escolhe onde ele entra (ex.: "Tipo de cliente" logo depois de Produtos). Grava o campo (gestao_campos) e a nova
// posição na tarefa padrão da lista (gestao_quadros.layout_tarefa).

import { useState } from "react";
import { Loader2, Plus } from "lucide-react";
import toast from "react-hot-toast";
import MultiChipInput from "@/components/ui/MultiChipInput";
import { useSalvarCampo, useSalvarLayoutTarefa, type GestaoCampo, type TipoCampo } from "@/lib/hooks/useGestao";
import {
  DIVISORIA, TIPOS_CAMPO, chaveCampo, inserirDepois, paraGravar, resolverLayout, rotuloDaChave, type ItemLayout,
} from "@/lib/gestao/layout-tarefa";

const caixa =
  "w-full rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-sm focus:border-marca-primary focus:outline-none focus:ring-1 focus:ring-marca-primary/30";

export default function CriarCampoTarefa({
  idQuadro,
  campos,
  camposGrade,
  layoutSalvo,
  herdado = null,
}: {
  idQuadro: string;
  /** Todos os campos da lista (para a ordem). */
  campos: GestaoCampo[];
  /** Os campos que aparecem na coluna (sem o Produtos, que tem linha própria). */
  camposGrade: GestaoCampo[];
  layoutSalvo: ItemLayout[] | null;
  /** v407: o padrão que viria da Pasta/Espaço (igual a ele, a lista continua seguindo o de cima). */
  herdado?: ItemLayout[] | null;
}) {
  const salvarCampo = useSalvarCampo();
  const salvarLayout = useSalvarLayoutTarefa();
  const [aberto, setAberto] = useState(false);
  const [nome, setNome] = useState("");
  const [tipo, setTipo] = useState<TipoCampo>("selecao");
  const [opcoes, setOpcoes] = useState<string[]>([]);
  const [depoisDe, setDepoisDe] = useState<string>("");

  const layout = resolverLayout(layoutSalvo, camposGrade);
  const posicoes = layout.filter((x) => x.k !== DIVISORIA && x.v !== false);
  const comOpcoes = tipo === "selecao" || tipo === "multi";
  const erro = !nome.trim() ? "Dê um nome ao campo." : comOpcoes && opcoes.length === 0 ? "Inclua as opções." : null;
  const salvando = salvarCampo.isPending || salvarLayout.isPending;

  function fechar() {
    setAberto(false);
    setNome("");
    setTipo("selecao");
    setOpcoes([]);
    setDepoisDe("");
  }

  async function criar() {
    if (erro) return;
    try {
      const ordem = campos.reduce((m, c) => Math.max(m, c.ordem), -1) + 1;
      const id = await salvarCampo.mutateAsync({ id_quadro: idQuadro, nome: nome.trim(), tipo, opcoes: comOpcoes ? opcoes : [], ordem });
      const novo = inserirDepois(layout, { k: chaveCampo(id) }, depoisDe || null);
      await salvarLayout.mutateAsync({ idQuadro, layout: paraGravar(novo, [...camposGrade, { id }], herdado) });
      toast.success(`Campo "${nome.trim()}" criado`);
      fechar();
    } catch {
      /* os hooks já avisaram */
    }
  }

  if (!aberto) {
    return (
      <button
        type="button"
        onClick={() => setAberto(true)}
        className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-marca-primary ring-1 ring-dashed ring-marca-primary/40 hover:bg-marca-light/40"
        title="Cria um campo nesta lista (vale para todas as tarefas dela)"
      >
        <Plus className="size-4" /> Criar campo
      </button>
    );
  }

  return (
    <div className="mt-3 space-y-2 rounded-lg border border-gray-200 bg-white p-3" aria-label="Criar campo">
      <p className="text-xs font-semibold text-gray-700">Novo campo desta lista</p>
      <label className="block">
        <span className="text-[11px] font-medium text-gray-500">Nome</span>
        <input autoFocus value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Tipo de cliente" className={caixa} />
      </label>
      <label className="block">
        <span className="text-[11px] font-medium text-gray-500">Tipo</span>
        <select value={tipo} onChange={(e) => setTipo(e.target.value as TipoCampo)} className={caixa}>
          {TIPOS_CAMPO.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
        </select>
      </label>
      {comOpcoes && (
        <div>
          <span className="text-[11px] font-medium text-gray-500">Opções</span>
          <MultiChipInput value={opcoes} onChange={setOpcoes} placeholder="Digite e tecle Enter…" />
        </div>
      )}
      <label className="block">
        <span className="text-[11px] font-medium text-gray-500">Entra depois de</span>
        <select value={depoisDe} onChange={(e) => setDepoisDe(e.target.value)} className={caixa}>
          <option value="">No fim</option>
          {posicoes.map((x) => <option key={x.k} value={x.k}>{rotuloDaChave(x.k, campos)}</option>)}
        </select>
      </label>
      <div className="flex items-center justify-between gap-2 pt-1">
        <span className="text-[11px] text-amber-700">{erro}</span>
        <div className="flex gap-2">
          <button type="button" onClick={fechar} className="rounded-md border border-gray-200 px-2.5 py-1 text-xs text-gray-600 hover:bg-gray-50">
            Cancelar
          </button>
          <button
            type="button"
            disabled={!!erro || salvando}
            onClick={criar}
            className="inline-flex items-center gap-1 rounded-md bg-marca-primary px-2.5 py-1 text-xs font-semibold text-white hover:bg-marca-accent disabled:opacity-50"
          >
            {salvando && <Loader2 className="size-3 animate-spin" />} Criar
          </button>
        </div>
      </div>
    </div>
  );
}
