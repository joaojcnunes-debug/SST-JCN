"use client";

import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Check, Loader2, MapPin, Pencil, Plus, Settings, UserPlus, X } from "lucide-react";
import SelectBusca from "@/components/ui/SelectBusca";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { useUnidades } from "@/lib/hooks/useUnidades";
import { useAlterarResponsavel, useFeriasConfig, useRhColaboradores, useRhResponsaveis, useRhSetores, useSalvarFeriasConfig, useSalvarSetor, useSouRh } from "@/lib/hooks/useFerias";
import { CONFIG_PADRAO, type FeriasConfig } from "@/lib/ferias/regras";
import type { RhSetor } from "@/lib/ferias/tipos";

type UsuarioResp = { email: string; nome: string; perfil: string; modulos_permitidos: string[] | null };

/** Usuários ativos que podem ser responsáveis (não Cliente), com os módulos para avisar quem não tem o Férias e Escala. */
function useUsuariosResponsaveis() {
  return useQuery({
    queryKey: ["rh-usuarios-resp"],
    staleTime: 60_000,
    queryFn: async (): Promise<UsuarioResp[]> => {
      const sb = createSupabaseBrowserClient();
      const { data, error } = await sb
        .from("usuarios")
        .select("email, nome, perfil, modulos_permitidos")
        .eq("ativo_sistema", true)
        .neq("perfil", "Cliente")
        .order("nome");
      if (error) throw error;
      return (data ?? []) as unknown as UsuarioResp[];
    },
  });
}

/**
 * Setores e responsáveis (0.3.397, v410) — só RH e Admin (a RLS só deixa eles gravarem). Cada unidade tem os seus
 * setores; cada setor, um ou mais responsáveis, que veem e alteram só os colaboradores daquele setor.
 */
export default function FeriasConfiguracaoPage() {
  const souRh = useSouRh();
  const { data: unidades = [], isLoading } = useUnidades();
  const { data: setores = [] } = useRhSetores();

  if (!souRh) {
    return <div className="mx-auto max-w-3xl rounded-lg border border-dashed border-gray-300 p-10 text-center text-sm text-gray-500">Só o RH e os administradores configuram setores e responsáveis.</div>;
  }
  if (isLoading) {
    return <div className="flex items-center justify-center gap-2 py-16 text-sm text-gray-500"><Loader2 className="size-4 animate-spin" /> Carregando…</div>;
  }
  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-semibold text-gray-900"><Settings className="size-5 text-marca-primary" /> Configuração</h1>
        <p className="text-sm text-gray-500">
          Cada unidade tem os seus setores. O responsável de um setor vê e altera os colaboradores dele; para isso ele
          também precisa do módulo &quot;Férias e Escala (RH)&quot; na tela de Usuários.
        </p>
      </div>
      <PrazosBloco />
      {unidades.map((u) => (
        <UnidadeBloco key={u.id_unidade} idUnidade={u.id_unidade} nome={u.nome} setores={setores.filter((s) => s.id_unidade === u.id_unidade)} />
      ))}
    </div>
  );
}

