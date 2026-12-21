"use client";

// Comercial › Orçamentos › Permissões (0.3.420, banco v427): quem pode o quê no Comercial, pessoa por pessoa.

import { ShieldCheck } from "lucide-react";
import PermissoesComercialTela from "@/components/orcamentos/PermissoesComercial";

export default function PermissoesComercialPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-bold text-gray-900">
          <ShieldCheck className="size-5 text-amber-700" />
          Permissões do comercial
        </h1>
        <p className="mt-0.5 max-w-3xl text-sm text-gray-500">
          Marque o que cada pessoa do Comercial pode ver e fazer: ver custo e margem, mudar preços, editar a Base de custos e os
          cadastros, ver o Painel, configurar o Assistente IA, aprovar desconto e gerenciar esta lista. A trava vale no sistema todo.
        </p>
      </div>
      <PermissoesComercialTela />
    </div>
  );
}
