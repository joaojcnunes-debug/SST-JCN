"use client";

// Comercial › Orçamentos › Novo (0.3.339). Vindo do cartão da empresa (?empresa=…), os dados e os itens das
// oportunidades a vender já vêm preenchidos. Do Catálogo de modelos (?modelo=…, 0.3.342), o modelo pronto já vem aplicado.
// 0.3.368: ?por=risco traz as intervenções psicossociais organizadas por risco (o padrão é por setor).
// 0.3.371: ?por=tema junta as intervenções por tema (um item por intervenção, com o preço do encontro psicossocial).

import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import LoadingSkeleton from "@/components/ui/LoadingSkeleton";
import OrcamentoEditor from "@/components/orcamentos/OrcamentoEditor";

export default function NovoOrcamentoPage() {
  return (
    <Suspense fallback={<LoadingSkeleton />}>
      <Conteudo />
    </Suspense>
  );
}

function Conteudo() {
  const params = useSearchParams();
  const empresa = params.get("empresa");
  return (
    <div className="space-y-4">
      <Link href="/comercial-orcamentos" className="inline-flex items-center gap-1 text-sm text-gray-600 hover:underline"><ArrowLeft className="size-4" /> Orçamentos</Link>
      <h1 className="text-xl font-bold text-gray-900">Novo orçamento</h1>
      <OrcamentoEditor empresaInicial={empresa} grupoInicial={params.get("grupo")} modeloInicial={params.get("modelo")} porInicial={params.get("por") === "risco" ? "risco" : params.get("por") === "tema" ? "tema" : "setor"} />
    </div>
  );
}
