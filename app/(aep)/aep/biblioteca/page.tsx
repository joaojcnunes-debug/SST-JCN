"use client";

// Biblioteca psicossocial — BASE DE OPÇÕES do inventário de risco (v276).
// Cada tópico de cada fator é uma lista de opções; meio de propagação,
// situação e tempo de exposição são listas comuns a todos os fatores, com um
// padrão por fator. Admin inclui/edita/exclui e aprova sugestões; os demais
// SUGEREM (ficam pendentes). "Padrão" = a opção já vem marcada no inventário.
// Lida pelo editor da AEP, laudo, PDF, planilha e IA (lib/aep/biblioteca.ts).

import Dica from "@/components/ui/Dica";
import { DICAS_BIBLIOTECA_AEP } from "@/lib/dicas/config";
import { useMemo, useState } from "react";
import { BookMarked, Check, ChevronDown, Inbox, Loader2, Lock, LockOpen, Plus, Trash2, X } from "lucide-react";
import {
  useAtualizarItemBiblioteca,
  useBibliotecaPsi,
  useDefinirPadraoComum,
  useExcluirItemBiblioteca,
  useIncluirItemBiblioteca,
} from "@/lib/hooks/useBibliotecaPsi";
import { useIsAdmin, useCanEdit } from "@/lib/hooks/useUsuario";
import { useUserStore } from "@/lib/store";
import { ITENS_ORGANIZACIONAL } from "@/lib/aep/checklist-itens";
import {
  ROTULO_TOPICO,
  STATUS_MARCAVEL_ANTES,
  TOPICOS_COMUNS,
  TOPICOS_DO_FATOR,
  fatoresComPadrao,
  itensDe,
  padraoComum,
  type Biblioteca,
  type ItemBiblioteca,
  type TopicoBib,
} from "@/lib/aep/biblioteca";
import { cn, fmtData } from "@/lib/utils";
import { ConfirmHost, confirmar } from "@/components/ui/confirm";

const rotuloFator = (k: string | null) => (k ? ITENS_ORGANIZACIONAL.find((i) => i.key === k)?.label ?? k : "Comum a todos");

