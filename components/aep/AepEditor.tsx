"use client";

// 0.3.345 (pedido do usuário): a AEP é editada numa página só, como a inspeção — abas Dados / Conclusão, Setores / Triagem
// e Checklist de gestão, nessa ordem, com "Visualizar laudo" e "Imprimir (PDF)" no cabeçalho.
// Antes eram três páginas (/dados, /setores, /gestao), e sair de uma para a outra perdia o que não tinha sido salvo.
// Aqui a aba mora na URL (`?aba=setores`, como na inspeção) e cada aba, depois de aberta, continua montada (só escondida):
// trocar de aba não descarta nada. Cada aba grava os seus campos (Dados: identificação e conclusão; Setores: `setores`;
// Checklist: `checklist_gestao`), então o Salvar de uma não sobrescreve a outra.
//
// 0.3.346 (banco v378, pedido do usuário: "faça o mesmo na AEP e AET considerando o botão de iniciar, concluir e todos os
// outros que façam sentido"): o cabeçalho segue o da inspeção — revisão e status, Concluir (com confirmação; quem concluiu
// desfaz em até 10 min) e Reabrir (supervisor), Histórico, Copiar p/ empresa, o tempo de trabalho (Iniciar/Pausar, o mesmo
// painel do tempo de campo), os documentos da empresa e o Levar para o campo. Sem o play, quem aponta tempo e não é
// supervisor não edita (TravaCampo), como na inspeção.

import Link from "next/link";
import { useCallback, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Building2, CheckCircle2, ClipboardCheck, Copy, Eye, Info, Loader2, RotateCcw, Undo2, type LucideIcon } from "lucide-react";
import AepDadosEditor from "@/components/aep/AepDadosEditor";
import AepSetoresEditor from "@/components/aep/AepSetoresEditor";
import AepChecklistGestao from "@/components/aep/AepChecklistGestao";
import CopiarLaudoModal from "@/components/aep/CopiarLaudoModal";
import BotaoGerarPdf from "@/components/ui/BotaoGerarPdf";
import BotaoHistoricoDocumento from "@/components/auditoria/BotaoHistoricoDocumento";
import DocumentosEmpresaPainel from "@/components/empresas/DocumentosEmpresaPainel";
import PainelTempoDocumento from "@/components/inspecoes/PainelTempoDocumento";
import TravaCampo from "@/components/inspecoes/TravaCampo";
import { LevarParaCampo } from "@/components/ui/LevarParaCampo";
import { ConfirmHost, confirmar } from "@/components/ui/confirm";
import { STATUS_COR_AEP, STATUS_LABEL_AEP, useAepRelatorio } from "@/lib/hooks/useAep";
import { useAgora } from "@/lib/hooks/useDocumentoSessoes";
import { useEmpresa } from "@/lib/hooks/useEmpresas";
import { useDesfazerConclusaoLaudo, useMudarStatusLaudo, useTempoDoLaudo } from "@/lib/hooks/useLaudoSessoes";
import { useCanEdit, useCurrentUser, useIsSupervisor } from "@/lib/hooks/useUsuario";
import { MINUTOS_DESFAZER_LAUDO, podeDesfazerConclusao } from "@/lib/laudos/tempo";
import { cn } from "@/lib/utils";

export const ABAS_AEP = ["dados", "setores", "gestao"] as const;
export type AbaAep = (typeof ABAS_AEP)[number];

const ABAS: { key: AbaAep; label: string; icon: LucideIcon }[] = [
  { key: "dados", label: "Dados / Conclusão", icon: Info },
  { key: "setores", label: "Setores / Triagem", icon: ClipboardCheck },
  { key: "gestao", label: "Checklist de gestão", icon: Building2 },
];

const botao = "inline-flex items-center gap-1.5 rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-60";

