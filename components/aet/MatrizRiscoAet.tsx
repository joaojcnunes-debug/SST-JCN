/**
 * AET, Etapa 2 (0.3.402): capítulo "Matriz de Risco" do laudo (fixo `aet_matriz_risco`).
 *
 * Montado da matriz ATIVA do sistema (public.matrizes_risco) — a mesma que calcula o nível de cada risco no editor.
 * Um componente só, com estilos inline, para a tela do laudo e o PDF saírem iguais (regra "tela = PDF").
 * Sem "use client": o gerador de PDF (servidor) importa daqui.
 */
import React from "react";
import { calcularNivelComMatriz } from "@/lib/calc";
import { COR_NIVEL_PDF, NIVEL_DA_ZONA } from "@/lib/aet/nivel-risco";
import type { ClassificacaoRiscoAET, MatrizRisco } from "@/lib/supabase/types";

/** Critério de cada linha da matriz AIHA padrão. Matriz com outros nomes sai só com o nome (sem critério). */
const CRITERIO_PROBABILIDADE: Record<string, string> = {
  "Não há exposição": "Não há contato com o agente ou a condição, ou o contato é desprezível.",
  "Exposição a níveis baixos": "Contato eventual ou de curta duração, bem abaixo dos limites de referência; controles eficazes.",
  "Exposição moderada": "Contato frequente ou em nível intermediário; controles existentes com eficácia parcial.",
  "Exposição elevada": "Contato habitual, próximo ou acima dos limites de referência; controles insuficientes.",
  "Exposição elevadíssima": "Contato contínuo e intenso, muito acima dos limites de referência, sem controle.",
};
const CRITERIO_SEVERIDADE: Record<string, string> = {
  "Pouca importância": "Desconforto passageiro, sem lesão e sem afastamento.",
  Preocupantes: "Lesão ou adoecimento leve e reversível, sem afastamento prolongado.",
  Severos: "Lesão ou doença com afastamento, reversível com tratamento.",
  Irreversíveis: "Lesão ou doença com sequela permanente ou incapacidade parcial.",
  Ameaça: "Risco de morte ou de incapacidade total e permanente.",
};
/** O que cada nível exige (NR-01, 1.5.4.4.2 e 1.5.5: a classificação orienta a prioridade do plano de ação). */
const ACAO_DO_NIVEL: Record<string, string> = {
  Trivial: "Manter as condições atuais; monitorar na revisão do laudo.",
  Baixo: "Manter os controles existentes e acompanhar.",
  Moderado: "Incluir medidas de controle no plano de ação, com prazo definido.",
  Alto: "Medidas de controle prioritárias, em prazo curto.",
  "Muito Alto": "Ação imediata; avaliar a interrupção da atividade até o controle do risco.",
};

const tabela: React.CSSProperties = { width: "100%", borderCollapse: "collapse", fontSize: 11, marginBottom: 12 };
const th: React.CSSProperties = {
  background: "#f3f4f6", border: "1px solid #d1d5db", padding: "4px 6px", textAlign: "left",
  fontSize: 10, fontWeight: 700, textTransform: "uppercase", color: "#374151",
};
const td: React.CSSProperties = { border: "1px solid #e5e7eb", padding: "4px 6px", color: "#374151", verticalAlign: "top" };
const subtitulo: React.CSSProperties = { fontSize: 12, fontWeight: 700, color: "#1f2937", margin: "12px 0 6px" };

function cor(nivel: string) {
  return COR_NIVEL_PDF[nivel as ClassificacaoRiscoAET] ?? { fundo: "#f3f4f6", texto: "#374151" };
}

