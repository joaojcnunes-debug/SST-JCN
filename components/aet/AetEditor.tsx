"use client";

// A página única da AET (0.3.347, pedido do usuário: "faça o mesmo na AEP e AET considerando o botão de iniciar, concluir
// e todos os outros que façam sentido"): Dados do laudo, Setores / Riscos, Análise, Psicossocial e Plano de ação, como as
// subabas da AET na inspeção, com o cabeçalho da inspeção (Iniciar, Concluir, Histórico, Copiar…). O molde é o
// LaudoEditor, o mesmo da AEP. Setores e Análise gravam o `setores` por mescla (lib/aet/mesclar-setores.ts), então as
// duas abas montadas juntas não apagam uma à outra.

import { Brain, ClipboardCheck, ClipboardList, Info, ScanSearch } from "lucide-react";
import AetDadosEditor from "@/components/aet/AetDadosEditor";
import AetSetoresEditor from "@/components/aet/AetSetoresEditor";
import AetAnaliseEditor from "@/components/aet/AetAnaliseEditor";
import AetPsicossocialEditor from "@/components/aet/AetPsicossocialEditor";
import AetPlanoAcaoEditor from "@/components/aet/AetPlanoAcaoEditor";
import LaudoEditor from "@/components/laudos/LaudoEditor";
import { useAetRelatorio } from "@/lib/hooks/useAet";

export const STATUS_LABEL_AET: Record<string, string> = { RASCUNHO: "Rascunho", CONCLUIDO: "Concluído" };
export const STATUS_COR_AET: Record<string, string> = { RASCUNHO: "bg-gray-100 text-gray-700", CONCLUIDO: "bg-emerald-100 text-emerald-700" };

export default function AetEditor({ idRelatorio }: { idRelatorio: string }) {
  const { data: rel } = useAetRelatorio(idRelatorio);
  return (
    <LaudoEditor
      modulo="aet"
      idRelatorio={idRelatorio}
      rel={rel}
      nomeDocumento="Avaliação Ergonômica do Trabalho"
      statusLabel={STATUS_LABEL_AET}
      statusCor={STATUS_COR_AET}
      textoConcluir="A AET passa a Concluída e o tempo de trabalho para."
      abas={[
        { key: "dados", label: "Dados do laudo", icon: Info, render: () => <AetDadosEditor idRelatorio={idRelatorio} naPagina /> },
        { key: "setores", label: "Setores / Riscos", icon: ClipboardCheck, render: () => <AetSetoresEditor idRelatorio={idRelatorio} /> },
        { key: "analise", label: "Análise", icon: ScanSearch, render: () => <AetAnaliseEditor idRelatorio={idRelatorio} /> },
        { key: "psicossocial", label: "Psicossocial", icon: Brain, render: () => <AetPsicossocialEditor idRelatorio={idRelatorio} /> },
        { key: "plano", label: "Plano de ação", icon: ClipboardList, render: () => <AetPlanoAcaoEditor idRelatorio={idRelatorio} /> },
      ]}
    />
  );
}
