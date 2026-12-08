"use client";

// Documento (SGG): corrigir a data de conclusão (supervisor) e pedir a correção (ADM). 0.3.387, banco v404.
// Fica no card "Documento (SGG)" do relatório, logo abaixo de "Concluído por … · data".

import { useState } from "react";
import { CalendarClock, Check, History, Loader2, Pencil, X } from "lucide-react";
import toast from "react-hot-toast";
import Modal from "@/components/ui/Modal";
import {
  useCorrecaoConclusao,
  useCorrigirConclusao,
  useResponderPedidoCorrecao,
  useSolicitarCorrecaoConclusao,
} from "@/lib/hooks/useCorrecaoConclusao";
import {
  doInputLocal,
  erroNovaData,
  fmtDataHoraBR,
  paraInputLocal,
  pendente,
  ultimaRecusa,
  type SolicitacaoConclusao,
} from "@/lib/inspecoes/correcao-conclusao";

const campo =
  "mt-1 w-full rounded-lg border border-gray-300 px-2.5 py-1.5 text-sm focus:border-marca-primary focus:outline-none focus:ring-2 focus:ring-marca-primary/20";

export default function CorrecaoConclusao({
  idInspecao,
  concluidaEm,
  dataInspecao,
  supervisor,
  podeSolicitar,
  emailUsuario,
}: {
  idInspecao: string;
  concluidaEm: string | null;
  dataInspecao: string | null;
  /** Corrige, aplica e recusa pedidos. */
  supervisor: boolean;
  /** Usuário interno que pode pedir (não supervisor, não só consulta de cliente). */
  podeSolicitar: boolean;
  emailUsuario: string | null | undefined;
}) {
  const { data } = useCorrecaoConclusao(idInspecao);
  const responder = useResponderPedidoCorrecao();
  const [modal, setModal] = useState<null | { tipo: "corrigir"; pedido: SolicitacaoConclusao | null } | { tipo: "solicitar" } | { tipo: "recusar"; pedido: SolicitacaoConclusao }>(null);

  const solicitacoes = data?.solicitacoes ?? [];
  const correcoes = data?.correcoes ?? [];
  const pedido = pendente(solicitacoes);
  const recusa = ultimaRecusa(solicitacoes);
  const meuPedido = !!pedido && !!emailUsuario && pedido.solicitado_por === emailUsuario.toLowerCase();
  const minhaRecusa = !!recusa && !!emailUsuario && recusa.solicitado_por === emailUsuario.toLowerCase();

  const historico = correcoes
    .map((c) => `${fmtDataHoraBR(c.corrigido_em)} · ${c.corrigido_por}: ${fmtDataHoraBR(c.antes.concluida_em)} → ${fmtDataHoraBR(c.depois.concluida_em)} (${c.justificativa})`)
    .join("\n");

  return (
    <div className="mt-1 space-y-1.5">
      <div className="flex flex-wrap items-center gap-2 text-[11px]">
        {correcoes.length > 0 && (
          <span className="inline-flex cursor-help items-center gap-1 rounded bg-amber-50 px-1.5 py-0.5 font-medium text-amber-700" title={historico}>
            <History className="size-3" /> data corrigida{correcoes.length > 1 ? ` (${correcoes.length}×)` : ""}
          </span>
        )}
        {supervisor && (
          <button
            type="button"
            onClick={() => setModal({ tipo: "corrigir", pedido })}
            className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-medium text-gray-500 hover:bg-gray-100 hover:text-marca-primary"
            title="Corrigir a data de conclusão (conta na produção e nos painéis)"
          >
            <Pencil className="size-3" /> Corrigir data
          </button>
        )}
        {!supervisor && podeSolicitar && !pedido && (
          <button
            type="button"
            onClick={() => setModal({ tipo: "solicitar" })}
            className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-medium text-gray-500 hover:bg-gray-100 hover:text-marca-primary"
            title="Pede ao supervisor para corrigir a data de conclusão"
          >
            <CalendarClock className="size-3" /> Solicitar correção da data
          </button>
        )}
      </div>

      {pedido && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          <span>
            <b>Correção de data pedida</b> por {pedido.solicitado_por_nome ?? pedido.solicitado_por} em {fmtDataHoraBR(pedido.solicitado_em)}: data certa{" "}
            <b>{fmtDataHoraBR(pedido.data_sugerida)}</b>. Motivo: {pedido.motivo}
            {!supervisor && <span className="text-amber-700"> · aguardando o supervisor</span>}
          </span>
          <span className="flex gap-1.5">
            {supervisor && (
              <>
                <button
                  type="button"
                  onClick={() => setModal({ tipo: "corrigir", pedido })}
                  className="inline-flex items-center gap-1 rounded-md bg-marca-primary px-2.5 py-1 font-semibold text-white hover:bg-marca-accent"
                >
                  <Check className="size-3.5" /> Aplicar
                </button>
                <button
                  type="button"
                  onClick={() => setModal({ tipo: "recusar", pedido })}
                  className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-white px-2.5 py-1 font-medium text-amber-800 hover:bg-amber-100"
                >
                  <X className="size-3.5" /> Recusar
                </button>
              </>
            )}
            {!supervisor && meuPedido && (
              <button
                type="button"
                disabled={responder.isPending}
                onClick={() =>
                  responder.mutate(
                    { idSolicitacao: pedido.id_solicitacao, acao: "CANCELAR" },
                    { onSuccess: () => toast.success("Pedido cancelado"), onError: (e) => toast.error(e.message) },
                  )
                }
                className="rounded-md border border-amber-300 bg-white px-2.5 py-1 font-medium text-amber-800 hover:bg-amber-100 disabled:opacity-50"
              >
                Cancelar pedido
              </button>
            )}
          </span>
        </div>
      )}

      {!pedido && recusa && (minhaRecusa || supervisor) && (
        <p className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-1.5 text-xs text-gray-600">
          Pedido de correção recusado por {recusa.resolvido_por} em {fmtDataHoraBR(recusa.resolvido_em)}: {recusa.resposta}
        </p>
      )}

      {modal?.tipo === "corrigir" && (
        <ModalData
          titulo="Corrigir a data de conclusão"
          explicacao="A data nova vale para a produção de quem concluiu e para os painéis (documentos por mês, horas por documento, Apresentação, Comercial). O tempo trabalhado não muda. A data de antes fica no histórico."
          atualIso={concluidaEm}
          dataInspecao={dataInspecao}
          inicialIso={modal.pedido?.data_sugerida ?? concluidaEm}
          rotuloTexto="a justificativa"
          placeholder="Ex.: concluiu no sistema dias depois de enviar ao cliente"
          inicialTexto={modal.pedido ? `Pedido de ${modal.pedido.solicitado_por_nome ?? modal.pedido.solicitado_por}: ${modal.pedido.motivo}` : ""}
          botao="Salvar correção"
          onClose={() => setModal(null)}
          idInspecao={idInspecao}
          idSolicitacao={modal.pedido?.id_solicitacao ?? null}
          modo="corrigir"
        />
      )}
      {modal?.tipo === "solicitar" && (
        <ModalData
          titulo="Solicitar correção da data de conclusão"
          explicacao="O pedido vai para o supervisor, que aplica ou recusa. Ele aparece neste card e no aviso da lista de Inspeções."
          atualIso={concluidaEm}
          dataInspecao={dataInspecao}
          inicialIso={concluidaEm}
          rotuloTexto="o motivo"
          placeholder="Ex.: enviei ao cliente em 20/10, mas só cliquei em Concluir hoje"
          inicialTexto=""
          botao="Enviar pedido"
          onClose={() => setModal(null)}
          idInspecao={idInspecao}
          idSolicitacao={null}
          modo="solicitar"
        />
      )}
      {modal?.tipo === "recusar" && <ModalRecusar pedido={modal.pedido} onClose={() => setModal(null)} />}
    </div>
  );
}