export default function MatrizRiscoAet({
  matriz,
  temRiscoSemPxS,
}: {
  matriz: MatrizRisco | null;
  /** O laudo tem risco sem Probabilidade e Severidade (avaliado antes da matriz)? Então explica. */
  temRiscoSemPxS: boolean;
}) {
  if (!matriz) {
    return (
      <p style={{ fontSize: 11, fontStyle: "italic", color: "#9ca3af" }}>
        Nenhuma matriz de risco ativa no sistema.
      </p>
    );
  }
  const pesoP = (i: number) => matriz.pesos_prob?.[i] ?? i;
  const pesoS = (i: number) => matriz.pesos_sev?.[i] ?? i;
  const temCriterioP = matriz.probabilidades.some((p) => CRITERIO_PROBABILIDADE[p]);
  const temCriterioS = matriz.severidades.some((s) => CRITERIO_SEVERIDADE[s]);
  const usaPeso = !!(matriz.pesos_prob && matriz.pesos_sev && matriz.faixas?.length);
  // Probabilidade mais alta em cima, como se lê a matriz.
  const linhas = matriz.probabilidades.map((p, i) => ({ p, i })).reverse();

  return (
    <div className="aet-matriz-risco">
      <p style={subtitulo}>Probabilidade (P)</p>
      <table style={tabela}>
        <thead>
          <tr>
            <th style={{ ...th, width: 50, textAlign: "center" }}>Peso</th>
            <th style={{ ...th, width: temCriterioP ? "32%" : undefined }}>Probabilidade</th>
            {temCriterioP && <th style={th}>Critério</th>}
          </tr>
        </thead>
        <tbody>
          {matriz.probabilidades.map((p, i) => (
            <tr key={p}>
              <td style={{ ...td, textAlign: "center", fontWeight: 700 }}>{pesoP(i)}</td>
              <td style={td}>{p}</td>
              {temCriterioP && <td style={td}>{CRITERIO_PROBABILIDADE[p] ?? ""}</td>}
            </tr>
          ))}
        </tbody>
      </table>

      <p style={subtitulo}>Severidade (S)</p>
      <table style={tabela}>
        <thead>
          <tr>
            <th style={{ ...th, width: 50, textAlign: "center" }}>Peso</th>
            <th style={{ ...th, width: temCriterioS ? "32%" : undefined }}>Severidade</th>
            {temCriterioS && <th style={th}>Critério</th>}
          </tr>
        </thead>
        <tbody>
          {matriz.severidades.map((s, i) => (
            <tr key={s}>
              <td style={{ ...td, textAlign: "center", fontWeight: 700 }}>{pesoS(i)}</td>
              <td style={td}>{s}</td>
              {temCriterioS && <td style={td}>{CRITERIO_SEVERIDADE[s] ?? ""}</td>}
            </tr>
          ))}
        </tbody>
      </table>

      <p style={subtitulo}>
        Matriz Probabilidade × Severidade{usaPeso ? " (pontuação = peso P × peso S)" : ""}
      </p>
      <table style={{ ...tabela, tableLayout: "fixed", breakInside: "avoid" }}>
        <thead>
          <tr>
            <th style={{ ...th, width: "22%" }}>P \ S</th>
            {matriz.severidades.map((s, j) => (
              <th key={s} style={{ ...th, textAlign: "center", textTransform: "none" }}>
                {s}
                <br />
                <span style={{ fontWeight: 400 }}>({pesoS(j)})</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {linhas.map(({ p, i }) => (
            <tr key={p}>
              <td style={{ ...td, fontWeight: 700 }}>
                {p} <span style={{ fontWeight: 400 }}>({pesoP(i)})</span>
              </td>
              {matriz.severidades.map((s, j) => {
                const nivel = calcularNivelComMatriz(p, s, matriz);
                const c = cor(nivel);
                return (
                  <td
                    key={s}
                    style={{ ...td, textAlign: "center", background: c.fundo, color: c.texto, fontWeight: 700 }}
                  >
                    {nivel}
                    {usaPeso && (
                      <>
                        <br />
                        <span style={{ fontWeight: 400 }}>{pesoP(i) * pesoS(j)}</span>
                      </>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>

      <p style={subtitulo}>Nível de risco e ação esperada</p>
      <table style={tabela}>
        <thead>
          <tr>
            <th style={{ ...th, width: "18%" }}>Nível</th>
            {usaPeso && <th style={{ ...th, width: "16%", textAlign: "center" }}>Pontuação</th>}
            <th style={th}>Ação esperada</th>
          </tr>
        </thead>
        <tbody>
          {(matriz.faixas?.length
            ? matriz.faixas
            : (["Trivial", "Baixo", "Moderado", "Alto", "Muito Alto"] as const).map((nivel) => ({ nivel, min: NaN, max: NaN }))
          ).map((f) => {
            const c = cor(f.nivel);
            const ultima = matriz.faixas?.[matriz.faixas.length - 1] === f;
            return (
              <tr key={f.nivel}>
                <td style={{ ...td, background: c.fundo, color: c.texto, fontWeight: 700 }}>{f.nivel}</td>
                {usaPeso && (
                  <td style={{ ...td, textAlign: "center" }}>
                    {f.min === f.max ? f.min : ultima ? `≥ ${f.min}` : `${f.min} a ${f.max}`}
                  </td>
                )}
                <td style={td}>{ACAO_DO_NIVEL[f.nivel] ?? ""}</td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {/* Título e tabela juntos: no PDF a tabela ia sozinha para a página seguinte. */}
      <div style={{ breakInside: "avoid" }}>
        <p style={subtitulo}>Fatores psicossociais (QPS)</p>
        <p style={{ fontSize: 11, color: "#374151", margin: "0 0 6px" }}>
          A zona da média de cada fator corresponde a um nível da mesma escala:
        </p>
        <table style={tabela}>
          <tbody>
            <tr>
              {(Object.entries(NIVEL_DA_ZONA) as [string, string][]).map(([zona, nivel]) => {
                const c = cor(nivel);
                return (
                  <td key={zona} style={{ ...td, textAlign: "center", background: c.fundo, color: c.texto }}>
                    Zona {zona} → <strong>{nivel}</strong>
                  </td>
                );
              })}
            </tr>
          </tbody>
        </table>
      </div>

      {temRiscoSemPxS && (
        <p style={{ fontSize: 10, fontStyle: "italic", color: "#6b7280", margin: "4px 0 0" }}>
          Riscos avaliados antes da adoção desta matriz mantêm a classificação registrada à época (escala anterior:
          Trivial, De Atenção, Moderado, Alto e Crítico) até serem reavaliados com Probabilidade e Severidade.
        </p>
      )}
    </div>
  );
}
