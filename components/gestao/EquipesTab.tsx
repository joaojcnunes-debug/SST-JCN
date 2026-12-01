"use client";

import Dica from "@/components/ui/Dica";
import { DICAS_GESTAO_ACESSOS } from "@/lib/dicas/gestao";
import { useMemo, useState } from "react";
import { Check, Folder, LayoutGrid, List, Pencil, Plus, ShieldCheck, Trash2, Users, X } from "lucide-react";
import { confirmar } from "@/components/ui/confirm";
import { useDefinirMembroEquipe, useExcluirEquipe, useSalvarEquipe, type PapelEquipe } from "@/lib/hooks/useGestaoAcesso";
import AvatarPessoa from "@/components/gestao/AvatarPessoa";
import SeletorNivel from "@/components/gestao/SeletorNivel";
import PessoasPicker from "@/components/gestao/acessos/PessoasPicker";
import RecursoPicker from "@/components/gestao/acessos/RecursoPicker";
import type { DadosAcessos } from "@/components/gestao/acessos/useDadosAcessos";
import type { Passo } from "@/components/gestao/acessos/useGravarAcessos";
import { lerChave, listasCobertas, ROTULO_TIPO, type TipoRecurso } from "@/lib/gestao/acessos";
import { rotuloNivel, type GestaoNivel } from "@/lib/gestao/niveis";

const inputCls = "rounded-md border border-gray-300 bg-white px-2 py-1.5 text-sm focus:border-marca-primary focus:outline-none";
const ICONE: Record<TipoRecurso, typeof List> = { space: LayoutGrid, folder: Folder, list: List };

/**
 * Aba "Equipes" do modal "Membros e acessos" (GESTAO-EQUIPES-01; v305). Uma equipe carrega
 * ACESSO (a espaços, pastas ou listas); quem entra na equipe herda e já ganha entrada no módulo.
 * Papel `supervisor` = vê o Meu Quadro dos membros da equipe (edit). Várias pessoas entram de uma
 * vez; os acessos pedem motivo na hora de confirmar.
 * v0.3.910: é a única aba que dá acesso; o "Compartilhar" da lista chega aqui com a lista já
 * marcada em "Dar acesso" (recursosIniciais) — falta só escolher a equipe.
 * v366 (11/11/2026, pedido do usuário): o NÍVEL saiu dos acessos da equipe e foi para cada funcionário — a equipe diz
 * ONDE (espaços, pastas, listas) e cada membro tem o seu nível, que vale para todos esses acessos. A concessão da
 * equipe é gravada como "Completo" e o banco usa o menor entre ela e o nível do membro.
 */