function ModalData(p: {
  titulo: string;
  explicacao: string;
  atualIso: string | null;
  dataInspecao: string | null;
  inicialIso: string | null;
  rotuloTexto: string;
  placeholder: string;
  inicialTexto: string;
  botao: string;
  onClose: () => void;
  idInspecao: string;
  idSolicitacao: string | null;
  modo: "corrigir" | "solicitar";
}) {
  const corrigir = useCorrigirConclusao();
  const solicitar = useSolicitarCorrecaoConclusao();
  const [quando, setQuando] = useState(paraInputLocal(p.inicialIso));
  const [texto, setTexto] = useState(p.inicialTexto);
  const novaIso = doInputLocal(quando);
  const erro = erroNovaData({ novaIso, atualIso: p.atualIso, dataInspecao: p.dataInspecao, texto, rotuloTexto: p.rotuloTexto });
  const pendente = corrigir.isPending || solicitar.isPending;

  const salvar = () => {
    if (erro) return;
    const fim = {
      onSuccess: () => {
        toast.success(p.modo === "corrigir" ? "Data de conclusão corrigida" : "Pedido enviado ao supervisor");
        p.onClose();
      },
      onError: (e: Error) => toast.error(e.message),
    };
    if (p.modo === "corrigir") corrigir.mutate({ idInspecao: p.idInspecao, novaIso, justificativa: texto.trim(), idSolicitacao: p.idSolicitacao }, fim);
    else solicitar.mutate({ idInspecao: p.idInspecao, sugeridaIso: novaIso, motivo: texto.trim() }, fim);
  };

  return (
    <Modal
      open
      onClose={p.onClose}
      title={p.titulo}
      footer={
        <div className="flex w-full items-center justify-between gap-2">
          <span className="text-xs text-amber-700">{erro}</span>
          <div className="flex gap-2">
            <button type="button" onClick={p.onClose} className="rounded-lg border border-gray-200 px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-50">
              Cancelar
            </button>
            <button
              type="button"
              disabled={!!erro || pendente}
              onClick={salvar}
              className="inline-flex items-center gap-1.5 rounded-lg bg-marca-primary px-3 py-1.5 text-sm font-medium text-white hover:bg-marca-accent disabled:opacity-50"
            >
              {pendente && <Loader2 className="size-3.5 animate-spin" />} {p.botao}
            </button>
          </div>
        </div>
      }
    >
      <div className="space-y-3 text-sm">
        <p className="text-xs text-gray-500">{p.explicacao}</p>
        <p className="text-xs text-gray-600">
          Data de hoje no sistema: <b>{fmtDataHoraBR(p.atualIso)}</b>
          {p.dataInspecao ? ` · inspeção em ${p.dataInspecao.slice(0, 10).split("-").reverse().join("/")}` : ""}
        </p>
        <label className="block">
          <span className="text-xs font-semibold text-gray-600">Data e hora certas da conclusão</span>
          <input type="datetime-local" value={quando} onChange={(e) => setQuando(e.target.value)} className={campo} />
        </label>
        <label className="block">
          <span className="text-xs font-semibold text-gray-600">{p.modo === "corrigir" ? "Justificativa (obrigatória)" : "Motivo (obrigatório)"}</span>
          <textarea value={texto} onChange={(e) => setTexto(e.target.value)} rows={3} placeholder={p.placeholder} className={campo} />
        </label>
      </div>
    </Modal>
  );
}

