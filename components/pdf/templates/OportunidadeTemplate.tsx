import React from "react";
import { CAMPOS_METODO } from "@/lib/comercial/plano";
import { ROTULO_ORGANIZAR, gruposDeIntervencoes, type CartaoExportado } from "@/lib/comercial/exportar-cartao";

// Template server-side do cartão das Oportunidades (0.3.344): renderToStaticMarkup + Puppeteer, A4 retrato.
// Sem "use client"; estilos num bloco <style>. Os dados vêm prontos de `dadosDoCartao` (lib/comercial/exportar-cartao.ts).

const VERDE = "#0ea5e9";

export function estiloOportunidade(): string {
  return `
  * { box-sizing: border-box; }
  body { margin: 0; }
  .op { font-family: Calibri, Arial, Helvetica, sans-serif; color: #111827; font-size: 10.5px; }
  .op h1 { font-size: 17px; margin: 0; color: #111827; }
  .op h2 { font-size: 12px; margin: 16px 0 6px; color: ${VERDE}; text-transform: uppercase; letter-spacing: .4px; }
  .op .sub { color: #4b5563; font-size: 10px; margin-top: 2px; }
  .op .selo { display: inline-block; border: 1px solid #c4b5fd; background: #f5f3ff; color: #4c1d95; border-radius: 999px; padding: 1px 8px; font-size: 9px; font-weight: 600; margin-left: 6px; vertical-align: middle; }
  .op table { width: 100%; border-collapse: collapse; }
  .op th { background: ${VERDE}; color: #fff; font-size: 8.5px; text-transform: uppercase; letter-spacing: .3px; padding: 5px 6px; text-align: left; vertical-align: bottom; }
  .op td { border-bottom: 1px solid #e5e7eb; padding: 5px 6px; vertical-align: top; }
  .op tr { break-inside: avoid; page-break-inside: avoid; }
  .op td.forte { font-weight: 700; }
  .op ul { margin: 0; padding-left: 12px; }
  .op .cinza { color: #6b7280; }
  .op .faixa { background: #eef2ff; color: #312e81; font-weight: 700; padding: 5px 6px; border-bottom: 2px solid #c7d2fe; }
  .op .metodo td { background: #f9fafb; font-size: 9.5px; color: #374151; border-bottom: 1px solid #d1d5db; }
  .op .metodo b { display: block; font-size: 8px; text-transform: uppercase; letter-spacing: .3px; color: #6b7280; }
  .op .caixa { border: 1px solid #e5e7eb; background: #f9fafb; border-radius: 6px; padding: 8px 10px; white-space: pre-line; }
  .op .bloco { break-inside: avoid; page-break-inside: avoid; }
  .op .info { display: flex; flex-wrap: wrap; gap: 2px 14px; color: #4b5563; font-size: 9.5px; margin-top: 4px; }
  .op .rodape { margin-top: 18px; padding-top: 6px; border-top: 1px solid #e5e7eb; color: #9ca3af; font-size: 8.5px; }
  `;
}

