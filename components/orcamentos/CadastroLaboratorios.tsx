"use client";

// Comercial › Orçamentos › Laboratórios (0.3.416, banco v424 — Etapa 4b do orçamento). Os laboratórios e as análises de cada um.
// Custo de 1 amostra = custo da análise + custo do meio de coleta (tubo, filtro, cassete…) + 1 dia do equipamento de coleta.
// No orçamento, o item de um serviço marcado "Usa análises de laboratório" recebe os agentes a avaliar e o nº de amostras.
// Só o gestor de preços vê esta tela (a RLS também só deixa ele ler e gravar).

import { useState } from "react";
import { FlaskConical, Loader2, Lock, Pencil, Plus, Save, Trash2, X } from "lucide-react";
import { usePode } from "@/lib/hooks/usePrecificacao";
import { useEquipamentosComercial } from "@/lib/hooks/useEquipamentosComercial";
import {
  useAnalisesLab, useExcluirAnalise, useExcluirLaboratorio, useLaboratorios, useSalvarAnalise, useSalvarLaboratorio,
  type AnaliseLab, type AnaliseParaGravar, type Laboratorio, type LaboratorioParaGravar,
} from "@/lib/hooks/useLaboratorios";
import { custoDiaEquipamento } from "@/lib/precificacao/calcular";
import { fmtBRL } from "@/lib/orcamentos/modelo";
import { confirmar, ConfirmHost } from "@/components/ui/confirm";
import LoadingSkeleton from "@/components/ui/LoadingSkeleton";
import { cn } from "@/lib/utils";
import SoLeitura from "./SoLeitura";
import { inp, rot } from "./estilos";

const caixa = "space-y-3 rounded-xl border border-gray-200 bg-white p-4 shadow-sm";
const btn = "inline-flex items-center gap-1.5 rounded-md border border-gray-300 bg-white px-2.5 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50";
const btnSalvar = "inline-flex items-center gap-1.5 rounded-md bg-marca-primary px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50";

const novoLab = (): LaboratorioParaGravar => ({ id_laboratorio: null, nome: "", cidade: "", uf: "", contato: "", observacao: "", ativo: true });
const novaAnalise = (idLab: string): AnaliseParaGravar => ({
  id_analise: null, id_laboratorio: idLab, agente: "", metodo: "", meio_coleta: "", custo_analise: 0, custo_meio: 0,
  prazo_dias: null, id_equipamento: null, ativo: true,
});

export default function CadastroLaboratorios() {
  return <SoLeitura chave="cadastros"><CadastroLaboratoriosConteudo /></SoLeitura>;
}

