"use client";

import { useEffect, useState } from "react";
import CampoInput from "@/components/gestao/CampoInput";
import { PRIORIDADES, type GestaoCampo } from "@/lib/hooks/useGestao";
import { temValor } from "@/lib/gestao/layout-tarefa";

const cls = "w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-marca-primary focus:outline-none disabled:bg-gray-50";

/** Valor vazio vira undefined (sem padrão); a caixa de marcar desmarcada também. */
export const limparValor = (v: unknown) => (v === false || !temValor(v) ? undefined : v);

/**
 * v408 (0.3.391): o valor de um campo fora da tarefa — o "Valor padrão" em Campos da tarefa e o valor do campo no
 * Modelo. Campo personalizado usa o mesmo editor da tarefa (CampoInput); Prioridade e Etiquetas têm o seu.
 * Grava ao sair do campo (`onCommit`), não a cada tecla.
 */
export default function ValorPadraoCampo({
  campo,
  fixo,
  value,
  onCommit,
  disabled,
}: {
  campo?: GestaoCampo | null;
  fixo?: "prioridade" | "etiquetas";
  value: unknown;
  onCommit: (v: unknown) => void;
  disabled?: boolean;
}) {
  const [rascunho, setRascunho] = useState<unknown>(value);
  const [texto, setTexto] = useState(Array.isArray(value) ? value.join(", ") : "");
  useEffect(() => {
    setRascunho(value);
    setTexto(Array.isArray(value) ? value.join(", ") : "");
  }, [value]);
  const gravar = (v: unknown) => {
    const n = limparValor(v);
    if (JSON.stringify(n ?? null) !== JSON.stringify(limparValor(value) ?? null)) onCommit(n);
  };

  if (fixo === "prioridade") {
    return (
      <select value={typeof value === "string" ? value : ""} disabled={disabled} onChange={(e) => gravar(e.target.value || undefined)} aria-label="Prioridade padrão" className={cls}>
        <option value="">Sem padrão (Média)</option>
        {PRIORIDADES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
      </select>
    );
  }
  if (fixo === "etiquetas") {
    return (
      <input
        value={texto}
        disabled={disabled}
        onChange={(e) => setTexto(e.target.value)}
        onBlur={() => gravar([...new Set(texto.split(",").map((t) => t.trim()).filter(Boolean))])}
        placeholder="ex.: campo, visita (separadas por vírgula)"
        aria-label="Etiquetas padrão"
        className={cls}
      />
    );
  }
  if (!campo) return null;
  // Seleção, caixa de marcar e data gravam na hora; texto e número, ao sair do campo.
  const naHora = campo.tipo === "selecao" || campo.tipo === "multi" || campo.tipo === "checkbox" || campo.tipo === "data";
  return (
    <div onBlur={naHora ? undefined : () => gravar(rascunho)}>
      <CampoInput campo={campo} value={rascunho} disabled={disabled} onChange={(v) => { setRascunho(v); if (naHora) gravar(v); }} />
    </div>
  );
}
