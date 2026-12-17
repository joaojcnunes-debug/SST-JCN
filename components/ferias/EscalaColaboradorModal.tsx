"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, Clock, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import Modal from "@/components/ui/Modal";
import { useExcluirEscala, useRhColaboradores, useRhEscalas, useSalvarEscala, useSalvarGestor, type EscalaInput } from "@/lib/hooks/useFerias";
import { cargaDiaria, escalaVigente, horaBr, horarioBr, minutos, type Escala } from "@/lib/ferias/escala";
import { hojeIso } from "@/lib/ferias/regras";
import { dataBr } from "@/lib/ferias/tipos";
import type { ColaboradorChabra } from "@/lib/supabase/types";

/**
 * Escala de um colaborador (0.3.399, v412): gestor, a escala que vale hoje, as futuras e as antigas (histórico).
 * Mudar a escala = nova escala "a partir de" uma data; corrigir = editar a mesma. RH e responsável do setor alteram.
 */
export default function EscalaColaboradorModal({ colab, onClose }: { colab: ColaboradorChabra; onClose: () => void }) {
  const { data: escalas = [], isLoading } = useRhEscalas();
  const { data: colabs = [] } = useRhColaboradores();
  const salvarGestor = useSalvarGestor();
  const excluir = useExcluirEscala();
  const hoje = hojeIso();
  const [form, setForm] = useState<EscalaInput | null>(null);

  const minhas = useMemo(
    () => escalas.filter((e) => e.id_colaborador === colab.id_colaborador).sort((a, b) => b.vale_desde.localeCompare(a.vale_desde)),
    [escalas, colab.id_colaborador],
  );
  const vigente = escalaVigente(minhas, hoje);
  // `colab` é a foto de quando a janela abriu: se a lista já tem a pessoa, vale a lista (inclusive "sem gestor").
  const gestorAtual = (colabs.find((c) => c.id_colaborador === colab.id_colaborador) ?? colab).id_gestor ?? "";
  const opcoesGestor = colabs
    .filter((c) => c.ativo && c.id_colaborador !== colab.id_colaborador && c.id_unidade === colab.id_unidade)
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  // Horários já usados (atalhos no formulário).
  const horarios = useMemo(
    () => [...new Map(escalas.map((e) => [`${e.entrada}-${e.saida}`, { entrada: e.entrada, saida: e.saida }])).values()]
      .sort((a, b) => a.entrada.localeCompare(b.entrada)),
    [escalas],
  );

  function nova() {
    const base = vigente;
    setForm({
      id_colaborador: colab.id_colaborador, vale_desde: hoje,
      entrada: base?.entrada ?? "08:00", saida: base?.saida ?? "17:24", almoco: base?.almoco ?? "12:00",
      almoco_livre: base?.almoco_livre ?? false, combinado: false, observacao: null,
    });
  }

  function editar(e: Escala) {
    setForm({
      id_escala: e.id_escala, id_colaborador: e.id_colaborador, vale_desde: e.vale_desde, entrada: e.entrada, saida: e.saida,
      almoco: e.almoco, almoco_livre: e.almoco_livre, combinado: e.combinado, observacao: e.observacao,
    });
  }

  const rotulo = (e: Escala) => (e.id_escala === vigente?.id_escala ? (e.vale_desde > hoje ? "a partir de" : "vale hoje") : e.vale_desde > hoje ? "futura" : "anterior");

  return (
    <Modal open onClose={onClose} title={`Escala — ${colab.nome}`} size="lg">
      <div className="space-y-4">
        <label className="block text-xs text-gray-600">
          Gestor
          <select
            value={gestorAtual}
            disabled={salvarGestor.isPending}
            onChange={(e) => salvarGestor.mutate({ id_colaborador: colab.id_colaborador, id_gestor: e.target.value || null })}
            className="mt-0.5 block w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm"
          >
            <option value="">Sem gestor</option>
            {gestorAtual && !opcoesGestor.some((c) => c.id_colaborador === gestorAtual) && (
              <option value={gestorAtual}>{colabs.find((c) => c.id_colaborador === gestorAtual)?.nome ?? "Gestor fora da lista"}</option>
            )}
            {opcoesGestor.map((c) => <option key={c.id_colaborador} value={c.id_colaborador}>{c.nome}</option>)}
          </select>
        </label>

        {isLoading ? (
          <div className="flex items-center justify-center gap-2 py-8 text-sm text-gray-500"><Loader2 className="size-4 animate-spin" /> Carregando…</div>
        ) : (
          <div className="space-y-2">
            {minhas.length === 0 && <p className="text-sm text-gray-500">Nenhuma escala cadastrada.</p>}
            {minhas.map((e) => (
              <div key={e.id_escala} className={`flex flex-wrap items-center gap-2 rounded-lg border px-3 py-2 text-sm ${e.id_escala === vigente?.id_escala ? "border-marca-primary/40 bg-marca-light/40" : "border-gray-200"}`}>
                <Clock className="size-4 text-marca-primary" />
                <span className="font-medium text-gray-800">{horarioBr(e.entrada, e.saida)}</span>
                <span className="text-xs text-gray-500">({cargaDiaria(e.entrada, e.saida)} por dia, segunda a sexta)</span>
                <span className="text-gray-700">· almoço {e.almoco_livre ? "sem horário fixo" : horaBr(e.almoco)}</span>
                {e.combinado && <span className="inline-flex items-center gap-1 text-xs text-emerald-700"><CheckCircle2 className="size-3" /> combinado</span>}
                <span className="ml-auto text-xs text-gray-500">{rotulo(e)} {dataBr(e.vale_desde)}</span>
                <button type="button" onClick={() => editar(e)} aria-label="Corrigir esta escala" title="Corrigir" className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700"><Pencil className="size-3.5" /></button>
                <button type="button" disabled={excluir.isPending} aria-label="Apagar esta escala" title="Apagar"
                  onClick={() => { if (window.confirm("Apagar esta escala?")) excluir.mutate(e.id_escala); }}
                  className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-red-600"><Trash2 className="size-3.5" /></button>
                {e.observacao && <p className="w-full pl-6 text-xs text-gray-500">{e.observacao}</p>}
              </div>
            ))}
          </div>
        )}

        {!form ? (
          <button type="button" onClick={nova} className="inline-flex items-center gap-1 rounded-md border border-marca-primary px-3 py-1.5 text-sm font-medium text-marca-primary hover:bg-marca-light">
            <Plus className="size-4" /> {minhas.length ? "Mudar a escala a partir de uma data" : "Cadastrar escala"}
          </button>
        ) : (
          <EscalaForm form={form} setForm={setForm} horarios={horarios} />
        )}
      </div>
    </Modal>
  );
}

