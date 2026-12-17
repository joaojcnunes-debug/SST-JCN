"use client";

// Comercial › Orçamentos › Planos (0.3.411, banco v420): o cadastro dos planos do orçamento (pedido do usuário: tudo do
// orçamento cadastrável). O Plano Essencial é o primeiro (padrão); a equipe cria outros.

import { ListChecks } from "lucide-react";
import CadastroPlanos from "@/components/orcamentos/CadastroPlanos";

export default function PlanosPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-bold text-gray-900">
          <ListChecks className="size-5 text-amber-700" />
          Planos
        </h1>
        <p className="mt-0.5 max-w-3xl text-sm text-gray-500">
          Os planos que o orçamento oferece: os serviços inclusos (com o preço de cada um pelo Catálogo de preços), o que não está
          incluso, o limite de funcionários e o excedente. No orçamento (Plano mensal, Grupo de empresas e Valor por vida), escolha o plano.
        </p>
      </div>
      <CadastroPlanos />
    </div>
  );
}
