"use client";

// A página única da AEP (0.3.345/0.3.346, pedidos do usuário): Dados / Conclusão, Setores / Triagem e Checklist de gestão,
// nessa ordem, no cabeçalho da inspeção (Iniciar, Concluir, Histórico, Copiar…). O molde é o LaudoEditor, o mesmo da AET.
// Cada aba grava os seus campos (Dados: identificação e conclusão; Setores: `setores`; Checklist: `checklist_gestao`),
// então o Salvar de uma não sobrescreve a outra.

import { Building2, ClipboardCheck, Info } from "lucide-react";
import AepDadosEditor from "@/components/aep/AepDadosEditor";
import AepSetoresEditor from "@/components/aep/AepSetoresEditor";
import AepChecklistGestao from "@/components/aep/AepChecklistGestao";
import LaudoEditor from "@/components/laudos/LaudoEditor";
import { STATUS_COR_AEP, STATUS_LABEL_AEP, useAepRelatorio } from "@/lib/hooks/useAep";

export default function AepEditor({ idRelatorio }: { idRelatorio: string }) {
  const { data: rel } = useAepRelatorio(idRelatorio);
  return (
    <LaudoEditor
      modulo="aep"
      idRelatorio={idRelatorio}
      rel={rel}
      nomeDocumento="Análise Ergonômica Preliminar"
      statusLabel={STATUS_LABEL_AEP}
      statusCor={STATUS_COR_AEP}
      textoConcluir="A AEP passa a Concluída (enviada ao cliente) e o tempo de trabalho para. Sem inspeção, ela entra na Sinalização Psicossocial."
      abas={[
        { key: "dados", label: "Dados / Conclusão", icon: Info, render: () => <AepDadosEditor idRelatorio={idRelatorio} embutido naPagina /> },
        { key: "setores", label: "Setores / Triagem", icon: ClipboardCheck, render: () => <AepSetoresEditor idRelatorio={idRelatorio} /> },
        { key: "gestao", label: "Checklist de gestão", icon: Building2, render: () => <AepChecklistGestao idRelatorio={idRelatorio} /> },
      ]}
    />
  );
}
