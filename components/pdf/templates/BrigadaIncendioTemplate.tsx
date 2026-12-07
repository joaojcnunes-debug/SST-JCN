import React from "react";
import type { EntradaBrigada } from "@/lib/brigada/calculo";
import type { FotoBrigada } from "@/lib/brigada/registro";

// Template server-side do Dimensionamento de Brigada de Incêndio (renderToStaticMarkup + Puppeteer), 0.3.386.
// Sem "use client"; só estilos inline + um bloco <style>. Usa a FOTO salva (o resultado do momento em que salvou).

export interface BrigadaPdfProps {
  empresa: { nome: string; cnpj?: string | null };
  edificacao: string;
  revisao: string;
  status: "rascunho" | "finalizado";
  dataCalculo: string;
  responsavel?: string | null;
  observacoes?: string | null;
  entrada: EntradaBrigada;
  foto: FotoBrigada;
  logoUrl?: string | null;
  identificador: string;
}

const COR = "#C2410C";
const fmtData = (iso: string) => (iso ? iso.slice(0, 10).split("-").reverse().join("/") : "—");
const num = (n: number | null | undefined) => (n == null ? "—" : n.toLocaleString("pt-BR"));

function situacaoBvi(f: FotoBrigada): string {
  const b = f.resultado.bvi;
  if (b.situacao === "sem_ocupacao") return "Sem ocupação informada";
  if (b.situacao === "nao_exigivel") return "Não exigível (Anexo C)";
  if (b.situacao === "nt_504") return "Ver NT 5-04";
  return String(b.maiorTurno);
}

function situacaoBc(f: FotoBrigada): string {
  const b = f.resultado.bc;
  switch (b.situacao) {
    case "exigivel":
      return String(b.porTurno);
    case "abaixo_5000":
      return "Não exigível (abaixo de 5.000 m²)";
    case "sem_area":
      return "Área não informada";
    case "obs6":
      return "Não exigível (Obs6)";
    case "nt_504":
      return "Ver NT 5-04";
    case "sem_ocupacao":
      return "—";
    default:
      return "Não exigível nesta faixa de área";
  }
}

