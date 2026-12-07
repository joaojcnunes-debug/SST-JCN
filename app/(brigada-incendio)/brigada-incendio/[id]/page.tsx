"use client";

import { use } from "react";
import EditorBrigada from "../_componentes/EditorBrigada";

// Brigada de Incêndio (0.3.386): abrir um cálculo salvo.
export default function CalculoBrigadaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <EditorBrigada id={id} />;
}
