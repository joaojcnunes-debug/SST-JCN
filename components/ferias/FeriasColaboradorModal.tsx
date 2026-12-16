"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, CalendarDays, Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import Modal from "@/components/ui/Modal";
import { useExcluirPeriodo, useFeriasConfig, useRhParcelas, useRhPeriodos, useSalvarParcelas, useSalvarPeriodo } from "@/lib/hooks/useFerias";
import {
  COR_SITUACAO, ROTULO_SITUACAO, diaDaSemana, fimParcela, hojeIso, resumirPeriodo, retornoParcela, validarParcelas,
  type ResumoPeriodo,
} from "@/lib/ferias/regras";
import { dataBr } from "@/lib/ferias/tipos";
import type { ColaboradorChabra } from "@/lib/supabase/types";

/**
 * Férias de um colaborador (0.3.398, v411): os períodos aquisitivos (mais novo em cima), os prazos de cada um e as
 * parcelas. RH e responsável do setor lançam as férias; só o RH corrige ou apaga um período.
 */
export default function FeriasColaboradorModal({ colab, souRh, onClose }: { colab: ColaboradorChabra; souRh: boolean; onClose: () => void }) {
  const { data: periodos = [], isLoading } = useRhPeriodos();
  const { data: parcelas = [] } = useRhParcelas();
  const { data: cfg } = useFeriasConfig();
  const hoje = hojeIso();

  const resumos = useMemo(
    () => periodos
      .filter((p) => p.id_colaborador === colab.id_colaborador)
      .map((p) => resumirPeriodo(p, parcelas, hoje, cfg))
      .sort((a, b) => b.periodo.inicio.localeCompare(a.periodo.inicio)),
    [periodos, parcelas, colab.id_colaborador, hoje, cfg],
  );

  return (
    <Modal open onClose={onClose} title={`Férias — ${colab.nome}`} size="xl">
      <div className="space-y-3">
        <p className="text-xs text-gray-500">
          Admissão: {dataBr(colab.data_admissao)}. Prazos contados do fim de cada período: ideal +{cfg?.dias_ideal ?? 59} dias,
          gestor +{cfg?.dias_gestor ?? 242}, máxima +{cfg?.dias_maxima ?? 318}; limite da CLT, 12 meses.
        </p>
        {isLoading ? (
          <div className="flex items-center justify-center gap-2 py-10 text-sm text-gray-500"><Loader2 className="size-4 animate-spin" /> Carregando…</div>
        ) : resumos.length === 0 ? (
          <div className="rounded-lg border border-dashed border-gray-300 p-6 text-center text-sm text-gray-500">
            Nenhum período ainda. {colab.data_admissao ? "" : "Cadastre a data de admissão para o sistema criar o primeiro período."}
          </div>
        ) : (
          resumos.map((r) => <PeriodoBloco key={r.periodo.id_periodo} r={r} souRh={souRh} hoje={hoje} />)
        )}
      </div>
    </Modal>
  );
}

type Linha = { id_parcela?: string; inicio: string; dias: number; observacao: string };