/** Uma opção: texto (e código) editáveis pelo Admin, padrão e excluir. */
function LinhaItem({ b, item, isAdmin, mostrarPadrao }: { b: Biblioteca; item: ItemBiblioteca; isAdmin: boolean; mostrarPadrao: boolean }) {
  const atualizar = useAtualizarItemBiblioteca();
  const excluir = useExcluirItemBiblioteca();
  const [texto, setTexto] = useState(item.texto);
  const [codigo, setCodigo] = useState(item.codigo ?? "");
  const editando = texto.trim() !== item.texto;
  // O setor guarda o ID da opção, e o texto é buscado na hora de mostrar:
  // editar aqui muda o texto em TODO setor e laudo que marcou a opção,
  // inclusive os concluídos. Contar quantos exigiria varrer o JSON de todas
  // as AEPs — o aviso é fixo, e o Salvar pede confirmação (04/11/2026).
  const salvarTexto = async () => {
    const t = texto.trim();
    if (!t || t === item.texto) return setTexto(item.texto);
    // Lista comum: os fatores cujo padrão era o texto antigo vão junto.
    const fatores = item.fator === null ? fatoresComPadrao(b, item.topico, item.texto) : [];
    const ok = await confirmar({
      title: "Mudar o texto desta opção?",
      description:
        "O texto novo aparece em todos os setores e laudos que já marcaram esta opção, inclusive os concluídos e o PDF." +
        (fatores.length > 0 ? ` O padrão de ${fatores.length} fator(es) que usava o texto antigo passa para o novo.` : ""),
      confirmLabel: "Mudar texto",
      variant: "primary",
    });
    if (!ok) return setTexto(item.texto);
    atualizar.mutate(
      {
        id: item.id_item,
        patch: { texto: t },
        ...(fatores.length > 0 ? { padraoDosFatores: { topico: item.topico as "meio" | "situacao" | "tempo", fatores } } : {}),
      },
      { onError: () => setTexto(item.texto) },
    );
  };
  // 0.3.348 (pedido do usuário): bloquear a opção já usada para não ser escolhida de novo. Ela fica nos setores e laudos
  // que já a marcaram (excluir tiraria a marcação deles).
  const bloqueada = item.status === "bloqueado";
  const alternarBloqueio = async () => {
    if (!bloqueada) {
      const ok = await confirmar({
        title: "Bloquear esta opção?",
        description: `"${item.texto.slice(0, 80)}" deixa de aparecer para escolher e não vem mais marcada por padrão. Nos setores e laudos que já a marcaram, ela continua. Dá para desbloquear depois.`,
        confirmLabel: "Bloquear",
        variant: "primary",
      });
      if (!ok) return;
    }
    atualizar.mutate({ id: item.id_item, patch: { status: bloqueada ? "ativo" : "bloqueado" } });
  };
  const pedirExclusao = async () => {
    const ok = await confirmar({
      title: "Excluir esta opção?",
      description: `"${item.texto.slice(0, 80)}" sai da biblioteca. Quem já marcou esta opção perde a marcação.`,
    });
    if (ok) excluir.mutate(item.id_item);
  };
  return (
    <div className={cn("flex items-start gap-2 py-1", bloqueada && "opacity-60")}>
      {item.topico === "fonte" &&
        (isAdmin ? (
          <input
            value={codigo}
            onChange={(e) => setCodigo(e.target.value)}
            onBlur={() => codigo.trim() !== (item.codigo ?? "") && atualizar.mutate({ id: item.id_item, patch: { codigo: codigo.trim() || null } })}
            placeholder="cód."
            className="w-14 shrink-0 rounded border border-gray-200 px-1.5 py-1 font-mono text-[11px]"
          />
        ) : (
          <span className="w-14 shrink-0 pt-1 font-mono text-[11px] text-gray-500">{item.codigo}</span>
        ))}
      {isAdmin ? (
        <div className="min-w-0 flex-1">
          <textarea
            rows={item.texto.length > 110 ? 3 : 1}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            onBlur={salvarTexto}
            className={cn(
              "w-full resize-y rounded border px-2 py-1 text-sm focus:border-sky-500 focus:outline-none",
              editando ? "border-amber-300 bg-amber-50/40" : "border-gray-200",
            )}
          />
          {editando && (
            <p className="mt-0.5 text-[11px] text-amber-800">
              O texto novo vale para todos os setores e laudos que já marcaram esta opção, inclusive os concluídos.
            </p>
          )}
        </div>
      ) : (
        <p className="min-w-0 flex-1 py-1 text-sm text-gray-800">{item.texto}</p>
      )}
      {bloqueada && (
        <span
          className="mt-1 inline-flex shrink-0 items-center gap-1 rounded-full bg-gray-200 px-2 py-0.5 text-[10px] font-semibold text-gray-700"
          title="Não aparece mais para escolher; onde já foi usada, continua"
        >
          <Lock className="size-3" /> bloqueada
        </span>
      )}
      {mostrarPadrao && (
        <label className={cn("flex shrink-0 items-center gap-1 pt-1.5 text-[11px] text-gray-600", isAdmin && !bloqueada && "cursor-pointer")} title={bloqueada ? "Bloqueada: não vem marcada por padrão" : "Já vem marcada no inventário"}>
          <input
            type="checkbox"
            disabled={!isAdmin || bloqueada}
            checked={item.padrao}
            onChange={(e) => atualizar.mutate({ id: item.id_item, patch: { padrao: e.target.checked } })}
            className="size-3 accent-sky-600"
          />
          <Dica texto={DICAS_BIBLIOTECA_AEP.padrao}>padrão</Dica>
        </label>
      )}
      {isAdmin && (
        <button
          type="button"
          onClick={alternarBloqueio}
          disabled={atualizar.isPending}
          className={cn(
            "shrink-0 rounded p-1.5 disabled:opacity-50",
            bloqueada ? "text-gray-700 hover:bg-emerald-50 hover:text-emerald-700" : "text-gray-400 hover:bg-amber-50 hover:text-amber-700",
          )}
          title={bloqueada ? "Desbloquear (volta a aparecer para escolher)" : "Bloquear (não aparece mais para escolher; onde já foi usada, continua)"}
          aria-label={bloqueada ? "Desbloquear" : "Bloquear"}
        >
          {bloqueada ? <LockOpen className="size-3.5" /> : <Lock className="size-3.5" />}
        </button>
      )}
      {isAdmin && (
        <button
          type="button"
          onClick={pedirExclusao}
          className="shrink-0 rounded p-1.5 text-gray-400 hover:bg-red-50 hover:text-red-500"
          title="Excluir"
        >
          <Trash2 className="size-3.5" />
        </button>
      )}
    </div>
  );
}

