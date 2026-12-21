"use client";

// 0.3.420 (v427): as telas de custo abrem com “Ver custo e margem”; sem a permissão de editar, tudo fica só para ler
// (o fieldset trava campos e botões; o banco também recusa a gravação).

import type { ReactNode } from "react";
import { Eye } from "lucide-react";
import { ROTULO_PERMISSAO, usePode, type ChavePermissao } from "@/lib/hooks/usePrecificacao";

export default function SoLeitura({ chave, children }: { chave: ChavePermissao; children: ReactNode }) {
  const { data: podeEditar, isLoading } = usePode(chave);
  if (isLoading || podeEditar) return <>{children}</>;
  return (
    <div className="space-y-3">
      <p className="flex items-center gap-2 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-sm text-sky-900">
        <Eye className="size-4 shrink-0" /> Só leitura: para editar, peça a permissão &quot;{ROTULO_PERMISSAO[chave].nome}&quot; a quem gerencia as permissões do comercial.
      </p>
      <fieldset disabled className="min-w-0">{children}</fieldset>
    </div>
  );
}
