import { ACAO_OWAS, COR_OWAS, categoriaDoSetor, codigoOwas, type OwasDoSetor } from "@/lib/aet/owas-categoria";

/**
 * Resultado do método OWAS de um setor (AET Etapa 3, 0.3.405): categoria de ação, código e ação exigida. Estilos
 * inline para ser o MESMO componente na tela do laudo, no PDF e no editor (como a MatrizRiscoAet).
 */
export default function CategoriaOwasAet({ owas, compacto = false }: { owas: OwasDoSetor | null | undefined; compacto?: boolean }) {
  const r = categoriaDoSetor(owas);
  if (!r) return null;
  const cor = COR_OWAS[r.categoria];
  const obs: string[] = [];
  if (r.combinacoes > 1) obs.push(`Pior caso entre as ${r.combinacoes} combinações das posturas observadas.`);
  if (r.cargaPresumida) obs.push("Sem carga marcada: considerada carga até 10 kg (código 1).");
  return (
    <div style={{ breakInside: "avoid", pageBreakInside: "avoid", border: `1px solid ${cor.texto}33`, background: cor.fundo, borderRadius: 6, padding: compacto ? "6px 10px" : "8px 12px", margin: compacto ? "6px 0 0" : "8px 0 0" }}>
      <p style={{ margin: 0, fontSize: 12, fontWeight: 700, color: cor.texto }}>
        Categoria de ação OWAS: {r.categoria} — {ACAO_OWAS[r.categoria].acao}
      </p>
      <p style={{ margin: "2px 0 0", fontSize: 11, color: "#374151", lineHeight: 1.35 }}>
        Código {codigoOwas(r.combinacao)} (costas {r.combinacao.costas}, braços {r.combinacao.bracos}, pernas {r.combinacao.pernas}, carga {r.combinacao.carga}). {ACAO_OWAS[r.categoria].efeito}
        {obs.length > 0 && ` ${obs.join(" ")}`}
      </p>
    </div>
  );
}
