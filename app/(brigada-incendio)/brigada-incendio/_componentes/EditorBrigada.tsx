"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, CopyPlus, Flame, History, Lock, LockOpen, Save, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import SelectBusca from "@/components/ui/SelectBusca";
import BotaoGerarPdf from "@/components/ui/BotaoGerarPdf";
import { useEmpresas } from "@/lib/hooks/useEmpresas";
import { useCanEdit, useCurrentUser, useIsAdmin } from "@/lib/hooks/useUsuario";
import { ENTRADA_INICIAL, type EntradaBrigada } from "@/lib/brigada/calculo";
import { chaveEdificacao, pendenciasParaFinalizar, pendenciasParaSalvar, rotuloRevisao, type BrigadaCalculo } from "@/lib/brigada/registro";
import { useApagarBrigada, useBrigadaCalculo, useBrigadaCalculos, useNovaRevisaoBrigada, useReabrirBrigada, useSalvarBrigada } from "@/lib/brigada/useBrigada";
import { cn } from "@/lib/utils";
import Calculadora from "./Calculadora";

/**
 * Brigada de Incêndio, Etapa 2 (0.3.386, banco v403): abrir/criar um cálculo salvo por empresa e edificação.
 * Rascunho: edita e salva. Finalizado: só leitura (o banco trava); daí em diante, Nova revisão. Admin reabre e apaga.
 */

interface Form {
  empresaId: string;
  edificacao: string;
  responsavel: string;
  observacoes: string;
  dataCalculo: string;
  entrada: EntradaBrigada;
}

const hoje = () => new Date().toISOString().slice(0, 10);
const campo = "w-full rounded-md border border-gray-300 bg-white px-2 py-1.5 text-sm text-gray-800 focus:border-marca-primary focus:outline-none focus:ring-2 focus:ring-marca-primary/30 disabled:bg-gray-50 disabled:text-gray-600";
const lbl = "mb-1 block text-[11px] font-semibold uppercase tracking-wider text-gray-400";
const fmtData = (iso?: string | null) => (iso ? iso.slice(0, 10).split("-").reverse().join("/") : "—");

function doCalculo(c: BrigadaCalculo): Form {
  return {
    empresaId: c.empresa_id,
    edificacao: c.edificacao,
    responsavel: c.responsavel_tecnico ?? "",
    observacoes: c.observacoes ?? "",
    dataCalculo: c.data_calculo,
    entrada: c.entrada,
  };
}

