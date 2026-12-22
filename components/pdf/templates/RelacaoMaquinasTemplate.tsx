import React from "react";
import FolhaAssinaturas, { type Signatario } from "@/components/pdf/FolhaAssinaturas";
import { CAMPOS_MAQUINA, emPaginas, valorComMarca, type Maquina } from "@/lib/relacao-maquinas/registro";
import { SecaoIdentificacaoEmpresa, SecaoSumario } from "@/components/pdf/SecoesComuns";
import type { Empresa } from "@/lib/supabase/types";
import type { TextoPadraoCapitulo } from "@/lib/textos-padrao/types";
import { substituirVariaveisTexto } from "@/lib/textos-padrao/variaveis";
import { TP_STYLE, numerarCapitulos, renderEditaveis, renderUnificado, temSecoesSistema } from "./shared";

// Template server-side da Relação de Máquinas e Equipamentos (renderToStaticMarkup + Puppeteer), 0.3.421.
// A4 paisagem, 4 máquinas por página em colunas (mesmo modelo da planilha usada em campo).
// Sem "use client"; estilos inline + um bloco <style>. Fotos chegam já como URL assinada.

export interface RelacaoMaquinasPdfProps {
  empresa: { nome: string; cnpj?: string | null };
  endereco?: string | null;
  dataLevantamento: string;
  revisao: string;
  status: "rascunho" | "finalizado";
  responsavel?: string | null;
  observacoes?: string | null;
  maquinas: Maquina[];
  /** URL (assinada) da foto de cada máquina, na mesma ordem de `maquinas`. */
  fotos: string[];
  notas: string[];
  logoUrl?: string | null;
  identificador: string;
  /** 0.3.426 (v433): Texto Padrão da Relação (capítulos editáveis + seções do sistema), na ordem do editor. */
  capitulos?: TextoPadraoCapitulo[];
  /** Valores das variáveis {{…}} dos capítulos. */
  valores?: Record<string, string>;
  /** Cadastro da empresa, para a seção "Identificação da Empresa". */
  empresaCadastro?: Partial<Empresa> | null;
  /** 0.3.427: folha de assinatura do responsável técnico (linha manual antes de assinar; selo depois). */
  signatarios?: Signatario[];
  folhaEmpresa?: { razaoSocial: string; cnpj: string } | null;
  dataHoraAssinatura?: string;
}

const VERDE = "#1F5C3B";
const ROTULO_BG = "#E8F1EC";
const fmtData = (iso: string) => (iso ? iso.slice(0, 10).split("-").reverse().join("/") : "—");

