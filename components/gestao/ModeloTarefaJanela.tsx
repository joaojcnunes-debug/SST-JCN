"use client";

import { Fragment, useEffect, useMemo, useState, type ReactNode } from "react";
import toast from "react-hot-toast";
import {
  Loader2, Plus, X, Columns3, UserRound, Users, Flag, MapPin, Package, Building2, Tag, CalendarCheck, Hourglass, Gauge,
  ListChecks, List, PanelRightClose, PanelRightOpen, Star, GripVertical,
} from "lucide-react";
import Modal from "@/components/ui/Modal";
import EmpresaSelect from "@/components/empresas/EmpresaSelect";
import MultiChipInput from "@/components/ui/MultiChipInput";
import UsuarioCombobox from "@/components/gestao/UsuarioCombobox";
import AvatarPessoa from "@/components/gestao/AvatarPessoa";
import CampoInput from "@/components/gestao/CampoInput";
import ListaSuspensaMultipla from "@/components/gestao/ListaSuspensaMultipla";
import CriarCampoTarefa from "@/components/gestao/CriarCampoTarefa";
import { LinhaCampo } from "@/components/gestao/TarefaModal";
import { confirmar } from "@/components/ui/confirm";
import { useUserStore } from "@/lib/store";
import {
  PRIORIDADES, useAutomacoes, useCamposQuadro, useEquipeDaLista, useLayoutTarefa, useProdutosCatalogo, useQuadros, useSalvarModelo,
  useSalvarLayoutTarefa, useUsuarios, type GestaoSubtarefaModelo, type ItemModelo, type PrioridadeTarefa,
} from "@/lib/hooks/useGestao";
import { emailsDaLista, pessoasDaLista } from "@/lib/gestao/pessoas-da-lista";
import { CAMPO_PRODUTOS_ID, REGIOES, comRegiao, opcoesComMarcados, regiaoDasEtiquetas } from "@/lib/gestao/regiao-produtos";
import { DIVISORIA, idDoCampo, limparDivisorias, moverPara, paraGravar, resolverLayout } from "@/lib/gestao/layout-tarefa";
import { limparValoresModelo } from "@/lib/gestao/modelos";

type Aba = "descricao" | "subtarefas" | "checklist";

const caixaPainel =
  "rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-sm focus:border-marca-primary focus:outline-none focus:ring-1 focus:ring-marca-primary/30 disabled:bg-gray-50";
const linhaCls = "flex-1 rounded-md border border-gray-200 px-2 py-1.5 text-sm focus:border-marca-primary focus:outline-none";
/** Na janela do modelo não entram Status, Início e Recorrência (são da tarefa, não do modelo). */
const FORA_DO_MODELO = new Set(["inicio", "recorrencia"]);
const vazio = (v: unknown) => v == null || v === "" || v === false || (Array.isArray(v) && v.length === 0);

/**
 * 0.3.393 (banco v409; Etapa B, pedido de 08/12): o modelo de tarefa editado na MESMA janela da Nova tarefa — o nome
 * do modelo no lugar do título, as abas Descrição/Subtarefas/Checklist e, à direita, os campos da tarefa padrão da
 * lista, na mesma ordem. Prazo vira "N dias depois de criar". Não tem Status, Início nem Recorrência.
 * `modelo` null = modelo novo (só é criado ao salvar).
 */
