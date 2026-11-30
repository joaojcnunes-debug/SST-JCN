"use client";

// Comercial › Orçamentos › Catálogo de preços (0.3.341): saiu da aba da lista e virou tela do menu de Orçamentos.
// Serviços, treinamentos e exames com o valor padrão (começa vazio; a equipe cadastra).

import { Tags } from "lucide-react";
import CatalogoPrecos from "@/components/orcamentos/CatalogoPrecos";

export default function CatalogoPrecosPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-bold text-gray-900">
          <Tags className="size-5 text-amber-700" />
          Catálogo de preços
        </h1>
        <p className="mt-0.5 max-w-3xl text-sm text-gray-500">
          Os valores padrão dos serviços, treinamentos e exames. Eles entram preenchidos nos orçamentos (e podem ser trocados em cada um).
          Os exames alimentam a tabela de exames.
        </p>
      </div>
      <CatalogoPrecos />
    </div>
  );
}
