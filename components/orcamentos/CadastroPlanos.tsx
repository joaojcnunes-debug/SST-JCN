"use client";

// Comercial › Orçamentos › Planos (0.3.411, banco v420): o cadastro dos planos do orçamento. Cada plano tem os serviços
// (saem no PDF; o preço de cada um vem do item do Catálogo de preços ligado ao serviço), as exclusões (página de
// investimento), o limite de funcionários e o excedente. O orçamento guarda uma cópia do plano escolhido: mudar aqui não
// mexe nos orçamentos já feitos.

import { useState } from "react";
import { ArrowDown, ArrowUp, Copy, Loader2, Pencil, Plus, Star, Stethoscope, Trash2, X } from "lucide-react";
import { useExcluirPlano, usePlanos, useSalvarPlano, type PlanoParaGravar } from "@/lib/hooks/usePlanos";
import { usePermissoesComercial } from "@/lib/hooks/usePrecificacao";
import { useCatalogoPrecos } from "@/lib/hooks/useOrcamentos";
import {
  SERVICOS_ESSENCIAL,
  errosDoPlano,
  fmtBRL,
  fraseExclusoes,
  limparInclusos,
  limparLista,
  servicosDosPlanos,
  type ExameIncluso,
  type PlanoCadastrado,
  type ServicoPadrao,
} from "@/lib/orcamentos/modelo";
import { confirmar, ConfirmHost } from "@/components/ui/confirm";
import LoadingSkeleton from "@/components/ui/LoadingSkeleton";
import { cn } from "@/lib/utils";
import { inp, rot } from "./estilos";

const planoNovo = (ordem: number): PlanoParaGravar => ({
  id_plano: null,
  nome: "",
  descricao: "",
  servicos: [{ titulo: "", descricao: "" }],
  exclusoes: [],
  limite_funcionarios: null,
  valor_excedente: 20,
  padrao: false,
  ativo: true,
  ordem,
});