export default function ModeloTarefaJanela({
  open, onClose, idQuadro, modelo, modelos, etiquetasSugeridas = [], podeConfigurar = false,
}: {
  open: boolean;
  onClose: () => void;
  idQuadro: string;
  modelo: GestaoSubtarefaModelo | null;
  /** Os modelos da lista: para o aviso do padrão. */
  modelos: GestaoSubtarefaModelo[];
  etiquetasSugeridas?: string[];
  /** 0.3.394: Gestor da lista — arrasta os campos e vê "+ Criar campo" (mudam a tarefa padrão da lista, como na tarefa). */
  podeConfigurar?: boolean;
}) {
  const salvar = useSalvarModelo();
  const { data: automacoes = [] } = useAutomacoes(open ? idQuadro : null);
  const { data: camposLista = [] } = useCamposQuadro(open ? idQuadro : null);
  const { data: heranca } = useLayoutTarefa(open ? idQuadro : null);
  const { data: quadros } = useQuadros();
  const { data: usuarios = [] } = useUsuarios();
  const { data: equipe, isError: semEquipe } = useEquipeDaLista(open ? idQuadro : null);
  const meuEmail = useUserStore((s) => s.user?.email ?? null);
  const campoProdutos = camposLista.find((c) => c.id === CAMPO_PRODUTOS_ID) ?? null;
  const { data: catalogoProdutos = [] } = useProdutosCatalogo(open && !campoProdutos);
  const daLista = useMemo(() => emailsDaLista(equipe, idQuadro, semEquipe), [equipe, idQuadro, semEquipe]);
  const usuariosDaLista = useMemo(() => pessoasDaLista(usuarios, daLista, [], meuEmail), [usuarios, daLista, meuEmail]);
  const nomeDe = (em: string) => usuarios.find((u) => u.email.toLowerCase() === em.toLowerCase())?.nome ?? em;
  const nomeQuadro = quadros?.find((q) => q.id_quadro === idQuadro)?.nome ?? null;
  const camposGrade = camposLista.filter((c) => c.id !== CAMPO_PRODUTOS_ID);
  const layout = resolverLayout(heranca?.efetivo ?? null, camposGrade);
  // 0.3.394 (pedido de 09/12): arrastar os campos e criar campo aqui mesmo, como na janela da tarefa. A ordem e o campo
  // novo valem para a lista toda (é a tarefa padrão dela), não só para o modelo.
  const salvarLayout = useSalvarLayoutTarefa();
  const [arrastando, setArrastando] = useState<number | null>(null);
  const [soltarEm, setSoltarEm] = useState<{ i: number; depois: boolean } | null>(null);
  function soltarCampo(alvo: number, depois: boolean) {
    const de = arrastando;
    setArrastando(null);
    setSoltarEm(null);
    if (de == null || de === alvo) return;
    salvarLayout.mutate({ idQuadro, layout: paraGravar(moverPara(layout, de, alvo, depois), camposGrade, heranca?.herdado ?? null) });
  }

  const [aba, setAba] = useState<Aba>("descricao");
  const [painelAberto, setPainelAberto] = useState(true);
  const [titulo, setTitulo] = useState("");
  const [slug, setSlug] = useState("");
  const [naCriacao, setNaCriacao] = useState(true);
  const [padrao, setPadrao] = useState(false);
  const [descricao, setDescricao] = useState("");
  const [itens, setItens] = useState<ItemModelo[]>([]);
  const [checklist, setChecklist] = useState<string[]>([]);
  const [prioridade, setPrioridade] = useState<PrioridadeTarefa | "">("");
  const [etiquetas, setEtiquetas] = useState<string[]>([]);
  const [prazoDias, setPrazoDias] = useState("");
  const [prazoUteis, setPrazoUteis] = useState(false);
  const [campos, setCampos] = useState<Record<string, unknown>>({});
  const [responsaveis, setResponsaveis] = useState<string[]>([]);
  const [seguidores, setSeguidores] = useState<string[]>([]);
  const [idEmpresa, setIdEmpresa] = useState<string | null>(null);
  const [estH, setEstH] = useState("");
  const [estM, setEstM] = useState("");
  const [pontos, setPontos] = useState("");

  useEffect(() => {
    if (!open) return;
    const v = modelo?.valores ?? {};
    setAba("descricao");
    setTitulo(modelo?.titulo ?? "");
    setSlug(modelo?.slug ?? `modelo-${Date.now().toString(36)}`);
    setNaCriacao(modelo?.na_criacao ?? true);
    setPadrao(modelo?.padrao ?? false);
    setDescricao(modelo?.descricao ?? "");
    setItens(modelo?.itens ?? []);
    setChecklist(modelo?.checklist ?? []);
    setPrioridade(modelo?.prioridade ?? "");
    setEtiquetas(modelo?.etiquetas ?? []);
    setPrazoDias(modelo?.prazo_dias != null ? String(modelo.prazo_dias) : "");
    setPrazoUteis(modelo?.prazo_uteis ?? false);
    setCampos({ ...(modelo?.campos ?? {}) });
    setResponsaveis(v.responsaveis ?? []);
    setSeguidores(v.seguidores ?? []);
    setIdEmpresa(v.id_empresa ?? null);
    setEstH(v.estimativa_min ? String(Math.floor(v.estimativa_min / 60)) : "");
    setEstM(v.estimativa_min ? String(v.estimativa_min % 60) : "");
    setPontos(v.pontos != null ? String(v.pontos) : "");
  }, [open, modelo]);

  const regiao = regiaoDasEtiquetas(etiquetas);
  const produtos = Array.isArray(campos[CAMPO_PRODUTOS_ID]) ? (campos[CAMPO_PRODUTOS_ID] as string[]) : [];
  const outroPadrao = modelos.find((m) => m.padrao && m.id !== modelo?.id);
  const corPrioridade = PRIORIDADES.find((p) => p.value === prioridade)?.cor ?? "#cbd5e1";

  function automacoesQueUsam(s: string): number {
    return automacoes.filter((a) => {
      const acoes = a.acoes?.length ? a.acoes : a.acao ? [a.acao] : [];
      return acoes.some((x) => x?.tipo === "criar_subtarefas_modelo" && x.modelo_slug === s);
    }).length;
  }

  async function handleSalvar() {
    const s = slug.trim();
    if (!s) { toast.error("Informe um identificador."); return; }
    if (modelos.some((m) => m.slug === s && m.id !== modelo?.id)) { toast.error(`Já existe um modelo com o identificador "${s}" nesta lista.`); return; }
    // Trocar o identificador quebra em silêncio as automações que apontam para o antigo: pede confirmação.
    if (modelo && modelo.slug !== s) {
      const n = automacoesQueUsam(modelo.slug);
      const ok = await confirmar({
        title: "Trocar o identificador do modelo?",
        description: n > 0
          ? `${n === 1 ? "1 automação desta lista usa" : `${n} automações desta lista usam`} o código "${modelo.slug}" e ${n === 1 ? "vai parar" : "vão parar"} de criar subtarefas até você escolher o modelo de novo nelas.`
          : `Automações que usam o código antigo "${modelo.slug}" vão parar de criar subtarefas. Nenhuma automação desta lista usa esse código agora.`,
        confirmLabel: "Trocar mesmo assim",
      });
      if (!ok) return;
    }
    const dias = prazoDias.trim() === "" ? null : Math.min(365, Math.max(0, parseInt(prazoDias, 10) || 0));
    const est = (parseInt(estH || "0", 10) || 0) * 60 + (parseInt(estM || "0", 10) || 0);
    salvar.mutate(
      {
        ...(modelo ? { id: modelo.id } : {}),
        id_quadro: idQuadro,
        slug: s,
        titulo: titulo.trim() || "Modelo",
        itens: itens.filter((i) => i.texto.trim()),
        descricao: descricao.trim() || null,
        checklist: checklist.map((t) => t.trim()).filter(Boolean),
        prioridade: prioridade || null,
        etiquetas: [...new Set(etiquetas.map((t) => t.trim()).filter(Boolean))],
        prazo_dias: dias,
        prazo_uteis: prazoUteis,
        na_criacao: naCriacao || padrao,
        campos: Object.fromEntries(Object.entries(campos).filter(([, v]) => !vazio(v))),
        padrao,
        valores: limparValoresModelo({
          responsaveis, seguidores, id_empresa: idEmpresa, estimativa_min: est || null,
          pontos: pontos.trim() === "" ? null : Number(pontos),
        }),
      },
      { onSuccess: () => { toast.success(modelo ? "Modelo salvo" : "Modelo criado"); onClose(); } },
    );
  }

  function pessoas(rotulo: string, emails: string[], setEmails: (f: (s: string[]) => string[]) => void, lista: { nome: string; email: string }[], destaque: boolean, aoAdicionar?: (em: string) => void) {
    return (
      <div className="space-y-1.5">
        {emails.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {emails.map((em) => (
              <span key={em} className={`inline-flex items-center gap-1 rounded-full py-0.5 pl-1 pr-2 text-xs font-medium ${destaque ? "bg-marca-light text-marca-primary" : "bg-gray-100 text-gray-700"}`}>
                <AvatarPessoa nome={nomeDe(em)} email={em} className="size-5 text-[9px]" />
                {nomeDe(em)}
                <button type="button" aria-label={`Remover ${rotulo.toLowerCase()} ${nomeDe(em)}`} onClick={() => setEmails((s) => s.filter((x) => x !== em))} className="text-gray-400 hover:text-red-600">
                  <X className="size-3" />
                </button>
              </span>
            ))}
          </div>
        )}
        <UsuarioCombobox
          usuarios={lista.filter((u) => !emails.includes(u.email.toLowerCase()))}
          value=""
          onChange={(em) => {
            if (!em) return;
            const e = em.toLowerCase();
            setEmails((s) => [...new Set([...s, e])]);
            aoAdicionar?.(e);
          }}
          placeholder={`Adicionar ${rotulo.toLowerCase()}…`}
          className={`${caixaPainel} w-full`}
        />
      </div>
    );
  }

  /** A linha `k` da coluna da direita, na ordem da tarefa padrão da lista. */
  function linha(k: string): ReactNode {
    const id = idDoCampo(k);
    if (id) {
      const c = camposGrade.find((x) => x.id === id);
      if (!c) return null;
      return (
        <LinhaCampo icone={List} rotulo={c.nome} campo={`campo-${c.id}`} largo={c.tipo === "multi"}>
          <CampoInput campo={c} value={campos[c.id]} onChange={(v) => setCampos((s) => ({ ...s, [c.id]: v }))} />
        </LinhaCampo>
      );
    }
    switch (k) {
      case "responsavel":
        return (
          <LinhaCampo icone={UserRound} rotulo={responsaveis.length > 1 ? `Responsáveis (${responsaveis.length})` : "Responsável"}>
            {pessoas("Responsável", responsaveis, setResponsaveis, usuariosDaLista, true, (e) => setSeguidores((s) => s.filter((x) => x !== e)))}
          </LinhaCampo>
        );
      case "seguidores":
        return (
          <LinhaCampo icone={Users} rotulo="Seguidores">
            {pessoas("Seguidor", seguidores, setSeguidores, usuarios.filter((u) => !responsaveis.includes(u.email.toLowerCase())), false)}
          </LinhaCampo>
        );
      case "prioridade":
        return (
          <LinhaCampo icone={Flag} rotulo="Prioridade">
            <div className="flex items-center gap-2">
              <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: corPrioridade }} aria-hidden />
              <select value={prioridade} onChange={(e) => setPrioridade(e.target.value as PrioridadeTarefa | "")} aria-label="Prioridade" className={`${caixaPainel} w-full`}>
                <option value="">Não muda</option>
                {PRIORIDADES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
              </select>
            </div>
          </LinhaCampo>
        );
      case "regiao":
        return (
          <LinhaCampo icone={MapPin} rotulo="Região">
            <select value={regiao ?? ""} onChange={(e) => setEtiquetas((s) => comRegiao(s, e.target.value || null))} aria-label="Região" className={`${caixaPainel} w-full`}>
              <option value="">Não muda</option>
              {REGIOES.map((r) => <option key={r.tag} value={r.tag}>{r.label}</option>)}
            </select>
          </LinhaCampo>
        );
      case "produtos":
        return (
          <LinhaCampo icone={Package} rotulo="Produtos">
            <ListaSuspensaMultipla
              opcoes={opcoesComMarcados(campoProdutos?.opcoes ?? catalogoProdutos, produtos)}
              valor={produtos}
              onChange={(v) => setCampos((s) => ({ ...s, [CAMPO_PRODUTOS_ID]: v }))}
            />
          </LinhaCampo>
        );
      case "empresa":
        return (
          <LinhaCampo icone={Building2} rotulo="Empresa">
            <EmpresaSelect value={idEmpresa} onChange={(v) => setIdEmpresa(v || null)} allowAll placeholder="Buscar empresa…" />
          </LinhaCampo>
        );
      case "etiquetas":
        return (
          <LinhaCampo icone={Tag} rotulo="Etiquetas">
            <MultiChipInput value={etiquetas} onChange={setEtiquetas} sugestoes={etiquetasSugeridas} placeholder="Adicionar etiqueta…" />
          </LinhaCampo>
        );
      case "termino":
        return (
          <LinhaCampo icone={CalendarCheck} rotulo="Término">
            <div className="flex flex-wrap items-center gap-1.5 text-sm text-gray-600">
              <input inputMode="numeric" value={prazoDias} onChange={(e) => setPrazoDias(e.target.value.replace(/\D/g, "").slice(0, 3))} placeholder="—" aria-label="Prazo em dias" className={`${caixaPainel} w-16`} />
              <select value={prazoUteis ? "uteis" : "corridos"} onChange={(e) => setPrazoUteis(e.target.value === "uteis")} aria-label="Tipo de dia" className={caixaPainel}>
                <option value="corridos">dias corridos</option>
                <option value="uteis">dias úteis</option>
              </select>
            </div>
            <p className="mt-0.5 text-[11px] text-gray-400">depois de criar a tarefa (vazio = não muda)</p>
          </LinhaCampo>
        );
      case "estimativa":
        return (
          <LinhaCampo icone={Hourglass} rotulo="Estimativa">
            <div className="flex items-center gap-1.5 text-sm text-gray-600">
              <input type="number" min="0" value={estH} onChange={(e) => setEstH(e.target.value)} aria-label="Horas estimadas" className={`${caixaPainel} w-16`} /> h
              <input type="number" min="0" max="59" value={estM} onChange={(e) => setEstM(e.target.value)} aria-label="Minutos estimados" className={`${caixaPainel} w-16`} /> min
            </div>
          </LinhaCampo>
        );
      case "pontos":
        return (
          <LinhaCampo icone={Gauge} rotulo="Pontos">
            <input type="number" min="0" value={pontos} onChange={(e) => setPontos(e.target.value)} placeholder="—" aria-label="Pontos (esforço)" className={`${caixaPainel} w-24`} />
          </LinhaCampo>
        );
      case "checklist":
        return (
          <LinhaCampo icone={ListChecks} rotulo="Checklist">
            <button type="button" onClick={() => setAba("checklist")} className="py-1.5 text-sm font-semibold text-marca-primary hover:underline">
              {checklist.filter((t) => t.trim()).length ? `${checklist.filter((t) => t.trim()).length} item(ns)` : "Adicionar"}
            </button>
          </LinhaCampo>
        );
      default:
        return null;
    }
  }

  const abas: { id: Aba; rotulo: string; contagem?: number }[] = [
    { id: "descricao", rotulo: "Descrição" },
    { id: "subtarefas", rotulo: "Subtarefas", contagem: itens.length },
    { id: "checklist", rotulo: "Checklist", contagem: checklist.length },
  ];

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={modelo ? "Editar modelo de tarefa" : "Novo modelo de tarefa"}
      size="amplo"
      corpoClassName="flex min-h-0 flex-1 flex-col overflow-y-auto lg:flex-[0_1_78vh] lg:flex-row lg:overflow-hidden"
      footer={
        <div className="flex items-center justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm text-gray-600 hover:bg-gray-100">Cancelar</button>
          <button type="button" onClick={handleSalvar} disabled={salvar.isPending} className="inline-flex items-center gap-2 rounded-lg bg-marca-primary px-5 py-2 text-sm font-semibold text-white hover:bg-marca-accent disabled:opacity-50">
            {salvar.isPending && <Loader2 className="size-4 animate-spin" />}
            Salvar modelo
          </button>
        </div>
      }
    >
      {/* Coluna da esquerda: nome do modelo, identificador e opções, e as abas. */}
      <div className="flex min-w-0 flex-1 flex-col lg:min-h-0">
        <div className="px-6 pt-5">
          <input
            value={titulo}
            onChange={(e) => setTitulo(e.target.value)}
            placeholder="Nome do modelo (vira o título da tarefa)"
            aria-label="Nome do modelo"
            autoFocus={!modelo}
            className="-mx-2 w-[calc(100%+1rem)] rounded-md border border-transparent bg-transparent px-2 py-1 text-xl font-semibold text-gray-900 placeholder:font-normal placeholder:text-gray-400 hover:border-gray-200 focus:border-marca-primary focus:outline-none focus:ring-1 focus:ring-marca-primary/30"
          />
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg bg-gray-50 px-3 py-2 text-sm text-gray-700">
            <label className="flex items-center gap-1.5 text-xs text-gray-600">
              Identificador (automações)
              <input value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="ex.: visita-tecnica" aria-label="Identificador" className="w-40 rounded-md border border-gray-300 bg-white px-2 py-1 font-mono text-xs focus:border-marca-primary focus:outline-none" />
            </label>
            <label className="flex items-center gap-1.5">
              <input type="checkbox" checked={naCriacao || padrao} disabled={padrao} onChange={(e) => setNaCriacao(e.target.checked)} className="size-4 accent-marca-primary" />
              Aparece em <b>Usar modelo</b>
            </label>
            <label className="flex items-center gap-1.5">
              <input type="checkbox" checked={padrao} onChange={(e) => setPadrao(e.target.checked)} className="size-4 accent-marca-primary" />
              <Star className="size-3.5 text-amber-500" aria-hidden /> <b>Padrão desta lista</b>
            </label>
            {padrao && outroPadrao && (
              <p className="w-full text-xs text-amber-700">Hoje o padrão é &quot;{outroPadrao.titulo}&quot;; ao salvar, este passa a ser o padrão no lugar dele.</p>
            )}
          </div>
        </div>

        <div className="mt-3 flex items-end gap-2 border-b border-gray-200 px-6">
          <div role="tablist" aria-label="Seções do modelo" className="flex min-w-0 flex-1 gap-0.5 overflow-x-auto">
            {abas.map((a) => (
              <button
                key={a.id}
                type="button"
                role="tab"
                aria-selected={aba === a.id}
                onClick={() => setAba(a.id)}
                className={`-mb-px flex shrink-0 items-center gap-1.5 border-b-2 px-1.5 py-2 text-[13px] font-medium transition ${
                  aba === a.id ? "border-marca-primary text-marca-primary" : "border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700"
                }`}
              >
                {a.rotulo}
                {a.contagem ? <span className="rounded-full bg-gray-100 px-1.5 text-[11px] font-semibold text-gray-500">{a.contagem}</span> : null}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setPainelAberto((v) => !v)}
            aria-expanded={painelAberto}
            aria-label={painelAberto ? "Esconder os campos" : "Mostrar os campos"}
            title={painelAberto ? "Esconder os campos" : "Mostrar os campos"}
            className="mb-1 hidden size-8 shrink-0 items-center justify-center rounded-lg text-gray-400 transition hover:bg-gray-100 hover:text-gray-700 lg:flex"
          >
            {painelAberto ? <PanelRightClose className="size-4" /> : <PanelRightOpen className="size-4" />}
          </button>
        </div>

        <div role="tabpanel" className="px-6 py-5 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
          {aba === "descricao" && (
            <div>
              <span className="mb-1 block text-xs font-medium text-gray-600">Descrição</span>
              <textarea value={descricao} onChange={(e) => setDescricao(e.target.value)} rows={12} placeholder="O passo a passo, o que levar, com quem falar…" aria-label="Descrição" className="w-full resize-y rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-marca-primary focus:outline-none" />
            </div>
          )}
          {aba === "subtarefas" && (
            <div className="space-y-1.5">
              <p className="mb-2 text-xs text-gray-500">Entram na tarefa criada com o modelo. As automações com este identificador criam só estas subtarefas.</p>
              {itens.map((it, i) => (
                <div key={i} className="flex items-center gap-2">
                  <input value={it.texto} onChange={(e) => setItens((l) => l.map((x, j) => (j === i ? { ...x, texto: e.target.value } : x)))} placeholder="Texto da subtarefa" aria-label={`Subtarefa ${i + 1}`} className={linhaCls} />
                  <input value={it.etapa ?? ""} onChange={(e) => setItens((l) => l.map((x, j) => (j === i ? { ...x, etapa: e.target.value || null } : x)))} placeholder="etapa (opc.)" aria-label={`Etapa da subtarefa ${i + 1}`} className="w-32 rounded-md border border-gray-200 px-2 py-1.5 text-sm focus:border-marca-primary focus:outline-none" />
                  <button type="button" onClick={() => setItens((l) => l.filter((_, j) => j !== i))} className="text-gray-300 hover:text-red-600" aria-label="Tirar subtarefa"><X className="size-4" /></button>
                </div>
              ))}
              <button type="button" onClick={() => setItens((l) => [...l, { texto: "", etapa: null, tipo: null }])} className="inline-flex items-center gap-1 text-sm font-medium text-marca-primary hover:underline">
                <Plus className="size-4" /> Adicionar subtarefa
              </button>
            </div>
          )}
          {aba === "checklist" && (
            <div className="space-y-1.5">
              {checklist.map((t, i) => (
                <div key={i} className="flex items-center gap-2">
                  <input value={t} onChange={(e) => setChecklist((l) => l.map((x, j) => (j === i ? e.target.value : x)))} placeholder="Item a marcar" aria-label={`Item ${i + 1} do checklist`} className={linhaCls} />
                  <button type="button" onClick={() => setChecklist((l) => l.filter((_, j) => j !== i))} className="text-gray-300 hover:text-red-600" aria-label="Tirar item"><X className="size-4" /></button>
                </div>
              ))}
              <button type="button" onClick={() => setChecklist((l) => [...l, ""])} className="inline-flex items-center gap-1 text-sm font-medium text-marca-primary hover:underline">
                <Plus className="size-4" /> Adicionar item
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Coluna da direita: os campos da tarefa padrão da lista, na mesma ordem da tarefa. */}
      <aside aria-label="Campos do modelo" className={`shrink-0 border-t border-gray-200 bg-gray-50 px-5 py-4 lg:w-[27rem] lg:overflow-y-auto lg:border-l lg:border-t-0 ${painelAberto ? "" : "lg:hidden"}`}>
        <p className="mb-2 text-[11px] text-gray-500">O que ficar vazio não muda a Nova tarefa. O que a pessoa já preencheu fica.</p>
        <div className="space-y-0.5">
          {nomeQuadro && (
            <LinhaCampo icone={Columns3} rotulo="Quadro">
              <p className="truncate py-1.5 text-sm font-medium text-gray-800" title={nomeQuadro}>{nomeQuadro}</p>
            </LinhaCampo>
          )}
          {limparDivisorias(
            layout.map((it, idx) => ({ ...it, idx })).filter((it) => it.k === DIVISORIA || (it.v !== false && !FORA_DO_MODELO.has(it.k))),
          ).map((it, i) => {
            const chave = it.k === DIVISORIA ? `divisoria-${i}` : it.k;
            const conteudo = it.k === DIVISORIA ? <hr className="!my-3 border-gray-200" /> : linha(it.k);
            if (!podeConfigurar) return <Fragment key={chave}>{conteudo}</Fragment>;
            // A alça aparece ao passar o mouse; a linha azul mostra onde o campo vai entrar.
            const marca = soltarEm?.i === it.idx && arrastando !== it.idx ? (soltarEm.depois ? "border-b-2 border-b-marca-primary" : "border-t-2 border-t-marca-primary") : "border-y-2 border-y-transparent";
            return (
              <div
                key={chave}
                className={`group/arrastar relative -ml-5 pl-5 ${marca} ${arrastando === it.idx ? "opacity-40" : ""}`}
                onDragOver={(e) => {
                  if (arrastando == null) return;
                  e.preventDefault();
                  const r = e.currentTarget.getBoundingClientRect();
                  const depois = e.clientY > r.top + r.height / 2;
                  if (soltarEm?.i !== it.idx || soltarEm.depois !== depois) setSoltarEm({ i: it.idx, depois });
                }}
                onDrop={(e) => { e.preventDefault(); soltarCampo(it.idx, soltarEm?.depois ?? false); }}
              >
                <span
                  draggable
                  onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", it.k); setArrastando(it.idx); }}
                  onDragEnd={() => { setArrastando(null); setSoltarEm(null); }}
                  title={it.k === DIVISORIA ? "Arraste para mover a divisória" : "Arraste para mudar a ordem (vale para a lista toda)"}
                  aria-label="Arrastar para mudar a ordem"
                  className={`absolute left-0 ${it.k === DIVISORIA ? "top-1" : "top-2"} cursor-grab rounded p-0.5 text-gray-300 opacity-0 transition hover:bg-gray-100 hover:text-gray-500 focus:opacity-100 group-hover/arrastar:opacity-100 active:cursor-grabbing`}
                >
                  <GripVertical className="size-3.5" />
                </span>
                {conteudo}
              </div>
            );
          })}
        </div>
        {/* 0.3.394: o Gestor da lista cria o campo aqui mesmo (entra na tarefa padrão da lista e já aparece no modelo). */}
        {podeConfigurar && (
          <CriarCampoTarefa idQuadro={idQuadro} campos={camposLista} camposGrade={camposGrade} layoutSalvo={heranca?.efetivo ?? null} herdado={heranca?.herdado ?? null} />
        )}
      </aside>
    </Modal>
  );
}
