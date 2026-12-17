import { NIVEL_DA_ZONA } from "@/lib/aet/nivel-risco";

/**
 * Fundamentação dos 13 fatores psicossociais (AET Etapa 3, 0.3.405): o que cada fator avalia, quantas perguntas tem
 * e como a nota vira zona e nível. Estilos inline: é o MESMO componente na tela do laudo e no PDF.
 * A régua das zonas é a de `zonaFromMedia` (lib/aet/consolidar-psi.ts) — mudar lá exige mudar o texto aqui.
 */
export interface FatorFundamentacao { codigo: string; nome: string; descricao?: string | null }
export interface PerguntaFundamentacao { codigo_fator: string; logica?: string | null }

const th: React.CSSProperties = { border: "1px solid #e5e7eb", background: "#f3f4f6", padding: "4px 6px", textAlign: "left", fontSize: 10, fontWeight: 700, color: "#4b5563", textTransform: "uppercase", letterSpacing: ".04em" };
const td: React.CSSProperties = { border: "1px solid #e5e7eb", padding: "4px 6px", fontSize: 10.5, color: "#374151", verticalAlign: "top", lineHeight: 1.35 };

export default function FatoresPsicossociaisAet({ fatores, perguntas }: { fatores: FatorFundamentacao[]; perguntas: PerguntaFundamentacao[] }) {
  if (!fatores.length) return null;
  const nPerg = (cod: string) => perguntas.filter((p) => p.codigo_fator === cod).length;
  const p: React.CSSProperties = { fontSize: 11, lineHeight: 1.55, color: "#374151", margin: "0 0 8px", textAlign: "justify" };
  return (
    <div style={{ margin: "4px 0 12px" }}>
      <p style={{ ...p, fontWeight: 700, margin: "0 0 4px", color: "#111827" }}>Fatores avaliados e critério de pontuação</p>
      <p style={p}>
        Cada trabalhador responde às perguntas de cada fator numa escala de 1 a 5. Nas perguntas em que a nota alta
        indica a condição desfavorável (ex.: &quot;presenciou ofensas?&quot;), a nota é convertida (6 − nota); nas
        perguntas em que a nota alta indica proteção (ex.: &quot;há canal seguro de denúncia?&quot;), a nota é usada como
        está. Assim, em todas as perguntas, nota mais alta significa condição mais favorável. A média das notas do
        fator no setor define a zona: verde a partir de 4,0 ({NIVEL_DA_ZONA.verde}); amarela de 3,0 a 3,99
        ({NIVEL_DA_ZONA.amarela}); laranja de 2,0 a 2,99 ({NIVEL_DA_ZONA.laranja}); vermelha abaixo de 2,0
        ({NIVEL_DA_ZONA.vermelha}). O fator Trabalho remoto e isolado (F13) não tem média: a zona é atribuída pelo
        profissional conforme a situação do setor.
      </p>
      <p style={p}>
        A relação de fatores segue o Guia de Informações sobre os Fatores de Riscos Psicossociais Relacionados ao
        Trabalho (MTE) e a ISO 45003:2021, no âmbito do gerenciamento de riscos ocupacionais da NR-01.
      </p>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr>
            <th style={{ ...th, width: 38 }}>Cód.</th>
            <th style={{ ...th, width: "28%" }}>Fator</th>
            <th style={th}>O que avalia</th>
            <th style={{ ...th, width: 62, textAlign: "center" }}>Perguntas</th>
          </tr>
        </thead>
        <tbody>
          {fatores.map((f) => (
            <tr key={f.codigo} style={{ breakInside: "avoid", pageBreakInside: "avoid" }}>
              <td style={{ ...td, fontFamily: "monospace", fontWeight: 700 }}>{f.codigo}</td>
              <td style={{ ...td, fontWeight: 600, color: "#111827" }}>{f.nome}</td>
              <td style={td}>{f.descricao?.trim() || "—"}</td>
              <td style={{ ...td, textAlign: "center" }}>{nPerg(f.codigo) || "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
