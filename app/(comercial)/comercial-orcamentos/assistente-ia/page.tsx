"use client";

// Comercial › Orçamentos › Assistente IA (0.3.375, banco v394, Fase 5 da precificação, etapa 3). Só o gestor de preços (a
// RLS também só deixa ele gravar).
// - Base de conhecimento: o que a IA pode usar para responder a dúvida do cliente. Só os assuntos LIGADOS vão para a IA; a
//   semente nasceu desligada para os gestores revisarem.
// - Regras de serviço: quais serviços a prospecção pelo CNPJ oferece em cada grau de risco (NR-04). Sem grau marcado, a
//   regra vale para todos.

import { useState } from "react";
import { BookOpen, ListChecks, Plus, Save, Sparkles, Trash2 } from "lucide-react";
import LoadingSkeleton from "@/components/ui/LoadingSkeleton";
import { usePode } from "@/lib/hooks/usePrecificacao";
import {
  useBaseIa, useCadastroBaseIa, useCadastroRegrasIa, useRegrasIa,
  type ItemBaseIa, type NovaRegra, type NovoItemBase, type RegraServicoIa,
} from "@/lib/hooks/useComercialIa";
import { ConfirmHost, confirmar } from "@/components/ui/confirm";
import { cn } from "@/lib/utils";

const campo = "w-full rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-sm focus:border-violet-500 focus:outline-none focus:ring-1 focus:ring-violet-500";
const quando = (s: string) => new Date(s).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" });

export default function AssistenteIaGestorPage() {
  const { data: gestor, isLoading } = usePode("assistente_ia");
  const [aba, setAba] = useState<"base" | "regras">("base");

  if (isLoading) return <LoadingSkeleton />;
  if (!gestor) return <p className="rounded-xl border border-gray-200 bg-white p-6 text-sm text-gray-600">O cadastro do assistente IA é só de quem tem a permissão “Configurar o Assistente IA”.</p>;

  return (
    <div className="space-y-4">
      <ConfirmHost />
      <div>
        <h1 className="flex items-center gap-2 text-xl font-bold text-gray-900"><Sparkles className="size-5 text-violet-600" /> Assistente IA</h1>
        <p className="mt-0.5 max-w-3xl text-sm text-gray-500">
          O que o assistente IA do Comercial pode usar. A <strong>base de conhecimento</strong> responde as dúvidas dos clientes (a IA não usa nada além
          dela e do orçamento ou cartão aberto). As <strong>regras de serviço</strong> dizem o que a prospecção pelo CNPJ oferece em cada grau de risco.
        </p>
      </div>
      <div className="flex gap-1 border-b border-gray-200">
        {([["base", "Base de conhecimento", BookOpen], ["regras", "Regras de serviço", ListChecks]] as const).map(([k, rotulo, Icone]) => (
          <button key={k} type="button" onClick={() => setAba(k)}
            className={cn("-mb-px inline-flex items-center gap-1.5 border-b-2 px-3 py-2 text-sm font-medium", aba === k ? "border-violet-600 text-violet-800" : "border-transparent text-gray-500 hover:text-gray-800")}>
            <Icone className="size-4" /> {rotulo}
          </button>
        ))}
      </div>
      {aba === "base" ? <Base /> : <Regras />}
    </div>
  );
}

// ── Base de conhecimento ──────────────────────────────────────────────────────────────────────────────────────────────

function Base() {
  const { data: itens = [], isLoading } = useBaseIa();
  const [novo, setNovo] = useState(false);
  if (isLoading) return <LoadingSkeleton />;
  const ligados = itens.filter((i) => i.ativo).length;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-gray-600">
          {ligados} de {itens.length} assuntos ligados.{" "}
          {ligados === 0 && <span className="font-medium text-amber-800">Enquanto nenhum estiver ligado, o botão “Dúvida do cliente” avisa que a base está vazia.</span>}
        </p>
        <button type="button" onClick={() => setNovo(true)} className="inline-flex items-center gap-1.5 rounded-md bg-violet-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-violet-700">
          <Plus className="size-4" /> Novo assunto
        </button>
      </div>
      {novo && <CartaoBase item={null} onPronto={() => setNovo(false)} />}
      {itens.map((i) => <CartaoBase key={i.id} item={i} />)}
    </div>
  );
}