function ModalRecusar({ pedido, onClose }: { pedido: SolicitacaoConclusao; onClose: () => void }) {
  const responder = useResponderPedidoCorrecao();
  const [resposta, setResposta] = useState("");
  const erro = resposta.trim().length < 5 ? "Escreva o motivo da recusa (5 letras ou mais)." : null;
  return (
    <Modal
      open
      onClose={onClose}
      title="Recusar o pedido de correção"
      footer={
        <div className="flex w-full items-center justify-between gap-2">
          <span className="text-xs text-amber-700">{erro}</span>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="rounded-lg border border-gray-200 px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-50">
              Voltar
            </button>
            <button
              type="button"
              disabled={!!erro || responder.isPending}
              onClick={() =>
                responder.mutate(
                  { idSolicitacao: pedido.id_solicitacao, acao: "RECUSAR", resposta: resposta.trim() },
                  {
                    onSuccess: () => {
                      toast.success("Pedido recusado");
                      onClose();
                    },
                    onError: (e) => toast.error(e.message),
                  },
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
            >
              {responder.isPending && <Loader2 className="size-3.5 animate-spin" />} Recusar
            </button>
          </div>
        </div>
      }
    >
      <div className="space-y-3 text-sm">
        <p className="text-xs text-gray-600">
          {pedido.solicitado_por_nome ?? pedido.solicitado_por} pediu {fmtDataHoraBR(pedido.data_sugerida)}. Motivo: {pedido.motivo}
        </p>
        <label className="block">
          <span className="text-xs font-semibold text-gray-600">Por que recusa? (quem pediu vê esta resposta)</span>
          <textarea value={resposta} onChange={(e) => setResposta(e.target.value)} rows={3} className={campo} />
        </label>
      </div>
    </Modal>
  );
}
