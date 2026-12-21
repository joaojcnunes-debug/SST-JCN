"use client";

// Comercial › Orçamentos › Equipamentos (0.3.414, banco v423 — Etapa 4a do orçamento). Os equipamentos de medição e o custo de
// 1 dia de uso, que a ficha de composição do serviço (Catálogo de preços) soma no custo:
//   próprio:  (valor de compra ÷ vida útil + calibração por ano + manutenção por ano) ÷ dias de uso por ano
//   alugado:  a diária de locação
// Só o gestor de preços vê esta tela (a RLS também só deixa ele ler e gravar).

import { useState } from "react";
import { Gauge, Loader2, Lock, Pencil, Plus, Save, Trash2, X } from "lucide-react";
import { usePode } from "@/lib/hooks/usePrecificacao";
import { TIPOS_EQUIPAMENTO, useEquipamentosComercial, useExcluirEquipamentoComercial, useSalvarEquipamentoComercial, type EquipamentoParaGravar } from "@/lib/hooks/useEquipamentosComercial";
import { ROTULO_FORMA_EQUIPAMENTO, custoDiaEquipamento, type Equipamento, type FormaEquipamento } from "@/lib/precificacao/calcular";
import { fmtBRL } from "@/lib/orcamentos/modelo";
import { confirmar, ConfirmHost } from "@/components/ui/confirm";
import LoadingSkeleton from "@/components/ui/LoadingSkeleton";
import { cn } from "@/lib/utils";
import SoLeitura from "./SoLeitura";
import { inp, rot } from "./estilos";

const caixa = "space-y-3 rounded-xl border border-gray-200 bg-white p-4 shadow-sm";
const btn = "inline-flex items-center gap-1.5 rounded-md border border-gray-300 bg-white px-2.5 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50";

const novo = (): EquipamentoParaGravar => ({
  id_equipamento: null, nome: "", tipo: "", forma: "proprio", valor_compra: 0, vida_util_anos: 5, calibracao_ano: 0, manutencao_ano: 0,
  dias_uso_ano: 100, diaria_locacao: 0, observacao: "", ativo: true,
});

export default function CadastroEquipamentos() {
  return <SoLeitura chave="cadastros"><CadastroEquipamentosConteudo /></SoLeitura>;
}

