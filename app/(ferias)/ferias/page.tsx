"use client";

import { useMemo } from "react";
import Link from "next/link";
import { ArrowRight, Loader2, MapPin, Settings, UserRound, Users } from "lucide-react";
import { useUnidades } from "@/lib/hooks/useUnidades";
import { useRhColaboradores, useRhResponsaveis, useRhSetores, useSouRh } from "@/lib/hooks/useFerias";
import { useUsuariosPlataforma } from "@/lib/hooks/useEquipamentosEntregas";

/**
 * Visão geral do Férias e Escala (0.3.397): cada unidade com os seus setores, quantas pessoas e quem responde.
 * O RH vê todas as unidades; o responsável vê só os setores dele (o banco filtra).
 */
export default function FeriasVisaoGeralPage() {
  const souRh = useSouRh();
  const { data: unidades = [], isLoading: l1 } = useUnidades();
  const { data: setores = [], isLoading: l2 } = useRhSetores();
  const { data: resp = [] } = useRhResponsaveis();
  const { data: colabs = [], isLoading: l3 } = useRhColaboradores();
  const { data: usuarios = [] } = useUsuariosPlataforma();

  const nomePorEmail = useMemo(() => new Map(usuarios.filter((u) => !!u.email).map((u) => [String(u.email).toLowerCase(), u.nome])), [usuarios]);
  const blocos = useMemo(() => {
    const ativos = colabs.filter((c) => c.ativo);
    const unidadesVisiveis = souRh ? unidades : unidades.filter((u) => setores.some((s) => s.id_unidade === u.id_unidade));
    return unidadesVisiveis.map((u) => {
      const doSetor = setores.filter((s) => s.id_unidade === u.id_unidade && s.ativo);
      return {
        unidade: u,
        semSetor: ativos.filter((c) => c.id_unidade === u.id_unidade && !c.id_setor).length,
        setores: doSetor.map((s) => ({
          setor: s,
          pessoas: ativos.filter((c) => c.id_setor === s.id_setor).length,
          responsaveis: resp.filter((r) => r.id_setor === s.id_setor).map((r) => nomePorEmail.get(r.usuario_email) ?? r.usuario_email),
        })),
      };
    });
  }, [unidades, setores, resp, colabs, nomePorEmail, souRh]);

  if (l1 || l2 || l3) {
    return <div className="flex items-center justify-center gap-2 py-16 text-sm text-gray-500"><Loader2 className="size-4 animate-spin" /> Carregando…</div>;
  }

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">Férias e Escala</h1>
          <p className="text-sm text-gray-500">
            {souRh ? "Todas as unidades, por setor. Clique num setor para ver os colaboradores." : "Os setores pelos quais você responde."}
          </p>
        </div>
        {souRh && (
          <Link href="/ferias/configuracao" className="inline-flex items-center gap-1.5 rounded-md border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50">
            <Settings className="size-4" /> Setores e responsáveis
          </Link>
        )}
      </div>

      {blocos.length === 0 ? (
        <div className="rounded-lg border border-dashed border-gray-300 p-10 text-center text-sm text-gray-500">
          {souRh
            ? "Nenhuma unidade cadastrada."
            : "Você ainda não é responsável por nenhum setor. Peça ao RH para incluir você em Setores e responsáveis."}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {blocos.map(({ unidade, setores: ss, semSetor }) => (
            <section key={unidade.id_unidade} className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-1.5 font-semibold text-gray-800"><MapPin className="size-4 text-marca-primary" /> {unidade.nome}</h2>
                <Link href={`/ferias/colaboradores?unidade=${unidade.id_unidade}`} className="text-xs text-marca-primary hover:underline">Ver todos</Link>
              </div>
              {ss.length === 0 ? (
                <p className="text-sm text-gray-400">{souRh ? "Nenhum setor cadastrado nesta unidade." : "—"}</p>
              ) : (
                <ul className="divide-y divide-gray-100">
                  {ss.map(({ setor, pessoas, responsaveis }) => (
                    <li key={setor.id_setor}>
                      <Link
                        href={`/ferias/colaboradores?unidade=${unidade.id_unidade}&setor=${setor.id_setor}`}
                        className="group flex items-center gap-3 py-2 hover:bg-gray-50"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-gray-800">{setor.nome}</p>
                          <p className="flex items-center gap-1 truncate text-xs text-gray-500">
                            <UserRound className="size-3 shrink-0" />
                            {responsaveis.length ? responsaveis.join(", ") : <span className="text-amber-700">sem responsável</span>}
                          </p>
                        </div>
                        <span className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-700"><Users className="size-3" /> {pessoas}</span>
                        <ArrowRight className="size-4 text-gray-300 group-hover:text-marca-primary" />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              {souRh && semSetor > 0 && (
                <Link href={`/ferias/colaboradores?unidade=${unidade.id_unidade}&setor=sem`} className="mt-2 block rounded-md bg-amber-50 px-2 py-1 text-xs text-amber-800 hover:underline">
                  {semSetor} colaborador(es) sem setor — defina o setor deles
                </Link>
              )}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
