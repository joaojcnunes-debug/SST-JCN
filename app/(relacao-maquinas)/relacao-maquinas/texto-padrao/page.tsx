"use client";

import TextoPadraoEditor from "@/components/textos-padrao/TextoPadraoEditor";

// 0.3.426 (banco v433): capítulos do PDF da Relação de Máquinas e Equipamentos (mesmo editor dos outros laudos).
export default function TextoPadraoRelacaoMaquinasPage() {
  return <TextoPadraoEditor modulo="relacao_maquinas" />;
}