function CadastroLaboratoriosConteudo() {
  const { data: gestor, isLoading: carregandoGestor } = usePode("ver_custos");
  const { data: labs = [], isLoading } = useLaboratorios(!!gestor);
  const { data: analises = [] } = useAnalisesLab(!!gestor);
  const { data: equipamentos = [] } = useEquipamentosComercial(!!gestor);
  const [editLab, setEditLab] = useState<LaboratorioParaGravar | null>(null);
  const [editAn, setEditAn] = useState<AnaliseParaGravar | null>(null);
  const salvarLab = useSalvarLaboratorio();
  const excluirLab = useExcluirLaboratorio();
  const salvarAn = useSalvarAnalise();
  const excluirAn = useExcluirAnalise();

  if (carregandoGestor || (gestor && isLoading)) return <LoadingSkeleton />;
  if (!gestor) {
    return (
      <p className="flex items-center gap-2 rounded-xl border border-gray-200 bg-white p-6 text-sm text-gray-600">
        <Lock className="size-4 text-gray-400" /> Só quem tem “Ver custo e margem” (ou um cadastro de custo) vê os laboratórios e os custos das análises.
      </p>
    );
  }

  const custoDiaDe = (id: string | null) => {
    const e = id ? equipamentos.find((x) => x.id_equipamento === id) : null;
    return e ? custoDiaEquipamento(e) : 0;
  };
  const custoAmostra = (a: Pick<AnaliseLab, "custo_analise" | "custo_meio" | "id_equipamento">) =>
    Math.round((Number(a.custo_analise || 0) + Number(a.custo_meio || 0) + custoDiaDe(a.id_equipamento)) * 100) / 100;

  const gravarLab = () => {
    if (!editLab || !editLab.nome.trim()) return;
    salvarLab.mutate(editLab, { onSuccess: () => setEditLab(null) });
  };
  const gravarAn = () => {
    if (!editAn || !editAn.agente.trim()) return;
    salvarAn.mutate(editAn, { onSuccess: () => setEditAn(null) });
  };
  const tirarLab = async (l: Laboratorio) => {
    const n = analises.filter((a) => a.id_laboratorio === l.id_laboratorio).length;
    const ok = await confirmar({
      title: `Excluir "${l.nome}"?`,
      description: n
        ? `As ${n} análise(s) dele também saem. Orçamentos que já usam essas análises vão pedir para trocar. Para só parar de usar, desmarque "Ativo".`
        : "Para só parar de usar, desmarque \"Ativo\".",
      confirmLabel: "Excluir",
    });
    if (ok) excluirLab.mutate(l.id_laboratorio);
  };
  const tirarAn = async (a: AnaliseLab) => {
    const ok = await confirmar({
      title: `Excluir a análise "${a.agente}"?`,
      description: "Orçamentos que já usam esta análise vão pedir para trocar. Para só parar de oferecer, desmarque \"Ativa\".",
      confirmLabel: "Excluir",
    });
    if (ok) excluirAn.mutate(a.id_analise);
  };
  const numAn = (k: "custo_analise" | "custo_meio", r: string, dica: string) =>
    editAn && (
      <label className="block">
        <span className={rot}>{r}</span>
        <input type="number" min={0} step={0.01} value={editAn[k]} onChange={(e) => setEditAn({ ...editAn, [k]: Number(e.target.value) })} className={cn(inp, "mt-1")} aria-label={r} />
        <span className="mt-0.5 block text-[11px] text-gray-500">{dica}</span>
      </label>
    );

  const formAnalise = editAn && (
    <div className="space-y-3 rounded-lg border border-marca-primary/30 bg-marca-light/40 p-3">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="block">
          <span className={rot}>Agente</span>
          <input value={editAn.agente} onChange={(e) => setEditAn({ ...editAn, agente: e.target.value })} placeholder="Ex.: Sílica cristalina" className={cn(inp, "mt-1")} autoFocus />
        </label>
        <label className="block">
          <span className={rot}>Método</span>
          <input value={editAn.metodo ?? ""} onChange={(e) => setEditAn({ ...editAn, metodo: e.target.value })} placeholder="Ex.: NIOSH 7500" className={cn(inp, "mt-1")} />
        </label>
        <label className="block">
          <span className={rot}>Meio de coleta</span>
          <input value={editAn.meio_coleta ?? ""} onChange={(e) => setEditAn({ ...editAn, meio_coleta: e.target.value })} placeholder="Ex.: filtro PVC 37 mm + ciclone" className={cn(inp, "mt-1")} />
        </label>
        <label className="block">
          <span className={rot}>Prazo do resultado (dias)</span>
          <input type="number" min={0} step={1} value={editAn.prazo_dias ?? ""}
            onChange={(e) => setEditAn({ ...editAn, prazo_dias: e.target.value === "" ? null : Number(e.target.value) })} className={cn(inp, "mt-1")} aria-label="Prazo do resultado (dias)" />
        </label>
        {numAn("custo_analise", "Custo da análise (R$)", "Quanto o laboratório cobra por amostra.")}
        {numAn("custo_meio", "Custo do meio de coleta (R$)", "Tubo, filtro, cassete, frete da amostra.")}
        <label className="block">
          <span className={rot}>Equipamento de coleta</span>
          <select value={editAn.id_equipamento ?? ""} onChange={(e) => setEditAn({ ...editAn, id_equipamento: e.target.value || null })} className={cn(inp, "mt-1")}>
            <option value="">Nenhum</option>
            {equipamentos.filter((e) => e.ativo || e.id_equipamento === editAn.id_equipamento).map((e) => (
              <option key={e.id_equipamento} value={e.id_equipamento}>{e.nome} ({fmtBRL(custoDiaEquipamento(e))}/dia)</option>
            ))}
          </select>
          <span className="mt-0.5 block text-[11px] text-gray-500">Cada amostra usa 1 dia dele (ex.: a bomba de amostragem).</span>
        </label>
        <label className="flex items-end gap-2 pb-2 text-sm">
          <input type="checkbox" checked={editAn.ativo} onChange={(e) => setEditAn({ ...editAn, ativo: e.target.checked })} /> Ativa
        </label>
      </div>
      <p className="rounded-md bg-white/70 px-2 py-1.5 text-sm text-gray-700">
        Custo de 1 amostra: <b className="tabular-nums">{fmtBRL(custoAmostra(editAn))}</b>
        <span className="ml-2 text-xs text-gray-500">análise + meio de coleta + 1 dia do equipamento</span>
      </p>
      <div className="flex gap-2">
        <button type="button" disabled={!editAn.agente.trim() || salvarAn.isPending} onClick={gravarAn} className={btnSalvar}>
          {salvarAn.isPending ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />} Salvar análise
        </button>
        <button type="button" className={btn} onClick={() => setEditAn(null)}><X className="size-3.5" /> Cancelar</button>
      </div>
    </div>
  );

  return (
    <section className={caixa}>
      <ConfirmHost />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-1.5 text-sm font-semibold text-gray-900"><FlaskConical className="size-4 text-gray-500" /> Laboratórios e análises</h2>
          <p className="max-w-3xl text-xs text-gray-500">
            Custo de 1 amostra = custo da análise + custo do meio de coleta + 1 dia do equipamento de coleta. No Catálogo de preços,
            marque &quot;Usa análises de laboratório&quot; no serviço; no orçamento, o item dele recebe os agentes a avaliar e o nº de amostras.
          </p>
        </div>
        {!editLab && (
          <button type="button" className={btn} onClick={() => setEditLab(novoLab())}>
            <Plus className="size-3.5" /> Laboratório
          </button>
        )}
      </div>

      {editLab && (
        <div className="space-y-3 rounded-lg border border-marca-primary/30 bg-marca-light/40 p-3">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="block lg:col-span-2">
              <span className={rot}>Nome</span>
              <input value={editLab.nome} onChange={(e) => setEditLab({ ...editLab, nome: e.target.value })} placeholder="Ex.: Laboratório Analítico X" className={cn(inp, "mt-1")} autoFocus />
            </label>
            <label className="block">
              <span className={rot}>Cidade</span>
              <input value={editLab.cidade ?? ""} onChange={(e) => setEditLab({ ...editLab, cidade: e.target.value })} className={cn(inp, "mt-1")} />
            </label>
            <label className="block">
              <span className={rot}>UF</span>
              <input value={editLab.uf ?? ""} maxLength={2} onChange={(e) => setEditLab({ ...editLab, uf: e.target.value.toUpperCase() })} placeholder="RJ" className={cn(inp, "mt-1")} />
            </label>
            <label className="block lg:col-span-2">
              <span className={rot}>Contato</span>
              <input value={editLab.contato ?? ""} onChange={(e) => setEditLab({ ...editLab, contato: e.target.value })} placeholder="Telefone, e-mail ou pessoa" className={cn(inp, "mt-1")} />
            </label>
            <label className="block">
              <span className={rot}>Observação</span>
              <input value={editLab.observacao ?? ""} onChange={(e) => setEditLab({ ...editLab, observacao: e.target.value })} placeholder="Ex.: acreditado ISO 17025" className={cn(inp, "mt-1")} />
            </label>
            <label className="flex items-end gap-2 pb-2 text-sm">
              <input type="checkbox" checked={editLab.ativo} onChange={(e) => setEditLab({ ...editLab, ativo: e.target.checked })} /> Ativo
            </label>
          </div>
          <div className="flex gap-2">
            <button type="button" disabled={!editLab.nome.trim() || salvarLab.isPending} onClick={gravarLab} className={btnSalvar}>
              {salvarLab.isPending ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />} Salvar
            </button>
            <button type="button" className={btn} onClick={() => setEditLab(null)}><X className="size-3.5" /> Cancelar</button>
          </div>
        </div>
      )}

      {labs.length === 0 ? (
        <p className="rounded-lg border border-dashed border-gray-300 p-5 text-center text-sm text-gray-500">
          Nenhum laboratório. Cadastre os laboratórios e as análises para o custo delas entrar no preço das avaliações químicas.
        </p>
      ) : (
        <div className="space-y-3">
          {labs.map((l) => {
            const doLab = analises.filter((a) => a.id_laboratorio === l.id_laboratorio);
            const editandoAqui = editAn && editAn.id_laboratorio === l.id_laboratorio;
            return (
              <div key={l.id_laboratorio} className="rounded-lg border border-gray-200 p-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-medium text-gray-900">
                      {l.nome}
                      {!l.ativo && <span className="ml-2 text-xs font-normal text-gray-400">Inativo</span>}
                    </p>
                    <p className="text-[11px] text-gray-500">
                      {[l.cidade && `${l.cidade}${l.uf ? `/${l.uf}` : ""}`, l.contato, l.observacao].filter(Boolean).join(" · ") || "—"}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 whitespace-nowrap">
                    {!editAn && (
                      <button type="button" className={btn} onClick={() => setEditAn(novaAnalise(l.id_laboratorio))}><Plus className="size-3.5" /> Análise</button>
                    )}
                    <button type="button" aria-label={`Editar ${l.nome}`} onClick={() => setEditLab({ ...l })} className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700"><Pencil className="size-4" /></button>
                    <button type="button" aria-label={`Excluir ${l.nome}`} onClick={() => tirarLab(l)} className="rounded p-1 text-gray-400 hover:bg-red-50 hover:text-red-700"><Trash2 className="size-4" /></button>
                  </div>
                </div>
                {editandoAqui && <div className="mt-2">{formAnalise}</div>}
                {doLab.length === 0 ? (
                  <p className="mt-2 text-xs text-gray-500">Nenhuma análise cadastrada neste laboratório.</p>
                ) : (
                  <div className="mt-2 overflow-x-auto">
                    <table className="w-full min-w-[52rem] text-sm">
                      <thead className="text-left text-xs font-semibold text-gray-500">
                        <tr>
                          <th className="pb-1 pr-2">Agente / método</th><th className="pb-1 pr-2">Meio de coleta</th><th className="pb-1 pr-2">Equipamento</th>
                          <th className="pb-1 pr-2 text-right">Análise</th><th className="pb-1 pr-2 text-right">Meio</th>
                          <th className="pb-1 pr-2 text-right">1 amostra</th><th className="pb-1 pr-2">Prazo</th><th className="pb-1 pr-2">Situação</th><th className="w-16" />
                        </tr>
                      </thead>
                      <tbody>
                        {doLab.map((a) => {
                          const eq = a.id_equipamento ? equipamentos.find((e) => e.id_equipamento === a.id_equipamento) : null;
                          return (
                            <tr key={a.id_analise} className="border-t border-gray-100">
                              <td className="py-1.5 pr-2 font-medium text-gray-900">{a.agente}{a.metodo && <span className="block text-[11px] font-normal text-gray-500">{a.metodo}</span>}</td>
                              <td className="py-1.5 pr-2 text-gray-600">{a.meio_coleta || "—"}</td>
                              <td className="py-1.5 pr-2 text-gray-600">
                                {eq ? eq.nome : "—"}
                                {eq && custoDiaEquipamento(eq) <= 0 && <span className="block text-[11px] text-amber-700">equipamento sem custo</span>}
                              </td>
                              <td className="py-1.5 pr-2 text-right tabular-nums">{fmtBRL(a.custo_analise)}</td>
                              <td className="py-1.5 pr-2 text-right tabular-nums">{fmtBRL(a.custo_meio)}</td>
                              <td className="py-1.5 pr-2 text-right font-medium tabular-nums">{fmtBRL(custoAmostra(a))}</td>
                              <td className="py-1.5 pr-2 text-gray-600">{a.prazo_dias != null ? `${a.prazo_dias} dia(s)` : "—"}</td>
                              <td className="py-1.5 pr-2">{a.ativo ? <span className="text-emerald-700">Ativa</span> : <span className="text-gray-400">Inativa</span>}</td>
                              <td className="py-1.5 text-right whitespace-nowrap">
                                <button type="button" aria-label={`Editar ${a.agente}`} onClick={() => setEditAn({ ...a })} className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700"><Pencil className="size-4" /></button>
                                <button type="button" aria-label={`Excluir ${a.agente}`} onClick={() => tirarAn(a)} className="rounded p-1 text-gray-400 hover:bg-red-50 hover:text-red-700"><Trash2 className="size-4" /></button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
