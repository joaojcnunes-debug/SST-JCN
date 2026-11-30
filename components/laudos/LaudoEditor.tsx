"use client";

// Página única de um laudo de ergonomia (AEP e AET), no molde da inspeção.
// 0.3.345 (AEP) e 0.3.347 (AET), pedidos do usuário: as partes do laudo são abas de uma página só, com a aba na URL
// (`?aba=`). Cada aba, depois de aberta, continua montada (só escondida), então trocar de aba não descarta o que ainda
// não foi salvo.
// 0.3.346/0.3.347 (banco v378, "faça o mesmo na AEP e AET considerando o botão de iniciar, concluir e todos os outros que
// façam sentido"): cabeçalho como o da inspeção — revisão e status, Visualizar laudo, Imprimir (PDF), Histórico, Copiar
// p/ empresa, Concluir (com confirmação; quem concluiu desfaz em até 10 min) e Reabrir; o tempo de trabalho
// (Iniciar/Pausar, o mesmo painel do tempo de campo); os documentos da empresa e o Levar para o campo. Sem o play, quem
// aponta tempo e não é supervisor não edita (TravaCampo).

import Link from "next/link";
import { useCallback, useState, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, Copy, Eye, Loader2, RotateCcw, Undo2, type LucideIcon } from "lucide-react";
import CopiarLaudoModal from "@/components/aep/CopiarLaudoModal";
import BotaoGerarPdf from "@/components/ui/BotaoGerarPdf";
import BotaoHistoricoDocumento from "@/components/auditoria/BotaoHistoricoDocumento";
import DocumentosEmpresaPainel from "@/components/empresas/DocumentosEmpresaPainel";
import PainelTempoDocumento from "@/components/inspecoes/PainelTempoDocumento";
import TravaCampo from "@/components/inspecoes/TravaCampo";
import { LevarParaCampo } from "@/components/ui/LevarParaCampo";
import { ConfirmHost, confirmar } from "@/components/ui/confirm";
import { useAgora } from "@/lib/hooks/useDocumentoSessoes";
import { useEmpresa } from "@/lib/hooks/useEmpresas";
import { useDesfazerConclusaoLaudo, useMudarStatusLaudo, useTempoDoLaudo } from "@/lib/hooks/useLaudoSessoes";
import { useCanEdit, useCurrentUser, useIsSupervisor } from "@/lib/hooks/useUsuario";
import { MINUTOS_DESFAZER_LAUDO, podeDesfazerConclusao, type ModuloLaudo } from "@/lib/laudos/tempo";
import { cn } from "@/lib/utils";

/** O que a página precisa do laudo (as colunas comuns de aep_relatorios e aet_relatorios). */
export interface LaudoDaPagina {
  status: string;
  id_empresa: string;
  revisao?: number | null;
  responsavel_elaboracao: string | null;
  titulo_profissional: string | null;
  registro_profissional: string | null;
  usuario?: string | null;
  concluido_em?: string | null;
  concluido_por?: string | null;
}

export interface AbaLaudo {
  key: string;
  label: string;
  icon: LucideIcon;
  render: () => ReactNode;
}

const botao = "inline-flex items-center gap-1.5 rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-60";