export default function AepEditor({ idRelatorio }: { idRelatorio: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const abaUrl = searchParams.get("aba");
  const aba: AbaAep = (ABAS_AEP as readonly string[]).includes(abaUrl ?? "") ? (abaUrl as AbaAep) : "dados";
  // As abas já abertas continuam montadas (escondidas), para não perder o que ainda não foi salvo.
  const [abertas, setAbertas] = useState<Set<AbaAep>>(() => new Set([aba]));
  if (!abertas.has(aba)) setAbertas(new Set([...abertas, aba]));
  const [copiarOpen, setCopiarOpen] = useState(false);

  // `replace`, como na inspeção: trocar de aba não empilha histórico.
  const trocar = useCallback(
    (nova: AbaAep) => {
      const sp = new URLSearchParams(searchParams.toString());
      sp.set("aba", nova);
      router.replace(`?${sp.toString()}`, { scroll: false });
    },
    [router, searchParams],
  );

  const { data: rel } = useAepRelatorio(idRelatorio);
  const idEmpresa = (rel as { id_empresa?: string } | undefined)?.id_empresa ?? null;
  const { data: empresa } = useEmpresa(idEmpresa);
  const usuario = useCurrentUser();
  const supervisor = useIsSupervisor();
  const canEdit = useCanEdit();
  const tempo = useTempoDoLaudo({ modulo: "aep", idRelatorio, rel, usuario, supervisor, podeEditar: canEdit });
  const mudarStatus = useMudarStatusLaudo("aep");
  const desfazer = useDesfazerConclusaoLaudo("aep");
  const agora = useAgora(30_000);

  const concluida = rel?.status === "CONCLUIDO";
  const podeDesfazer = !!rel && podeDesfazerConclusao(rel, usuario?.email, agora);
  // Como na inspeção: reabre o supervisor ou quem conclui (o responsável/criador que edita).
  const podeReabrir = supervisor || (canEdit && tempo.aponta);
  const sessoesVistas = supervisor ? tempo.sessoes : tempo.sessoes.filter((s) => s.id_usuario === usuario?.id_usuario);

  async function concluir() {
    const ok = await confirmar({
      title: "Concluir a AEP?",
      description: `A AEP passa a Concluída (enviada ao cliente) e o tempo de trabalho para. Sem inspeção, ela entra na Sinalização Psicossocial. Quem concluiu pode desfazer em até ${MINUTOS_DESFAZER_LAUDO} minutos; depois, só o supervisor reabre.`,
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
            <h1 className="text-xl font-bold text-gray-900">{empresa?.nome_empresa ?? "AEP"}</h1>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-gray-600">
              <span>Análise Ergonômica Preliminar</span>
              {rel?.revisao ? (
                <>
                  <span>·</span>
                  <span>Revisão {rel.revisao}</span>
                </>
              ) : null}
              {rel && (
                <>
                  <span>·</span>
                  <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", STATUS_COR_AEP[rel.status])}>{STATUS_LABEL_AEP[rel.status]}</span>
                </>
              )}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href={`/aep/${idRelatorio}/laudo`} className={botao}>
              <Eye className="size-4" /> Visualizar laudo
            </Link>
            {rel && (
              <BotaoGerarPdf
                label="Imprimir (PDF)"
                tabelaNome="aep_relatorios"
                docId={idRelatorio}
                apiPdfUrl={`/api/pdf/aep/${idRelatorio}`}
                className="inline-flex items-center gap-1.5 rounded-md border border-sky-300 bg-sky-50 px-3 py-1.5 text-sm font-semibold text-sky-800 hover:bg-sky-100 disabled:opacity-60"
                registrarPdf={{
                  modulo: "aep",
                  tipoDocumento: "Análise Ergonômica Preliminar",
                  idRelatorio,
                  empresaId: idEmpresa ?? undefined,
                  empresaNome: empresa?.nome_empresa ?? undefined,
                  empresaCnpj: empresa?.cnpj ?? undefined,
                  responsavelTecnico: rel.responsavel_elaboracao ?? undefined,
                }}
              />
            )}
            <BotaoHistoricoDocumento docTabela="aep_relatorios" docId={idRelatorio} />
            {canEdit && rel && (
              <button type="button" onClick={() => setCopiarOpen(true)} className={botao} title="Copiar esta AEP para outra empresa">
                <Copy className="size-4" /> Copiar p/ Empresa
              </button>
            )}
            {canEdit && rel && !concluida && (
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
            {concluida && podeDesfazer && (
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
            {concluida && !podeDesfazer && podeReabrir && (
              <button
                type="button"
                onClick={() => mudarStatus.mutate({ id: idRelatorio, acao: "reabrir" })}
                disabled={mudarStatus.isPending}
                className="inline-flex items-center gap-1.5 rounded-md border border-amber-warning bg-amber-50 px-3 py-1.5 text-sm font-semibold text-amber-warning hover:bg-amber-100 disabled:opacity-60"
                title={supervisor ? "Reabrir a AEP (supervisão)" : "Reabrir a sua AEP"}
              >
                {mudarStatus.isPending ? <Loader2 className="size-4 animate-spin" /> : <RotateCcw className="size-4" />}
                Reabrir
              </button>
            )}
          </div>
        </div>
        {/* Tempo de trabalho na AEP (v378): o mesmo painel do tempo de campo da inspeção. */}
        {!tempo.carregando && (tempo.aponta || supervisor) && !(tempo.concluido && tempo.sessoes.length === 0) && (
          <div className="mt-3">
            <PainelTempoDocumento
              fonte="aep"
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

      {rel && <LevarParaCampo idDocumento={idRelatorio} dados={rel} rotulo="AEP" />}

      <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="overflow-x-auto border-b border-gray-200">
          <nav className="flex min-w-max" aria-label="Partes da AEP">
            {ABAS.map((t, n) => {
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
          {abertas.has("dados") && (
            <div hidden={aba !== "dados"}>
              <AepDadosEditor idRelatorio={idRelatorio} embutido naPagina />
            </div>
          )}
          {abertas.has("setores") && (
            <div hidden={aba !== "setores"}>
              <AepSetoresEditor idRelatorio={idRelatorio} />
            </div>
          )}
          {abertas.has("gestao") && (
            <div hidden={aba !== "gestao"}>
              <AepChecklistGestao idRelatorio={idRelatorio} />
            </div>
          )}
        </TravaCampo>
      </div>

      {copiarOpen && rel && (
        <CopiarLaudoModal
          modulo="aep"
          idOrigem={idRelatorio}
          idEmpresaAtual={idEmpresa}
          responsavel={{ nome: rel.responsavel_elaboracao, titulo: rel.titulo_profissional, registro: rel.registro_profissional }}
          onClose={() => setCopiarOpen(false)}
        />
      )}
    </div>
  );
}