function CadastroEquipamentosConteudo() {
  const { data: gestor, isLoading: carregandoGestor } = usePode("ver_custos");
  const { data: equipamentos = [], isLoading } = useEquipamentosComercial(!!gestor);
  const [edit, setEdit] = useState<EquipamentoParaGravar | null>(null);
  const salvar = useSalvarEquipamentoComercial();
  const excluir = useExcluirEquipamentoComercial();

  if (carregandoGestor || (gestor && isLoading)) return <LoadingSkeleton />;
  if (!gestor) {
    return (
      <p className="flex items-center gap-2 rounded-xl border border-gray-200 bg-white p-6 text-sm text-gray-600">
        <Lock className="size-4 text-gray-400" /> Só quem tem “Ver custo e margem” (ou um cadastro de custo) vê os equipamentos e os custos deles.
      </p>
    );
  }

  const gravar = () => {
    if (!edit || !edit.nome.trim()) return;
    salvar.mutate(edit, { onSuccess: () => setEdit(null) });
  };
  const tirar = async (e: Equipamento) => {
    const ok = await confirmar({
      title: `Excluir "${e.nome}"?`,
      description: "Só dá para excluir um equipamento que não está na composição de nenhum serviço. Para só parar de usar, desmarque \"Ativo\".",
      confirmLabel: "Excluir",
    });
    if (ok) excluir.mutate(e.id_equipamento);
  };
  const num = (k: "valor_compra" | "vida_util_anos" | "calibracao_ano" | "manutencao_ano" | "dias_uso_ano" | "diaria_locacao", r: string, dica: string, step = 0.01) =>
    edit && (
      <label className="block">
        <span className={rot}>{r}</span>
        <input type="number" min={0} step={step} value={edit[k]} onChange={(e) => setEdit({ ...edit, [k]: Number(e.target.value) })} className={cn(inp, "mt-1")} aria-label={r} />
        <span className="mt-0.5 block text-[11px] text-gray-500">{dica}</span>
      </label>
    );

  return (
    <section className={caixa}>
      <ConfirmHost />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-1.5 text-sm font-semibold text-gray-900"><Gauge className="size-4 text-gray-500" /> Equipamentos de medição</h2>
          <p className="max-w-3xl text-xs text-gray-500">
            Próprio: o custo de 1 dia = (valor de compra ÷ vida útil + calibração por ano + manutenção por ano) ÷ dias de uso por ano.
            Alugado: a diária da locação. Na ficha de composição de cada serviço (Catálogo de preços) você diz quantos dias de cada equipamento ele usa.
          </p>
        </div>
        {!edit && (
          <button type="button" className={btn} onClick={() => setEdit(novo())}>
            <Plus className="size-3.5" /> Equipamento
          </button>
        )}
      </div>

      {edit && (
        <div className="space-y-3 rounded-lg border border-marca-primary/30 bg-marca-light/40 p-3">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="block lg:col-span-2">
              <span className={rot}>Nome</span>
              <input value={edit.nome} onChange={(e) => setEdit({ ...edit, nome: e.target.value })} placeholder="Ex.: Dosímetro Quest Edge 5 (nº 12)" className={cn(inp, "mt-1")} autoFocus />
            </label>
            <label className="block">
              <span className={rot}>Tipo</span>
              <input value={edit.tipo ?? ""} list="tipos-equipamento" onChange={(e) => setEdit({ ...edit, tipo: e.target.value })} placeholder="Escolha ou digite" className={cn(inp, "mt-1")} />
              <datalist id="tipos-equipamento">{TIPOS_EQUIPAMENTO.map((t) => <option key={t} value={t} />)}</datalist>
            </label>
            <label className="block">
              <span className={rot}>Forma</span>
              <select value={edit.forma} onChange={(e) => setEdit({ ...edit, forma: e.target.value as FormaEquipamento })} className={cn(inp, "mt-1")}>
                <option value="proprio">{ROTULO_FORMA_EQUIPAMENTO.proprio}</option>
                <option value="alugado">{ROTULO_FORMA_EQUIPAMENTO.alugado}</option>
              </select>
            </label>
            {edit.forma === "proprio" ? (
              <>
                {num("valor_compra", "Valor de compra (R$)", "Quanto o equipamento custou (ou custaria hoje).")}
                {num("vida_util_anos", "Vida útil (anos)", "Em quantos anos ele se paga.", 0.5)}
                {num("calibracao_ano", "Calibração por ano (R$)", "Soma das calibrações no ano (RBC).")}
                {num("manutencao_ano", "Manutenção por ano (R$)", "Baterias, peças, conserto, seguro.")}
                {num("dias_uso_ano", "Dias de uso por ano", "Quantos dias por ano ele vai a campo.", 1)}
              </>
            ) : (
              num("diaria_locacao", "Diária da locação (R$)", "Quanto a locadora cobra por dia (com o frete, se houver).")
            )}
            <label className="flex items-end gap-2 pb-2 text-sm">
              <input type="checkbox" checked={edit.ativo} onChange={(e) => setEdit({ ...edit, ativo: e.target.checked })} /> Ativo
            </label>
            <label className="block sm:col-span-2 lg:col-span-4">
              <span className={rot}>Observação</span>
              <input value={edit.observacao ?? ""} onChange={(e) => setEdit({ ...edit, observacao: e.target.value })} placeholder="Ex.: nº de série, laboratório que calibra, locadora" className={cn(inp, "mt-1")} />
            </label>
          </div>
          <p className="rounded-md bg-white/70 px-2 py-1.5 text-sm text-gray-700">
            Custo de 1 dia de uso: <b className="tabular-nums">{fmtBRL(custoDiaEquipamento(edit))}</b>
            {edit.forma === "proprio" && edit.dias_uso_ano <= 0 && <span className="ml-2 text-xs text-amber-700">Preencha os dias de uso por ano.</span>}
          </p>
          <div className="flex gap-2">
            <button type="button" disabled={!edit.nome.trim() || salvar.isPending} onClick={gravar}
              className="inline-flex items-center gap-1.5 rounded-md bg-marca-primary px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50">
              {salvar.isPending ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />} Salvar
            </button>
            <button type="button" className={btn} onClick={() => setEdit(null)}><X className="size-3.5" /> Cancelar</button>
          </div>
        </div>
      )}

      {equipamentos.length === 0 ? (
        <p className="rounded-lg border border-dashed border-gray-300 p-5 text-center text-sm text-gray-500">
          Nenhum equipamento. Cadastre os equipamentos de medição para o custo deles entrar no preço das avaliações.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[44rem] text-sm">
            <thead className="text-left text-xs font-semibold text-gray-500">
              <tr>
                <th className="pb-1 pr-2">Nome</th><th className="pb-1 pr-2">Tipo</th><th className="pb-1 pr-2">Forma</th>
                <th className="pb-1 pr-2 text-right">Custo de 1 dia</th><th className="pb-1 pr-2">Situação</th><th className="w-16" />
              </tr>
            </thead>
            <tbody>
              {equipamentos.map((e) => {
                const cd = custoDiaEquipamento(e);
                return (
                  <tr key={e.id_equipamento} className="border-t border-gray-100">
                    <td className="py-1.5 pr-2 font-medium text-gray-900">{e.nome}{e.observacao && <span className="block text-[11px] font-normal text-gray-500">{e.observacao}</span>}</td>
                    <td className="py-1.5 pr-2 text-gray-600">{e.tipo || "—"}</td>
                    <td className="py-1.5 pr-2 text-gray-600">{ROTULO_FORMA_EQUIPAMENTO[e.forma]}</td>
                    <td className="py-1.5 pr-2 text-right tabular-nums">{cd > 0 ? fmtBRL(cd) : <span className="text-amber-700">sem custo</span>}</td>
                    <td className="py-1.5 pr-2">{e.ativo ? <span className="text-emerald-700">Ativo</span> : <span className="text-gray-400">Inativo</span>}</td>
                    <td className="py-1.5 text-right whitespace-nowrap">
                      <button type="button" aria-label={`Editar ${e.nome}`} onClick={() => setEdit({ ...e })} className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700"><Pencil className="size-4" /></button>
                      <button type="button" aria-label={`Excluir ${e.nome}`} onClick={() => tirar(e)} className="rounded p-1 text-gray-400 hover:bg-red-50 hover:text-red-700"><Trash2 className="size-4" /></button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