export default function EquipesTab({
  d,
  recursosIniciais,
  pedirMotivo,
  executar,
  gravando,
}: {
  d: DadosAcessos;
  recursosIniciais?: string[];
  pedirMotivo: (titulo: string, resumo?: string) => Promise<string | null>;
  executar: (passos: Passo[], motivo: string, sucesso: string) => Promise<boolean>;
  gravando: boolean;
}) {
  const salvar = useSalvarEquipe();
  const excluir = useExcluirEquipe();
  const definirMembro = useDefinirMembroEquipe();

  const [sel, setSel] = useState<string | null>(null);
  const [novoNome, setNovoNome] = useState("");
  const [editNome, setEditNome] = useState<string | null>(null);
  const [novas, setNovas] = useState<string[]>([]);
  const [novoPapel, setNovoPapel] = useState<PapelEquipe>("membro");
  // nível de quem entra na equipe (cada um pode ser mudado depois, na linha da pessoa)
  // v381 (0.3.352): quem entra começa como Editor de todas as tarefas (o Gestor da lista também configura a lista).
  const [novoNivelMembro, setNovoNivelMembro] = useState<GestaoNivel | "">("edit_all");
  const [recursos, setRecursos] = useState<Set<string>>(() => new Set(recursosIniciais ?? []));
  const listaDoCompartilhar = recursosIniciais?.length ? d.recursoDe("list", lerChave(recursosIniciais[0]).id).caminho : null;

  const equipe = d.equipes.find((e) => e.id === sel) ?? null;
  const membrosDa = useMemo(
    () => d.equipeMembros.filter((m) => m.id_equipe === sel).sort((a, b) => (a.papel === b.papel ? a.usuario_email.localeCompare(b.usuario_email) : a.papel === "supervisor" ? -1 : 1)),
    [d.equipeMembros, sel],
  );
  const jaNaEquipe = useMemo(() => new Set(membrosDa.map((m) => m.usuario_email.toLowerCase())), [membrosDa]);
  const acessosDa = useMemo(() => d.acessos.filter((a) => a.id_equipe === sel && a.recurso_tipo && a.recurso_tipo !== "task"), [d.acessos, sel]);
  const contagem = useMemo(() => {
    const m = new Map<string, number>();
    for (const x of d.equipeMembros) m.set(x.id_equipe, (m.get(x.id_equipe) ?? 0) + 1);
    return m;
  }, [d.equipeMembros]);
  const opcoesPessoas = useMemo(() => d.usuarios.map((u) => ({ email: u.email, nome: u.nome, perfil: u.perfil })), [d.usuarios]);
  const pendente = salvar.isPending || excluir.isPending || definirMembro.isPending || gravando;

  async function criar() {
    const nome = novoNome.trim();
    if (nome.length < 2) return;
    const id = await salvar.mutateAsync({ nome });
    setNovoNome("");
    if (id) setSel(id);
  }

  async function adicionarPessoas() {
    if (!equipe || !novas.length || !novoNivelMembro) return;
    // entrar na equipe não tem motivo no banco (gestao_equipe_definir_membro); já libera o módulo. Entra em "Completo"
    // (padrão da coluna); outro nível escolhido vira um passo a mais, com o motivo "entrada na equipe".
    const passos: Passo[] = novas.flatMap((email): Passo[] => [
      { op: "entrar_equipe", id_equipe: equipe.id, email, papel: novoPapel },
      ...(novoNivelMembro !== "full" ? [{ op: "nivel_membro" as const, id_equipe: equipe.id, email, nivel: novoNivelMembro }] : []),
    ]);
    if (await executar(passos, "entrada na equipe", `${novas.length} pessoa(s) na equipe ${equipe.nome} — ${rotuloNivel(novoNivelMembro)}`)) setNovas([]);
  }

  async function mudarNivelMembro(email: string, nome: string, de: GestaoNivel, para: GestaoNivel) {
    if (!equipe || de === para) return;
    const motivo = await pedirMotivo("Alterar nível na equipe", `${nome} em ${equipe.nome}: ${rotuloNivel(de)} → ${rotuloNivel(para)}`);
    if (!motivo) return;
    await executar([{ op: "nivel_membro", id_equipe: equipe.id, email, nivel: para }], motivo, `Nível de ${nome} alterado`);
  }

  async function conceder() {
    if (!equipe || !recursos.size) return;
    const motivo = await pedirMotivo("Dar acesso à equipe", `${equipe.nome} × ${recursos.size} recurso(s) — cada pessoa no nível dela`);
    if (!motivo) return;
    // v366: a concessão da equipe vai sempre como "Completo"; quem limita é o nível de cada membro.
    const passos: Passo[] = [...recursos].map((k) => ({ op: "equipe", id_equipe: equipe.id, ...lerChave(k), nivel: "full" }));
    if (await executar(passos, motivo, `Equipe com acesso a ${recursos.size} recurso(s)`)) setRecursos(new Set());
  }

  async function removerAcesso(a: (typeof d.acessos)[number], caminho: string) {
    if (!equipe) return;
    const motivo = await pedirMotivo("Remover acesso da equipe", `${equipe.nome} perde o acesso a ${caminho}.`);
    if (!motivo) return;
    await executar([{ op: "equipe", id_equipe: equipe.id, tipo: a.recurso_tipo as TipoRecurso, id: a.recurso_id!, nivel: null }], motivo, "Acesso removido");
  }

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-[200px_1fr]">
      {/* Lista de equipes */}
      <div className="space-y-1">
        <div className="flex gap-1">
          <input value={novoNome} onChange={(e) => setNovoNome(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") criar(); }} placeholder="Nova equipe…" className={`${inputCls} min-w-0 flex-1`} />
          <button type="button" onClick={criar} disabled={novoNome.trim().length < 2 || pendente} title="Criar equipe" className="rounded-md bg-marca-primary px-2 text-white hover:bg-marca-accent disabled:opacity-50"><Plus className="size-4" /></button>
        </div>
        <div className="max-h-[26rem] space-y-0.5 overflow-auto">
          {d.equipes.map((e) => (
            <button key={e.id} type="button" onClick={() => setSel(e.id)} className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm ${sel === e.id ? "bg-marca-light text-marca-primary" : "text-gray-700 hover:bg-gray-50"} ${e.ativo ? "" : "opacity-50"}`}>
              <Users className="size-4 shrink-0" />
              <span className="min-w-0 flex-1 truncate">{e.nome}</span>
              <span className="text-[11px] text-gray-400">{contagem.get(e.id) ?? 0}</span>
            </button>
          ))}
          {d.equipes.length === 0 && <p className="px-2 py-3 text-xs text-gray-400">Nenhuma equipe ainda.</p>}
        </div>
      </div>

      {/* Detalhe da equipe */}
      {!equipe ? (
        <div className="rounded-lg border border-dashed border-gray-200 p-6 text-center text-sm text-gray-400">
          {listaDoCompartilhar && (
            <p className="mb-2 font-medium text-marca-primary">Para dar acesso à lista {listaDoCompartilhar}, escolha a equipe na lista de equipes: a lista já vem marcada em &quot;Dar acesso&quot;.</p>
          )}
          Escolha ou crie uma equipe. Quem entra numa equipe herda os acessos dela e já entra na Gestão.
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            {editNome !== null ? (
              <>
                <input autoFocus value={editNome} onChange={(e) => setEditNome(e.target.value)} className={`${inputCls} flex-1`} />
                {/* Mesma regra de criar (mínimo 2 caracteres): renomear para vazio deixava a equipe sem nome. */}
                <button type="button" disabled={editNome.trim().length < 2 || pendente} onClick={async () => { const nome = editNome.trim(); if (nome.length < 2) return; await salvar.mutateAsync({ id: equipe.id, nome, descricao: equipe.descricao, ativo: equipe.ativo }); setEditNome(null); }} title={editNome.trim().length < 2 ? "O nome precisa de pelo menos 2 caracteres" : "Salvar nome"} className="rounded-md p-1 text-marca-primary hover:bg-marca-light disabled:opacity-40"><Check className="size-4" /></button>
                <button type="button" onClick={() => setEditNome(null)} className="rounded-md p-1 text-gray-400 hover:bg-gray-100"><X className="size-4" /></button>
              </>
            ) : (
              <>
                <p className="flex-1 text-sm font-semibold text-gray-800">{equipe.nome} {!equipe.ativo && <span className="text-[11px] font-normal text-gray-400">(inativa)</span>}</p>
                <button type="button" onClick={() => setEditNome(equipe.nome)} title="Renomear" className="rounded-md p-1 text-gray-400 hover:bg-gray-100"><Pencil className="size-4" /></button>
                <button type="button" onClick={() => salvar.mutate({ id: equipe.id, nome: equipe.nome, descricao: equipe.descricao, ativo: !equipe.ativo })} className="rounded-md border border-gray-200 px-2 py-1 text-xs text-gray-600 hover:bg-gray-50">{equipe.ativo ? "Desativar" : "Ativar"}</button>
                <button type="button" onClick={async () => { if (await confirmar({ title: `Excluir a equipe "${equipe.nome}"?`, description: "Os membros perdem o acesso herdado da equipe (o acesso ao módulo fica).", variant: "danger" })) { excluir.mutate(equipe.id); setSel(null); } }} title="Excluir" className="rounded-md p-1 text-gray-300 hover:bg-red-50 hover:text-red-600"><Trash2 className="size-4" /></button>
              </>
            )}
          </div>

          {/* Membros */}
          <div className="rounded-lg border border-gray-100">
            <div className="border-b border-gray-100 bg-gray-50/70 px-3 py-1.5 text-xs font-semibold text-gray-700">Membros ({membrosDa.length})</div>
            <div className="space-y-1 p-2">
              {membrosDa.map((m) => {
                const nome = d.nomePorEmail.get(m.usuario_email.toLowerCase()) ?? m.usuario_email;
                return (
                  <div key={m.id} className="flex items-center gap-2 rounded-md px-1 py-1">
                    <AvatarPessoa nome={nome} className="size-7 text-[10px]" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-gray-800">{nome}</p>
                      <p className="truncate text-[11px] text-gray-400">{m.usuario_email}</p>
                    </div>
                    <select value={m.papel} disabled={pendente} onChange={(e) => definirMembro.mutate({ id_equipe: equipe.id, email: m.usuario_email, papel: e.target.value as PapelEquipe, ativo: true })} className="rounded-md border border-gray-200 px-1.5 py-1 text-xs text-gray-700 focus:outline-none disabled:opacity-50">
                      <option value="membro">Membro</option>
                      <option value="supervisor">Supervisor</option>
                    </select>
                    <SeletorNivel value={m.nivel ?? "full"} disabled={pendente} title={`Nível de ${nome} nos acessos da equipe: ${rotuloNivel(m.nivel ?? "full")}`}
                      onChange={(n) => mudarNivelMembro(m.usuario_email, nome, m.nivel ?? "full", n)}
                      className="w-[14.5rem] max-w-full rounded-md border border-gray-200 px-1.5 py-1 text-xs text-gray-700 focus:outline-none disabled:opacity-50" />
                    <button type="button" disabled={pendente} title="Remover da equipe" onClick={() => definirMembro.mutate({ id_equipe: equipe.id, email: m.usuario_email, papel: m.papel, ativo: false })} className="flex size-7 shrink-0 items-center justify-center rounded-md text-gray-300 hover:bg-red-50 hover:text-red-600 disabled:opacity-40"><Trash2 className="size-4" /></button>
                  </div>
                );
              })}
              <div className="mt-1 space-y-1.5 rounded-md border border-dashed border-gray-300 p-2">
                <p className="text-[11px] font-medium uppercase tracking-wider text-gray-500"><Dica texto={DICAS_GESTAO_ACESSOS.equipe_pessoas}>Adicionar pessoas</Dica></p>
                <PessoasPicker pessoas={opcoesPessoas} value={novas} onChange={setNovas} excluir={jaNaEquipe} />
                <div className="flex items-center justify-end gap-2">
                  <select value={novoPapel} onChange={(e) => setNovoPapel(e.target.value as PapelEquipe)} className={inputCls}>
                    <option value="membro">Membro</option>
                    <option value="supervisor">Supervisor</option>
                  </select>
                  <SeletorNivel value={novoNivelMembro} onChange={setNovoNivelMembro} title="Nível de quem entra (dá para mudar depois, pessoa por pessoa)" className={`${inputCls} w-[15.5rem] max-w-full`} />
                  <button type="button" onClick={adicionarPessoas} disabled={!novas.length || !novoNivelMembro || pendente} className="rounded-md bg-marca-primary px-3 py-1.5 text-sm font-semibold text-white hover:bg-marca-accent disabled:opacity-50">
                    Adicionar {novas.length ? `(${novas.length})` : ""}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Acessos da equipe */}
          <div className="rounded-lg border border-gray-100">
            <div className="border-b border-gray-100 bg-gray-50/70 px-3 py-1.5 text-xs font-semibold text-gray-700">Acessos da equipe ({acessosDa.length})</div>
            <div className="space-y-1 p-2">
              {acessosDa.map((a) => {
                const r = d.recursoDe(a.recurso_tipo, a.recurso_id);
                const Icone = ICONE[a.recurso_tipo as TipoRecurso] ?? List;
                return (
                  <div key={a.id} className="flex items-center gap-2 rounded-md px-1 py-1">
                    <Icone className="size-3.5 shrink-0 text-marca-primary" />
                    <span className="min-w-0 flex-1 text-sm text-gray-800" title={r.caminho}>
                      <span className="block truncate">{r.caminho} <span className="text-[10px] text-gray-400">{ROTULO_TIPO[a.recurso_tipo as TipoRecurso]}</span></span>
                      {/* 0.3.351: o acesso no espaço ou na pasta desce para as listas dele — mostra quais. */}
                      {a.recurso_tipo !== "list" && (() => {
                        const ls = listasCobertas(d.arvore, a.recurso_tipo as TipoRecurso, a.recurso_id!);
                        return (
                          <span className="block truncate text-[11px] text-gray-400" title={ls.map((l) => l.nome).join(", ")}>
                            {ls.length ? `vale para ${ls.length} lista(s): ${ls.map((l) => l.nome).join(", ")}` : "sem listas ainda"}
                          </span>
                        );
                      })()}
                    </span>
                    <button type="button" disabled={pendente} title="Remover acesso" onClick={() => removerAcesso(a, r.caminho)} className="flex size-7 shrink-0 items-center justify-center rounded-md text-gray-300 hover:bg-red-50 hover:text-red-600 disabled:opacity-40"><Trash2 className="size-4" /></button>
                  </div>
                );
              })}
              <div className="mt-1 space-y-1.5 rounded-md border border-dashed border-gray-300 p-2">
                <p className="text-[11px] font-medium uppercase tracking-wider text-gray-500"><Dica texto={DICAS_GESTAO_ACESSOS.equipe_acesso}>Dar acesso</Dica> ({recursos.size})</p>
                <RecursoPicker arvore={d.arvore} value={recursos} onChange={setRecursos} altura="max-h-44" />
                <div className="flex flex-wrap items-center justify-end gap-2">
                  <span className="mr-auto text-[11px] text-gray-400">Cada pessoa entra no nível dela (em Membros).</span>
                  <button type="button" onClick={conceder} disabled={!recursos.size || pendente} className="rounded-md bg-marca-primary px-3 py-1.5 text-sm font-semibold text-white hover:bg-marca-accent disabled:opacity-50">Conceder à equipe</button>
                </div>
              </div>
            </div>
          </div>
          <p className="flex items-center gap-1 text-[11px] text-gray-400"><ShieldCheck className="size-3.5" /> O nível de cada pessoa vale para todos os acessos da equipe. Supervisor vê o Meu Quadro dos membros desta equipe (e edita). Acessos e níveis pedem motivo e ficam no histórico.</p>
        </div>
      )}
    </div>
  );
}