/** Lista de um tópico + campo para incluir (Admin) ou sugerir (técnico). */
function ListaTopico({
  b,
  fator,
  topico,
  isAdmin,
  podeSugerir,
}: {
  b: Biblioteca;
  fator: string | null;
  topico: TopicoBib;
  isAdmin: boolean;
  podeSugerir: boolean;
}) {
  const incluir = useIncluirItemBiblioteca();
  const [novo, setNovo] = useState("");
  const comum = TOPICOS_COMUNS.includes(topico);
  // 0.3.348: as bloqueadas continuam na lista (no fim), para o Admin poder desbloquear.
  const todos = itensDe(b, fator ?? "", topico, STATUS_MARCAVEL_ANTES);
  const itens = [...todos.filter((i) => i.status === "ativo"), ...todos.filter((i) => i.status === "bloqueado")];
  const nBloqueadas = todos.filter((i) => i.status === "bloqueado").length;
  const enviar = () => {
    const t = novo.trim();
    if (!t) return;
    incluir.mutate({ fator: comum ? null : fator, topico, texto: t, padrao: false }, { onSuccess: () => setNovo("") });
  };
  return (
    <div className="rounded-lg border border-gray-200 bg-white p-3">
      <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-gray-600">
        {ROTULO_TOPICO[topico]}{" "}
        <span className="font-normal normal-case text-gray-400">
          ({itens.length - nBloqueadas}
          {nBloqueadas > 0 && ` + ${nBloqueadas} bloqueada${nBloqueadas > 1 ? "s" : ""}`})
        </span>
      </p>
      <div className="divide-y divide-gray-100">
        {itens.map((i) => (
          <LinhaItem key={i.id_item} b={b} item={i} isAdmin={isAdmin} mostrarPadrao={!comum} />
        ))}
        {itens.length === 0 && <p className="py-1 text-sm text-gray-400">Nenhuma opção ainda.</p>}
      </div>
      {(isAdmin || podeSugerir) && (
        <div className="mt-2 flex gap-1.5">
          <input
            value={novo}
            onChange={(e) => setNovo(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), enviar())}
            placeholder={isAdmin ? `Incluir em ${ROTULO_TOPICO[topico].toLowerCase()}…` : `Sugerir opção de ${ROTULO_TOPICO[topico].toLowerCase()}…`}
            className="min-w-0 flex-1 rounded border border-gray-200 px-2 py-1 text-sm focus:border-sky-500 focus:outline-none"
          />
          <button
            type="button"
            disabled={incluir.isPending || !novo.trim()}
            onClick={enviar}
            className="inline-flex items-center gap-1 rounded border border-sky-300 bg-sky-50 px-2.5 text-xs font-semibold text-sky-700 hover:bg-sky-100 disabled:opacity-50"
          >
            {incluir.isPending ? <Loader2 className="size-3.5 animate-spin" /> : <Plus className="size-3.5" />}
            {isAdmin ? "Incluir" : "Sugerir"}
          </button>
        </div>
      )}
    </div>
  );
}

/** O padrão de meio/situação/tempo de UM fator: o Admin escolhe na lista comum; os demais só veem. */
function SeletorPadrao({ b, fator, topico, isAdmin }: { b: Biblioteca; fator: string; topico: TopicoBib; isAdmin: boolean }) {
  const definir = useDefinirPadraoComum();
  const atual = padraoComum(b, fator, topico);
  const opcoes = itensDe(b, fator, topico);
  if (!isAdmin) return <span className="text-xs text-gray-600">{atual || "—"}</span>;
  return (
    <select
      value={atual}
      onChange={(e) => definir.mutate({ fator, topico: topico as "meio" | "situacao" | "tempo", texto: e.target.value })}
      className="w-full rounded border border-gray-200 px-1.5 py-1 text-xs"
    >
      {!opcoes.some((o) => o.texto === atual) && <option value={atual}>{atual || "—"}</option>}
      {opcoes.map((o) => (
        <option key={o.id_item} value={o.texto}>
          {o.texto}
        </option>
      ))}
    </select>
  );
}

/**
 * 0.3.349 (pedido do usuário, 01/12/2026: "aqui não está aparecendo tempo de exposição e meio de propagação"): dentro de
 * cada fator, o meio de propagação, a situação e o tempo de exposição dele (antes só na tabela de "Listas comuns").
 * São os mesmos padrões da tabela: trocar aqui troca lá.
 */
