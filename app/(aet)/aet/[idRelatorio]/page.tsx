"use client";

import { use } from "react";
import AetEditor from "@/components/aet/AetEditor";

// 0.3.347: a AET é editada numa página só, com as abas Dados do laudo, Setores / Riscos, Análise, Psicossocial e Plano de
// ação (`components/aet/AetEditor.tsx`). Os endereços antigos (/dados, /setores, /analise, /psicossocial, /plano-acao)
// levam à aba certa.
export default function Page({ params }: { params: Promise<{ idRelatorio: string }> }) {
  const { idRelatorio } = use(params);
  return <AetEditor idRelatorio={idRelatorio} />;
}