export default function CadastroPlanos() {
  const { data: planos = [], isLoading } = usePlanos();
  const { data: precos = [] } = useCatalogoPrecos();
  const salvar = useSalvarPlano();
  const excluir = useExcluirPlano();
  // 0.3.425 (v432): criar/alterar pede "Editar"; apagar pede "Excluir".
  const { data: perm } = usePermissoesComercial();
  const podeEditar = !!perm?.editar;
  const podeExcluir = !!perm?.excluir;
  const [forma, setForma] = useState<PlanoParaGravar | null>(null);

  const proximaOrdem = planos.reduce((m, p) => Math.max(m, p.ordem), 0) + 1;
  const editar = (p: PlanoCadastrado) => setForma({ ...p, descricao: p.descricao ?? "", servicos: p.servicos.map((s) => ({ ...s })), exclusoes: p.exclusoes.map((s) => ({ ...s })), exames_inclusos: limparInclusos(p.exames_inclusos) });
  const duplicar = (p: PlanoCadastrado) =>
    setForma({ ...p, id_plano: null, nome: `${p.nome} (cópia)`, padrao: false, ativo: true, ordem: proximaOrdem, descricao: p.descricao ?? "", servicos: p.servicos.map((s) => ({ ...s })), exclusoes: p.exclusoes.map((s) => ({ ...s })), exames_inclusos: limparInclusos(p.exames_inclusos) });

  // O item do catálogo que dá o preço do serviço (o mesmo que o orçamento usa: servico_padrao = título, calculado e ativo).
  const precoDo = (titulo: string) => precos.find((x) => x.servico_padrao === titulo.trim() && x.ativo && x.modo === "calculado");

  if (isLoading) return <LoadingSkeleton />;

  const remover = async (p: PlanoCadastrado) => {
    if (p.padrao) return;
    const ok = await confirmar({
      title: `Excluir o plano "${p.nome}"?`,
      description: "Os orçamentos já feitos com ele não mudam (guardam uma cópia). O plano some da lista dos próximos orçamentos.",
      confirmLabel: "Excluir",
      variant: "danger",
    });
    if (!ok) return;
    await excluir.mutateAsync(p.id_plano).catch(() => null);
    if (forma?.id_plano === p.id_plano) setForma(null);
  };

  return (
    <div className="space-y-4">
      <ConfirmHost />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-gray-600">{planos.length} plano(s). O padrão vem marcado nos orçamentos novos.</p>
        {podeEditar && (
          <button type="button" onClick={() => setForma(planoNovo(proximaOrdem))}
            className="inline-flex items-center gap-1.5 rounded-md bg-marca-primary px-3 py-1.5 text-sm font-medium text-white hover:opacity-90">
            <Plus className="size-4" /> Plano novo
          </button>
        )}
      </div>

      <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white shadow-sm">
        <table className="w-full min-w-[44rem] text-sm">
          <thead className="bg-gray-50 text-left text-xs font-semibold text-gray-500">
            <tr>
              <th className="px-3 py-2">Plano</th>
              <th className="px-3 py-2 text-center">Serviços</th>
              <th className="px-3 py-2 text-center">Com preço no catálogo</th>
              <th className="px-3 py-2">Limite / excedente</th>
              <th className="px-3 py-2 text-center">Ativo</th>
              <th className="px-3 py-2" />
            </tr>
          </thead>
          <tbody>
            {planos.map((p) => {
              const comPreco = p.servicos.filter((s) => precoDo(s.titulo)).length;
              return (
                <tr key={p.id_plano} className={cn("border-t border-gray-100 align-top", !p.ativo && "opacity-60")}>
                  <td className="px-3 py-2">
                    <span className="font-medium text-gray-900">{p.nome}</span>
                    {p.padrao && (
                      <span className="ml-2 inline-flex items-center gap-0.5 rounded-full bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-800 ring-1 ring-amber-200">
                        <Star className="size-3" /> padrão
                      </span>
                    )}
                    {p.descricao && <span className="block text-xs text-gray-500">{p.descricao}</span>}
                  </td>
                  <td className="px-3 py-2 text-center tabular-nums">
                    {p.servicos.length}
                    {(p.exames_inclusos?.length ?? 0) > 0 && <span className="block text-[11px] text-gray-500">+ {p.exames_inclusos!.length} {p.exames_inclusos!.length === 1 ? "exame" : "exames"}</span>}
                  </td>
                  <td className={cn("px-3 py-2 text-center tabular-nums", comPreco < p.servicos.length && "text-amber-700")}>{comPreco} de {p.servicos.length}</td>
                  <td className="px-3 py-2 text-xs text-gray-600">
                    {p.limite_funcionarios ? <>até {p.limite_funcionarios} funcionários · + {fmtBRL(p.valor_excedente)} por excedente</> : "Sem limite"}
                  </td>
                  <td className="px-3 py-2 text-center">{p.ativo ? "Sim" : "Não"}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-right">
                    {podeEditar && <><button type="button" onClick={() => editar(p)} title="Editar" aria-label={`Editar ${p.nome}`} className="rounded p-1 text-gray-500 hover:bg-gray-100"><Pencil className="size-4" /></button>
                    <button type="button" onClick={() => duplicar(p)} title="Duplicar" aria-label={`Duplicar ${p.nome}`} className="rounded p-1 text-gray-500 hover:bg-gray-100"><Copy className="size-4" /></button></>}
                    {podeExcluir && !p.padrao && (
                      <button type="button" onClick={() => remover(p)} title="Excluir" aria-label={`Excluir ${p.nome}`} className="rounded p-1 text-gray-400 hover:bg-red-50 hover:text-red-700"><Trash2 className="size-4" /></button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {forma && (
        <EditorPlano
          key={forma.id_plano ?? "novo"}
          inicial={forma}
          outros={planos.filter((p) => p.id_plano !== forma.id_plano)}
          sugestoes={servicosDosPlanos(planos)}
          precoDo={(t) => precoDo(t)?.nome ?? null}
          exames={precos.filter((x) => x.tipo === "exame" && x.ativo).map((x) => ({ idPreco: x.id_preco, nome: x.nome }))}
          gravando={salvar.isPending}
          onCancelar={() => setForma(null)}
          onSalvar={async (p) => {
            const ok = await salvar.mutateAsync(p).then(() => true, () => false);
            if (ok) setForma(null);
          }}
        />
      )}
    </div>
  );
}

function EditorPlano({ inicial, outros, sugestoes, precoDo, exames, gravando, onCancelar, onSalvar }: {
  inicial: PlanoParaGravar;
  outros: PlanoCadastrado[];
  sugestoes: string[];
  precoDo: (titulo: string) => string | null;
  /** 0.3.413 (v422): os exames do catálogo (para os inclusos no plano). */
  exames: ExameIncluso[];
  gravando: boolean;
  onCancelar: () => void;
  onSalvar: (p: PlanoParaGravar) => void;
}) {
  const [f, setF] = useState<PlanoParaGravar>(inicial);
  const m = (c: Partial<PlanoParaGravar>) => setF({ ...f, ...c });
  const erros = errosDoPlano(f, outros);
  const descricaoDe = (titulo: string) =>
    [...outros.flatMap((p) => p.servicos), ...SERVICOS_ESSENCIAL].find((s) => s.titulo === titulo)?.descricao ?? "";
  const jaTem = new Set(limparLista(f.servicos).map((s) => s.titulo));
  const frase = fraseExclusoes(limparLista(f.exclusoes));

  return (
    <section className="space-y-4 rounded-xl border border-marca-primary/30 bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-gray-900">{inicial.id_plano ? `Editar: ${inicial.nome}` : "Plano novo"}</h2>
        <button type="button" onClick={onCancelar} aria-label="Fechar" className="rounded p-1 text-gray-400 hover:bg-gray-100"><X className="size-4" /></button>
      </div>

      <div className="grid gap-3 md:grid-cols-4">
        <label className="block md:col-span-2">
          <span className={rot}>Nome do plano (sai no PDF)</span>
          <input value={f.nome} onChange={(e) => m({ nome: e.target.value })} placeholder="Ex.: Plano Completo" className={cn(inp, "mt-1")} />
        </label>
        <label className="block">
          <span className={rot}>Limite de funcionários</span>
          <input type="number" min={1} value={f.limite_funcionarios ?? ""} onChange={(e) => m({ limite_funcionarios: e.target.value ? Number(e.target.value) : null })} placeholder="Sem limite" className={cn(inp, "mt-1")} />
        </label>
        <label className="block">
          <span className={rot}>Por colaborador excedente (R$)</span>
          <input type="number" min={0} step="0.01" value={f.valor_excedente} onChange={(e) => m({ valor_excedente: Number(e.target.value) })} className={cn(inp, "mt-1")} />
        </label>
        <label className="block md:col-span-2">
          <span className={rot}>Descrição (só para a equipe)</span>
          <input value={f.descricao ?? ""} onChange={(e) => m({ descricao: e.target.value })} placeholder="Ex.: para empresas de até 50 funcionários" className={cn(inp, "mt-1")} />
        </label>
        <label className="flex items-center gap-2 self-end pb-1.5 text-sm">
          <input type="checkbox" checked={f.padrao} onChange={(e) => m({ padrao: e.target.checked, ativo: e.target.checked ? true : f.ativo })} disabled={inicial.padrao} />
          Padrão dos orçamentos novos
        </label>
        <label className="flex items-center gap-2 self-end pb-1.5 text-sm">
          <input type="checkbox" checked={f.ativo} onChange={(e) => m({ ativo: e.target.checked })} disabled={f.padrao} />
          Ativo (aparece no orçamento)
        </label>
      </div>
      <p className="-mt-2 text-xs text-gray-500">
        O limite e o excedente são o ponto de partida: no orçamento, dá para trocar. Sem limite, o PDF não traz a cláusula do excedente.
      </p>

      <ListaEditavel
        titulo="Serviços inclusos (na ordem do PDF)"
        ajuda={'O preço sugerido soma cada serviço pelo item do Catálogo de preços ligado a ele (no item: "Serviço do plano"). Sem item ligado, o serviço sai no PDF mas não entra no sugerido.'}
        itens={f.servicos}
        onMudar={(servicos) => m({ servicos })}
        rotuloNovo="Serviço"
        placeholderTitulo="Título (ex.: PGR)"
        placeholderDescricao="Descrição que sai no PDF"
        extra={(s) => {
          if (!s.titulo.trim()) return null;
          const item = precoDo(s.titulo);
          return item
            ? <span className="text-[11px] text-emerald-700">preço: {item}</span>
            : <span className="text-[11px] text-amber-700">sem item no catálogo</span>;
        }}
        sugestoes={sugestoes.filter((t) => !jaTem.has(t))}
        onSugestao={(t) => m({ servicos: [...f.servicos.filter((s) => s.titulo.trim() || s.descricao.trim()), { titulo: t, descricao: descricaoDe(t) }] })}
      />

      <ExamesInclusos exames={exames} inclusos={f.exames_inclusos ?? []} onMudar={(exames_inclusos) => m({ exames_inclusos })} />

      <ListaEditavel
        titulo="O que o valor mensal não inclui (página de investimento)"
        ajuda={frase ? `No PDF, o aviso fica: "${frase}"` : "Sem exclusões, o PDF não traz o aviso nem os cartões."}
        itens={f.exclusoes}
        onMudar={(exclusoes) => m({ exclusoes })}
        rotuloNovo="Exclusão"
        placeholderTitulo="Título (ex.: Exames complementares)"
        placeholderDescricao="Explicação que sai no PDF"
      />

      {erros.length > 0 && (
        <ul className="list-disc space-y-0.5 rounded-md border border-amber-200 bg-amber-50 px-6 py-2 text-xs text-amber-900">
          {erros.map((e) => <li key={e}>{e}</li>)}
        </ul>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={erros.length > 0 || gravando} onClick={() => onSalvar(f)}
          className="inline-flex items-center gap-1.5 rounded-md bg-marca-primary px-3 py-1.5 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50">
          {gravando && <Loader2 className="size-4 animate-spin" />} Salvar plano
        </button>
        <button type="button" onClick={onCancelar} className="rounded-md border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50">Cancelar</button>
        <p className="self-center text-xs text-gray-500">Os orçamentos já feitos não mudam: cada um guarda a cópia do plano de quando foi montado.</p>
      </div>
    </section>
  );
}

function ListaEditavel({ titulo, ajuda, itens, onMudar, rotuloNovo, placeholderTitulo, placeholderDescricao, extra, sugestoes, onSugestao }: {
  titulo: string;
  ajuda: string;
  itens: ServicoPadrao[];
  onMudar: (l: ServicoPadrao[]) => void;
  rotuloNovo: string;
  placeholderTitulo: string;
  placeholderDescricao: string;
  extra?: (s: ServicoPadrao) => React.ReactNode;
  sugestoes?: string[];
  onSugestao?: (t: string) => void;
}) {
  const mudar = (k: number, c: Partial<ServicoPadrao>) => onMudar(itens.map((x, j) => (j === k ? { ...x, ...c } : x)));
  const mover = (k: number, d: -1 | 1) => {
    const l = [...itens];
    [l[k], l[k + d]] = [l[k + d], l[k]];
    onMudar(l);
  };
  return (
    <div>
      <p className={rot}>{titulo}</p>
      <p className="mb-1.5 text-xs text-gray-500">{ajuda}</p>
      <ul className="space-y-1.5">
        {itens.map((x, k) => (
          <li key={k} className="flex flex-wrap items-center gap-2 md:flex-nowrap">
            <input value={x.titulo} onChange={(e) => mudar(k, { titulo: e.target.value })} placeholder={placeholderTitulo} aria-label={`Título ${k + 1}`} className={cn(inp, "md:w-64")} />
            <input value={x.descricao} onChange={(e) => mudar(k, { descricao: e.target.value })} placeholder={placeholderDescricao} aria-label={`Descrição ${k + 1}`} className={inp} />
            {extra && <span className="w-40 shrink-0">{extra(x)}</span>}
            <span className="flex shrink-0">
              <button type="button" disabled={k === 0} onClick={() => mover(k, -1)} aria-label="Subir" className="rounded p-1 text-gray-400 hover:bg-gray-100 disabled:opacity-30"><ArrowUp className="size-4" /></button>
              <button type="button" disabled={k === itens.length - 1} onClick={() => mover(k, 1)} aria-label="Descer" className="rounded p-1 text-gray-400 hover:bg-gray-100 disabled:opacity-30"><ArrowDown className="size-4" /></button>
              <button type="button" onClick={() => onMudar(itens.filter((_, j) => j !== k))} aria-label="Tirar" className="rounded p-1 text-gray-400 hover:bg-red-50 hover:text-red-700"><Trash2 className="size-4" /></button>
            </span>
          </li>
        ))}
      </ul>
      <div className="mt-1.5 flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => onMudar([...itens, { titulo: "", descricao: "" }])} className="inline-flex items-center gap-1 text-xs font-medium text-marca-primary hover:underline">
          <Plus className="size-3.5" /> {rotuloNovo}
        </button>
        {sugestoes && onSugestao && sugestoes.length > 0 && (
          <select value="" onChange={(e) => e.target.value && onSugestao(e.target.value)} aria-label="Trazer um serviço que já existe" className={cn(inp, "w-72 py-1 text-xs")}>
            <option value="">Trazer um serviço que já existe…</option>
            {sugestoes.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        )}
      </div>
    </div>
  );
}

/**
 * 0.3.413 (v422): os exames inclusos no valor mensal. No orçamento, saem "Isento" na tabela de exames anexada e o custo
 * deles (pela projeção do ano e pelas clínicas) entra no preço sugerido do plano.
 */
function ExamesInclusos({ exames, inclusos, onMudar }: { exames: ExameIncluso[]; inclusos: ExameIncluso[]; onMudar: (l: ExameIncluso[]) => void }) {
  const marcados = new Set(inclusos.map((x) => x.idPreco));
  // Exame incluso que saiu do catálogo (desativado) continua aparecendo para poder tirar.
  const todos = [...exames, ...inclusos.filter((x) => !exames.some((e) => e.idPreco === x.idPreco))];
  return (
    <div className="space-y-1.5">
      <p className={cn(rot, "flex items-center gap-1.5")}><Stethoscope className="size-3.5" /> Exames inclusos no valor mensal</p>
      <p className="text-xs text-gray-500">
        No orçamento, eles saem como &quot;Isento&quot; na tabela de exames anexada, e o custo de cada um (quantos no ano pela projeção do PCMSO × o preço
        das clínicas) entra no preço sugerido do plano. Sem nenhum, o plano não inclui exames.
      </p>
      {todos.length === 0 ? (
        <p className="text-xs text-gray-400">Nenhum exame no catálogo (cadastre em Clínicas e exames ou no Catálogo de preços).</p>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {todos.map((e) => {
            const tem = marcados.has(e.idPreco);
            return (
              <button key={e.idPreco} type="button" aria-pressed={tem}
                onClick={() => onMudar(tem ? inclusos.filter((x) => x.idPreco !== e.idPreco) : [...inclusos, e])}
                className={cn("rounded-full border px-2.5 py-0.5 text-xs", tem ? "border-marca-primary bg-marca-light font-medium text-gray-900" : "border-gray-300 text-gray-500 hover:bg-gray-50")}>
                {e.nome}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