export function OportunidadeTemplate({ d, logoUrl }: { d: CartaoExportado; logoUrl?: string | null }) {
  const grupo = d.tipo === "grupo";
  // As intervenções agrupadas pelo setor ou pelo risco, como na tela (Por setor / Por risco; 0.3.368) — 0.3.406: ou pelo tema.
  const porRisco = d.organizarPor === "risco";
  const porTema = d.organizarPor === "tema";
  const rot = ROTULO_ORGANIZAR[d.organizarPor];
  const setores = gruposDeIntervencoes(d);
  const colunas = grupo ? 6 : 5;
  return (
    <div className="op">
      <div style={{ display: "flex", alignItems: "center", gap: 12, borderBottom: `2px solid ${VERDE}`, paddingBottom: 8, marginBottom: 10 }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- HTML do Puppeteer, fora do runtime do Next. */}
        {logoUrl ? <img src={logoUrl} alt="" style={{ height: 38, width: "auto" }} /> : null}
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 9, color: VERDE, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.5 }}>Comercial · Oportunidades</div>
          <h1>
            {d.nome}
            {grupo && <span className="selo">Grupo de empresas · {d.empresasGrupo.length} empresa{d.empresasGrupo.length !== 1 ? "s" : ""}</span>}
          </h1>
          <div className="sub">
            {[d.cnpj, [d.unidade, d.regiao].filter(Boolean).join(" · "), d.telefone, d.email].filter(Boolean).join("  ·  ")}
          </div>
        </div>
      </div>

      {d.informacoes.length > 0 && (
        <div className="info">
          {d.informacoes.map((x) => (
            <span key={x}>{x}</span>
          ))}
        </div>
      )}

      {grupo && d.empresasGrupo.length > 0 && (
        <div className="bloco">
          <h2>Empresas do grupo ({d.empresasGrupo.length})</h2>
          <table>
            <thead>
              <tr><th>Empresa</th><th style={{ width: 130 }}>CNPJ</th></tr>
            </thead>
            <tbody>
              {d.empresasGrupo.map((x) => (
                <tr key={`${x.nome}|${x.cnpj ?? ""}`}><td>{x.nome}</td><td>{x.cnpj ?? "—"}</td></tr>
              ))}
            </tbody>
          </table>
          <p className="cinza" style={{ margin: "4px 0 0" }}>A venda vale para o grupo: é registrada em todas as empresas em que o serviço está.</p>
        </div>
      )}

      {d.servicos.length > 0 && (
        <>
          <h2>Serviços indicados</h2>
          <table>
            <thead>
              <tr>
                <th style={{ width: "19%" }}>Serviço</th>
                <th style={{ width: "15%" }}>Setor</th>
                <th style={{ width: "11%" }}>Origem</th>
                <th>O que justifica</th>
                <th style={{ width: "11%" }}>Situação</th>
                <th style={{ width: "14%" }}>Venda</th>
              </tr>
            </thead>
            <tbody>
              {d.servicos.map((s) => (
                <tr key={s.servico}>
                  <td className="forte">{s.servico}</td>
                  <td>{s.setores.length ? s.setores.join(", ") : "—"}</td>
                  <td>{s.origens.join(", ")}</td>
                  <td>
                    {s.justificativa.length > 1 ? (
                      <ul>{s.justificativa.map((j) => <li key={j}>{j}</li>)}</ul>
                    ) : (
                      s.justificativa[0] ?? "—"
                    )}
                  </td>
                  <td>{s.situacao}</td>
                  <td>{s.venda}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      {setores.length > 0 && (
        <>
          <h2>Intervenções psicossociais</h2>
          <table>
            <thead>
              <tr>
                <th style={{ width: "17%" }}>{rot.lado}</th>
                <th>{porTema ? "Risco" : "Intervenção"}</th>
                {grupo && <th style={{ width: "13%" }}>Empresas</th>}
                <th style={{ width: "11%" }}>Modalidade</th>
                <th style={{ width: "15%" }}>Responsável</th>
                <th style={{ width: "17%" }}>Situação / venda</th>
              </tr>
            </thead>
            <tbody>
              {setores.map((s) => (
                <React.Fragment key={s.nome}>
                  <tr>
                    <td colSpan={colunas} className="faixa">
                      {rot.grupo}: {s.nome}{" "}
                      <span className="cinza" style={{ fontWeight: 400 }}>
                        · {porRisco || porTema ? `${s.outros.length === 1 ? "Setor" : `Setores (${s.outros.length})`}: ${s.outros.join(", ")}` : `${s.linhas.length} ${s.linhas.length === 1 ? "intervenção" : "intervenções"}`}
                        {porTema ? ` · ${s.riscos.length === 1 ? "Risco" : `Riscos (${s.riscos.length})`}: ${s.riscos.join(", ")}` : ""}
                      </span>
                    </td>
                  </tr>
                  {s.linhas.map((l, n) => {
                    const temMetodo = CAMPOS_METODO.some((c) => l.metodo[c.campo]);
                    return (
                      <React.Fragment key={`${l.risco}|${l.setor}|${l.intervencao}|${n}`}>
                        <tr>
                          <td>{porRisco || porTema ? l.setor : l.risco}</td>
                          <td className="forte">{porTema ? l.risco : l.intervencao}</td>
                          {grupo && <td>{l.empresas || "—"}</td>}
                          <td>{l.modalidade}</td>
                          <td>{l.responsavel}</td>
                          <td>
                            {l.situacao}
                            {l.venda && l.venda !== "A vender" ? <div className="cinza">{l.venda}</div> : null}
                          </td>
                        </tr>
                        {temMetodo && (
                          <tr className="metodo">
                            <td colSpan={colunas}>
                              <table>
                                <tbody>
                                  <tr>
                                    {CAMPOS_METODO.map((c) => (
                                      <td key={c.campo} style={{ width: "25%", border: "none", padding: "2px 6px 2px 0" }}>
                                        <b>{c.rotulo}</b>
                                        {l.metodo[c.campo] || "—"}
                                      </td>
                                    ))}
                                  </tr>
                                </tbody>
                              </table>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </>
      )}

      {d.plano && (
        <div>
          <h2>Plano de intervenções</h2>
          <p style={{ margin: "0 0 6px" }} className="cinza">{d.plano.resumo}</p>
          {d.plano.linhas.length > 0 && (
            <table>
              <thead>
                <tr><th>Intervenção</th><th style={{ width: "26%" }}>Risco</th><th style={{ width: "20%" }}>Método</th><th style={{ width: "13%" }}>Mês</th></tr>
              </thead>
              <tbody>
                {d.plano.linhas.map((l) => (
                  <tr key={`${l.intervencao}|${l.risco}`}><td className="forte">{l.intervencao}</td><td>{l.risco}</td><td>{l.metodo}</td><td>{l.mes}</td></tr>
                ))}
              </tbody>
            </table>
          )}
          {d.plano.continuos.length > 0 && <p style={{ margin: "6px 0 0" }}><b>Todo o período (EAD):</b> {d.plano.continuos.join(", ")}</p>}
          {d.plano.cronograma.length > 0 && (
            <div className="bloco" style={{ marginTop: 8 }}>
              <b>Cronograma</b>
              <ul style={{ marginTop: 2 }}>
                {d.plano.cronograma.map((m) => (
                  <li key={m.mes}><b>{m.mes}:</b> {m.intervencoes}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {(d.liberacao || d.parecer) && (
        <div className="bloco">
          <h2>Parecer da equipe{d.liberacao ? " (grupo)" : ""}</h2>
          {d.liberacao && <p style={{ margin: "0 0 6px" }}><span className="selo" style={{ marginLeft: 0 }}>{d.liberacao}</span></p>}
          {d.parecer && <div className="caixa">{d.parecer}</div>}
        </div>
      )}

      <div className="rodape">Gerado em {d.geradoEm} · Comercial › Oportunidades</div>
    </div>
  );
}
