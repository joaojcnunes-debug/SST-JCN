"use client";

import { Info } from "lucide-react";
import type { BlocoAjuda as Bloco } from "@/lib/gestao/ajuda-busca";

/**
 * Desenho dos blocos de uma página de ajuda feita com dados (BlocoAjuda de lib/gestao/ajuda-busca.ts).
 * 0.3.419: usado pela Ajuda do Orçamentos; é o mesmo desenho da Ajuda da Gestão.
 */

/** **negrito** no texto dos dados. */
export function TextoAjuda({ t }: { t: string }) {
  const partes = t.split(/(\*\*[^*]+\*\*)/g);
  return (
    <>
      {partes.map((p, i) => (p.startsWith("**") && p.endsWith("**") ? <strong key={i}>{p.slice(2, -2)}</strong> : <span key={i}>{p}</span>))}
    </>
  );
}

export default function BlocoAjuda({ b }: { b: Bloco }) {
  if (b.tipo === "p") return <p className="text-sm leading-relaxed text-gray-700"><TextoAjuda t={b.texto} /></p>;
  if (b.tipo === "lista")
    return (
      <ul className="list-disc space-y-1 pl-5 text-sm text-gray-700">
        {b.itens.map((x, i) => <li key={i}><TextoAjuda t={x} /></li>)}
      </ul>
    );
  if (b.tipo === "passos")
    return (
      <ol className="list-decimal space-y-1 pl-5 text-sm text-gray-700">
        {b.itens.map((x, i) => <li key={i}><TextoAjuda t={x} /></li>)}
      </ol>
    );
  if (b.tipo === "dica")
    return (
      <div className="flex gap-2 rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900">
        <Info className="mt-0.5 size-4 shrink-0 text-blue-700" />
        <p><TextoAjuda t={b.texto} /></p>
      </div>
    );
  return (
    <div className="overflow-x-auto rounded-lg border border-gray-200">
      <table className="w-full min-w-[480px] text-sm">
        <thead>
          <tr className="bg-gray-50 text-left text-xs text-gray-600">
            {b.cabecalho.map((c) => <th key={c} className="px-3 py-2 font-medium">{c}</th>)}
          </tr>
        </thead>
        <tbody>
          {b.linhas.map((l, i) => (
            <tr key={i} className="border-t border-gray-100">
              {l.map((c, j) => <td key={j} className="px-3 py-2 align-top text-gray-700"><TextoAjuda t={c} /></td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