function PeriodoBloco({ r, souRh, hoje }: { r: ResumoPeriodo; souRh: boolean; hoje: string }) {
  const salvar = useSalvarParcelas();
  const salvarPer = useSalvarPeriodo();
  const excluirPer = useExcluirPeriodo();
  const [editando, setEditando] = useState(false);
  const [linhas, setLinhas] = useState<Linha[]>([]);
  const [editPer, setEditPer] = useState<{ inicio: string; fim: string; dias_direito: number; observacao: string } | null>(null);

  useEffect(() => {
    if (!editando) setLinhas(r.parcelas.map((p) => ({ id_parcela: p.id_parcela, inicio: p.inicio, dias: p.dias, observacao: p.observacao ?? "" })));
  }, [r.parcelas, editando]);

  const v = validarParcelas(linhas, r.periodo.dias_direito);
  const incompletas = linhas.some((l) => !l.inicio || !l.dias);
  const soma = linhas.reduce((s, l) => s + (l.dias || 0), 0);
  const { limites: lim } = r;

  async function gravar() {
    await salvar.mutateAsync({
      id_periodo: r.periodo.id_periodo,
      antes: r.parcelas,
      depois: linhas.map((l) => ({ id_parcela: l.id_parcela, inicio: l.inicio, dias: Number(l.dias), observacao: l.observacao.trim() || null })),
    });
    setEditando(false);
  }

  const atual = r.periodo.inicio <= hoje && hoje <= r.periodo.fim;
  return (
    <section className="rounded-lg border border-gray-200 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <CalendarDays className="size-4 text-marca-primary" />
        <p className="font-medium text-gray-800">Período {dataBr(r.periodo.inicio)} a {dataBr(r.periodo.fim)}</p>
        {atual && <span className="text-xs text-gray-500">(em andamento)</span>}
        <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${COR_SITUACAO[r.situacao]}`}>{ROTULO_SITUACAO[r.situacao]}</span>
        {r.parcelaForaDoPrazo && (
          <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-xs text-red-700"><AlertTriangle className="size-3" /> férias marcadas depois do prazo</span>
        )}
        {souRh && !editPer && (
          <button type="button" onClick={() => setEditPer({ inicio: r.periodo.inicio, fim: r.periodo.fim, dias_direito: r.periodo.dias_direito, observacao: r.periodo.observacao ?? "" })} className="ml-auto inline-flex items-center gap-1 text-xs text-gray-500 hover:text-gray-800 hover:underline">
            <Pencil className="size-3" /> Corrigir período
          </button>
        )}
      </div>

      {editPer && (
        <div className="mt-2 grid gap-2 rounded-md bg-gray-50 p-2 sm:grid-cols-5">
          <label className="text-xs text-gray-600">Início<input type="date" value={editPer.inicio} onChange={(e) => setEditPer({ ...editPer, inicio: e.target.value })} className="mt-0.5 w-full rounded border border-gray-300 px-2 py-1 text-sm" /></label>
          <label className="text-xs text-gray-600">Fim<input type="date" value={editPer.fim} onChange={(e) => setEditPer({ ...editPer, fim: e.target.value })} className="mt-0.5 w-full rounded border border-gray-300 px-2 py-1 text-sm" /></label>
          <label className="text-xs text-gray-600">Dias de direito<input type="number" min={0} max={30} value={editPer.dias_direito} onChange={(e) => setEditPer({ ...editPer, dias_direito: Number(e.target.value) })} className="mt-0.5 w-full rounded border border-gray-300 px-2 py-1 text-sm" /></label>
          <label className="text-xs text-gray-600 sm:col-span-2">Observação<input value={editPer.observacao} onChange={(e) => setEditPer({ ...editPer, observacao: e.target.value })} placeholder="ex.: faltas reduziram o direito" className="mt-0.5 w-full rounded border border-gray-300 px-2 py-1 text-sm" /></label>
          <div className="flex flex-wrap items-center gap-2 sm:col-span-5">
            <button type="button" disabled={!editPer.inicio || !editPer.fim || editPer.fim <= editPer.inicio || salvarPer.isPending}
              onClick={async () => { await salvarPer.mutateAsync({ id_periodo: r.periodo.id_periodo, ...editPer, observacao: editPer.observacao.trim() || null }); setEditPer(null); }}
              className="rounded-md bg-marca-primary px-3 py-1 text-sm font-medium text-white disabled:opacity-50">Salvar período</button>
            <button type="button" onClick={() => setEditPer(null)} className="rounded-md border border-gray-300 px-3 py-1 text-sm">Cancelar</button>
            <button type="button" disabled={excluirPer.isPending}
              onClick={() => { if (window.confirm("Apagar este período e as férias lançadas nele? Se faltar, o sistema cria de novo pela admissão.")) excluirPer.mutate(r.periodo.id_periodo); }}
              className="ml-auto inline-flex items-center gap-1 text-xs text-red-600 hover:underline"><Trash2 className="size-3" /> Apagar período</button>
          </div>
        </div>
      )}

      <div className="mt-2 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
        <Prazo rotulo="Ideal" data={lim.ideal} passou={hoje > lim.ideal} />
        <Prazo rotulo="Gestor" data={lim.gestor} passou={hoje > lim.gestor} />
        <Prazo rotulo="Máxima" data={lim.maxima} passou={hoje > lim.maxima} />
        <Prazo rotulo="Limite CLT" data={lim.clt} passou={hoje > lim.clt} />
      </div>
      <p className="mt-2 text-xs text-gray-600">
        Direito: {r.periodo.dias_direito} dias · programados: {r.programados} · já gozados: {r.gozados} · <strong>faltam programar: {r.saldo}</strong>
        {r.periodo.observacao && <> · {r.periodo.observacao}</>}
      </p>

      {!editando ? (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {r.parcelas.length === 0 && <span className="text-sm text-gray-400">Nenhuma férias lançada.</span>}
          {r.parcelas.map((p) => (
            <span key={p.id_parcela} className="rounded-md border border-gray-200 bg-gray-50 px-2 py-1 text-xs text-gray-700" title={p.observacao ?? undefined}>
              {dataBr(p.inicio)} a {dataBr(fimParcela(p.inicio, p.dias))} · {p.dias} dias · volta {dataBr(retornoParcela(p.inicio, p.dias))}
            </span>
          ))}
          <button type="button" onClick={() => { setEditando(true); if (r.parcelas.length === 0) setLinhas([{ inicio: "", dias: Math.min(30, r.periodo.dias_direito), observacao: "" }]); }}
            className="ml-auto inline-flex items-center gap-1 rounded-md border border-marca-primary px-2.5 py-1 text-xs font-medium text-marca-primary hover:bg-marca-light">
            <Pencil className="size-3" /> {r.parcelas.length ? "Alterar férias" : "Lançar férias"}
          </button>
        </div>
      ) : (
        <div className="mt-2 space-y-2 rounded-md bg-gray-50 p-2">
          {linhas.map((l, i) => (
            <div key={l.id_parcela ?? `n${i}`} className="flex flex-wrap items-end gap-2">
              <span className="pb-1.5 text-xs font-medium text-gray-500">{i + 1}ª</span>
              <label className="text-xs text-gray-600">Início
                <input type="date" value={l.inicio} onChange={(e) => setLinhas(linhas.map((x, j) => (j === i ? { ...x, inicio: e.target.value } : x)))} className="mt-0.5 block rounded border border-gray-300 px-2 py-1 text-sm" />
              </label>
              <label className="text-xs text-gray-600">Dias
                <input type="number" min={5} max={30} value={l.dias || ""} onChange={(e) => setLinhas(linhas.map((x, j) => (j === i ? { ...x, dias: Number(e.target.value) } : x)))} className="mt-0.5 block w-20 rounded border border-gray-300 px-2 py-1 text-sm" />
              </label>
              <span className="pb-1.5 text-xs text-gray-600">
                {l.inicio && l.dias ? <>{diaDaSemana(l.inicio)} · até {dataBr(fimParcela(l.inicio, l.dias))} · volta {dataBr(retornoParcela(l.inicio, l.dias))}</> : "—"}
              </span>
              <input value={l.observacao} onChange={(e) => setLinhas(linhas.map((x, j) => (j === i ? { ...x, observacao: e.target.value } : x)))} placeholder="Observação" className="min-w-[140px] flex-1 rounded border border-gray-300 px-2 py-1 text-sm" />
              <button type="button" onClick={() => setLinhas(linhas.filter((_, j) => j !== i))} aria-label="Tirar parcela" className="mb-0.5 rounded p-1 text-gray-400 hover:bg-white hover:text-red-600"><X className="size-4" /></button>
            </div>
          ))}
          {linhas.length < 3 && soma < r.periodo.dias_direito && (
            <button type="button" onClick={() => setLinhas([...linhas, { inicio: "", dias: Math.max(0, r.periodo.dias_direito - soma), observacao: "" }])} className="inline-flex items-center gap-1 text-xs font-medium text-marca-primary hover:underline">
              <Plus className="size-3" /> Adicionar parcela ({linhas.length}/3)
            </button>
          )}
          <p className="text-xs text-gray-600">Total: {soma} de {r.periodo.dias_direito} dias.</p>
          {v.erros.map((e) => <p key={e} className="text-xs text-red-700">• {e}</p>)}
          {v.avisos.map((a) => <p key={a} className="text-xs text-amber-700">• {a}</p>)}
          {linhas.some((l) => l.inicio && l.inicio > lim.maxima) && <p className="text-xs text-amber-700">• Há férias começando depois da data máxima ({dataBr(lim.maxima)}).</p>}
          <div className="flex gap-2">
            <button type="button" disabled={v.erros.length > 0 || incompletas || salvar.isPending} onClick={gravar} className="inline-flex items-center gap-1 rounded-md bg-marca-primary px-3 py-1 text-sm font-medium text-white disabled:opacity-50">
              {salvar.isPending && <Loader2 className="size-3 animate-spin" />} Salvar férias
            </button>
            <button type="button" onClick={() => setEditando(false)} className="rounded-md border border-gray-300 px-3 py-1 text-sm">Cancelar</button>
          </div>
        </div>
      )}
    </section>
  );
}

function Prazo({ rotulo, data, passou }: { rotulo: string; data: string; passou: boolean }) {
  return (
    <div className={`rounded-md border px-2 py-1 ${passou ? "border-red-200 bg-red-50 text-red-800" : "border-gray-200 text-gray-700"}`}>
      <span className="block text-[10px] uppercase tracking-wide text-gray-500">{rotulo}</span>
      {dataBr(data)}{passou && " · passou"}
    </div>
  );
}
