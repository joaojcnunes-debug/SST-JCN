"use client";

// Comercial › Orçamentos › Clínicas e exames (0.3.412, banco v421 — Etapa 3 do orçamento, parte a). Quem faz os exames
// (clínicas credenciadas e o atendimento próprio), quanto custa cada exame em cada um e o preço sugerido por marca:
// preço = custo ÷ (1 − impostos − comissão − margem dos exames), pelo prestador mais barato de cada exame.
// No atendimento próprio o custo pode sair da Base de custos (a função paga por produção, com as despesas fixas).
// Só o gestor de preços vê esta tela (a RLS também só deixa ele gravar e ler os custos).

import { useEffect, useMemo, useState } from "react";
import { Loader2, Lock, Pencil, Plus, Save, Stethoscope, Trash2, X } from "lucide-react";
import { useCatalogoPrecos, useSalvarPreco } from "@/lib/hooks/useOrcamentos";
import { usePode, useFuncoesCustos, useVersoesCustos } from "@/lib/hooks/usePrecificacao";
import {
  useCustosExames,
  useExamesSugeridos,
  useExcluirPrestador,
  usePrestadores,
  useSalvarCustoExame,
  useSalvarPrestador,
  type CustoExame,
  type PrestadorParaGravar,
} from "@/lib/hooks/usePrestadores";
import { ROTULO_TIPO_PRESTADOR, fmtBRL, type Prestador, type TipoPrestador } from "@/lib/orcamentos/modelo";
import { LISTA_MARCAS, type MarcaOrcamento } from "@/lib/orcamentos/marcas";
import { confirmar, ConfirmHost } from "@/components/ui/confirm";
import LoadingSkeleton from "@/components/ui/LoadingSkeleton";
import SeloEstimado from "./SeloEstimado";
import { cn } from "@/lib/utils";
import SoLeitura from "./SoLeitura";
import { inp, rot } from "./estilos";

const caixa = "space-y-3 rounded-xl border border-gray-200 bg-white p-4 shadow-sm";
const btn = "inline-flex items-center gap-1.5 rounded-md border border-gray-300 bg-white px-2.5 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50";

const prestadorNovo = (): PrestadorParaGravar => ({ id_prestador: null, nome: "", tipo: "credenciada", cidade: "", uf: "", contato: "", observacao: "", ativo: true });

export default function CadastroClinicas() {
  return <SoLeitura chave="cadastros"><CadastroClinicasConteudo /></SoLeitura>;
}

function CadastroClinicasConteudo() {
  const { data: gestor, isLoading: carregandoGestor } = usePode("ver_custos");
  const { data: prestadores = [], isLoading } = usePrestadores();

  if (carregandoGestor || isLoading) return <LoadingSkeleton />;
  if (!gestor) {
    return (
      <p className="flex items-center gap-2 rounded-xl border border-gray-200 bg-white p-6 text-sm text-gray-600">
        <Lock className="size-4 text-gray-400" /> Só quem tem “Ver custo e margem” (ou um cadastro de custo) vê as clínicas e os custos dos exames.
      </p>
    );
  }
  return (
    <div className="space-y-4">
      <ConfirmHost />
      <Prestadores prestadores={prestadores} />
      <GradeExames prestadores={prestadores.filter((p) => p.ativo)} />
    </div>
  );
}

// ── Quem faz os exames ──

