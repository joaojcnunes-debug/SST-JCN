"use client";

// Comercial › Orçamentos › Equipamentos (0.3.414, banco v423 — Etapa 4 do orçamento, parte a). Só o gestor de preços.

import { Gauge } from "lucide-react";
import CadastroEquipamentos from "@/components/orcamentos/CadastroEquipamentos";

export default function EquipamentosPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-bold text-gray-900">
          <Gauge className="size-5 text-amber-700" />
          Equipamentos
        </h1>
        <p className="mt-0.5 max-w-3xl text-sm text-gray-500">
          Os equipamentos de medição (dosímetro, decibelímetro, bomba de amostragem, IBUTG, luxímetro…), próprios ou alugados, e o
          custo de 1 dia de uso. Na ficha de composição de cada serviço do Catálogo de preços você diz quantos dias de cada um ele usa,
          e o custo entra no preço. Vê quem tem “Ver custo e margem”; muda quem tem “Cadastros de custo”.
        </p>
      </div>
      <CadastroEquipamentos />
    </div>
  );
}