export default function BrigadaIncendioTemplate(p: BrigadaPdfProps) {
  const r = p.foto.resultado;
  const o = r.ocupacao;
  const turnos = p.entrada.turnos;
  const titulo = (t: string) => (
    <div style={{ fontSize: 11, textTransform: "uppercase", color: COR, fontWeight: 700, letterSpacing: 0.3, margin: "14px 0 6px" }}>{t}</div>
  );

  return (
    <div className="brig">
      <style>{`
        .brig { font-family: Calibri, Arial, Helvetica, sans-serif; color: #111827; font-size: 11px; }
        .brig h1 { font-size: 16px; margin: 0; color: ${COR}; }
        .brig table { width: 100%; border-collapse: collapse; }
        .brig th { background: ${COR}; color: #fff; font-size: 9.5px; text-transform: uppercase; letter-spacing: .3px; padding: 5px 7px; text-align: left; }
        .brig td { border-bottom: 1px solid #e5e7eb; padding: 5px 7px; font-size: 10.5px; vertical-align: top; }
        .brig .box { border: 1px solid #d1d5db; border-radius: 6px; padding: 9px 11px; }
        .brig .kpi { flex: 1; border: 1px solid #fed7aa; background: #fff7ed; border-radius: 6px; padding: 8px 10px; }
        .brig .kpi b { display: block; font-size: 20px; color: #111827; margin-top: 2px; }
        .brig ol, .brig ul { margin: 0; padding-left: 18px; }
        .brig li { margin: 2px 0; line-height: 1.4; }
        .brig .aviso { border: 1px solid #fcd34d; background: #fffbeb; border-radius: 6px; padding: 8px 11px; }
        .brig tr, .brig li, .brig .box, .brig .kpi { page-break-inside: avoid; }
      `}</style>

      {/* Cabeçalho */}
      <div style={{ display: "flex", alignItems: "center", gap: 12, borderBottom: `2px solid ${COR}`, paddingBottom: 9, marginBottom: 10 }}>
        {p.logoUrl ? <img src={p.logoUrl} alt="" style={{ height: 44, objectFit: "contain" }} /> : null}
        <div style={{ flex: 1 }}>
          <h1>Dimensionamento de Brigada de Incêndio</h1>
          <div style={{ fontSize: 11, color: "#374151", marginTop: 2 }}>
            {p.empresa.nome}
            {p.empresa.cnpj ? ` · CNPJ ${p.empresa.cnpj}` : ""}
          </div>
        </div>
        <div style={{ textAlign: "right", fontSize: 9, color: "#6b7280", lineHeight: 1.5 }}>
          {p.identificador}
          <br />
          {p.revisao} · {p.status === "finalizado" ? "Finalizado" : "RASCUNHO"}
        </div>
      </div>

      {/* Identificação */}
      <div className="box" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 4 }}>
        <div><span style={{ color: "#6b7280" }}>Edificação / unidade: </span><b>{p.edificacao}</b></div>
        <div><span style={{ color: "#6b7280" }}>Data do cálculo: </span><b>{fmtData(p.dataCalculo)}</b></div>
        <div><span style={{ color: "#6b7280" }}>Ocupação adotada: </span><b>{o ? `${o.divisao} · ${o.descricao}` : "—"}</b></div>
        <div><span style={{ color: "#6b7280" }}>COSCIP atual: </span><b>{o?.coscip.length ? o.coscip.join(" / ") : "—"}</b></div>
        <div><span style={{ color: "#6b7280" }}>Área total construída: </span><b>{p.entrada.areaConstruida ? `${num(p.entrada.areaConstruida)} m²` : "não informada"}</b></div>
        <div><span style={{ color: "#6b7280" }}>Cálculo por: </span><b>{p.entrada.modo === "setor" ? "setor / pavimento" : "edificação inteira"} · {turnos} turno{turnos > 1 ? "s" : ""}</b></div>
        {p.entrada.historica ? <div style={{ gridColumn: "1 / 3" }}>Edificação histórica com isenção de canalização.</div> : null}
      </div>

      {/* Resultado */}
      {titulo("Resultado")}
      <div style={{ display: "flex", gap: 8 }}>
        <div className="kpi">Brigadistas voluntários {turnos > 1 ? "(turno com mais gente)" : "por turno"}<b>{situacaoBvi(p.foto)}</b></div>
        {turnos > 1 && r.bvi.situacao === "exigivel" ? <div className="kpi">Total a formar (soma dos turnos)<b>{r.bvi.totalFormar}</b></div> : null}
        <div className="kpi">Bombeiros civis por turno<b>{situacaoBc(p.foto)}</b></div>
      </div>

      {/* População e conta por turno */}
      {titulo("População fixa e brigadistas por turno (inclui terceirizados)")}
      <table>
        <thead>
          <tr>
            <th>Setor / pavimento</th>
            {Array.from({ length: turnos }, (_, t) => (
              <th key={t} style={{ textAlign: "right", width: 70 }}>Turno {t + 1}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {p.entrada.setores.map((s, i) => (
            <tr key={i}>
              <td>{s.nome || `Setor ${i + 1}`}</td>
              {s.pessoas.slice(0, turnos).map((n, t) => (
                <td key={t} style={{ textAlign: "right" }}>{num(n)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {r.bvi.situacao === "exigivel" && r.bvi.turnos.length > 0 ? (
        <table style={{ marginTop: 8 }}>
          <thead>
            <tr>
              <th style={{ width: 50 }}>Turno</th>
              <th>Onde</th>
              <th>Conta</th>
              <th style={{ width: 80, textAlign: "right" }}>Brigadistas</th>
            </tr>
          </thead>
          <tbody>
            {r.bvi.turnos.flatMap((t) =>
              t.linhas.map((l, i) => (
                <tr key={`${t.turno}-${i}`}>
                  <td>{i === 0 ? t.turno : ""}</td>
                  <td>{l.rotulo}</td>
                  <td style={{ color: "#4b5563" }}>{l.conta}</td>
                  <td style={{ textAlign: "right", fontWeight: 700 }}>{l.brigadistas}</td>
                </tr>
              )),
            )}
          </tbody>
        </table>
      ) : null}

      {r.comparacao.length > 1 ? (
        <>
          {titulo("Ocupações comparadas (item 7.4: vale a de maior risco)")}
          <table>
            <thead>
              <tr>
                <th>Ocupação</th>
                <th style={{ width: 110, textAlign: "right" }}>Brigadistas</th>
                <th style={{ width: 90, textAlign: "right" }}>Bombeiros civis</th>
              </tr>
            </thead>
            <tbody>
              {r.comparacao.map((c) => (
                <tr key={c.divisao}>
                  <td style={{ fontWeight: c.divisao === o?.divisao ? 700 : 400 }}>
                    {c.divisao} · {c.descricao}
                    {c.divisao === o?.divisao ? " (adotada)" : ""}
                  </td>
                  <td style={{ textAlign: "right" }}>{c.situacaoBvi === "exigivel" ? c.bvi : c.situacaoBvi === "nt_504" ? "NT 5-04" : "não exige"}</td>
                  <td style={{ textAlign: "right" }}>{c.bc}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      ) : null}

      {titulo("Memória de cálculo")}
      <ol>
        {r.memoria.map((m, i) => (
          <li key={i}>{m}</li>
        ))}
      </ol>

      {p.foto.treinamento.length ? (
        <>
          {titulo("Treinamento exigido (NT 2-11, item 5.6)")}
          <ul>
            {p.foto.treinamento.map((t, i) => (
              <li key={i}>{t}</li>
            ))}
          </ul>
        </>
      ) : null}

      {r.avisos.length ? (
        <div className="aviso" style={{ marginTop: 12 }}>
          <div style={{ fontWeight: 700, color: "#92400e", marginBottom: 4 }}>Observações da norma</div>
          <ul>
            {r.avisos.map((a, i) => (
              <li key={i}>{a}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {p.observacoes ? (
        <>
          {titulo("Observações do responsável")}
          <div style={{ whiteSpace: "pre-wrap", lineHeight: 1.45 }}>{p.observacoes}</div>
        </>
      ) : null}

      <div style={{ fontSize: 9, color: "#6b7280", marginTop: 12 }}>
        Base: {p.foto.regra}. Calculado em {new Date(p.foto.calculadoEm).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}.
      </div>

      {/* Assinatura */}
      <div style={{ marginTop: 42, pageBreakInside: "avoid" }}>
        <div style={{ borderTop: "1px solid #111827", width: 320, margin: "0 auto", paddingTop: 4, textAlign: "center", fontSize: 10, color: "#374151" }}>
          {p.responsavel || "Responsável técnico"}
          <br />
          Responsável técnico
        </div>
      </div>
    </div>
  );
}
