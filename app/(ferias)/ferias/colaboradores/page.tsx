"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2, Pencil, Plus, Search, Users } from "lucide-react";
import Modal from "@/components/ui/Modal";
import { useUnidades } from "@/lib/hooks/useUnidades";
import { useRhColaboradores, useRhResponsaveis, useRhSetores, useSalvarColaboradorRh, useSouRh, type ColaboradorRhInput } from "@/lib/hooks/useFerias";
import { useUserStore } from "@/lib/store";
import { dataBr, tempoDeCasa } from "@/lib/ferias/tipos";
import { buscar } from "@/lib/busca/texto";
import type { ColaboradorChabra } from "@/lib/supabase/types";

/**
 * Colaboradores do Férias e Escala (0.3.397), filtrados por unidade e setor (?unidade=&setor=, "sem" = sem setor).
 * RH cadastra e muda qualquer um de unidade/setor; o responsável edita os do setor dele, sem mudar o setor.
 */
export default function FeriasColaboradoresPage() {
  return (
    <Suspense fallback={null}>
      <Conteudo />
    </Suspense>
  );
}

const vazio: ColaboradorRhInput = { id_unidade: "", id_setor: null, nome: "", cpf: "", matricula: "", cargo: "", email: "", data_admissao: "", id_gestor: null, ativo: true };

