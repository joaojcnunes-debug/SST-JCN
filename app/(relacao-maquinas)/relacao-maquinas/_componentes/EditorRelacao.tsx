"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BadgeCheck, CheckCircle2, ClipboardCheck, CopyPlus, Download, History, Loader2, Lock, LockOpen, Play, Plus, Save, Tags, Timer, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import SelectBusca from "@/components/ui/SelectBusca";
import BotaoGerarPdf from "@/components/ui/BotaoGerarPdf";
import BotaoAssinarPdf from "@/components/ui/BotaoAssinarPdf";
import { usePdfAssinado, usePdfCongelado } from "@/lib/hooks/usePdfsGerados";
import { baixarPdfAssinado } from "@/lib/pdf/baixar-assinado";
import { useEmpresas } from "@/lib/hooks/useEmpresas";
import { useCanEdit, useCurrentUser, useIsAdmin, useIsSupervisor } from "@/lib/hooks/useUsuario";
import {
  chaveUnidade,
  duplicarMaquina,
  enderecoDaEmpresa,
  novaMaquina,
  pendenciasParaFinalizar,
  pendenciasParaSalvar,
  rotuloRevisao,
  type Maquina,
  type RelacaoMaquinas,
} from "@/lib/relacao-maquinas/registro";
import {
  useApagarRelacao,
  useNovaRevisaoRelacao,
  useReabrirRelacao,
  useRelacaoMaquinas,
  useRelacoesMaquinas,
  useFichasApreciacaoDaEmpresa,
  useSalvarRelacao,
  useTempoDaRelacao,
} from "@/lib/relacao-maquinas/useRelacaoMaquinas";
import { useIniciarSessao } from "@/lib/hooks/useDocumentoSessoes";
import PainelTempoDocumento from "@/components/inspecoes/PainelTempoDocumento";
import TravaCampo from "@/components/inspecoes/TravaCampo";
import { cn } from "@/lib/utils";
import CartaoMaquina from "./CartaoMaquina";
import TrazerDaInspecao from "./TrazerDaInspecao";
import BotaoHistoricoDocumento from "@/components/auditoria/BotaoHistoricoDocumento";
import UsuarioCombobox from "@/components/gestao/UsuarioCombobox";
import { useUsuariosParaAssociar } from "@/lib/hooks/useInspecaoAssociados";
import { maquinasDaInspecao, situacaoApreciacao, type MaquinaInspecao } from "@/lib/relacao-maquinas/registro";

/**
 * Relação de Máquinas e Equipamentos (0.3.421, banco v428): criar/abrir uma relação por empresa e unidade.
 * Rascunho: edita e salva. Finalizado: só leitura (o banco trava); daí em diante, Nova revisão. Admin apaga.
 * 0.3.423 (banco v430): contador de tempo como na AEP/AET — cria e edita só com o play ligado; o supervisor
 * ou quem aponta (responsável técnico ou quem criou) reabre.
 */

interface Form {
  empresaId: string;
  unidade: string;
  endereco: string;
  responsavel: string;
  observacoes: string;
  dataLevantamento: string;
  maquinas: Maquina[];
}

const hoje = () => new Date().toISOString().slice(0, 10);
const campo = "w-full rounded-md border border-gray-300 bg-white px-2 py-1.5 text-sm text-gray-800 focus:border-marca-primary focus:outline-none focus:ring-2 focus:ring-marca-primary/30 disabled:bg-gray-50 disabled:text-gray-600";
const lbl = "mb-1 block text-[11px] font-semibold uppercase tracking-wider text-gray-400";
const fmtData = (iso?: string | null) => (iso ? iso.slice(0, 10).split("-").reverse().join("/") : "—");
const novoId = () => crypto.randomUUID();

function daRelacao(r: RelacaoMaquinas): Form {
  return {
    empresaId: r.empresa_id,
    unidade: r.unidade,
    endereco: r.endereco ?? "",
    responsavel: r.responsavel_tecnico ?? "",
    observacoes: r.observacoes ?? "",
    dataLevantamento: r.data_levantamento,
    maquinas: Array.isArray(r.maquinas) ? r.maquinas.map((m) => ({ ...m, origem: m.origem ?? {} })) : [],
  };
}