export default function RelacaoMaquinasTemplate(p: RelacaoMaquinasPdfProps) {
  const fotoDe = new Map(p.maquinas.map((m, i) => [m.id, p.fotos[i] ?? ""]));
  const paginas = emPaginas(p.maquinas, 4);
  if (paginas.length === 0) paginas.push([]);
  const capitulos = p.capitulos ?? [];
  const valores = p.valores ?? {};

  // 0.3.426: o que vira seção numerada (Sumário ↔ corpo). A tabela tem o seu próprio cabeçalho e não numera.
  const renderizaNumerado = (c: TextoPadraoCapitulo): boolean => {
    if (c.ativo === false) return false;
    if (!!c.bg_imagem_url || (c.titulo ?? "").trim().toLowerCase() === "capa") return false;
    if (c.tipo !== "fixo") return true;
    return c.slug_fixo === "identificacao_empresa" || c.slug_fixo === "relacao_assinatura";
  };
  const { numPorSlug, numPorId } = numerarCapitulos(capitulos, renderizaNumerado);
  const sumarioTitulos = [...capitulos]
    .filter((c) => c.ativo !== false)
    .sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0))
    .filter(renderizaNumerado)
    .map((c) => (c.tipo === "fixo" ? c.titulo : substituirVariaveisTexto(c.titulo, valores)))
    .filter((x) => x && x.trim());

  const tabela = (
    <div className="rm-tabela">
      {paginas.map((grupo, ip) => {
        const colunas = [...grupo, ...Array.from({ length: 4 - grupo.length }, () => null)];
        return (
          <div className="pag" key={ip}>
            <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12 }}>
              <div>
                <h1>RELAÇÃO DE MÁQUINAS E EQUIPAMENTOS</h1>
                <div className="sub">
                  {p.empresa.nome.toUpperCase()}
                  {p.empresa.cnpj ? ` - CNPJ ${p.empresa.cnpj}` : ""}
                </div>
                <div className="end">
                  {p.endereco ? `${p.endereco} - ` : ""}Levantamento: {fmtData(p.dataLevantamento)}
                </div>
              </div>
              <div style={{ textAlign: "right", fontSize: 9, color: "#4b5563" }}>
                {p.logoUrl ? <img src={p.logoUrl} alt="" style={{ maxHeight: 34, maxWidth: 140, display: "block", marginLeft: "auto" }} /> : null}
                <div style={{ marginTop: 3 }}>
                  {p.revisao}
                  {p.status === "rascunho" ? " · RASCUNHO" : ""} · {p.identificador}
                </div>
              </div>
            </div>

            <table>
              <tbody>
                <tr>
                  <th style={{ width: "17%" }}>TAG</th>
                  {colunas.map((m, i) => (
                    <th key={i}>{m?.tag ?? ""}</th>
                  ))}
                </tr>
                <tr>
                  <td className="rot">Máquina</td>
                  {colunas.map((m, i) => (
                    <td key={i} className="nome">
                      {m?.nome ?? ""}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="rot">Imagem</td>
                  {colunas.map((m, i) => {
                    const src = m ? fotoDe.get(m.id) : "";
                    return (
                      <td key={i} className="foto">
                        {src ? <img src={src} alt="" /> : null}
                      </td>
                    );
                  })}
                </tr>
                {CAMPOS_MAQUINA.map(({ chave, rotulo }) => (
                  <tr key={chave}>
                    <td className="rot">{rotulo}</td>
                    {colunas.map((m, i) => (
                      <td key={i}>{m ? valorComMarca(m, chave) : ""}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="rodape">{p.notas.join(" ")}</div>
            {ip === paginas.length - 1 && (p.observacoes || p.responsavel) ? (
              <div className="obs">
                {p.observacoes ? (
                  <div>
                    <b>Observações:</b> {p.observacoes}
                  </div>
                ) : null}
                {p.responsavel ? (
                  <div style={{ marginTop: 3 }}>
                    <b>Responsável técnico:</b> {p.responsavel}
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );

  // 0.3.427: folha de assinatura. Com a seção "relacao_assinatura" ativa, sai na posição dela; senão, no fim.
  const temFolha = (p.signatarios?.length ?? 0) > 0;
  const temAssinaturaFixo = capitulos.some((c) => c.tipo === "fixo" && c.slug_fixo === "relacao_assinatura" && c.ativo !== false);
  const folha = (quebraAntes: boolean, numero?: number) =>
    temFolha ? (
      <FolhaAssinaturas
        signatarios={p.signatarios ?? []}
        empresa={p.folhaEmpresa ?? null}
        dataHoraAssinatura={p.dataHoraAssinatura ?? ""}
        identificadorDocumento={p.identificador}
        quebraAntes={quebraAntes}
        numero={numero}
      />
    ) : null;

  const renderSecao = (slug: string): React.ReactNode => {
    switch (slug) {
      case "relacao_tabela":
        return tabela;
      case "identificacao_empresa":
        return <SecaoIdentificacaoEmpresa empresa={p.empresaCadastro ?? null} numero={numPorSlug["identificacao_empresa"]} enderecoDocumento={p.endereco} />;
      case "sumario":
        return <SecaoSumario titulos={sumarioTitulos} />;
      case "relacao_assinatura":
        return folha(false, numPorSlug["relacao_assinatura"]);
      default:
        return null;
    }
  };

  // Com as seções do sistema cadastradas, a ordem é a do editor; sem elas, os capítulos de "início" vêm antes da
  // tabela e os de "fim" depois (e, sem capítulo nenhum, o PDF sai igual ao de antes).
  const corpo = temSecoesSistema(capitulos) ? (
    renderUnificado(capitulos, valores, renderSecao, { numPorId })
  ) : (
    <>
      {renderEditaveis(capitulos, valores, "inicio")}
      {tabela}
      {renderEditaveis(capitulos, valores, "fim")}
    </>
  );

  return (
    <div className="rm">
      <style>{TP_STYLE}</style>
      <style>{`
        @page { size: A4 landscape; margin: 10mm 10mm 12mm 10mm; }
        .rm { font-family: Calibri, Arial, Helvetica, sans-serif; color: #111827; font-size: 10px; }
        .rm .pag { page-break-after: always; }
        .rm .pag:last-child { page-break-after: auto; }
        .rm h1 { font-size: 15px; margin: 0; font-weight: 800; }
        .rm .sub { font-size: 10px; font-weight: 700; margin-top: 3px; }
        .rm .end { font-size: 10px; margin-top: 2px; }
        .rm table { width: 100%; border-collapse: collapse; table-layout: fixed; margin-top: 10px; }
        .rm td, .rm th { border: 1px solid #9ca3af; padding: 2px 4px; vertical-align: top; font-size: 9.5px; line-height: 1.25; word-wrap: break-word; }
        .rm th { background: ${VERDE}; color: #fff; text-align: left; font-weight: 700; }
        .rm td.rot { background: ${ROTULO_BG}; font-weight: 700; width: 17%; }
        .rm td.nome { font-weight: 700; }
        .rm td.foto { height: 150px; padding: 2px; text-align: left; }
        .rm td.foto img { max-height: 146px; max-width: 100%; object-fit: contain; display: block; }
        .rm .rodape { margin-top: 9px; font-size: 9.5px; line-height: 1.4; }
        .rm .obs { margin-top: 6px; font-size: 9.5px; }
        /* 0.3.426: a tabela começa e termina em página própria quando há capítulos antes ou depois. */
        .rm .rm-tabela { break-before: page; break-after: page; }
        .rm .tp-cap { font-size: 11pt; }
      `}</style>

      {corpo}
      {!temAssinaturaFixo ? folha(true) : null}
    </div>
  );
}
