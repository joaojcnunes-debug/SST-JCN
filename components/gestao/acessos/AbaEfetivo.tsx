"use client";

import { useMemo, useState } from "react";
import { BadgeCheck, Copy, Loader2, MapPin, ShieldCheck, ShieldOff, Trash2, UserMinus, UserPlus } from "lucide-react";
import AvatarPessoa from "@/components/gestao/AvatarPessoa";
import { confirmar } from "@/components/ui/confirm";
import { useUserStore } from "@/lib/store";
import { useAcessosEfetivos } from "@/lib/hooks/useGestaoAcesso";
import { chaveRecurso, descreverOrigem, origensComEfeito, type NoEspaco } from "@/lib/gestao/acessos";
import { rotuloNivel, nivelVeTodas } from "@/lib/gestao/niveis";
import { cn } from "@/lib/utils";
import BuscaUnica, { type OpcaoBusca } from "./BuscaUnica";
import TirarDaListaDialog, { type AlvoTirar } from "./TirarDaListaDialog";
import TirarDaGestaoDialog from "./TirarDaGestaoDialog";
import MontarAcessoDialog from "./MontarAcessoDialog";
import type { DadosAcessos } from "./useDadosAcessos";
import type { Passo } from "./useGravarAcessos";

const COR_EFEITO = {
  vale: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  teto: "bg-amber-50 text-amber-800 ring-amber-200",
  sem_efeito: "bg-gray-50 text-gray-400 line-through ring-gray-200",
} as const;
const DICA_EFEITO = {
  vale: "É esta regra que define o nível",
  teto: "Restritivo: limita o nível (teto)",
  sem_efeito: "Sem efeito aqui: há regra mais específica (lista > pasta > espaço)",
} as const;

function listasDaArvore(arv: NoEspaco[]) {
  const out: { id: string; caminho: string }[] = [];
  for (const e of arv) {
    const pre = e.id === "__sem_espaco__" ? "" : `${e.nome} › `;
    for (const p of e.pastas) for (const l of p.listas) out.push({ id: l.id, caminho: `${pre}${p.nome} › ${l.nome}` });
    for (const l of e.listas) out.push({ id: l.id, caminho: `${pre}${l.nome}` });
  }
  return out;
}

/**
 * O acesso que vale DE FATO (v305, RPC gestao_acessos_efetivos): por pessoa (o que ela acessa)
 * ou por lista (quem acessa — o "Compartilhar" da lista abre aqui). Cada linha mostra o nível
 * efetivo e as regras que levaram a ele, marcando a que manda, a que é teto e a que ficou sem
 * efeito por haver outra mais específica.
 * v0.3.851: busca no lugar do select; "Tirar desta lista" em cada linha e "Tirar da Gestão" na pessoa.
 */
