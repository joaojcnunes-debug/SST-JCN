/**
 * Comercial › Oportunidades (0.3.343, pedido do João): o que a Conciliação por grupo liberou é vendido ao GRUPO, então
 * aparece num cartão só, do grupo, e não espalhado pelas empresas.
 *
 * Até a 0.3.342, `aplicarGrupos` (lib/comercial/liberacao.ts) dava a cada empresa do grupo as intervenções dos setores
 * dela, e a tela mostrava um cartão por empresa. Os dados continuam assim (a venda é gravada por empresa,
 * comercial_venda_registrar); aqui só se junta para o vendedor:
 *  • a oportunidade que veio SÓ da Conciliação (origens = ["Conciliação"]: as intervenções psicossociais e a AET que a
 *    Conciliação mandou aprofundar) sai do cartão da empresa e vai para o cartão do grupo;
 *  • as intervenções iguais (mesmo id_item do grupo) viram uma linha, com as empresas em que estão;
 *  • a empresa continua com as oportunidades dela (inspeção, AEP) e, se não sobrar nenhuma, o cartão dela some.
 * Módulo puro, testado em grupo-vendedor.test.ts.
 */

import { A_VENDER, empresaBase, juntarSetores, type EmpresaComercial, type LinhaIntervencaoOferta, type Oportunidade, type SetorAet } from "@/lib/comercial/oportunidades";
import type { AtendimentoGrupo } from "@/lib/comercial/liberacao";

export const PREFIXO_GRUPO = "grupo:";
export const ehCartaoGrupo = (idEmpresa: string | null | undefined) => !!idEmpresa?.startsWith(PREFIXO_GRUPO);

/** A oportunidade veio só da Conciliação (então, no grupo liberado, é do grupo). */
const soDaConciliacao = (o: Oportunidade) => o.origens.length === 1 && o.origens[0] === "Conciliação";

/** Junta a mesma oportunidade de várias empresas do grupo num item só do cartão do grupo. */
function juntarOportunidade(partes: { idEmpresa: string; o: Oportunidade }[]): Oportunidade {
  const primeira = partes[0].o;
  const empresas = partes.map((p) => p.idEmpresa);
  const vendidaEm = partes.filter((p) => p.o.venda).map((p) => p.idEmpresa);
  let linhas: LinhaIntervencaoOferta[] | undefined;
  if (partes.some((p) => p.o.intervencoes?.length)) {
    const porItem = new Map<string, LinhaIntervencaoOferta>();
    for (const { idEmpresa, o } of partes)
      for (const l of o.intervencoes ?? []) {
        const ja = porItem.get(l.idItem);
        const vendida = l.venda || o.venda ? [idEmpresa] : [];
        if (!ja) porItem.set(l.idItem, { ...l, empresas: [idEmpresa], vendidaEm: vendida });
        else {
          ja.empresas = [...(ja.empresas ?? []), idEmpresa];
          ja.vendidaEm = [...(ja.vendidaEm ?? []), ...vendida];
          if (!ja.venda && l.venda) ja.venda = l.venda;
          if (!ja.metodo && l.metodo) ja.metodo = l.metodo;
        }
      }
    linhas = [...porItem.values()].sort((x, y) => x.setor.localeCompare(y.setor, "pt-BR") || x.risco.localeCompare(y.risco, "pt-BR"));
  }
  const venda = vendidaEm.length === empresas.length ? partes.find((p) => p.o.venda)?.o.venda : undefined;
  const detalhes = [...new Set(partes.flatMap((p) => p.o.detalhes))];
  const setores = new Map<string, SetorAet>();
  for (const { o } of partes)
    for (const s of o.setores) {
      const ja = setores.get(s.nome);
      setores.set(s.nome, { ...s, expostos: (ja?.expostos ?? 0) + (s.expostos || 0), cargos: (ja?.cargos ?? 0) + (s.cargos || 0) });
    }
  let situacao = primeira.situacao;
  const todasVendidas = linhas ? linhas.length > 0 && linhas.every((l) => (l.vendidaEm?.length ?? 0) >= (l.empresas?.length ?? 1)) : !!venda;
  if (A_VENDER.includes(situacao) && todasVendidas) situacao = "vendida";
  if (situacao === "vendida" && !todasVendidas) situacao = "aberta";
  return {
    ...primeira,
    situacao,
    detalhes,
    setores: [...setores.values()],
    setoresIndicados: juntarSetores(...partes.map((p) => p.o.setoresIndicados ?? [])),
    ...(linhas ? { intervencoes: linhas } : {}),
    plano: partes.find((p) => p.o.plano)?.o.plano ?? primeira.plano,
    venda,
    empresas,
    vendidaEm,
  };
}

