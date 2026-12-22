"use client";

// Comercial › Orçamentos › Permissões (0.3.420, banco v427 — pedido do usuário). Quem gerencia as permissões marca, pessoa
// por pessoa, o que cada uma do Comercial pode ver e fazer. A trava é do banco (comercial_pode); a tela só organiza.
// 0.3.425 (v432): o Comercial é confidencial — só o dono gerencia; a lista traz todos os usuários ativos e o dono libera
// Acessar, Editar e Excluir (Admin não entra sozinho). A linha do dono e a caixa "Gerenciar permissões" não mudam aqui.
// 0.3.429 (v435): o dono pode passar "Gerenciar permissões" a pessoas de confiança. Quem recebe gerencia as outras
// pessoas, mas não mexe na linha do dono, na de outro gestor nem na própria, e não passa a gestão adiante.
// Mexer em custo (catálogo, base, cadastros) inclui ver o custo: a caixa “Ver custo e margem” fica marcada e travada.

import { useMemo, useState } from "react";
import { Loader2, Lock, Save, ShieldCheck } from "lucide-react";
import toast from "react-hot-toast";
import LoadingSkeleton from "@/components/ui/LoadingSkeleton";
import { mensagemErro } from "@/lib/errors";
import {
  CHAVES_PERMISSAO,
  ROTULO_PERMISSAO,
  marcarPermissao,
  usePermissoesLista,
  usePode,
  useSouDonoComercial,
  useSalvarPermissoes,
  type ChavePermissao,
  type LinhaPermissao,
  type PermissoesComercial,
} from "@/lib/hooks/usePrecificacao";
import { podeMexerNaLinha } from "@/lib/orcamentos/permissoes";
import { cn } from "@/lib/utils";

const soPermissoes = (l: LinhaPermissao): PermissoesComercial =>
  Object.fromEntries(CHAVES_PERMISSAO.map((c) => [c, !!l[c]])) as PermissoesComercial;

/** "Ver custo" vem junto de quem mexe em custo. */
export const verCustoTravado = (p: PermissoesComercial) => p.catalogo || p.base_custos || p.cadastros;