function Conteudo() {
  const router = useRouter();
  const params = useSearchParams();
  const souRh = useSouRh();
  const meuEmail = useUserStore((s) => s.user?.email?.toLowerCase() ?? "");
  const { data: unidades = [] } = useUnidades();
  const { data: setores = [] } = useRhSetores();
  const { data: resp = [] } = useRhResponsaveis();
  const { data: colabs = [], isLoading } = useRhColaboradores();

  const unidade = params.get("unidade") ?? "";
  const setor = params.get("setor") ?? "";
  const [busca, setBusca] = useState("");
  const [inativos, setInativos] = useState(false);
  const [editando, setEditando] = useState<ColaboradorChabra | "novo" | null>(null);

  const meusSetores = useMemo(() => new Set(resp.filter((r) => r.usuario_email === meuEmail).map((r) => r.id_setor)), [resp, meuEmail]);
  const nomeSetor = useMemo(() => new Map(setores.map((s) => [s.id_setor, s.nome])), [setores]);
  const nomeUnidade = useMemo(() => new Map(unidades.map((u) => [u.id_unidade, u.nome])), [unidades]);
  const unidadesVisiveis = souRh ? unidades : unidades.filter((u) => setores.some((s) => s.id_unidade === u.id_unidade));
  const setoresDaUnidade = setores.filter((s) => (!unidade || s.id_unidade === unidade) && s.ativo);

  const lista = useMemo(() => {
    let l = colabs.filter((c) => (inativos ? true : c.ativo));
    if (unidade) l = l.filter((c) => c.id_unidade === unidade);
    if (setor === "sem") l = l.filter((c) => !c.id_setor);
    else if (setor) l = l.filter((c) => c.id_setor === setor);
    if (busca.trim()) l = buscar(l, busca, (c) => [c.nome, c.cargo, c.matricula, c.cpf, c.email]).itens;
    return l;
  }, [colabs, unidade, setor, busca, inativos]);

  function filtrar(chave: "unidade" | "setor", valor: string) {
    const p = new URLSearchParams(params.toString());
    if (valor) p.set(chave, valor); else p.delete(chave);
    if (chave === "unidade") p.delete("setor");
    router.replace(`/ferias/colaboradores${p.toString() ? `?${p}` : ""}`);
  }

  const podeEditar = (c: ColaboradorChabra) => souRh || (!!c.id_setor && meusSetores.has(c.id_setor));

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold text-gray-900"><Users className="size-5 text-marca-primary" /> Colaboradores</h1>
          <p className="text-sm text-gray-500">Por unidade e setor. {souRh ? "Como RH, você vê e altera todos." : "Você vê e altera os do(s) seu(s) setor(es)."}</p>
        </div>
        {souRh && (
          <button type="button" onClick={() => setEditando("novo")} className="inline-flex items-center gap-1.5 rounded-md bg-marca-primary px-3 py-1.5 text-sm font-semibold text-white hover:opacity-90">
            <Plus className="size-4" /> Novo colaborador
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-gray-200 bg-white p-2">
        <select value={unidade} onChange={(e) => filtrar("unidade", e.target.value)} className="rounded-md border border-gray-200 px-2 py-1.5 text-sm" aria-label="Unidade">
          <option value="">Todas as unidades</option>
          {unidadesVisiveis.map((u) => <option key={u.id_unidade} value={u.id_unidade}>{u.nome}</option>)}
        </select>
        <select value={setor} onChange={(e) => filtrar("setor", e.target.value)} className="rounded-md border border-gray-200 px-2 py-1.5 text-sm" aria-label="Setor">
          <option value="">Todos os setores</option>
          {setoresDaUnidade.map((s) => <option key={s.id_setor} value={s.id_setor}>{unidade ? s.nome : `${s.nome} · ${nomeUnidade.get(s.id_unidade) ?? ""}`}</option>)}
          {souRh && <option value="sem">Sem setor</option>}
        </select>
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-2 top-1/2 size-4 -translate-y-1/2 text-gray-400" />
          <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por nome, cargo, matrícula…" className="w-full rounded-md border border-gray-200 py-1.5 pl-8 pr-2 text-sm" />
        </div>
        <label className="flex items-center gap-1.5 text-sm text-gray-600">
          <input type="checkbox" checked={inativos} onChange={(e) => setInativos(e.target.checked)} className="size-4 rounded border-gray-300" /> Mostrar inativos
        </label>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center gap-2 py-16 text-sm text-gray-500"><Loader2 className="size-4 animate-spin" /> Carregando…</div>
      ) : lista.length === 0 ? (
        <div className="rounded-lg border border-dashed border-gray-300 p-10 text-center text-sm text-gray-500">Nenhum colaborador neste filtro.</div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-500">
              <tr>
                <th className="px-3 py-2">Nome</th>
                <th className="px-3 py-2">Cargo</th>
                <th className="px-3 py-2">Unidade · setor</th>
                <th className="px-3 py-2">Admissão</th>
                <th className="px-3 py-2">Tempo de casa</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {lista.map((c) => (
                <tr key={c.id_colaborador} className={c.ativo ? "" : "text-gray-400"}>
                  <td className="px-3 py-2 font-medium text-gray-800">{c.nome}{!c.ativo && <span className="ml-1.5 rounded bg-gray-100 px-1.5 text-[10px] text-gray-500">inativo</span>}</td>
                  <td className="px-3 py-2">{c.cargo || "—"}</td>
                  <td className="px-3 py-2">
                    {nomeUnidade.get(c.id_unidade) ?? "—"} · {c.id_setor ? nomeSetor.get(c.id_setor) ?? "—" : <span className="text-amber-700">sem setor</span>}
                  </td>
                  <td className="px-3 py-2">{dataBr(c.data_admissao)}</td>
                  <td className="px-3 py-2">{tempoDeCasa(c.data_admissao)}</td>
                  <td className="px-3 py-2 text-right">
                    {podeEditar(c) && (
                      <button type="button" onClick={() => setEditando(c)} title="Editar" aria-label={`Editar ${c.nome}`} className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-marca-primary">
                        <Pencil className="size-4" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editando && (
        <ColaboradorForm
          alvo={editando}
          souRh={souRh}
          unidadePadrao={unidade}
          setorPadrao={setor && setor !== "sem" ? setor : ""}
          onClose={() => setEditando(null)}
        />
      )}
    </div>
  );
}

function ColaboradorForm({
  alvo, souRh, unidadePadrao, setorPadrao, onClose,
}: { alvo: ColaboradorChabra | "novo"; souRh: boolean; unidadePadrao: string; setorPadrao: string; onClose: () => void }) {
  const { data: unidades = [] } = useUnidades();
  const { data: setores = [] } = useRhSetores();
  const { data: colabs = [] } = useRhColaboradores();
  const salvar = useSalvarColaboradorRh();
  const novo = alvo === "novo";
  const [f, setF] = useState<ColaboradorRhInput>(vazio);

  useEffect(() => {
    if (alvo === "novo") setF({ ...vazio, id_unidade: unidadePadrao, id_setor: setorPadrao || null });
    else setF({
      id_unidade: alvo.id_unidade, id_setor: alvo.id_setor ?? null, nome: alvo.nome, cpf: alvo.cpf ?? "", matricula: alvo.matricula ?? "",
      cargo: alvo.cargo ?? "", email: alvo.email ?? "", data_admissao: alvo.data_admissao ?? "", id_gestor: alvo.id_gestor ?? null, ativo: alvo.ativo,
    });
  }, [alvo, unidadePadrao, setorPadrao]);

  const setoresUni = setores.filter((s) => s.id_unidade === f.id_unidade && (s.ativo || s.id_setor === f.id_setor));
  const nomeSetor = setores.find((s) => s.id_setor === f.id_setor)?.nome ?? null;
  const ok = f.nome.trim() && f.id_unidade;
  const limpo = (v: string | null | undefined) => (v && v.trim() ? v.trim() : null);

  async function enviar() {
    if (!ok) return;
    await salvar.mutateAsync({
      id_colaborador: novo ? undefined : (alvo as ColaboradorChabra).id_colaborador,
      dados: {
        ...f, cpf: limpo(f.cpf), matricula: limpo(f.matricula), cargo: limpo(f.cargo), email: limpo(f.email)?.toLowerCase() ?? null,
        data_admissao: limpo(f.data_admissao), id_gestor: f.id_gestor || null,
      },
      nomeSetor,
    });
    onClose();
  }

  const campo = "w-full rounded-md border border-gray-300 px-2.5 py-1.5 text-sm disabled:bg-gray-50 disabled:text-gray-500";
  return (
    <Modal
      open
      onClose={onClose}
      title={novo ? "Novo colaborador" : `Editar — ${(alvo as ColaboradorChabra).nome}`}
      size="lg"
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-md border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50">Cancelar</button>
          <button type="button" disabled={!ok || salvar.isPending} onClick={enviar} className="inline-flex items-center gap-1.5 rounded-md bg-marca-primary px-3 py-1.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50">
            {salvar.isPending && <Loader2 className="size-4 animate-spin" />} Salvar
          </button>
        </div>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 sm:col-span-2">
          <span className="text-xs font-medium text-gray-600">Nome completo *</span>
          <input value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} className={campo} autoFocus />
        </label>
        <label className="space-y-1">
          <span className="text-xs font-medium text-gray-600">Unidade *</span>
          <select value={f.id_unidade} disabled={!souRh} onChange={(e) => setF({ ...f, id_unidade: e.target.value, id_setor: null })} className={campo}>
            <option value="">Escolha…</option>
            {unidades.map((u) => <option key={u.id_unidade} value={u.id_unidade}>{u.nome}</option>)}
          </select>
        </label>
        <label className="space-y-1">
          <span className="text-xs font-medium text-gray-600">Setor</span>
          <select value={f.id_setor ?? ""} disabled={!souRh || !f.id_unidade} onChange={(e) => setF({ ...f, id_setor: e.target.value || null })} className={campo}>
            <option value="">Sem setor</option>
            {setoresUni.map((s) => <option key={s.id_setor} value={s.id_setor}>{s.nome}</option>)}
          </select>
        </label>
        <label className="space-y-1">
          <span className="text-xs font-medium text-gray-600">Cargo</span>
          <input value={f.cargo ?? ""} onChange={(e) => setF({ ...f, cargo: e.target.value })} className={campo} />
        </label>
        <label className="space-y-1">
          <span className="text-xs font-medium text-gray-600">Data de admissão</span>
          <input type="date" value={f.data_admissao ?? ""} onChange={(e) => setF({ ...f, data_admissao: e.target.value })} className={campo} />
        </label>
        <label className="space-y-1 sm:col-span-2">
          <span className="text-xs font-medium text-gray-600">Gestor</span>
          <select value={f.id_gestor ?? ""} onChange={(e) => setF({ ...f, id_gestor: e.target.value || null })} className={campo}>
            <option value="">Sem gestor</option>
            {colabs
              .filter((c) => (c.id_colaborador === f.id_gestor || (c.ativo && c.id_unidade === f.id_unidade)) && (novo || c.id_colaborador !== (alvo as ColaboradorChabra).id_colaborador))
              .map((c) => <option key={c.id_colaborador} value={c.id_colaborador}>{c.nome}</option>)}
          </select>
        </label>
        <label className="space-y-1">
          <span className="text-xs font-medium text-gray-600">Matrícula</span>
          <input value={f.matricula ?? ""} onChange={(e) => setF({ ...f, matricula: e.target.value })} className={campo} />
        </label>
        <label className="space-y-1">
          <span className="text-xs font-medium text-gray-600">CPF</span>
          <input value={f.cpf ?? ""} onChange={(e) => setF({ ...f, cpf: e.target.value })} className={campo} inputMode="numeric" />
        </label>
        <label className="space-y-1 sm:col-span-2">
          <span className="text-xs font-medium text-gray-600">E-mail (opcional, só para avisos)</span>
          <input type="email" value={f.email ?? ""} onChange={(e) => setF({ ...f, email: e.target.value })} className={campo} />
        </label>
        {!novo && (
          <label className="flex items-center gap-2 text-sm text-gray-700 sm:col-span-2">
            <input type="checkbox" checked={f.ativo ?? true} onChange={(e) => setF({ ...f, ativo: e.target.checked })} className="size-4 rounded border-gray-300" />
            Ativo (desmarque quando a pessoa sair da empresa)
          </label>
        )}
        {!souRh && (
          <p className="text-[11px] text-gray-500 sm:col-span-2">Unidade e setor só o RH muda.</p>
        )}
      </div>
    </Modal>
  );
}