export default function LaudoEditor({
  modulo,
  idRelatorio,
  rel,
  abas,
  nomeDocumento,
  statusLabel,
  statusCor,
  textoConcluir,
}: {
  modulo: ModuloLaudo;
  idRelatorio: string;
  rel: LaudoDaPagina | null | undefined;
  abas: AbaLaudo[];
  /** "Análise Ergonômica Preliminar" / "Avaliação Ergonômica do Trabalho" (subtítulo e registro do PDF). */
  nomeDocumento: string;
  statusLabel: Record<string, string>;
  statusCor: Record<string, string>;
  /** O que acontece ao concluir (vai na confirmação, antes da regra do desfazer). */
  textoConcluir: string;
}) {
  const sigla = modulo === "aep" ? "AEP" : "AET";
  const router = useRouter();
  const searchParams = useSearchParams();
  const chaves = abas.map((a) => a.key);
  const abaUrl = searchParams.get("aba");
  const aba = chaves.includes(abaUrl ?? "") ? (abaUrl as string) : chaves[0];
  // As abas já abertas continuam montadas (escondidas), para não perder o que ainda não foi salvo.
  const [abertas, setAbertas] = useState<Set<string>>(() => new Set([aba]));
  if (!abertas.has(aba)) setAbertas(new Set([...abertas, aba]));
  const [copiarOpen, setCopiarOpen] = useState(false);

  // `replace`, como na inspeção: trocar de aba não empilha histórico.
  const trocar = useCallback(
    (nova: string) => {
      const sp = new URLSearchParams(searchParams.toString());
      sp.set("aba", nova);
      router.replace(`?${sp.toString()}`, { scroll: false });
    },
    [router, searchParams],
  );

  const idEmpresa = rel?.id_empresa ?? null;
  const { data: empresa } = useEmpresa(idEmpresa);
  const usuario = useCurrentUser();
  const supervisor = useIsSupervisor();
  const canEdit = useCanEdit();
  const tempo = useTempoDoLaudo({ modulo, idRelatorio, rel, usuario, supervisor, podeEditar: canEdit });
  const mudarStatus = useMudarStatusLaudo(modulo);
  const desfazer = useDesfazerConclusaoLaudo(modulo);
  const agora = useAgora(30_000);

  const concluido = rel?.status === "CONCLUIDO";
  const podeDesfazer = !!rel && podeDesfazerConclusao(rel, usuario?.email, agora);
  // Como na inspeção: reabre o supervisor ou quem faz o laudo (aponta tempo) e edita.
  const podeReabrir = supervisor || (canEdit && tempo.aponta);
  const sessoesVistas = supervisor ? tempo.sessoes : tempo.sessoes.filter((s) => s.id_usuario === usuario?.id_usuario);

  async function concluir() {
    const ok = await confirmar({
      title: `Concluir a ${sigla}?`,
      description: `${textoConcluir} Quem concluiu pode desfazer em até ${MINUTOS_DESFAZER_LAUDO} minutos; depois, só o supervisor reabre.`,
      confirmLabel: "Concluir",
      variant: "primary",
    });
    if (ok) mudarStatus.mutate({ id: idRelatorio, acao: "concluir" });
  }

  return (
    <div className="space-y-4">
      <ConfirmHost />
      <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-xl font-bold text-gray-900">{empresa?.nome_empresa ?? sigla}</h1>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-gray-600">
              <span>{nomeDocumento}</span>
              {rel?.revisao ? (
                <>
                  <span>·</span>
                  <span>Revisão {rel.revisao}</span>
                </>
              ) : null}
              {rel && (
                <>
                  <span>·</span>
                  <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", statusCor[rel.status] ?? "bg-gray-100 text-gray-700")}>
                    {statusLabel[rel.status] ?? rel.status}
                  </span>
                </>
              )}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href={`/${modulo}/${idRelatorio}/laudo`} className={botao}>
              <Eye className="size-4" /> Visualizar laudo
            </Link>
            {rel && (
              <BotaoGerarPdf
                label="Imprimir (PDF)"
                tabelaNome={`${modulo}_relatorios`}
                docId={idRelatorio}
                apiPdfUrl={`/api/pdf/${modulo}/${idRelatorio}`}
                className="inline-flex items-center gap-1.5 rounded-md border border-sky-300 bg-sky-50 px-3 py-1.5 text-sm font-semibold text-sky-800 hover:bg-sky-100 disabled:opacity-60"
                registrarPdf={{
                  modulo,
                  tipoDocumento: nomeDocumento,
                  idRelatorio,
                  empresaId: idEmpresa ?? undefined,
                  empresaNome: empresa?.nome_empresa ?? undefined,
                  empresaCnpj: empresa?.cnpj ?? undefined,
                  responsavelTecnico: rel.responsavel_elaboracao ?? undefined,
                }}
              />
            )}
            <BotaoHistoricoDocumento docTabela={`${modulo}_relatorios`} docId={idRelatorio} />
            {canEdit && rel && (
              <button type="button" onClick={() => setCopiarOpen(true)} className={botao} title={`Copiar esta ${sigla} para outra empresa`}>
                <Copy className="size-4" /> Copiar p/ Empresa
              </button>
            )}
            {canEdit && rel && !concluido && (
              <button
                type="button"
                onClick={concluir}
                disabled={mudarStatus.isPending}
                className="inline-flex items-center gap-1.5 rounded-md bg-marca-primary px-3 py-1.5 text-sm font-semibold text-white hover:bg-marca-accent disabled:opacity-60"
              >
                {mudarStatus.isPending ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />}
                Concluir
              </button>
            )}
            {concluido && podeDesfazer && (
              <button
                type="button"
                onClick={() => desfazer.mutate(idRelatorio)}
                disabled={desfazer.isPending}
                className="inline-flex items-center gap-1.5 rounded-md border border-violet-300 bg-violet-50 px-3 py-1.5 text-sm font-semibold text-violet-800 hover:bg-violet-100 disabled:opacity-60"
                title={`Você concluiu há pouco: dá para desfazer por até ${MINUTOS_DESFAZER_LAUDO} minutos`}
              >
                {desfazer.isPending ? <Loader2 className="size-4 animate-spin" /> : <Undo2 className="size-4" />}
                Desfazer conclusão
              </button>
            )}
            {concluido && !podeDesfazer && podeReabrir && (
              <button
                type="button"
                onClick={() => mudarStatus.mutate({ id: idRelatorio, acao: "reabrir" })}
                disabled={mudarStatus.isPending}
                className="inline-flex items-center gap-1.5 rounded-md border border-amber-warning bg-amber-50 px-3 py-1.5 text-sm font-semibold text-amber-warning hover:bg-amber-100 disabled:opacity-60"
                title={supervisor ? `Reabrir a ${sigla} (supervisão)` : `Reabrir a sua ${sigla}`}
              >
                {mudarStatus.isPending ? <Loader2 className="size-4 animate-spin" /> : <RotateCcw className="size-4" />}
                Reabrir
              </button>
            )}
          </div>
        </div>
        {/* Tempo de trabalho no laudo (v378): o mesmo painel do tempo de campo da inspeção. */}
        {!tempo.carregando && (tempo.aponta || supervisor) && !(tempo.concluido && tempo.sessoes.length === 0) && (
          <div className="mt-3">
            <PainelTempoDocumento
              fonte={modulo}
              idInspecao={idRelatorio}
              sessoes={sessoesVistas}
              idUsuario={usuario?.id_usuario}
              podeApontar={tempo.aponta && canEdit && !tempo.concluido}
              podeCorrigir={supervisor}
              concluidaEm={rel?.concluido_em ?? null}
              entregue={tempo.concluido}
            />
          </div>
        )}
      </div>

      {/* Situação do DRPS, QPS, AEP e AET da empresa, como na inspeção. */}
      <DocumentosEmpresaPainel idEmpresa={idEmpresa} className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm" />

      {rel && <LevarParaCampo idDocumento={idRelatorio} dados={rel} rotulo={sigla} />}

      <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="overflow-x-auto border-b border-gray-200">
          <nav className="flex min-w-max" aria-label={`Partes da ${sigla}`}>
            {abas.map((t, n) => {
              const Icon = t.icon;
              const ativa = aba === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => trocar(t.key)}
                  aria-current={ativa ? "page" : undefined}
                  className={cn(
                    "flex shrink-0 items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors",
                    ativa ? "border-marca-primary text-marca-primary" : "border-transparent text-gray-600 hover:text-gray-900",
                  )}
                >
                  <span className={cn("flex size-5 items-center justify-center rounded-full text-[10px] font-bold", ativa ? "bg-marca-primary text-white" : "bg-gray-100 text-gray-600")}>
                    {n + 1}
                  </span>
                  <Icon className="size-4" />
                  {t.label}
                </button>
              );
            })}
          </nav>
        </div>
        {/* Sem o play, quem aponta tempo (e não é supervisor) não inclui, edita nem exclui — como na inspeção. */}
        <TravaCampo ativa={tempo.trava} className="p-4">
          {abas
            .filter((t) => abertas.has(t.key))
            .map((t) => (
              <div key={t.key} hidden={aba !== t.key}>
                {t.render()}
              </div>
            ))}
        </TravaCampo>
      </div>

      {copiarOpen && rel && (
        <CopiarLaudoModal
          modulo={modulo}
          idOrigem={idRelatorio}
          idEmpresaAtual={idEmpresa}
          responsavel={{ nome: rel.responsavel_elaboracao, titulo: rel.titulo_profissional, registro: rel.registro_profissional }}
          onClose={() => setCopiarOpen(false)}
        />
      )}
    </div>
  );
}