function CartaoBase({ item, onPronto }: { item: ItemBaseIa | null; onPronto?: () => void }) {
  const { salvar, apagar } = useCadastroBaseIa();
  const [f, setF] = useState<NovoItemBase>(() => item
    ? { id: item.id, titulo: item.titulo, texto: item.texto, fonte: item.fonte, ativo: item.ativo, ordem: item.ordem }
    : { titulo: "", texto: "", fonte: "", ativo: false, ordem: 100 });
  const mudou = !item || f.titulo !== item.titulo || f.texto !== item.texto || (f.fonte ?? "") !== (item.fonte ?? "") || f.ativo !== item.ativo || f.ordem !== item.ordem;
  const ok = f.titulo.trim() && f.texto.trim();

  const gravar = () => salvar.mutate({ ...f, titulo: f.titulo.trim(), texto: f.texto.trim(), fonte: f.fonte?.trim() || null }, { onSuccess: () => onPronto?.() });

  return (
    <div className={cn("space-y-2 rounded-xl border bg-white p-3 shadow-sm", f.ativo ? "border-emerald-200" : "border-gray-200")}>
      <div className="grid gap-2 sm:grid-cols-[1fr_14rem_5rem]">
        <input value={f.titulo} onChange={(e) => setF({ ...f, titulo: e.target.value })} maxLength={120} placeholder="Assunto (ex.: PCMSO)" aria-label="Assunto" className={cn(campo, "font-semibold")} />
        <input value={f.fonte ?? ""} onChange={(e) => setF({ ...f, fonte: e.target.value })} maxLength={300} placeholder="Fonte (ex.: NR-07)" aria-label="Fonte" className={campo} />
        <input type="number" value={f.ordem} onChange={(e) => setF({ ...f, ordem: Number(e.target.value) || 0 })} aria-label="Ordem" title="Ordem" className={campo} />
      </div>
      <textarea value={f.texto} onChange={(e) => setF({ ...f, texto: e.target.value })} rows={3} maxLength={3000} placeholder="O texto que a IA pode usar, em linguagem simples." aria-label="Texto" className={campo} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="inline-flex items-center gap-2 text-sm text-gray-700">
          <input type="checkbox" checked={f.ativo} onChange={(e) => setF({ ...f, ativo: e.target.checked })} className="size-4 accent-emerald-600" />
          Ligado (a IA usa)
        </label>
        <div className="flex items-center gap-2">
          {item?.atualizado_por && <span className="text-xs text-gray-400">{item.atualizado_por} · {quando(item.atualizado_em)}</span>}
          {item ? (
            <button type="button" disabled={apagar.isPending}
              onClick={async () => { if (await confirmar({ title: "Apagar assunto", description: `Apagar “${item.titulo}” da base?`, confirmLabel: "Apagar", variant: "danger" })) apagar.mutate(item.id); }}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-sm text-red-700 hover:bg-red-50"><Trash2 className="size-4" /> Apagar</button>
          ) : (
            <button type="button" onClick={onPronto} className="rounded-md px-2 py-1 text-sm text-gray-600 hover:bg-gray-100">Cancelar</button>
          )}
          <button type="button" disabled={!mudou || !ok || salvar.isPending} onClick={gravar}
            className="inline-flex items-center gap-1.5 rounded-md bg-violet-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-violet-700 disabled:opacity-50">
            <Save className="size-4" /> Salvar
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Regras de serviço ─────────────────────────────────────────────────────────────────────────────────────────────────

function Regras() {
  const { data: regras = [], isLoading } = useRegrasIa();
  const [nova, setNova] = useState(false);
  if (isLoading) return <LoadingSkeleton />;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="max-w-3xl text-sm text-gray-600">
          A prospecção pega o CNAE na Receita, acha o grau de risco na NR-04 e oferece as regras ligadas daquele grau. Sem grau marcado, a regra vale
          para todos. “Obrigatório” só muda o destaque e a ordem.
        </p>
        <button type="button" onClick={() => setNova(true)} className="inline-flex items-center gap-1.5 rounded-md bg-violet-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-violet-700">
          <Plus className="size-4" /> Nova regra
        </button>
      </div>
      {nova && <CartaoRegra regra={null} onPronto={() => setNova(false)} />}
      {regras.map((r) => <CartaoRegra key={r.id} regra={r} />)}
    </div>
  );
}

function CartaoRegra({ regra, onPronto }: { regra: RegraServicoIa | null; onPronto?: () => void }) {
  const { salvar, apagar } = useCadastroRegrasIa();
  const [f, setF] = useState<NovaRegra>(() => regra
    ? { id: regra.id, servico: regra.servico, motivo: regra.motivo, graus: regra.graus, obrigatorio: regra.obrigatorio, ativo: regra.ativo, ordem: regra.ordem }
    : { servico: "", motivo: "", graus: null, obrigatorio: false, ativo: true, ordem: 100 });
  const graus = f.graus ?? [];
  const mudou = !regra || f.servico !== regra.servico || f.motivo !== regra.motivo || (f.graus ?? []).join() !== (regra.graus ?? []).join()
    || f.obrigatorio !== regra.obrigatorio || f.ativo !== regra.ativo || f.ordem !== regra.ordem;
  const ok = f.servico.trim() && f.motivo.trim();
  const alternarGrau = (g: number) => {
    const novos = graus.includes(g) ? graus.filter((x) => x !== g) : [...graus, g].sort();
    setF({ ...f, graus: novos.length ? novos : null });
  };
  const gravar = () => salvar.mutate({ ...f, servico: f.servico.trim(), motivo: f.motivo.trim() }, { onSuccess: () => onPronto?.() });

  return (
    <div className={cn("space-y-2 rounded-xl border bg-white p-3 shadow-sm", f.ativo ? "border-emerald-200" : "border-gray-200 opacity-80")}>
      <div className="grid gap-2 sm:grid-cols-[16rem_1fr_5rem]">
        <input value={f.servico} onChange={(e) => setF({ ...f, servico: e.target.value })} maxLength={120} placeholder="Serviço (ex.: LTCAT)" aria-label="Serviço" className={cn(campo, "font-semibold")} />
        <input value={f.motivo} onChange={(e) => setF({ ...f, motivo: e.target.value })} maxLength={500} placeholder="Motivo (vai para a abordagem)" aria-label="Motivo" className={campo} />
        <input type="number" value={f.ordem} onChange={(e) => setF({ ...f, ordem: Number(e.target.value) || 0 })} aria-label="Ordem" title="Ordem" className={campo} />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-3 text-sm text-gray-700">
          <span className="text-xs font-medium text-gray-500">Graus:</span>
          {[1, 2, 3, 4].map((g) => (
            <label key={g} className="inline-flex items-center gap-1">
              <input type="checkbox" checked={graus.includes(g)} onChange={() => alternarGrau(g)} className="size-4 accent-violet-600" /> {g}
            </label>
          ))}
          <span className="text-xs text-gray-400">{graus.length ? "" : "(todos)"}</span>
          <label className="inline-flex items-center gap-1.5">
            <input type="checkbox" checked={f.obrigatorio} onChange={(e) => setF({ ...f, obrigatorio: e.target.checked })} className="size-4 accent-violet-600" /> Obrigatório
          </label>
          <label className="inline-flex items-center gap-1.5">
            <input type="checkbox" checked={f.ativo} onChange={(e) => setF({ ...f, ativo: e.target.checked })} className="size-4 accent-emerald-600" /> Ligada
          </label>
        </div>
        <div className="flex items-center gap-2">
          {regra?.atualizado_por && <span className="text-xs text-gray-400">{regra.atualizado_por} · {quando(regra.atualizado_em)}</span>}
          {regra ? (
            <button type="button" disabled={apagar.isPending}
              onClick={async () => { if (await confirmar({ title: "Apagar regra", description: `Apagar a regra “${regra.servico}”?`, confirmLabel: "Apagar", variant: "danger" })) apagar.mutate(regra.id); }}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-sm text-red-700 hover:bg-red-50"><Trash2 className="size-4" /> Apagar</button>
          ) : (
            <button type="button" onClick={onPronto} className="rounded-md px-2 py-1 text-sm text-gray-600 hover:bg-gray-100">Cancelar</button>
          )}
          <button type="button" disabled={!mudou || !ok || salvar.isPending} onClick={gravar}
            className="inline-flex items-center gap-1.5 rounded-md bg-violet-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-violet-700 disabled:opacity-50">
            <Save className="size-4" /> Salvar
          </button>
        </div>
      </div>
    </div>
  );
}
