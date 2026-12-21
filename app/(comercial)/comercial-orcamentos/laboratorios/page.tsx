"use client";

// Comercial › Orçamentos › Laboratórios (0.3.416, banco v424 — Etapa 4 do orçamento, parte b). Só o gestor de preços.

import { FlaskConical } from "lucide-react";
import CadastroLaboratorios from "@/components/orcamentos/CadastroLaboratorios";

export default function LaboratoriosPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-bold text-gray-900">
          <FlaskConical className="size-5 text-amber-700" />
          Laboratórios
        </h1>
        <p className="mt-0.5 max-w-3xl text-sm text-gray-500">
          Os laboratórios e as análises de cada um (agente, método, meio de coleta, custo e prazo). No orçamento, o item de uma
          avaliação que usa laboratório recebe os agentes a avaliar e o número de amostras, e o custo entra no preço sugerido.
          Vê quem tem “Ver custo e margem”; muda quem tem “Cadastros de custo”.
        </p>
      </div>
      <CadastroLaboratorios />
    </div>
  );
}
