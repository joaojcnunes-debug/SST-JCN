"use client";

// Comercial › Orçamentos › Catálogo de modelos (0.3.342, banco v377): os modelos prontos da equipe, como o Catálogo de
// preços. Um modelo nasce de "Salvar como modelo" no orçamento e aparece no campo Modelo dos próximos.

import { LayoutTemplate } from "lucide-react";
import CatalogoModelos from "@/components/orcamentos/CatalogoModelos";

export default function CatalogoModelosPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-bold text-gray-900">
          <LayoutTemplate className="size-5 text-amber-700" />
          Catálogo de modelos
        </h1>
        <p className="mt-0.5 max-w-3xl text-sm text-gray-500">
          Orçamentos prontos para reaproveitar: o tipo, a marca, os valores, os serviços e os textos. Escolha um no campo Modelo do novo
          orçamento (ou clique em Usar) e só complete o cliente.
        </p>
      </div>
      <CatalogoModelos />
    </div>
  );
}
