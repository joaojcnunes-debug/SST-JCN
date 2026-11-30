"use client";

import { use } from "react";
import AepEditor from "@/components/aep/AepEditor";

// 0.3.345: a AEP é editada numa página só, com as abas Dados / Conclusão, Setores / Triagem e Checklist de gestão
// (`components/aep/AepEditor.tsx`). Os endereços antigos (/dados, /setores, /gestao) levam à aba certa.
export default function Page({ params }: { params: Promise<{ idRelatorio: string }> }) {
  const { idRelatorio } = use(params);
  return <AepEditor idRelatorio={idRelatorio} />;
}
