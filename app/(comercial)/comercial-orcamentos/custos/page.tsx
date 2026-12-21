"use client";

// Comercial › Orçamentos › Base de custos (0.3.369, banco v389 — precificação, Fase 1). Só o gestor de preços.

import { Calculator } from "lucide-react";
import BaseCustos from "@/components/orcamentos/BaseCustos";

export default function BaseCustosPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-bold text-gray-900">
          <Calculator className="size-5 text-amber-700" />
          Base de custos
        </h1>
        <p className="mt-0.5 max-w-3xl text-sm text-gray-500">
          O custo da hora de cada função e os parâmetros de cada marca. O Catálogo de preços calcula o valor dos itens a partir daqui:
          preço = custo ÷ (1 − impostos − comissão − margem). O deslocamento (carro, tempo de viagem, extras e diária) também fica aqui. Vê quem tem “Ver custo e margem”; muda quem tem “Base de custos”.
        </p>
      </div>
      <BaseCustos />
    </div>
  );
}
