"use client";

// 0.3.416 (v424 — Etapa 4b do orçamento): os agentes a avaliar (análises de laboratório) e as amostras de um item do orçamento.
// Aparece no item de um serviço com "Usa análises de laboratório" (ficha de composição) ou que já tem amostras. O preço
// sugerido do item soma amostras × (análise + meio de coleta) + 1 dia do equipamento de coleta por amostra (banco); no PDF,
// sai a linha "Inclui análise laboratorial: …". A lista vem sem custos (comercial_analises_lista).

import { FlaskConical, Plus, Trash2 } from "lucide-react";
import { useAnalisesLista } from "@/lib/hooks/useLaboratorios";
import { nomeDaAnalise, type AmostraItem } from "@/lib/orcamentos/modelo";

const campo = "rounded border border-gray-300 bg-white px-1 py-0.5 text-[11px]";

export default function AmostrasDoItem({ amostras, somenteLeitura, onMudar }: {
  amostras: AmostraItem[];
  somenteLeitura?: boolean;
  onMudar: (a: AmostraItem[] | null) => void;
}) {
  const { data: lista = [], isLoading } = useAnalisesLista();
  const livres = lista.filter((a) => !amostras.some((x) => x.idAnalise === a.idAnalise));
  const mudar = (k: number, m: Partial<AmostraItem>) => onMudar(amostras.map((x, j) => (j === k ? { ...x, ...m } : x)));
  const tirar = (k: number) => {
    const n = amostras.filter((_, j) => j !== k);
    onMudar(n.length ? n : null);
  };
  const total = amostras.reduce((s, a) => s + (Number(a.amostras) || 0), 0);

  return (
    <div className="mt-1.5 rounded-md border border-sky-200 bg-sky-50/60">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sky-200 px-2 py-0.5">
        <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-sky-800">
          <FlaskConical className="size-3" /> Agentes a avaliar (laboratório)
        </span>
        {total > 0 && <span className="text-[10px] text-sky-800">{total.toLocaleString("pt-BR")} amostra{total === 1 ? "" : "s"} · entram no preço sugerido e no PDF</span>}
      </div>
      <div className="space-y-1 px-2 py-1">
        {amostras.map((a, k) => {
          const naLista = lista.some((x) => x.idAnalise === a.idAnalise);
          return (
            <div key={a.idAnalise || k} className="flex flex-wrap items-center gap-2 text-[11px]">
              <select value={a.idAnalise} disabled={somenteLeitura} aria-label="Análise"
                onChange={(e) => {
                  const x = lista.find((y) => y.idAnalise === e.target.value);
                  if (x) mudar(k, { idAnalise: x.idAnalise, nome: nomeDaAnalise(x) });
                }}
                className={`${campo} min-w-0 flex-1`}>
                {!naLista && <option value={a.idAnalise}>{a.nome || "Análise"} (fora da lista)</option>}
                {lista.filter((x) => x.idAnalise === a.idAnalise || livres.includes(x)).map((x) => (
                  <option key={x.idAnalise} value={x.idAnalise}>
                    {nomeDaAnalise(x)} · {x.laboratorio}{x.prazoDias != null ? ` · ${x.prazoDias} dias` : ""}
                  </option>
                ))}
              </select>
              <label className="inline-flex items-center gap-1">
                <input type="number" min={0} step={1} value={a.amostras} disabled={somenteLeitura} aria-label={`Amostras de ${a.nome}`}
                  onChange={(e) => mudar(k, { amostras: Math.max(0, Number(e.target.value) || 0) })} className={`${campo} w-14`} />
                amostra(s)
              </label>
              {!somenteLeitura && (
                <button type="button" onClick={() => tirar(k)} aria-label={`Tirar ${a.nome}`} className="rounded p-0.5 text-gray-400 hover:bg-red-50 hover:text-red-700">
                  <Trash2 className="size-3" />
                </button>
              )}
            </div>
          );
        })}
        {!somenteLeitura && (
          isLoading ? null : lista.length === 0 ? (
            <p className="text-[11px] text-gray-500">Nenhuma análise cadastrada: quem tem “Cadastros de custo” cadastra em Orçamentos › Laboratórios e análises.</p>
          ) : livres.length > 0 && (
            <button type="button" onClick={() => onMudar([...amostras, { idAnalise: livres[0].idAnalise, nome: nomeDaAnalise(livres[0]), amostras: 1 }])}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-800 hover:underline">
              <Plus className="size-3" /> Agente
            </button>
          )
        )}
      </div>
    </div>
  );
}
