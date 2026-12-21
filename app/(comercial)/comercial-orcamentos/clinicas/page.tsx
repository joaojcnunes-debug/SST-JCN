"use client";

// Comercial › Orçamentos › Clínicas e exames (0.3.412, banco v421 — Etapa 3 do orçamento, parte a). Só o gestor de preços.

import { Stethoscope } from "lucide-react";
import CadastroClinicas from "@/components/orcamentos/CadastroClinicas";

export default function ClinicasPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-bold text-gray-900">
          <Stethoscope className="size-5 text-amber-700" />
          Clínicas e exames
        </h1>
        <p className="mt-0.5 max-w-3xl text-sm text-gray-500">
          As clínicas credenciadas e o atendimento próprio, e quanto custa cada exame em cada um. A Tabela de exames do orçamento
          sugere o preço de cada exame (pelo mais barato ou pelo prestador escolhido) e avisa quando o valor fica abaixo do piso.
          Vê quem tem “Ver custo e margem”; muda quem tem “Cadastros de custo”.
        </p>
      </div>
      <CadastroClinicas />
    </div>
  );
}