export default function EditorBrigada({ id }: { id?: string }) {
  const router = useRouter();
  const user = useCurrentUser();
  const podeEditar = useCanEdit();
  const isAdmin = useIsAdmin();
  const { data: calc, isLoading } = useBrigadaCalculo(id);
  const { data: todos = [] } = useBrigadaCalculos();
  const { data: empresas = [] } = useEmpresas();
  const salvar = useSalvarBrigada();
  const reabrir = useReabrirBrigada();
  const novaRevisao = useNovaRevisaoBrigada();
  const apagar = useApagarBrigada();

  const vazio = useMemo<Form>(
    () => ({ empresaId: "", edificacao: "", responsavel: user?.nome ?? "", observacoes: "", dataCalculo: hoje(), entrada: ENTRADA_INICIAL }),
    [user?.nome],
  );
  const [base, setBase] = useState<Form | null>(id ? null : vazio);
  const [f, setF] = useState<Form>(vazio);

  // Cálculo novo: o responsável começa com o nome de quem está logado (o usuário carrega depois da tela).
  useEffect(() => {
    if (!id && user?.nome) setF((x) => (x.responsavel ? x : { ...x, responsavel: user.nome }));
  }, [id, user?.nome]);

  // Carrega o salvo (e recarrega quando o banco devolve uma versão nova).
  useEffect(() => {
    if (calc) {
      const v = doCalculo(calc);
      setBase(v);
      setF(v);
    }
  }, [calc]);

  const finalizado = calc?.status === "finalizado";
  const somenteLeitura = finalizado || !podeEditar;
  const sujo = !base || JSON.stringify(base) !== JSON.stringify(f);
  const empresa = empresas.find((e) => e.id_empresa === f.empresaId);
  const mudar = (p: Partial<Form>) => setF((x) => ({ ...x, ...p }));

  const revisoes = useMemo(
    () =>
      f.empresaId && f.edificacao.trim()
        ? todos.filter((c) => c.empresa_id === f.empresaId && chaveEdificacao(c.edificacao) === chaveEdificacao(f.edificacao)).sort((a, b) => b.revisao - a.revisao)
        : [],
    [todos, f.empresaId, f.edificacao],
  );

  async function gravar(status: "rascunho" | "finalizado") {
    const pend = status === "finalizado" ? pendenciasParaFinalizar(f) : pendenciasParaSalvar(f);
    if (pend.length) {
      toast.error(pend.join(" "));
      return;
    }
    if (status === "finalizado" && !window.confirm("Finalizar este cálculo? Depois de finalizado ele não muda mais; para alterar, crie uma Nova revisão.")) return;
    try {
      const novo = await salvar.mutateAsync({ id: calc?.id ?? null, ...f, status });
      toast.success(status === "finalizado" ? "Cálculo finalizado" : "Cálculo salvo");
      if (!calc) router.replace(`/brigada-incendio/${novo.id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível salvar");
    }
  }

  async function criarRevisao() {
    if (!calc) return;
    try {
      const novo = await novaRevisao.mutateAsync(calc);
      toast.success(`${rotuloRevisao(novo.revisao)} criada como rascunho`);
      router.push(`/brigada-incendio/${novo.id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível criar a revisão");
    }
  }

  async function reabrirCalc() {
    if (!calc || !window.confirm("Reabrir este cálculo finalizado? Ele volta a rascunho e pode ser alterado.")) return;
    try {
      await reabrir.mutateAsync(calc.id);
      toast.success("Cálculo reaberto");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível reabrir");
    }
  }

  async function apagarCalc() {
    if (!calc || !window.confirm(`Apagar o cálculo "${calc.edificacao}" (${rotuloRevisao(calc.revisao)})? Não dá para desfazer.`)) return;
    try {
      await apagar.mutateAsync(calc.id);
      toast.success("Cálculo apagado");
      router.replace("/brigada-incendio");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível apagar");
    }
  }

  if (id && isLoading) return <p className="text-sm text-gray-500">Carregando…</p>;
  if (id && !isLoading && !calc) {
    return (
      <div className="glass rounded-2xl p-6 text-sm text-gray-600">
        Cálculo não encontrado (ou você não tem acesso). <Link href="/brigada-incendio" className="font-medium text-marca-primary">Voltar à lista</Link>
      </div>
    );
  }

  const ocupado = salvar.isPending || reabrir.isPending || novaRevisao.isPending || apagar.isPending;

  return (
    <div className="space-y-5">
      {/* Cabeçalho + ações */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex flex-wrap items-center gap-2 text-xl font-bold text-gray-900">
            <Flame className="size-5 text-orange-600" />
            {calc ? calc.edificacao : "Novo cálculo de brigada"}
            {calc && <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-semibold text-gray-600">{rotuloRevisao(calc.revisao)}</span>}
            {calc && (
              <span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold", finalizado ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800")}>
                {finalizado ? "Finalizado" : "Rascunho"}
              </span>
            )}
          </h1>
          <p className="mt-0.5 text-xs text-gray-400">
            Dimensionamento pela NT 2-11 do CBMERJ (Portaria nº 1071/2019) · Anexo C (brigadista voluntário) e Anexo D (bombeiro civil)
            {calc?.atualizado_por ? ` · alterado por ${calc.atualizado_por} em ${new Date(calc.atualizado_em).toLocaleString("pt-BR")}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!somenteLeitura && (
            <>
              <button type="button" disabled={ocupado || (!!calc && !sujo)} onClick={() => void gravar("rascunho")} className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50">
                <Save className="size-4" /> {calc ? "Salvar" : "Salvar rascunho"}
              </button>
              <button type="button" disabled={ocupado} onClick={() => void gravar("finalizado")} className="inline-flex items-center gap-1.5 rounded-lg bg-green-700 px-3 py-1.5 text-sm font-semibold text-white hover:bg-green-800 disabled:opacity-50">
                <CheckCircle2 className="size-4" /> Finalizar
              </button>
            </>
          )}
          {calc && (
            <BotaoGerarPdf
              label="Gerar PDF"
              disabled={sujo}
              title={sujo ? "Salve antes de gerar o PDF" : undefined}
              apiPdfUrl={`/api/brigada-incendio/pdf/${calc.id}`}
              assinavel={false}
              registrarPdf={{
                modulo: "brigada_incendio",
                tipoDocumento: "Dimensionamento de Brigada de Incêndio",
                idRelatorio: calc.id,
                empresaId: calc.empresa_id,
                empresaNome: empresa?.nome_empresa ?? undefined,
                empresaCnpj: empresa?.cnpj ?? undefined,
                setor: calc.edificacao,
                responsavelTecnico: calc.responsavel_tecnico ?? undefined,
              }}
            />
          )}
          {calc && finalizado && podeEditar && (
            <button type="button" disabled={ocupado} onClick={() => void criarRevisao()} className="inline-flex items-center gap-1.5 rounded-lg bg-marca-primary px-3 py-1.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50">
              <CopyPlus className="size-4" /> Nova revisão
            </button>
          )}
          {calc && finalizado && isAdmin && (
            <button type="button" disabled={ocupado} onClick={() => void reabrirCalc()} className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50">
              <LockOpen className="size-4" /> Reabrir
            </button>
          )}
          {calc && isAdmin && (
            <button type="button" disabled={ocupado} onClick={() => void apagarCalc()} className="rounded-lg p-2 text-gray-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-50" aria-label="Apagar cálculo" title="Apagar (só Admin)">
              <Trash2 className="size-4" />
            </button>
          )}
        </div>
      </div>

      {finalizado && (
        <p className="flex items-center gap-1.5 rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-xs text-green-900">
          <Lock className="size-3.5" /> Finalizado em {fmtData(calc?.finalizado_em)}: o resultado ficou guardado como foi entregue. Para alterar, use Nova revisão.
        </p>
      )}

      {/* Identificação */}
      <section className="glass rounded-2xl p-4">
        <fieldset disabled={somenteLeitura} className="grid min-w-0 gap-3 md:grid-cols-2 lg:grid-cols-4">
          <div className="lg:col-span-2">
            <span className={lbl}>Empresa</span>
            {somenteLeitura || calc ? (
              <input className={campo} value={empresa?.nome_empresa ?? "—"} disabled aria-label="Empresa" />
            ) : (
              <SelectBusca
                value={f.empresaId}
                onChange={(v) => mudar({ empresaId: v ?? "" })}
                opcoes={empresas.map((e) => ({ value: e.id_empresa, label: e.nome_empresa, detalhe: e.cnpj ?? undefined }))}
                placeholder="Escolha a empresa"
                ariaLabel="Empresa"
              />
            )}
          </div>
          <div className="lg:col-span-2">
            <span className={lbl}>Edificação / unidade</span>
            <input className={campo} value={f.edificacao} onChange={(e) => mudar({ edificacao: e.target.value })} placeholder="ex.: Galpão 1, Sede, Bloco A" aria-label="Edificação ou unidade" disabled={somenteLeitura || !!calc} maxLength={200} />
          </div>
          <div className="lg:col-span-2">
            <span className={lbl}>Responsável técnico</span>
            <input className={campo} value={f.responsavel} onChange={(e) => mudar({ responsavel: e.target.value })} aria-label="Responsável técnico" />
          </div>
          <div>
            <span className={lbl}>Data do cálculo</span>
            <input type="date" className={campo} value={f.dataCalculo} onChange={(e) => mudar({ dataCalculo: e.target.value || hoje() })} aria-label="Data do cálculo" />
          </div>
          <div className="md:col-span-2 lg:col-span-4">
            <span className={lbl}>Observações (saem no PDF)</span>
            <textarea className={cn(campo, "min-h-[60px]")} value={f.observacoes} onChange={(e) => mudar({ observacoes: e.target.value })} aria-label="Observações" maxLength={2000} />
          </div>
        </fieldset>
        {calc && !finalizado && <p className="mt-2 text-[11px] text-gray-400">Empresa e edificação não mudam depois de salvo: para outra edificação, crie um novo cálculo.</p>}
      </section>

      <Calculadora entrada={f.entrada} onChange={(entrada) => mudar({ entrada })} somenteLeitura={somenteLeitura} />

      {revisoes.length > 0 && (
        <section className="glass rounded-2xl p-4">
          <h3 className="mb-2 flex items-center gap-1.5 text-sm font-bold text-gray-900">
            <History className="size-4 text-gray-400" /> Revisões desta edificação
          </h3>
          <ul className="divide-y divide-gray-100 text-sm">
            {revisoes.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-1.5">
                <Link href={`/brigada-incendio/${r.id}`} className={cn("font-medium hover:underline", r.id === calc?.id ? "text-orange-700" : "text-marca-primary")}>
                  {rotuloRevisao(r.revisao)} · {fmtData(r.data_calculo)}
                  {r.id === calc?.id ? " (esta)" : ""}
                </Link>
                <span className="text-xs text-gray-500">
                  {r.status === "finalizado" ? "Finalizado" : "Rascunho"} · {r.total_formar ?? 0} brigadista{r.total_formar === 1 ? "" : "s"} a formar · {r.bombeiros_civis ?? 0} BC · {r.atualizado_por ?? "—"}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
