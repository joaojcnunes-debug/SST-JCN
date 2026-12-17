"use client";

// Matriz de Risco da AET (Etapa 3, 0.3.405): a mesma explicação do capítulo "Matriz de Risco" do laudo, fora de um
// laudo — como a "Matriz AIHA" da AEP. Só leitura; a matriz em si é a ativa do sistema (matrizes_risco).

import MatrizRiscoAet from "@/components/aet/MatrizRiscoAet";
import { useMatrizAtiva } from "@/lib/hooks/useV3";

export default function AetMatrizRiscoPage() {
  const { data: matriz = null, isLoading } = useMatrizAtiva();
  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <div>
        <h1 className="text-xl font-semibold text-gray-900">Matriz de Risco</h1>
        <p className="text-sm text-gray-500">
          Como a AET classifica cada risco: Probabilidade × Severidade, a pontuação e o que cada nível exige. É o mesmo
          capítulo que sai no laudo e no PDF.
        </p>
      </div>
      <div className="rounded-lg border border-gray-200 bg-white p-5">
        {isLoading ? <p className="text-sm text-gray-400">Carregando…</p> : <MatrizRiscoAet matriz={matriz} temRiscoSemPxS={false} />}
      </div>
    </div>
  );
}
