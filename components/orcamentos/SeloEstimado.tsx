import { AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";

/** 0.3.369 (precificação): a base de custos ainda tem valores de exemplo. Aparece na Base de custos, no catálogo e (fase 2) no orçamento. */
export default function SeloEstimado({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-900", className)}>
      <AlertTriangle className="size-3.5" /> Valores estimados – trocar pelos custos reais
    </span>
  );
}