export default function AbaEfetivo({
  d,
  modo,
  quadroInicial,
  quadroFixo,
  onDarAcesso,
  pedirMotivo,
  executar,
  gravando,
}: {
  d: DadosAcessos;
  modo: "pessoa" | "lista";
  quadroInicial?: string | null;
  /** 0.3.351: modo lista dentro do Compartilhar da própria lista — sem a busca de lista. */
  quadroFixo?: boolean;
  /** Só no modo lista (desde a v0.3.910 o modal não usa mais o modo lista). */
  onDarAcesso?: (idQuadro: string) => void;
  pedirMotivo: (titulo: string, resumo?: string) => Promise<string | null>;
  executar: (passos: Passo[], motivo: string, sucesso: string) => Promise<boolean>;
  gravando: boolean;
}) {
  const [email, setEmail] = useState("");
  const [quadro, setQuadro] = useState(quadroInicial ?? "");
  const [perfil, setPerfil] = useState("");
  const [tirar, setTirar] = useState<AlvoTirar | null>(null);
  const listas = useMemo(() => listasDaArvore(d.arvore), [d.arvore]);
  const caminhoLista = useMemo(() => new Map(listas.map((l) => [l.id, l.caminho])), [listas]);
  const q = useAcessosEfetivos(modo === "pessoa" ? { email } : { idQuadro: quadro });
  const linhas = q.data ?? [];
  const unidades = linhas[0]?.unidades;

  const perfis = useMemo(() => [...new Set(d.usuarios.map((u) => u.perfil).filter(Boolean))].sort(), [d.usuarios]);
  const opcoesPessoa = useMemo<OpcaoBusca[]>(
    () =>
      d.usuarios
        .filter((u) => !perfil || u.perfil === perfil)
        .map((u) => {
          // 0.3.364: "gestor" = dono/administrador da Gestão (o perfil Admin do painel não vê mais tudo aqui).
          const admin = ["owner", "admin"].includes(d.papelPorEmail.get(u.email.toLowerCase()) ?? "");
          const fora = !admin && !d.membrosAtivos.has(u.email.toLowerCase());
          return {
            id: u.email,
            titulo: u.nome,
            sub: u.email,
            marca: admin ? "gestor" : fora ? "fora da Gestão" : undefined,
            marcaCls: fora ? "bg-gray-100 text-gray-500" : "bg-marca-light text-marca-primary",
          };
        }),
    [d.usuarios, d.membrosAtivos, d.papelPorEmail, perfil],
  );
  const opcoesLista = useMemo<OpcaoBusca[]>(() => listas.map((l) => ({ id: l.id, titulo: l.caminho })), [listas]);

  // ── Tirar da Gestão (por pessoa): sai das equipes, perde os acessos diretos e fica inativa no
  // roster (mantém o papel, para reativar igual). A conta do painel não muda. 0.3.365: o perfil Admin pode ser tirado como
  // qualquer pessoa (v388); só o DONO da Gestão não sai por aqui, para a Gestão não ficar sem dono.
  const papel = email ? d.papelPorEmail.get(email.toLowerCase()) : undefined;
  const podeTirarDaGestao = !!email && !!papel && papel !== "owner";
  // 0.3.353 (Etapa 3): tirar da Gestão em janela própria (passa as tarefas abertas), aplicar perfil e copiar acesso.
  const [tirandoDaGestao, setTirandoDaGestao] = useState<string | null>(null);
  const [montar, setMontar] = useState<"perfil" | "copiar" | null>(null);
  const podeMontar = !!email && d.perfilPorEmail.get(email.toLowerCase()) !== "Admin";
  // 0.3.395 (pedido de 09/12): tirar/dar o papel de administrador da Gestão sem tirar a pessoa da Gestão. O administrador
  // vê tudo e não dá para tirá-lo de uma lista nem mudar o nível dele; rebaixado a membro, passa a valer o que as equipes
  // e os acessos derem. O dono não muda por aqui (a Gestão não fica sem dono). Mesma RPC logada (gestao_definir_membro).
  const meuEmail = useUserStore((s) => s.user?.email ?? null);
  const ativo = !!email && d.membrosAtivos.has(email.toLowerCase());
  // 0.3.396: há Gestões com VÁRIOS donos (no Painel, a semente da v116 fez dono todo perfil Admin). Um dono pode tirar
  // outro dono (vira membro), desde que sobre pelo menos um dono ativo; o admin continua sem mexer em dono (a RPC barra).
  const meuPapel = meuEmail ? d.papelPorEmail.get(meuEmail.toLowerCase()) : undefined;
  const donos = [...d.papelPorEmail.values()].filter((p) => p === "owner").length;
  const ehDono = papel === "owner";
  const podeTirarAdmin = papel === "admin" || (ehDono && meuPapel === "owner" && donos > 1);
  const podeTornarAdmin = papel === "membro" && ativo;
  const rotuloTirar = ehDono ? "Tirar de dono" : "Tirar de administrador";

  async function trocarAdmin(virar: "admin" | "membro") {
    const nome = d.nomePorEmail.get(email.toLowerCase()) ?? email;
    const eu = !!meuEmail && meuEmail.toLowerCase() === email.toLowerCase();
    if (virar === "membro") {
      const ok = await confirmar({
        title: rotuloTirar,
        description: `${nome}${ehDono ? " é dono da Gestão e" : ""} continua na Gestão, mas como membro comum: deixa de ver todas as listas e passa a ver só o que as equipes e os acessos dela derem. Aí você pode tirá-la de uma lista ou mudar o nível dela.${eu ? " Atenção: é você. Você perde a gestão de acessos." : ""}`,
        confirmLabel: rotuloTirar,
        variant: "danger",
      });
      if (!ok) return;
    }
    const motivo = await pedirMotivo(virar === "admin" ? "Tornar administrador" : rotuloTirar, nome);
    if (!motivo) return;
    await executar(
      [{ op: "membro", email, papel: virar, ativo: true }],
      motivo,
      virar === "admin" ? "Agora é administrador da Gestão" : ehDono ? "Deixou de ser dono" : "Deixou de ser administrador",
    );
  }

  async function confirmarTirar(passos: Passo[], resumo: string) {
    setTirar(null);
    const motivo = await pedirMotivo("Tirar desta lista", resumo);
    if (!motivo) return;
    await executar(passos, motivo, "Acesso retirado");
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {modo === "pessoa" ? (
          <>
            <BuscaUnica
              opcoes={opcoesPessoa}
              value={email}
              onChange={setEmail}
              placeholder="Buscar pessoa por nome ou e-mail…"
              filtros={
                <select value={perfil} onChange={(e) => setPerfil(e.target.value)} className="rounded-md border border-gray-200 px-2 py-1 text-sm" aria-label="Filtrar por perfil">
                  <option value="">Todos os perfis</option>
                  {perfis.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              }
            />
            {podeMontar && (
              <>
                <button type="button" disabled={gravando} onClick={() => setMontar("perfil")} className="inline-flex items-center gap-1 rounded-md border border-marca-primary px-2.5 py-1.5 text-sm font-medium text-marca-primary hover:bg-marca-light disabled:opacity-50">
                  <BadgeCheck className="size-4" /> Aplicar perfil
                </button>
                <button type="button" disabled={gravando} onClick={() => setMontar("copiar")} className="inline-flex items-center gap-1 rounded-md border border-gray-200 px-2.5 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50">
                  <Copy className="size-4" /> Copiar acesso de…
                </button>
              </>
            )}
            {podeTirarAdmin && (
              <button type="button" disabled={gravando} onClick={() => trocarAdmin("membro")} title="Continua na Gestão como membro comum" className="inline-flex items-center gap-1 rounded-md border border-amber-200 px-2.5 py-1.5 text-sm font-medium text-amber-700 hover:bg-amber-50 disabled:opacity-50">
                <ShieldOff className="size-4" /> {rotuloTirar}
              </button>
            )}
            {podeTornarAdmin && (
              <button type="button" disabled={gravando} onClick={() => trocarAdmin("admin")} title="Vê e gerencia todas as listas da Gestão" className="inline-flex items-center gap-1 rounded-md border border-gray-200 px-2.5 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50">
                <ShieldCheck className="size-4" /> Tornar administrador
              </button>
            )}
            {podeTirarDaGestao && (
              <button type="button" disabled={gravando} onClick={() => setTirandoDaGestao(email)} className="inline-flex items-center gap-1 rounded-md border border-red-200 px-2.5 py-1.5 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50">
                <UserMinus className="size-4" /> Tirar da Gestão
              </button>
            )}
          </>
        ) : quadroFixo ? null : (
          <>
            <BuscaUnica opcoes={opcoesLista} value={quadro} onChange={setQuadro} placeholder="Buscar lista pelo nome, pasta ou espaço…" />
            {quadro && onDarAcesso && (
              <button type="button" onClick={() => onDarAcesso(quadro)} className="inline-flex items-center gap-1 rounded-md border border-marca-primary px-2.5 py-1.5 text-sm font-medium text-marca-primary hover:bg-marca-light">
                <UserPlus className="size-4" /> Dar acesso a esta lista
              </button>
            )}
          </>
        )}
      </div>

      <p className="text-[11px] text-gray-500">
        Nível que vale de fato, calculado pelo banco. Regras: <span className="rounded bg-emerald-50 px-1 text-emerald-800">define o nível</span>{" "}
        <span className="rounded bg-amber-50 px-1 text-amber-800">teto (restritivo)</span>{" "}
        <span className="rounded bg-gray-50 px-1 text-gray-400 line-through">sem efeito</span> — a regra da lista vale mais que a da pasta, e a da pasta mais que a do espaço.
      </p>

      {modo === "pessoa" && email && unidades && unidades.length > 0 && (
        <p className="flex items-center gap-1 rounded-md bg-sky-50 px-2 py-1 text-xs text-sky-800">
          <MapPin className="size-3.5" /> Vê só as tarefas das unidades: {unidades.join(", ")} (e as sem unidade), mesmo nos níveis &quot;todas as tarefas&quot;.
        </p>
      )}

      {q.isLoading && (modo === "pessoa" ? email : quadro) ? (
        <div className="flex items-center justify-center gap-2 py-10 text-sm text-gray-500"><Loader2 className="size-4 animate-spin" /> Calculando…</div>
      ) : q.isError ? (
        <p className="py-6 text-center text-sm text-red-600">Não foi possível calcular os acessos.</p>
      ) : (modo === "pessoa" ? email : quadro) && linhas.length === 0 ? (
        <p className="py-6 text-center text-sm text-gray-400">{modo === "pessoa" ? "Esta pessoa não acessa nenhuma lista." : "Ninguém além dos administradores acessa esta lista."}</p>
      ) : (
        <div className="max-h-[26rem] space-y-1 overflow-auto">
          {linhas.map((l) => {
            const origens = origensComEfeito(l.origens ?? []);
            return (
              <div key={`${l.email}:${l.id_quadro}`} className="flex flex-wrap items-start gap-2 rounded-md border border-gray-100 px-2 py-1.5">
                {modo === "lista" && <AvatarPessoa nome={l.nome ?? l.email} className="size-7 text-[10px]" />}
                <div className="min-w-[180px] flex-1">
                  <p className="text-sm font-medium text-gray-800">{modo === "pessoa" ? (caminhoLista.get(l.id_quadro) ?? l.quadro) : (l.nome ?? l.email)}</p>
                  {modo === "lista" && <p className="text-[11px] text-gray-400">{l.email}</p>}
                  <div className="mt-1 flex flex-wrap gap-1">
                    {origens.map((o, i) => (
                      <span key={i} title={DICA_EFEITO[o.efeito]} className={cn("rounded px-1.5 py-0.5 text-[10px] ring-1", COR_EFEITO[o.efeito])}>
                        {descreverOrigem(o)}{o.nivel && o.tipo !== "gestor" ? ` · ${rotuloNivel(o.nivel)}` : ""}
                      </span>
                    ))}
                  </div>
                </div>
                <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium", nivelVeTodas(l.nivel) ? "bg-marca-light text-marca-primary" : "bg-gray-100 text-gray-700")}>
                  {rotuloNivel(l.nivel)}
                </span>
                <button
                  type="button"
                  disabled={gravando}
                  title="Tirar desta lista"
                  onClick={() =>
                    setTirar({
                      email: l.email,
                      nome: l.nome ?? d.nomePorEmail.get(l.email.toLowerCase()) ?? l.email,
                      idQuadro: l.id_quadro,
                      caminho: caminhoLista.get(l.id_quadro) ?? l.quadro,
                      origens: l.origens ?? [],
                    })
                  }
                  className="flex size-7 shrink-0 items-center justify-center rounded-md text-gray-300 hover:bg-red-50 hover:text-red-600 disabled:opacity-40"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            );
          })}
        </div>
      )}
      {modo === "lista" && quadro && !d.indice.has(chaveRecurso("list", quadro)) && (
        <p className="text-[11px] text-gray-400">Lista pessoal (Meu Quadro): o acesso é do dono e do supervisor da equipe dele.</p>
      )}
      <TirarDaListaDialog d={d} alvo={tirar} onClose={() => setTirar(null)} onConfirmar={confirmarTirar} />
      <TirarDaGestaoDialog d={d} email={tirandoDaGestao} onClose={() => setTirandoDaGestao(null)} onFeito={() => setEmail("")} pedirMotivo={pedirMotivo} executar={executar} gravando={gravando} />
      {montar && email && (
        <MontarAcessoDialog d={d} alvo={email} modo={montar} onClose={() => setMontar(null)} pedirMotivo={pedirMotivo} executar={executar} gravando={gravando} />
      )}
    </div>
  );
}
