"use client";

import { use } from "react";
import EditorRelacao from "../_componentes/EditorRelacao";

// Relação de Máquinas e Equipamentos (0.3.421): abrir uma relação salva.
export default function RelacaoMaquinasPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <EditorRelacao id={id} />;
}