function UnidadeBloco({ idUnidade, nome, setores }: { idUnidade: string; nome: string; setores: RhSetor[] }) {
  const salvar = useSalvarSetor();
  const [novo, setNovo] = useState("");
  const ordenados = [...setores].sort((a, b) => Number(b.ativo) - Number(a.ativo) || a.ordem - b.ordem || a.nome.localeCompare(b.nome));

  async function criar() {
    if (!novo.trim()) return;
    await salvar.mutateAsync({ id_unidade: idUnidade, nome: novo, ordem: setores.length });
    setNovo("");
  }

  return (
    <section className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
      <h2 className="mb-3 flex items-center gap-1.5 font-semibold text-gray-800"><MapPin className="size-4 text-marca-primary" /> {nome}</h2>
      <div className="space-y-2">
        {ordenados.length === 0 && <p className="text-sm text-gray-400">Nenhum setor ainda.</p>}
        {ordenados.map((s) => <SetorLinha key={s.id_setor} setor={s} />)}
      </div>
      <div className="mt-3 flex gap-2">
        <input
          value={novo}
          onChange={(e) => setNovo(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") void criar(); }}
          placeholder="Novo setor (ex.: Segurança do Trabalho, Medicina, Recepção…)"
          className="flex-1 rounded-md border border-gray-300 px-2.5 py-1.5 text-sm"
        />
        <button type="button" disabled={!novo.trim() || salvar.isPending} onClick={criar} className="inline-flex items-center gap-1 rounded-md border border-marca-primary px-3 py-1.5 text-sm font-medium text-marca-primary hover:bg-marca-light disabled:opacity-50">
          <Plus className="size-4" /> Adicionar setor
        </button>
      </div>
    </section>
  );
}

function SetorLinha({ setor }: { setor: RhSetor }) {
  const salvar = useSalvarSetor();
  const alterar = useAlterarResponsavel();
  const { data: resp = [] } = useRhResponsaveis();
  const { data: colabs = [] } = useRhColaboradores();
  const { data: usuarios = [] } = useUsuariosResponsaveis();
  const [editNome, setEditNome] = useState<string | null>(null);
  const [escolhido, setEscolhido] = useState("");

  const doSetor = resp.filter((r) => r.id_setor === setor.id_setor);
  const porEmail = useMemo(() => new Map(usuarios.map((u) => [u.email.toLowerCase(), u])), [usuarios]);
  const pessoas = colabs.filter((c) => c.id_setor === setor.id_setor && c.ativo).length;
  const opcoes = usuarios
    .filter((u) => !doSetor.some((r) => r.usuario_email === u.email.toLowerCase()))
    .map((u) => ({ value: u.email.toLowerCase(), label: u.nome, detalhe: u.email }));
  const semModulo = (email: string) => {
    const u = porEmail.get(email);
    return !!u && u.perfil !== "Admin" && !(u.modulos_permitidos ?? []).includes("ferias_rh");
  };

  return (
    <div className={`rounded-lg border px-3 py-2 ${setor.ativo ? "border-gray-200" : "border-dashed border-gray-200 bg-gray-50 opacity-70"}`}>
      <div className="flex flex-wrap items-center gap-2">
        {editNome === null ? (
          <>
            <p className="font-medium text-gray-800">{setor.nome}</p>
            <span className="text-xs text-gray-500">{pessoas} colaborador(es)</span>
            {!setor.ativo && <span className="rounded bg-gray-200 px-1.5 text-[10px] text-gray-600">inativo</span>}
            <button type="button" onClick={() => setEditNome(setor.nome)} title="Renomear" aria-label={`Renomear ${setor.nome}`} className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700"><Pencil className="size-3.5" /></button>
          </>
        ) : (
          <>
            <input value={editNome} onChange={(e) => setEditNome(e.target.value)} className="rounded-md border border-gray-300 px-2 py-1 text-sm" autoFocus />
            <button type="button" disabled={!editNome.trim()} onClick={async () => { await salvar.mutateAsync({ ...setor, nome: editNome }); setEditNome(null); }} aria-label="Salvar nome" className="rounded p-1 text-emerald-600 hover:bg-emerald-50"><Check className="size-4" /></button>
            <button type="button" onClick={() => setEditNome(null)} aria-label="Cancelar" className="rounded p-1 text-gray-400 hover:bg-gray-100"><X className="size-4" /></button>
          </>
        )}
        <button
          type="button"
          onClick={() => salvar.mutate({ ...setor, ativo: !setor.ativo })}
          className="ml-auto text-xs text-gray-500 hover:text-gray-800 hover:underline"
        >
          {setor.ativo ? "Desativar setor" : "Reativar setor"}
        </button>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <span className="text-xs text-gray-500">Responsáveis:</span>
        {doSetor.length === 0 && <span className="text-xs text-amber-700">nenhum</span>}
        {doSetor.map((r) => {
          const u = porEmail.get(r.usuario_email);
          return (
            <span key={r.usuario_email} className="inline-flex items-center gap-1 rounded-full bg-marca-light px-2 py-0.5 text-xs text-marca-primary" title={r.usuario_email}>
              {u?.nome ?? r.usuario_email}
              {semModulo(r.usuario_email) && (
                <span title="Sem o módulo Férias e Escala: marque em Usuários para ele conseguir abrir"><AlertTriangle className="size-3 text-amber-600" /></span>
              )}
              <button type="button" onClick={() => alterar.mutate({ id_setor: setor.id_setor, usuario_email: r.usuario_email, tirar: true })} aria-label={`Tirar ${u?.nome ?? r.usuario_email}`} className="rounded-full hover:bg-white/60"><X className="size-3" /></button>
            </span>
          );
        })}
        <div className="flex min-w-[240px] items-center gap-1">
          <SelectBusca value={escolhido} onChange={setEscolhido} opcoes={opcoes} placeholder="Adicionar responsável…" placeholderBusca="Buscar pessoa" className="flex-1" />
          <button
            type="button"
            disabled={!escolhido || alterar.isPending}
            onClick={async () => { await alterar.mutateAsync({ id_setor: setor.id_setor, usuario_email: escolhido }); setEscolhido(""); }}
            aria-label="Adicionar responsável"
            className="rounded-md border border-gray-300 p-1.5 text-gray-600 hover:bg-gray-50 disabled:opacity-40"
          >
            <UserPlus className="size-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

/** Prazos das férias (v411), em dias depois do fim do período aquisitivo. Padrão da planilha: 59 / 242 / 318. */
function PrazosBloco() {
  const { data: cfg } = useFeriasConfig();
  const salvar = useSalvarFeriasConfig();
  const [f, setF] = useState<FeriasConfig>(CONFIG_PADRAO);
  useEffect(() => { if (cfg) setF(cfg); }, [cfg]);
  const ok = f.dias_ideal <= f.dias_gestor && f.dias_gestor <= f.dias_maxima && f.dias_maxima <= 400 && f.dias_ideal >= 0;
  const mudou = !!cfg && (cfg.dias_ideal !== f.dias_ideal || cfg.dias_gestor !== f.dias_gestor || cfg.dias_maxima !== f.dias_maxima);
  const campo = (k: keyof FeriasConfig, rotulo: string) => (
    <label className="text-xs text-gray-600">
      {rotulo}
      <input type="number" min={0} max={400} value={f[k]} onChange={(e) => setF({ ...f, [k]: Number(e.target.value) })} className="mt-0.5 block w-24 rounded-md border border-gray-300 px-2 py-1 text-sm" />
    </label>
  );
  return (
    <section className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
      <h2 className="font-semibold text-gray-800">Prazos das férias</h2>
      <p className="mb-3 text-xs text-gray-500">
        Em dias, contados do fim do período aquisitivo. A planilha usava 59 (ideal), 242 (gestor, uns 8 meses) e 318 (máxima,
        uns 10 meses e meio). O limite da CLT, 12 meses, não muda: depois dele as férias são pagas em dobro.
      </p>
      <div className="flex flex-wrap items-end gap-3">
        {campo("dias_ideal", "Ideal")}
        {campo("dias_gestor", "Gestor")}
        {campo("dias_maxima", "Máxima")}
        <button type="button" disabled={!ok || !mudou || salvar.isPending} onClick={() => salvar.mutate(f)} className="rounded-md bg-marca-primary px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50">Salvar prazos</button>
        {!ok && <span className="text-xs text-red-700">Ideal ≤ gestor ≤ máxima (até 400 dias).</span>}
      </div>
    </section>
  );
}