/**
 * Os cartões do vendedor: o de cada grupo liberado (com o que a Conciliação do grupo indicou) e o de cada empresa (com
 * o resto). O cartão do grupo vem antes das empresas, na ordem do nome.
 */
export function cartoesDoVendedor(lista: readonly EmpresaComercial[], grupos: readonly AtendimentoGrupo[]): EmpresaComercial[] {
  const liberados = grupos.filter((g) => g.status === "CONCLUIDO" && g.fechada);
  if (liberados.length === 0) return [...lista];
  const grupoDe = new Map<string, AtendimentoGrupo>();
  for (const g of liberados) for (const e of g.empresas) if (!grupoDe.has(e.id_empresa)) grupoDe.set(e.id_empresa, g);

  const doGrupo = new Map<string, { idEmpresa: string; o: Oportunidade }[]>();
  const empresas: EmpresaComercial[] = [];
  for (const c of lista) {
    const g = grupoDe.get(c.empresa.idEmpresa);
    if (!g) {
      empresas.push(c);
      continue;
    }
    const vaoProGrupo = c.oportunidades.filter(soDaConciliacao);
    const ficam = c.oportunidades.filter((o) => !soDaConciliacao(o));
    for (const o of vaoProGrupo) {
      const chave = `${g.id_grupo}|${o.produto}`;
      doGrupo.set(chave, [...(doGrupo.get(chave) ?? []), { idEmpresa: c.empresa.idEmpresa, o }]);
    }
    // O parecer e o selo do grupo vão para o cartão do grupo; a empresa fica só com o que é dela.
    if (ficam.length > 0) empresas.push({ ...c, oportunidades: ficam, parecerEquipe: undefined, liberadaPeloGrupo: undefined });
  }

  const cartoesGrupo: EmpresaComercial[] = [];
  for (const g of [...liberados].sort((a, b) => a.nome_grupo.localeCompare(b.nome_grupo, "pt-BR"))) {
    const oportunidades = [...doGrupo.entries()]
      .filter(([chave]) => chave.startsWith(`${g.id_grupo}|`))
      .map(([, partes]) => juntarOportunidade(partes));
    if (oportunidades.length === 0) continue;
    const membros = lista.filter((c) => grupoDe.get(c.empresa.idEmpresa) === g).map((c) => c.empresa);
    const base = membros[0];
    cartoesGrupo.push({
      empresa: { ...empresaBase(`${PREFIXO_GRUPO}${g.id_grupo}`, { nome_empresa: g.nome_grupo }), idUnidade: base?.idUnidade ?? null },
      telefone: null,
      email: null,
      oportunidades,
      expostosAet: 0,
      temAep: false,
      inspecao: null,
      aepLiberadaEm: null,
      aepLiberadaPor: null,
      parecerEquipe: g.parecer,
      liberadaPeloGrupo: g.nome_grupo,
      grupo: {
        idGrupo: g.id_grupo,
        empresas: g.empresas
          .map((e) => ({ idEmpresa: e.id_empresa, nome: e.nome_empresa || e.id_empresa, cnpj: e.cnpj ?? null }))
          .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")),
      },
    });
  }
  return [...cartoesGrupo, ...empresas];
}

/** As empresas em que falta registrar a venda (para o cartão do grupo registrar em todas). */
export const empresasSemVenda = (x: { empresas?: string[]; vendidaEm?: string[] }) => (x.empresas ?? []).filter((id) => !(x.vendidaEm ?? []).includes(id));