export default function EditorRelacao({ id }: { id?: string }) {
  const router = useRouter();
  const user = useCurrentUser();
  const podeEditar = useCanEdit();
  const isAdmin = useIsAdmin();
  const supervisor = useIsSupervisor();
  const { data: rel, isLoading } = useRelacaoMaquinas(id);
  const { data: todas = [] } = useRelacoesMaquinas();
  const { data: empresas = [] } = useEmpresas();
  const salvar = useSalvarRelacao();
  const reabrir = useReabrirRelacao();
  const novaRevisao = useNovaRevisaoRelacao();
  const apagar = useApagarRelacao();
  const iniciar = useIniciarSessao("relacao_maquinas");
  const tempo = useTempoDaRelacao({ rel, usuario: user, supervisor, podeEditar });
  const [trazerAberto, setTrazerAberto] = useState(false);
  // 0.3.424 (banco v431): situação da Apreciação de Máquinas de cada máquina (vazio para quem não vê a Apreciação).
  const { data: fichasApreciacao, isSuccess: apreciacaoLida } = useFichasApreciacaoDaEmpresa(rel?.empresa_id);
  // 0.3.422: responsável técnico escolhido do cadastro, como na Inspeção (texto livre dava várias grafias para a mesma pessoa).
  const { data: usuarios } = useUsuariosParaAssociar();
  // 0.3.427: assinatura do responsável técnico (só na relação finalizada), como na Apreciação de Máquinas.
  const { pdfAssinado, recarregar: recarregarAssinado } = usePdfAssinado("relacao_maquinas", id);
  const { data: pdfCongelado } = usePdfCongelado("relacao_maquinas", id);
  const [baixandoAssinado, setBaixandoAssinado] = useState(false);
  const contas = useMemo(
    () =>
      (usuarios ?? [])
        .filter((u) => (u.nome ?? "").trim() && (u.email ?? "").trim())
        .map((u) => ({ id_usuario: u.id_usuario, nome: u.nome.trim(), email: u.email.trim() })),
    [usuarios],
  );

  const vazio = useMemo<Form>(
    () => ({ empresaId: "", unidade: "Unidade principal", endereco: "", responsavel: user?.nome ?? "", observacoes: "", dataLevantamento: hoje(), maquinas: [] }),
    [user?.nome],
  );
  const [base, setBase] = useState<Form | null>(id ? null : vazio);
  const [f, setF] = useState<Form>(vazio);

  useEffect(() => {
    if (!id && user?.nome) setF((x) => (x.responsavel ? x : { ...x, responsavel: user.nome }));
  }, [id, user?.nome]);

  useEffect(() => {
    if (rel) {
      const v = daRelacao(rel);
      setBase(v);
      setF(v);
    }
  }, [rel]);

  const finalizado = rel?.status === "finalizado";
  const somenteLeitura = finalizado || !podeEditar;
  const sessoesVistas = supervisor ? tempo.sessoes : tempo.sessoes.filter((s) => s.id_usuario === user?.id_usuario);
  const podeReabrir = finalizado && (supervisor || (podeEditar && tempo.aponta));
  const sujo = !base || JSON.stringify(base) !== JSON.stringify(f);
  const empresa = empresas.find((e) => e.id_empresa === f.empresaId);
  const mudar = (p: Partial<Form>) => setF((x) => ({ ...x, ...p }));
  const setMaquinas = (fn: (ms: Maquina[]) => Maquina[]) => setF((x) => ({ ...x, maquinas: fn(x.maquinas) }));

  const revisoes = useMemo(
    () =>
      f.empresaId && f.unidade.trim()
        ? todas.filter((r) => r.empresa_id === f.empresaId && chaveUnidade(r.unidade) === chaveUnidade(f.unidade)).sort((a, b) => b.revisao - a.revisao)
        : [],
    [todas, f.empresaId, f.unidade],
  );

  function escolherEmpresa(v: string | null) {
    const e = empresas.find((x) => x.id_empresa === v);
    setF((x) => ({ ...x, empresaId: v ?? "", endereco: x.endereco.trim() ? x.endereco : enderecoDaEmpresa(e) }));
  }

  function adicionar() {
    setMaquinas((ms) => [...ms, novaMaquina(ms, novoId(), ms[ms.length - 1]?.setor ?? "")]);
  }

  const jaTrazidas = useMemo(() => new Set(f.maquinas.map((m) => m.id_origem_inspecao).filter((x): x is string => !!x)), [f.maquinas]);

  function trazer(escolhidas: MaquinaInspecao[]) {
    const novas = maquinasDaInspecao(escolhidas, f.maquinas, novoId);
    setMaquinas((ms) => [...ms, ...novas]);
    setTrazerAberto(false);
    if (novas.length) toast.success(`${novas.length} máquina${novas.length === 1 ? " trazida" : "s trazidas"} da inspeção. Complete o que faltar e salve.`);
  }

  function mover(i: number, dir: -1 | 1) {
    setMaquinas((ms) => {
      const j = i + dir;
      if (j < 0 || j >= ms.length) return ms;
      const out = [...ms];
      [out[i], out[j]] = [out[j], out[i]];
      return out;
    });
  }

  async function gravar(status: "rascunho" | "finalizado") {
    const pend = status === "finalizado" ? pendenciasParaFinalizar(f) : pendenciasParaSalvar(f);
    if (pend.length) {
      toast.error(pend.join(" "));
      return;
    }
    if (status === "finalizado" && !window.confirm("Finalizar esta relação? Depois de finalizada ela não muda mais; para alterar, crie uma Nova revisão.")) return;
    try {
      const novo = await salvar.mutateAsync({ id: rel?.id ?? null, ...f, status });
      if (!rel) {
        // 0.3.423: criar já liga o contador (só cria dando o play).
        try {
          await iniciar.mutateAsync(novo.id);
          toast.success("Relação criada e tempo contando");
        } catch (err) {
          toast.error(`Relação criada, mas o tempo não iniciou: ${err instanceof Error ? err.message : "erro"}. Dê o play no topo.`);
        }
        router.replace(`/relacao-maquinas/${novo.id}`);
        return;
      }
      toast.success(status === "finalizado" ? "Relação finalizada" : "Relação salva");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível salvar");
    }
  }

  async function criarRevisao() {
    if (!rel) return;
    try {
      const novo = await novaRevisao.mutateAsync(rel);
      toast.success(`${rotuloRevisao(novo.revisao)} criada como rascunho`);
      router.push(`/relacao-maquinas/${novo.id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível criar a revisão");
    }
  }

  async function reabrirRel() {
    if (!rel || !window.confirm("Reabrir esta relação finalizada? Ela volta a rascunho e pode ser alterada (com o play ligado).")) return;
    try {
      await reabrir.mutateAsync(rel.id);
      toast.success("Relação reaberta");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível reabrir");
    }
  }

  async function baixarAssinado() {
    if (!pdfAssinado || !rel) return;
    setBaixandoAssinado(true);
    try {
      await baixarPdfAssinado(pdfAssinado.pdf_path, `relacao-maquinas-${rel.id.slice(0, 8)}-assinada.pdf`);
    } catch {
      toast.error("Não foi possível baixar o PDF assinado.");
    } finally {
      setBaixandoAssinado(false);
    }
  }

  async function apagarRel() {
    if (!rel || !window.confirm(`Apagar a relação "${rel.unidade}" (${rotuloRevisao(rel.revisao)})? Não dá para desfazer.`)) return;
    try {
      await apagar.mutateAsync(rel.id);
      toast.success("Relação apagada");
      router.replace("/relacao-maquinas");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível apagar");
    }
  }

  if (id && isLoading) return <p className="text-sm text-gray-500">Carregando…</p>;
  if (id && !isLoading && !rel) {
    return (
      <div className="glass rounded-2xl p-6 text-sm text-gray-600">
        Relação não encontrada (ou você não tem acesso). <Link href="/relacao-maquinas" className="font-medium text-marca-primary">Voltar à lista</Link>
      </div>
    );
  }

  const ocupado = salvar.isPending || reabrir.isPending || novaRevisao.isPending || apagar.isPending || iniciar.isPending;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex flex-wrap items-center gap-2 text-xl font-bold text-gray-900">
            <Tags className="size-5 text-slate-600" />
            {rel ? `${empresa?.nome_empresa ?? "Relação"} · ${rel.unidade}` : "Nova relação de máquinas"}
            {rel && <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-semibold text-gray-600">{rotuloRevisao(rel.revisao)}</span>}
            {rel && (
              <span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold", finalizado ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800")}>
                {finalizado ? "Finalizado" : "Rascunho"}
              </span>
            )}
          </h1>
          <p className="mt-0.5 text-xs text-gray-400">
            Inventário de máquinas e equipamentos do cliente · NR-12, itens 12.12.7 e 12.12.7.1
            {rel?.atualizado_por ? ` · alterado por ${rel.atualizado_por} em ${new Date(rel.atualizado_em).toLocaleString("pt-BR")}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!somenteLeitura && !rel && (
            <button type="button" disabled={ocupado} onClick={() => void gravar("rascunho")} className="inline-flex items-center gap-1.5 rounded-lg bg-marca-primary px-3 py-1.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50">
              <Play className="size-4" /> Iniciar e criar a relação
            </button>
          )}
          {!somenteLeitura && rel && (
            <TravaCampo ativa={tempo.trava} className="flex flex-wrap items-center gap-2">
              <button type="button" disabled={ocupado || !sujo} onClick={() => void gravar("rascunho")} className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50">
                <Save className="size-4" /> Salvar
              </button>
              <button type="button" disabled={ocupado} onClick={() => void gravar("finalizado")} className="inline-flex items-center gap-1.5 rounded-lg bg-green-700 px-3 py-1.5 text-sm font-semibold text-white hover:bg-green-800 disabled:opacity-50">
                <CheckCircle2 className="size-4" /> Finalizar
              </button>
            </TravaCampo>
          )}
          {rel && <BotaoHistoricoDocumento docTabela="relacao_maquinas" docId={rel.id} />}
          {rel && (
            <BotaoGerarPdf
              label="Gerar PDF"
              disabled={sujo}
              title={sujo ? "Salve antes de gerar o PDF" : undefined}
              apiPdfUrl={`/api/relacao-maquinas/pdf/${rel.id}`}
              assinavel={false}
              registrarPdf={{
                modulo: "relacao_maquinas",
                tipoDocumento: "Relação de Máquinas e Equipamentos",
                idRelatorio: rel.id,
                empresaId: rel.empresa_id,
                empresaNome: empresa?.nome_empresa ?? undefined,
                empresaCnpj: empresa?.cnpj ?? undefined,
                setor: rel.unidade,
                responsavelTecnico: rel.responsavel_tecnico ?? undefined,
              }}
            />
          )}
          {rel && pdfAssinado && (
            <>
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-medium text-emerald-700">
                <BadgeCheck className="size-3.5" /> Assinado em {new Date(pdfAssinado.assinado_em).toLocaleDateString("pt-BR")}
              </span>
              <button type="button" onClick={() => void baixarAssinado()} disabled={baixandoAssinado} className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-60">
                {baixandoAssinado ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />} Baixar PDF assinado
              </button>
            </>
          )}
          {rel && finalizado && podeEditar && (
            <BotaoAssinarPdf
              reAssinatura={!!pdfAssinado}
              defaultSignatoryName={rel.responsavel_tecnico ?? undefined}
              apiPdfUrl={`/api/relacao-maquinas/pdf/${rel.id}`}
              baseCongeladaUrl={pdfCongelado?.pdf_url ?? undefined}
              tabelaNome="relacao_maquinas"
              docId={rel.id}
              onAssinado={recarregarAssinado}
            />
          )}
          {rel && finalizado && podeEditar && (
            <button type="button" disabled={ocupado} onClick={() => void criarRevisao()} className="inline-flex items-center gap-1.5 rounded-lg bg-marca-primary px-3 py-1.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50">
              <CopyPlus className="size-4" /> Nova revisão
            </button>
          )}
          {rel && podeReabrir && (
            <button type="button" disabled={ocupado} onClick={() => void reabrirRel()} title={supervisor ? "Reabrir (supervisão)" : "Reabrir a sua relação"} className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50">
              <LockOpen className="size-4" /> Reabrir
            </button>
          )}
          {rel && isAdmin && (
            <button type="button" disabled={ocupado} onClick={() => void apagarRel()} className="rounded-lg p-2 text-gray-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-50" aria-label="Apagar relação" title="Apagar (só Admin)">
              <Trash2 className="size-4" />
            </button>
          )}
        </div>
      </div>

      {/* 0.3.423: tempo de trabalho na relação — o mesmo painel da AEP/AET e do tempo de campo. */}
      {rel && !tempo.carregando && (tempo.aponta || supervisor) && !(finalizado && tempo.sessoes.length === 0) && (
        <PainelTempoDocumento
          fonte="relacao_maquinas"
          idInspecao={rel.id}
          sessoes={sessoesVistas}
          idUsuario={user?.id_usuario}
          podeApontar={tempo.aponta && podeEditar && !finalizado}
          podeCorrigir={supervisor}
          concluidaEm={rel.finalizado_em ?? null}
          entregue={finalizado}
        />
      )}
      {rel && tempo.trava && (
        <p className="flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          <Timer className="size-3.5" /> Dê o play no contador de tempo (Iniciar ou Retomar, acima) para editar a relação. O tempo de trabalho precisa estar contando.
        </p>
      )}
      {!rel && podeEditar && (
        <p className="flex items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-900">
          <Timer className="size-3.5" /> Escolha a empresa e a unidade e clique em <b>Iniciar e criar a relação</b>: o contador de tempo começa junto, e aí você inclui as máquinas.
        </p>
      )}

      {finalizado && (
        <p className="flex items-center gap-1.5 rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-xs text-green-900">
          <Lock className="size-3.5" /> Finalizada em {fmtData(rel?.finalizado_em)}: a relação ficou guardada como foi entregue. Para alterar, use Nova revisão.
        </p>
      )}

      <TravaCampo ativa={tempo.trava} className="space-y-5">
      {/* Identificação */}
      <section className="glass rounded-2xl p-4">
        <fieldset disabled={somenteLeitura} className="grid min-w-0 gap-3 md:grid-cols-2 lg:grid-cols-4">
          <div className="lg:col-span-2">
            <span className={lbl}>Empresa</span>
            {somenteLeitura || rel ? (
              <input className={campo} value={empresa?.nome_empresa ?? "—"} disabled aria-label="Empresa" />
            ) : (
              <SelectBusca
                value={f.empresaId}
                onChange={escolherEmpresa}
                opcoes={empresas.map((e) => ({ value: e.id_empresa, label: e.nome_empresa, detalhe: e.cnpj ?? undefined }))}
                placeholder="Escolha a empresa"
                ariaLabel="Empresa"
              />
            )}
          </div>
          <div className="lg:col-span-2">
            <span className={lbl}>Unidade / local</span>
            <input className={campo} value={f.unidade} onChange={(e) => mudar({ unidade: e.target.value })} placeholder="ex.: Loja Várzea, Galpão 1" aria-label="Unidade ou local" disabled={somenteLeitura || !!rel} maxLength={200} />
          </div>
          <div className="md:col-span-2 lg:col-span-4">
            <span className={lbl}>Endereço (sai no cabeçalho do PDF)</span>
            <input className={campo} value={f.endereco} onChange={(e) => mudar({ endereco: e.target.value })} placeholder="Vem do cadastro da empresa; ajuste se for outra unidade" aria-label="Endereço" maxLength={500} />
          </div>
          <div className="lg:col-span-2">
            <span className={lbl}>Responsável técnico</span>
            {contas.length > 0 && !somenteLeitura ? (
              <UsuarioCombobox
                usuarios={contas}
                value={contas.find((c) => c.nome.toLowerCase() === f.responsavel.trim().toLowerCase())?.email ?? ""}
                placeholder="Digite e selecione o técnico"
                incluirVazio
                vazioLabel="Nenhum técnico"
                onChange={(email) => mudar({ responsavel: contas.find((c) => c.email.toLowerCase() === email.toLowerCase())?.nome ?? "" })}
              />
            ) : (
              <input className={campo} value={f.responsavel} onChange={(e) => mudar({ responsavel: e.target.value })} aria-label="Responsável técnico" />
            )}
            {contas.length > 0 && !somenteLeitura && f.responsavel.trim() && !contas.some((c) => c.nome.toLowerCase() === f.responsavel.trim().toLowerCase()) && (
              <p className="mt-1 text-xs text-amber-700">
                Nome gravado fora da lista: <strong>{f.responsavel}</strong>. Selecione a pessoa para padronizar.
              </p>
            )}
          </div>
          <div>
            <span className={lbl}>Data do levantamento</span>
            <input type="date" className={campo} value={f.dataLevantamento} onChange={(e) => mudar({ dataLevantamento: e.target.value || hoje() })} aria-label="Data do levantamento" />
          </div>
          <div className="md:col-span-2 lg:col-span-4">
            <span className={lbl}>Observações (saem no PDF)</span>
            <textarea className={cn(campo, "min-h-[50px]")} value={f.observacoes} onChange={(e) => mudar({ observacoes: e.target.value })} aria-label="Observações" maxLength={2000} />
          </div>
        </fieldset>
        {rel && !finalizado && <p className="mt-2 text-[11px] text-gray-400">Empresa e unidade não mudam depois de salvo: para outra unidade, crie uma nova relação.</p>}
      </section>

      {/* Máquinas (0.3.423: só depois de criada, com o tempo contando) */}
      {rel && (
      <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-gray-900">
          Máquinas e equipamentos <span className="font-normal text-gray-500">({f.maquinas.length})</span>
        </h2>
        <p className="text-[11px] text-gray-500">
          <b>N/I</b> = Não identificado · <b>*</b> = dado do manual do fabricante · <b>**</b> = dado da etiqueta de outra máquina do mesmo fabricante
        </p>
      </div>

      {f.maquinas.length === 0 && (
        <div className="glass rounded-2xl p-6 text-center text-sm text-gray-500">Nenhuma máquina ainda. {podeEditar && !somenteLeitura ? "Use “Trazer máquinas da inspeção” ou “Adicionar máquina”." : ""}</div>
      )}

      <div className="space-y-4">
        {f.maquinas.map((m, i) => (
          <CartaoMaquina
            key={m.id}
            m={m}
            outras={f.maquinas}
            empresaId={f.empresaId}
            somenteLeitura={somenteLeitura}
            primeira={i === 0}
            ultima={i === f.maquinas.length - 1}
            onChange={(nova) => setMaquinas((ms) => ms.map((x) => (x.id === m.id ? nova : x)))}
            onMover={(dir) => mover(i, dir)}
            onDuplicar={() => setMaquinas((ms) => [...ms.slice(0, i + 1), duplicarMaquina(m, ms, novoId()), ...ms.slice(i + 1)])}
            apreciacao={apreciacaoLida ? situacaoApreciacao(m, fichasApreciacao ?? []) : undefined}
            onRemover={() => {
              if (window.confirm(`Remover ${m.tag}${m.nome ? ` (${m.nome})` : ""} da relação?`)) setMaquinas((ms) => ms.filter((x) => x.id !== m.id));
            }}
          />
        ))}
      </div>

      {!somenteLeitura && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => (f.empresaId ? setTrazerAberto(true) : toast.error("Escolha a empresa antes."))}
            className="inline-flex items-center gap-1.5 rounded-lg border border-marca-primary bg-white px-4 py-2 text-sm font-semibold text-marca-primary hover:bg-gray-50"
          >
            <ClipboardCheck className="size-4" /> Trazer máquinas da inspeção
          </button>
          <button type="button" onClick={adicionar} className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-gray-400 bg-white px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50">
            <Plus className="size-4" /> Adicionar máquina
          </button>
        </div>
      )}
      {f.empresaId && (
        <TrazerDaInspecao open={trazerAberto} onClose={() => setTrazerAberto(false)} empresaId={f.empresaId} jaTrazidas={jaTrazidas} onTrazer={trazer} />
      )}
      </>
      )}
      </TravaCampo>

      {revisoes.length > 0 && (
        <section className="glass rounded-2xl p-4">
          <h3 className="mb-2 flex items-center gap-1.5 text-sm font-bold text-gray-900">
            <History className="size-4 text-gray-400" /> Revisões desta unidade
          </h3>
          <ul className="divide-y divide-gray-100 text-sm">
            {revisoes.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-1.5">
                <Link href={`/relacao-maquinas/${r.id}`} className={cn("font-medium hover:underline", r.id === rel?.id ? "text-slate-700" : "text-marca-primary")}>
                  {rotuloRevisao(r.revisao)} · {fmtData(r.data_levantamento)}
                  {r.id === rel?.id ? " (esta)" : ""}
                </Link>
                <span className="text-xs text-gray-500">
                  {r.status === "finalizado" ? "Finalizado" : "Rascunho"} · {r.qtd_maquinas} máquina{r.qtd_maquinas === 1 ? "" : "s"} · {r.atualizado_por ?? "—"}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
