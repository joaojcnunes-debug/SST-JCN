// 0.3.430 (v436): os dados de identificação da máquina da inspeção, com as marcas de origem da Relação de Máquinas
// (* manual do fabricante; ** etiqueta de outra máquina). Puro: usado na aba Máquinas, no relatório e nos testes.
import { MARCA_ORIGEM, NAO_IDENTIFICADO, ORIGEM_CAMPO_INSPECAO, origemValida, type CampoOrigemInspecao } from "@/lib/relacao-maquinas/registro";

export interface MaquinaIdentificavel {
  marca: string | null;
  modelo: string | null;
  numero_serie: string | null;
  tag: string | null;
  tipo: string | null;
  ano_fabricacao: number | null;
  potencia: string | null;
  tensao: string | null;
  cnpj_fabricante?: string | null;
  endereco_fabricante?: string | null;
  capacidade?: string | null;
  registro_crea?: string | null;
  peso?: string | null;
  ano_nao_identificado?: boolean | null;
  origem_dados?: unknown;
}

/**
 * 0.3.430 (v436): o valor do campo com a marca de origem ("23 kg*"), como na Relação de Máquinas. Vazio = "".
 * O ano "Não identificado" vem da caixa ano_nao_identificado.
 */
export function valorMarcado(m: MaquinaIdentificavel, k: CampoOrigemInspecao): string {
  const bruto = k === "ano_fabricacao" ? (m.ano_nao_identificado ? NAO_IDENTIFICADO : m.ano_fabricacao?.toString() ?? "") : ((m[k] as string | null | undefined) ?? "");
  const v = bruto.trim();
  if (!v) return "";
  const o = origemValida(m.origem_dados)[ORIGEM_CAMPO_INSPECAO[k]];
  return o && v !== NAO_IDENTIFICADO ? `${v}${MARCA_ORIGEM[o]}` : v;
}

/** Linha de identificação do cartão e do relatório: rótulo + valor marcado, na ordem da Relação. */
export function identificacao(m: MaquinaIdentificavel): { rotulo: string; valor: string }[] {
  const itens: { rotulo: string; valor: string }[] = [
    { rotulo: "Fabricante", valor: valorMarcado(m, "marca") },
    { rotulo: "CNPJ", valor: valorMarcado(m, "cnpj_fabricante") },
    { rotulo: "Modelo", valor: valorMarcado(m, "modelo") },
    { rotulo: "N/S", valor: valorMarcado(m, "numero_serie") },
    { rotulo: "TAG", valor: (m.tag ?? "").trim() },
    { rotulo: "Ano", valor: valorMarcado(m, "ano_fabricacao") },
    { rotulo: "Capacidade", valor: valorMarcado(m, "capacidade") },
    { rotulo: "Peso", valor: valorMarcado(m, "peso") },
    { rotulo: "CREA", valor: valorMarcado(m, "registro_crea") },
    { rotulo: "Potência", valor: (m.potencia ?? "").trim() },
    { rotulo: "Tensão", valor: (m.tensao ?? "").trim() },
    { rotulo: "Endereço do fabricante", valor: valorMarcado(m, "endereco_fabricante") },
  ];
  return itens.filter((i) => i.valor);
}