function PadraoDoFator({ b, fator, isAdmin }: { b: Biblioteca; fator: string; isAdmin: boolean }) {
  return (
    <div className="rounded-lg border border-gray-200 bg-white p-3">
      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-600">
        <Dica texto={DICAS_BIBLIOTECA_AEP.padrao_fator}>Meio de propagação, situação e tempo de exposição</Dica>
      </p>
      <div className="grid gap-2 md:grid-cols-3">
        {TOPICOS_COMUNS.map((t) => (
          <label key={t} className="block text-[11px] text-gray-500">
            {ROTULO_TOPICO[t]}
            <div className="mt-0.5">
              <SeletorPadrao b={b} fator={fator} topico={t} isAdmin={isAdmin} />
            </div>
          </label>
        ))}
      </div>
      <p className="mt-2 text-[11px] text-gray-400">
        As opções vêm das listas comuns a todos os fatores (no topo). {isAdmin ? "Trocar aqui troca o padrão deste fator." : ""}
      </p>
    </div>
  );
}

/** Padrão de meio/situação/tempo por fator (Admin escolhe na lista comum). */
function PadroesComuns({ b, isAdmin }: { b: Biblioteca; isAdmin: boolean }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white">
      <table className="w-full min-w-[640px] text-sm">
        <thead>
          <tr className="bg-gray-50 text-left text-xs text-gray-600">
            <th className="px-3 py-2">Fator</th>
            {TOPICOS_COMUNS.map((t) => (
              <th key={t} className="px-3 py-2">
                <Dica texto={DICAS_BIBLIOTECA_AEP.padrao_fator}>{ROTULO_TOPICO[t]} (padrão)</Dica>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {ITENS_ORGANIZACIONAL.map(({ key, label }) => (
            <tr key={key} className="border-t border-gray-100">
              <td className="px-3 py-1.5 text-gray-800">{label}</td>
              {TOPICOS_COMUNS.map((t) => (
                <td key={t} className="px-3 py-1.5">
                  <SeletorPadrao b={b} fator={key} topico={t} isAdmin={isAdmin} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Fila de sugestões: Admin aprova/recusa; técnico vê as próprias. */
function Sugestoes({ b, isAdmin }: { b: Biblioteca; isAdmin: boolean }) {
  const atualizar = useAtualizarItemBiblioteca();
  const user = useUserStore((s) => s.user);
  const quem = user?.nome ?? user?.email ?? "";
  const lista = isAdmin
    ? b.itens.filter((i) => i.status === "pendente")
    : b.itens.filter((i) => i.sugerido_por === quem && (i.status === "pendente" || i.status === "recusado"));
  if (lista.length === 0 && !isAdmin) return null;
  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4">
      <p className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-amber-900">
        <Inbox className="size-4" />
        {isAdmin ? `Sugestões pendentes (${lista.length})` : "Suas sugestões"}
      </p>
      {lista.length === 0 && <p className="text-sm text-amber-800">Nenhuma sugestão aguardando aprovação.</p>}
      <div className="space-y-1.5">
        {lista.map((i) => (
          <div key={i.id_item} className="flex flex-wrap items-start gap-2 rounded-lg border border-amber-100 bg-white px-3 py-2 text-sm">
            <div className="min-w-0 flex-1">
              <p className="text-gray-900">{i.texto}</p>
              <p className="text-[11px] text-gray-500">
                {rotuloFator(i.fator)} · {ROTULO_TOPICO[i.topico]}
                {i.sugerido_por && ` · sugerido por ${i.sugerido_por}`}
                {i.sugerido_em && ` em ${fmtData(i.sugerido_em)}`}
              </p>
            </div>
            {isAdmin ? (
              <div className="flex gap-1">
                <button
                  type="button"
                  disabled={atualizar.isPending}
                  onClick={() => atualizar.mutate({ id: i.id_item, patch: { status: "ativo" } })}
                  className="inline-flex items-center gap-1 rounded bg-sky-600 px-2 py-1 text-xs font-semibold text-white hover:bg-sky-700"
                >
                  <Check className="size-3.5" /> Aprovar
                </button>
                <button
                  type="button"
                  disabled={atualizar.isPending}
                  onClick={() => atualizar.mutate({ id: i.id_item, patch: { status: "recusado" } })}
                  className="inline-flex items-center gap-1 rounded border border-red-200 px-2 py-1 text-xs font-semibold text-red-600 hover:bg-red-50"
                >
                  <X className="size-3.5" /> Recusar
                </button>
              </div>
            ) : (
              <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", i.status === "pendente" ? "bg-amber-100 text-amber-800" : "bg-gray-100 text-gray-600")}>
                {i.status === "pendente" ? "aguardando" : "recusada"}
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function BibliotecaPsiPage() {
  const { data: b, isLoading } = useBibliotecaPsi();
  const isAdmin = useIsAdmin();
  const podeSugerir = useCanEdit();
  const [aberto, setAberto] = useState<string | null>(null);
  const totais = useMemo(() => {
    const ativos = b?.itens.filter((i) => i.status === "ativo") ?? [];
    return {
      ativos: ativos.length,
      pendentes: b?.itens.filter((i) => i.status === "pendente").length ?? 0,
      bloqueadas: b?.itens.filter((i) => i.status === "bloqueado").length ?? 0,
    };
  }, [b]);

  return (
    <div className="w-full space-y-4 p-4 sm:p-6">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-bold text-gray-900">
          <BookMarked className="size-5 text-sky-600" /> Biblioteca psicossocial
        </h1>
        <p className="mt-1 max-w-4xl text-sm text-gray-500">
          Base de opções do inventário de risco da AEP: em cada tópico de cada fator, o técnico marca as opções daqui e
          inclui o que faltar. <strong>Padrão</strong> = a opção já vem marcada. Meio de propagação, situação e tempo de
          exposição são listas comuns, com um padrão por fator. <strong>Bloqueada</strong> = a opção não aparece mais para
          escolher, mas continua onde já foi usada.{" "}
          {isAdmin
            ? "Como Admin, você inclui, edita e exclui direto e aprova as sugestões dos técnicos."
            : "Você pode sugerir opções; elas entram depois que um Admin aprovar."}
        </p>
        {b && (
          <p className="mt-1 text-xs text-gray-400">
            {totais.ativos} opções ativas{totais.pendentes > 0 && ` · ${totais.pendentes} sugestão(ões) pendente(s)`}
            {totais.bloqueadas > 0 && ` · ${totais.bloqueadas} bloqueada(s)`}
          </p>
        )}
      </div>

      {isLoading && <div className="h-40 animate-pulse rounded-xl bg-gray-100" />}

      {b && (
        <>
          <Sugestoes b={b} isAdmin={isAdmin} />

          {[
            {
              id: "__comuns",
              titulo: "Listas comuns a todos os fatores",
              sub: "Meio de propagação, situação e tempo de exposição — e o padrão de cada fator",
              corpo: (
                <div className="space-y-3">
                  <div className="space-y-3">
                    {TOPICOS_COMUNS.map((t) => (
                      <ListaTopico key={t} b={b} fator={null} topico={t} isAdmin={isAdmin} podeSugerir={podeSugerir} />
                    ))}
                  </div>
                  <PadroesComuns b={b} isAdmin={isAdmin} />
                </div>
              ),
            },
            ...ITENS_ORGANIZACIONAL.map(({ key, label }, idx) => ({
              id: key,
              titulo: `${idx + 1}. ${label}`,
              // 0.3.349: o resumo mostra também o meio de propagação e o tempo de exposição do fator.
              sub: [
                `Meio: ${padraoComum(b, key, "meio") || "—"}`,
                `Tempo: ${padraoComum(b, key, "tempo") || "—"}`,
                ...TOPICOS_DO_FATOR.map((t) => `${itensDe(b, key, t).length} ${ROTULO_TOPICO[t].toLowerCase()}`),
              ].join(" · "),
              corpo: (
                <div className="space-y-3">
                  <PadraoDoFator b={b} fator={key} isAdmin={isAdmin} />
                  {TOPICOS_DO_FATOR.map((t) => (
                    <ListaTopico key={t} b={b} fator={key} topico={t} isAdmin={isAdmin} podeSugerir={podeSugerir} />
                  ))}
                </div>
              ),
            })),
          ].map((sec) => {
            const open = aberto === sec.id;
            return (
              <div key={sec.id} className="overflow-hidden rounded-xl border border-gray-200 bg-gray-50/50">
                <button
                  type="button"
                  onClick={() => setAberto(open ? null : sec.id)}
                  className="flex w-full items-center justify-between gap-3 bg-white px-4 py-3 text-left hover:bg-gray-50"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-gray-900">{sec.titulo}</p>
                    <p className="truncate text-xs text-gray-500">{sec.sub}</p>
                  </div>
                  <ChevronDown className={cn("size-4 shrink-0 text-gray-400 transition", open && "rotate-180")} />
                </button>
                {open && <div className="border-t border-gray-100 p-4">{sec.corpo}</div>}
              </div>
            );
          })}
        </>
      )}
      <ConfirmHost />
    </div>
  );
}
