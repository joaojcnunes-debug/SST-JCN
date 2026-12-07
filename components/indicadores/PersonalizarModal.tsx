"use client";

import { useState } from "react";
import { Eye, EyeOff, Lock, RotateCcw } from "lucide-react";
import Modal from "@/components/ui/Modal";
import { CONFIG_VAZIA, OPCOES, alternar, totalOcultos, type ConfigIndicadores, type GrupoConfig } from "@/lib/indicadores/config";
import { useIndicadoresConfig, useSalvarIndicadoresConfig } from "@/lib/hooks/useIndicadoresConfig";
import { usePodeGravarConquista } from "@/lib/hooks/useConquistas";
import { cn } from "@/lib/utils";

const GRUPOS: { grupo: GrupoConfig; titulo: string; leitura: string }[] = [
  { grupo: "ferramentas", titulo: "Ferramentas", leitura: "As desmarcadas saem das tabelas, dos gráficos e dos totais (pendências, documentos, taxa de conclusão), na tela e na Apresentação." },
  { grupo: "cartoes", titulo: "Cartões do topo (tela Indicadores)", leitura: "Os números grandes do alto da tela Indicadores." },
  { grupo: "resumo", titulo: "Resumo executivo (Apresentação)", leitura: "Os cartões da seção Resumo executivo." },
  { grupo: "secoes", titulo: "Seções da Apresentação", leitura: "As desmarcadas não aparecem na tela, nas bolinhas, nas setas nem no PDF. A Capa fica sempre." },
];

/**
 * Personalizar os Indicadores (0.3.384, banco v401). Marcado = aparece. Vale para todos que têm o módulo Indicadores;
 * só quem edita (Admin ou Técnico com o módulo) salva. Quem não edita vê como está, sem poder mudar.
 */
export default function PersonalizarModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { config } = useIndicadoresConfig();
  const pode = usePodeGravarConquista();
  const salvar = useSalvarIndicadoresConfig();
  const [rascunho, setRascunho] = useState<ConfigIndicadores>(config);
  // Reabre com o que está salvo.
  const [abertoAntes, setAbertoAntes] = useState(open);
  if (open !== abertoAntes) {
    setAbertoAntes(open);
    if (open) setRascunho(config);
  }
  const mudou = JSON.stringify(rascunho) !== JSON.stringify(config);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Personalizar os Indicadores"
      size="xl"
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            disabled={!pode || totalOcultos(rascunho) === 0}
            onClick={() => setRascunho(CONFIG_VAZIA)}
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-100 disabled:opacity-40"
          >
            <RotateCcw className="size-4" /> Mostrar tudo
          </button>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="rounded-lg px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-100">
              {pode ? "Cancelar" : "Fechar"}
            </button>
            {pode && (
              <button
                type="button"
                disabled={!mudou || salvar.isPending}
                onClick={() => salvar.mutate(rascunho, { onSuccess: onClose })}
                className="rounded-lg bg-marca-primary px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-50"
              >
                {salvar.isPending ? "Salvando…" : "Salvar para todos"}
              </button>
            )}
          </div>
        </div>
      }
    >
      <p className="mb-4 text-sm text-gray-600">
        Marcado aparece, desmarcado fica escondido. A escolha vale para <b>todos</b> que veem os Indicadores.
      </p>
      {!pode && (
        <p className="mb-4 flex items-center gap-1.5 rounded-lg bg-gray-50 px-3 py-2 text-xs text-gray-600">
          <Lock className="size-3.5" /> Só quem edita (Admin ou Técnico com o módulo Indicadores) muda o que aparece.
        </p>
      )}
      <div className="grid gap-5 md:grid-cols-2">
        {GRUPOS.map(({ grupo, titulo, leitura }) => {
          const ocultos = rascunho[grupo];
          return (
            <section key={grupo} className="rounded-xl border border-gray-200 p-4">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-sm font-bold text-gray-900">{titulo}</h3>
                <span className="text-xs text-gray-400">
                  {OPCOES[grupo].length - ocultos.length} de {OPCOES[grupo].length}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-gray-500">{leitura}</p>
              <ul className="mt-3 space-y-1.5">
                {OPCOES[grupo].map((o) => {
                  const visivel = !ocultos.includes(o.chave);
                  return (
                    <li key={o.chave}>
                      <label className={cn("flex items-start gap-2 text-sm", pode ? "cursor-pointer" : "cursor-default", !visivel && "text-gray-400")}>
                        <input
                          type="checkbox"
                          checked={visivel}
                          disabled={!pode}
                          onChange={() => setRascunho((r) => alternar(r, grupo, o.chave))}
                          className="mt-0.5"
                        />
                        <span>
                          <span className="inline-flex items-center gap-1">
                            {visivel ? <Eye className="size-3.5 text-gray-400" /> : <EyeOff className="size-3.5" />}
                            {o.rotulo}
                          </span>
                          {o.dica && <span className="block text-[11px] text-gray-400">{o.dica}</span>}
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
    </Modal>
  );
}