function EscalaForm({ form, setForm, horarios }: { form: EscalaInput; setForm: (f: EscalaInput | null) => void; horarios: { entrada: string; saida: string }[] }) {
  const salvar = useSalvarEscala();
  const erro =
    !form.vale_desde ? "Informe a partir de quando vale."
      : minutos(form.saida) <= minutos(form.entrada) ? "A saída precisa ser depois da entrada."
        : !form.almoco_livre && !form.almoco ? "Informe o almoço ou marque sem horário fixo."
          : !form.almoco_livre && form.almoco && (minutos(form.almoco) <= minutos(form.entrada) || minutos(form.almoco) >= minutos(form.saida))
            ? "O almoço precisa estar dentro do horário de trabalho." : null;
  const campo = "mt-0.5 block rounded-md border border-gray-300 px-2 py-1 text-sm";

  async function enviar() {
    if (erro) return;
    await salvar.mutateAsync({ ...form, observacao: form.observacao?.trim() || null });
    setForm(null);
  }

  return (
    <div className="space-y-3 rounded-lg bg-gray-50 p-3">
      <p className="text-sm font-medium text-gray-800">{form.id_escala ? "Corrigir escala" : "Nova escala"}</p>
      {horarios.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-gray-500">Horários usados:</span>
          {horarios.map((h) => (
            <button key={`${h.entrada}-${h.saida}`} type="button" onClick={() => setForm({ ...form, entrada: h.entrada, saida: h.saida })}
              className={`rounded-full border px-2 py-0.5 text-xs ${form.entrada === h.entrada && form.saida === h.saida ? "border-marca-primary bg-marca-light text-marca-primary" : "border-gray-300 bg-white text-gray-700 hover:bg-gray-100"}`}>
              {horarioBr(h.entrada, h.saida)}
            </button>
          ))}
        </div>
      )}
      <div className="flex flex-wrap items-end gap-3">
        <label className="text-xs text-gray-600">Vale a partir de<input type="date" value={form.vale_desde} onChange={(e) => setForm({ ...form, vale_desde: e.target.value })} className={campo} /></label>
        <label className="text-xs text-gray-600">Entrada<input type="time" value={form.entrada} onChange={(e) => setForm({ ...form, entrada: e.target.value })} className={campo} /></label>
        <label className="text-xs text-gray-600">Saída<input type="time" value={form.saida} onChange={(e) => setForm({ ...form, saida: e.target.value })} className={campo} /></label>
        <label className="text-xs text-gray-600">Almoço<input type="time" value={form.almoco ?? ""} disabled={form.almoco_livre} onChange={(e) => setForm({ ...form, almoco: e.target.value || null })} className={`${campo} disabled:bg-gray-100`} /></label>
        <label className="flex items-center gap-1.5 pb-1.5 text-sm text-gray-700">
          <input type="checkbox" checked={form.almoco_livre} onChange={(e) => setForm({ ...form, almoco_livre: e.target.checked })} className="size-4 rounded border-gray-300" />
          Almoço sem horário fixo
        </label>
      </div>
      <p className="text-xs text-gray-500">
        Segunda a sexta. {minutos(form.saida) > minutos(form.entrada) && <>Carga: {cargaDiaria(form.entrada, form.saida)} por dia (com 1 hora de almoço).</>}
      </p>
      <label className="flex items-center gap-1.5 text-sm text-gray-700">
        <input type="checkbox" checked={form.combinado} onChange={(e) => setForm({ ...form, combinado: e.target.checked })} className="size-4 rounded border-gray-300" />
        Combinado com o colaborador
      </label>
      <input value={form.observacao ?? ""} onChange={(e) => setForm({ ...form, observacao: e.target.value })} placeholder="Observação (opcional)" className="w-full rounded-md border border-gray-300 px-2 py-1 text-sm" />
      {erro && <p className="text-xs text-red-700">{erro}</p>}
      <div className="flex gap-2">
        <button type="button" disabled={!!erro || salvar.isPending} onClick={enviar} className="inline-flex items-center gap-1 rounded-md bg-marca-primary px-3 py-1 text-sm font-medium text-white disabled:opacity-50">
          {salvar.isPending && <Loader2 className="size-3 animate-spin" />} Salvar escala
        </button>
        <button type="button" onClick={() => setForm(null)} className="rounded-md border border-gray-300 px-3 py-1 text-sm">Cancelar</button>
      </div>
    </div>
  );
}