function Prestadores({ prestadores }: { prestadores: Prestador[] }) {
  const [edit, setEdit] = useState<PrestadorParaGravar | null>(null);
  const salvar = useSalvarPrestador();
  const excluir = useExcluirPrestador();

  const gravar = () => {
    if (!edit || !edit.nome.trim()) return;
    salvar.mutate(edit, { onSuccess: () => setEdit(null) });
  };
  const tirar = async (p: Prestador) => {
    const ok = await confirmar({
      title: `Excluir "${p.nome}"?`,
      description: "Os custos dos exames desse prestador também saem. Os orçamentos já feitos não mudam. Para só parar de usar, desmarque \"Ativo\".",
      confirmLabel: "Excluir",
    });
    if (ok) excluir.mutate(p.id_prestador);
  };

  return (
    <section className={caixa}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-gray-900">Quem faz os exames</h2>
          <p className="text-xs text-gray-500">As clínicas credenciadas (pagas por exame) e o atendimento próprio (o médico ou a equipe da casa).</p>
        </div>
        {!edit && (
          <button type="button" className={btn} onClick={() => setEdit(prestadorNovo())}>
            <Plus className="size-3.5" /> Clínica ou atendimento próprio
          </button>
        )}
      </div>

      {edit && (
        <div className="space-y-3 rounded-lg border border-marca-primary/30 bg-marca-light/40 p-3">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="block lg:col-span-2">
              <span className={rot}>Nome</span>
              <input value={edit.nome} onChange={(e) => setEdit({ ...edit, nome: e.target.value })} placeholder="Ex.: Clínica Vida Saúde" className={cn(inp, "mt-1")} autoFocus />
            </label>
            <label className="block">
              <span className={rot}>Tipo</span>
              <select value={edit.tipo} onChange={(e) => setEdit({ ...edit, tipo: e.target.value as TipoPrestador })} className={cn(inp, "mt-1")}>
                <option value="credenciada">{ROTULO_TIPO_PRESTADOR.credenciada}</option>
                <option value="propria">{ROTULO_TIPO_PRESTADOR.propria}</option>
              </select>
            </label>
            <label className="flex items-end gap-2 pb-2 text-sm">
              <input type="checkbox" checked={edit.ativo} onChange={(e) => setEdit({ ...edit, ativo: e.target.checked })} /> Ativo
            </label>
            <label className="block">
              <span className={rot}>Cidade</span>
              <input value={edit.cidade ?? ""} onChange={(e) => setEdit({ ...edit, cidade: e.target.value })} className={cn(inp, "mt-1")} />
            </label>
            <label className="block">
              <span className={rot}>UF</span>
              <input value={edit.uf ?? ""} maxLength={2} onChange={(e) => setEdit({ ...edit, uf: e.target.value.toUpperCase() })} placeholder="RJ" className={cn(inp, "mt-1")} />
            </label>
            <label className="block lg:col-span-2">
              <span className={rot}>Contato</span>
              <input value={edit.contato ?? ""} onChange={(e) => setEdit({ ...edit, contato: e.target.value })} placeholder="Telefone, e-mail ou pessoa" className={cn(inp, "mt-1")} />
            </label>
            <label className="block sm:col-span-2 lg:col-span-4">
              <span className={rot}>Observação</span>
              <input value={edit.observacao ?? ""} onChange={(e) => setEdit({ ...edit, observacao: e.target.value })} placeholder="Ex.: atende só com agendamento; tabela de 2027" className={cn(inp, "mt-1")} />
            </label>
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

      {prestadores.length === 0 ? (
        <p className="rounded-lg border border-dashed border-gray-300 p-5 text-center text-sm text-gray-500">
          Nenhuma clínica nem atendimento próprio. Cadastre quem faz os exames para o orçamento sugerir o preço de cada um.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[40rem] text-sm">
            <thead className="text-left text-xs font-semibold text-gray-500">
              <tr><th className="pb-1 pr-2">Nome</th><th className="pb-1 pr-2">Tipo</th><th className="pb-1 pr-2">Cidade</th><th className="pb-1 pr-2">Contato</th><th className="pb-1 pr-2">Situação</th><th className="w-16" /></tr>
            </thead>
            <tbody>
              {prestadores.map((p) => (
                <tr key={p.id_prestador} className="border-t border-gray-100">
                  <td className="py-1.5 pr-2 font-medium text-gray-900">{p.nome}</td>
                  <td className="py-1.5 pr-2 text-gray-600">{ROTULO_TIPO_PRESTADOR[p.tipo]}</td>
                  <td className="py-1.5 pr-2 text-gray-600">{[p.cidade, p.uf].filter(Boolean).join(" / ") || "—"}</td>
                  <td className="py-1.5 pr-2 text-gray-600">{p.contato || "—"}</td>
                  <td className="py-1.5 pr-2">{p.ativo ? <span className="text-emerald-700">Ativo</span> : <span className="text-gray-400">Inativo</span>}</td>
                  <td className="py-1.5 text-right">
                    <button type="button" aria-label="Editar" onClick={() => setEdit({ ...p })} className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700"><Pencil className="size-4" /></button>
                    <button type="button" aria-label="Excluir" onClick={() => tirar(p)} className="rounded p-1 text-gray-400 hover:bg-red-50 hover:text-red-700"><Trash2 className="size-4" /></button>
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

// ── Custo de cada exame em cada prestador ──

function GradeExames({ prestadores }: { prestadores: Prestador[] }) {
  const [marca, setMarca] = useState<MarcaOrcamento>("chabra");
  const [novoExame, setNovoExame] = useState("");
  const { data: catalogo = [] } = useCatalogoPrecos();
  const { data: custos = [] } = useCustosExames();
  const { data: versoes = [] } = useVersoesCustos();
  const { data: funcoes = [] } = useFuncoesCustos();
  const { data: sugeridos } = useExamesSugeridos(marca, null);
  const salvarPreco = useSalvarPreco();

  const exames = useMemo(() => catalogo.filter((p) => p.tipo === "exame" && p.ativo), [catalogo]);
  const vigente = versoes.find((v) => v.marca === marca && v.vigente) ?? null;
  const funcoesDaMarca = funcoes.filter((f) => f.id_versao === vigente?.id_versao);
  const custoDe = (idPrestador: string, idPreco: string) => custos.find((c) => c.id_prestador === idPrestador && c.id_preco === idPreco) ?? null;

  const criarExame = () => {
    const nome = novoExame.trim();
    if (!nome) return;
    salvarPreco.mutate(
      { tipo: "exame", nome, valor: 0, unidade: "por exame", modo: "manual", motivo_valor_manual: "Preço pela tabela das clínicas (Clínicas e exames)." },
      { onSuccess: () => setNovoExame("") },
    );
  };

  return (
    <section className={caixa}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-1.5 text-sm font-semibold text-gray-900"><Stethoscope className="size-4 text-gray-500" /> Custo de cada exame</h2>
          <p className="max-w-3xl text-xs text-gray-500">
            Digite quanto cada prestador cobra (ou custa) por exame; vazio = não faz o exame. O orçamento sugere o preço pelo mais barato:
            custo ÷ (1 − impostos − comissão − margem dos exames da Base de custos). O piso é o preço menos o desconto máximo.
          </p>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <span className={rot}>Marca do preço sugerido</span>
          <select value={marca} onChange={(e) => setMarca(e.target.value as MarcaOrcamento)} className="rounded-md border border-gray-300 bg-white px-2 py-1 text-sm">
            {LISTA_MARCAS.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
          </select>
        </label>
      </div>
      {sugeridos?.erro && <p className="rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-900">{sugeridos.erro}</p>}
      {sugeridos?.estimado && <SeloEstimado />}

      {prestadores.length === 0 ? (
        <p className="rounded-lg border border-dashed border-gray-300 p-5 text-center text-sm text-gray-500">Cadastre (ou ative) uma clínica ou o atendimento próprio acima.</p>
      ) : exames.length === 0 ? (
        <p className="rounded-lg border border-dashed border-gray-300 p-5 text-center text-sm text-gray-500">Nenhum exame no catálogo. Inclua o primeiro abaixo.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs font-semibold text-gray-500">
              <tr>
                <th className="min-w-[12rem] pb-1 pr-2">Exame</th>
                {prestadores.map((p) => (
                  <th key={p.id_prestador} className="min-w-[9rem] pb-1 pr-2">
                    {p.nome}
                    <span className="block font-normal text-gray-400">{ROTULO_TIPO_PRESTADOR[p.tipo]}</span>
                  </th>
                ))}
                <th className="min-w-[11rem] pb-1">Preço sugerido</th>
              </tr>
            </thead>
            <tbody>
              {exames.map((e) => {
                const s = sugeridos?.exames[e.id_preco];
                return (
                  <tr key={e.id_preco} className="border-t border-gray-100 align-top">
                    <td className="py-1.5 pr-2 font-medium text-gray-900">{e.nome}</td>
                    {prestadores.map((p) => (
                      <td key={p.id_prestador} className="py-1.5 pr-2">
                        <CelulaCusto prestador={p} idPreco={e.id_preco} atual={custoDe(p.id_prestador, e.id_preco)} funcoes={funcoesDaMarca.map((f) => f.nome)} />
                      </td>
                    ))}
                    <td className="py-1.5">
                      {s ? (
                        <>
                          <strong className="tabular-nums text-gray-900">{fmtBRL(s.preco)}</strong>
                          <span className="block text-[11px] text-gray-500">piso {fmtBRL(s.piso)} · {s.prestador}{s.custo != null ? ` · custo ${fmtBRL(s.custo)}` : ""}</span>
                        </>
                      ) : <span className="text-xs text-gray-400">Sem custo</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex flex-wrap items-end gap-2">
        <label className="block w-72">
          <span className={rot}>Exame novo no catálogo</span>
          <input value={novoExame} onChange={(e) => setNovoExame(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") criarExame(); }} placeholder="Ex.: Audiometria tonal" className={cn(inp, "mt-1")} />
        </label>
        <button type="button" className={btn} disabled={!novoExame.trim() || salvarPreco.isPending} onClick={criarExame}>
          {salvarPreco.isPending ? <Loader2 className="size-3.5 animate-spin" /> : <Plus className="size-3.5" />} Exame
        </button>
        <span className="pb-1.5 text-[11px] text-gray-500">Entra no Catálogo de preços como Exame (por exame). Para tirar, desative lá.</span>
      </div>
    </section>
  );
}

/** Uma célula: o custo digitado ou, no atendimento próprio, a função da Base de custos. Grava ao sair do campo. */
function CelulaCusto({ prestador, idPreco, atual, funcoes }: { prestador: Prestador; idPreco: string; atual: CustoExame | null; funcoes: string[] }) {
  const salvar = useSalvarCustoExame();
  const [valor, setValor] = useState(atual?.custo ? String(atual.custo) : "");
  const [funcao, setFuncao] = useState(atual?.funcao ?? "");
  useEffect(() => {
    setValor(atual?.custo ? String(atual.custo) : "");
    setFuncao(atual?.funcao ?? "");
  }, [atual?.custo, atual?.funcao]);

  const gravar = (custo: string, fn: string) => {
    const n = Number(custo.replace(",", ".")) || 0;
    if (n === (atual?.custo ?? 0) && (fn || null) === (atual?.funcao ?? null)) return;
    salvar.mutate({ id_prestador: prestador.id_prestador, id_preco: idPreco, custo: n, funcao: fn || null });
  };

  return (
    <div className="space-y-1">
      {prestador.tipo === "propria" && (
        <select value={funcao} aria-label="Custo pela função" onChange={(e) => { setFuncao(e.target.value); gravar(valor, e.target.value); }} className={cn(inp, "px-1.5 py-1 text-xs")}>
          <option value="">Custo digitado</option>
          {[...new Set([...funcoes, ...(funcao ? [funcao] : [])])].map((f) => <option key={f} value={f}>Pela função: {f}</option>)}
        </select>
      )}
      {funcao ? (
        <span className="block text-[11px] text-gray-500">Valor por produção da função + despesas fixas.</span>
      ) : (
        <input type="number" min={0} step="0.01" inputMode="decimal" value={valor} placeholder="—" aria-label={`Custo em ${prestador.nome}`}
          onChange={(e) => setValor(e.target.value)} onBlur={() => gravar(valor, funcao)}
          className={cn(inp, "py-1 tabular-nums", salvar.isPending && "opacity-60")} />
      )}
    </div>
  );
}