export default function PermissoesComercialTela() {
  const { data: pode, isLoading: carregandoPode } = usePode("permissoes");
  const { data: souDono = false } = useSouDonoComercial();
  const { data: lista = [], isLoading, error } = usePermissoesLista(pode === true);
  const [busca, setBusca] = useState("");
  const [rascunho, setRascunho] = useState<Record<string, PermissoesComercial>>({});
  const salvar = useSalvarPermissoes();

  const filtradas = useMemo(() => {
    const t = busca.trim().toLowerCase();
    return t ? lista.filter((l) => `${l.nome ?? ""} ${l.email}`.toLowerCase().includes(t)) : lista;
  }, [lista, busca]);

  if (carregandoPode || (pode && isLoading)) return <LoadingSkeleton />;
  if (!pode) {
    return (
      <p className="flex items-center gap-2 rounded-xl border border-gray-200 bg-white p-6 text-sm text-gray-600">
        <Lock className="size-4 text-gray-400" /> Só o dono do Comercial e quem ele escolher mexem nesta tela.
      </p>
    );
  }
  if (error) return <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{mensagemErro(error)}</p>;

  const atual = (l: LinhaPermissao) => rascunho[l.email] ?? soPermissoes(l);
  const mudou = (l: LinhaPermissao) => !!rascunho[l.email] && CHAVES_PERMISSAO.some((c) => rascunho[l.email][c] !== !!l[c]);
  const marcar = (l: LinhaPermissao, c: ChavePermissao, v: boolean) => setRascunho((r) => ({ ...r, [l.email]: marcarPermissao(atual(l), c, v, souDono) }));
  const comAcesso = lista.filter((l) => l.acessar).length;
  const gravar = (l: LinhaPermissao) =>
    salvar.mutate({ email: l.email, perm: atual(l) }, {
      onSuccess: () => { toast.success(`Permissões de ${l.nome ?? l.email} salvas`); setRascunho((r) => { const n = { ...r }; delete n[l.email]; return n; }); },
      onError: (e) => toast.error(mensagemErro(e)),
    });

  return (
    <div className="space-y-4">
      <section className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
        <h2 className="flex items-center gap-1.5 text-sm font-semibold text-gray-900"><ShieldCheck className="size-4 text-gray-500" /> O que cada permissão libera</h2>
        <dl className="mt-2 grid gap-x-6 gap-y-1.5 text-xs sm:grid-cols-2">
          {CHAVES_PERMISSAO.map((c) => (
            <div key={c}>
              <dt className="font-semibold text-gray-800">{ROTULO_PERMISSAO[c].nome}</dt>
              <dd className="text-gray-500">{ROTULO_PERMISSAO[c].libera}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-2 text-xs text-gray-500">
          O Comercial é confidencial: sem <b>Acessar</b>, a pessoa não vê o módulo, nem sendo Admin. Só com Acessar, ela vê as oportunidades e os
          orçamentos (sem custo nem margem) e não altera nada; <b>Editar</b> cria e altera, <b>Excluir</b> apaga. Desmarcar Acessar tira tudo.
          Quem muda preços, a Base de custos ou os cadastros também vê o custo. Só o dono passa <b>Gerenciar permissões</b> a outra pessoa;
          quem recebe gerencia as outras pessoas, mas não mexe no dono nem em outro gestor.
        </p>
      </section>

      <section className="space-y-3 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-gray-900">Usuários do sistema ({lista.length}) · com acesso ao Comercial: {comAcesso}</h2>
          <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar pessoa…" aria-label="Buscar pessoa"
            className="w-64 rounded-md border border-gray-300 px-2.5 py-1.5 text-sm focus:border-verde-primary focus:outline-none" />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[60rem] text-sm">
            <thead className="text-left text-xs font-semibold text-gray-500">
              <tr>
                <th className="pb-2 pr-2">Pessoa</th>
                {CHAVES_PERMISSAO.map((c) => <th key={c} className="w-24 pb-2 pr-2 text-center leading-tight" title={ROTULO_PERMISSAO[c].libera}>{ROTULO_PERMISSAO[c].nome}</th>)}
                <th className="w-24" />
              </tr>
            </thead>
            <tbody>
              {filtradas.map((l) => {
                const p = atual(l);
                return (
                  <tr key={l.email} className={cn("border-t border-gray-100", mudou(l) && "bg-amber-50/60")}>
                    <td className="py-2 pr-2">
                      <p className="font-medium text-gray-900">{l.nome ?? l.email}</p>
                      <p className="text-[11px] text-gray-500">{l.email}{l.perfil ? ` · ${l.perfil}` : ""}{l.dono ? " · dono do Comercial" : l.permissoes ? " · gerencia as permissões" : ""}</p>
                    </td>
                    {CHAVES_PERMISSAO.map((c) => {
                      const linhaLivre = podeMexerNaLinha(l, souDono);
                      const travada = !linhaLivre || (c === "ver_custos" && verCustoTravado(p)) || (c === "permissoes" && !souDono);
                      const dica = l.dono ? "É o dono do Comercial; não muda pela tela"
                        : !linhaLivre ? "Também gerencia as permissões; só o dono muda"
                        : c === "permissoes" && !souDono ? "Só o dono do Comercial passa ou tira esta permissão"
                        : travada ? "Vem junto de quem mexe em custo" : ROTULO_PERMISSAO[c].libera;
                      return (
                        <td key={c} className="py-2 pr-2 text-center">
                          <input type="checkbox" checked={p[c]} disabled={travada || salvar.isPending}
                            title={dica}
                            aria-label={`${ROTULO_PERMISSAO[c].nome} — ${l.nome ?? l.email}`}
                            onChange={(e) => marcar(l, c, e.target.checked)} className="size-4 accent-verde-primary" />
                        </td>
                      );
                    })}
                    <td className="py-2 text-right">
                      {mudou(l) && (
                        <button type="button" onClick={() => gravar(l)} disabled={salvar.isPending}
                          className="inline-flex items-center gap-1 rounded-md bg-verde-primary px-2.5 py-1 text-xs font-medium text-white disabled:opacity-50">
                          {salvar.isPending ? <Loader2 className="size-3.5 animate-spin" /> : <Save className="size-3.5" />} Salvar
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {filtradas.length === 0 && <p className="py-4 text-center text-sm text-gray-500">Ninguém encontrado.</p>}
      </section>
    </div>
  );
}
