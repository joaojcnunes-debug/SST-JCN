// Módulo Comercial (2026-10-05): transforma o que a JCN já levantou no cliente
// em OPORTUNIDADES de venda — serviços indicados e que a empresa ainda não
// contratou. Puro (sem tela, sem banco) para testar. Dados da RPC
// `comercial_dados` (v267/v268).
//
// Da AEP ENTREGUE mais recente (regra da Sinalização):
//   • AET (vendida à parte): algum setor com "Necessita AET".
//   • DRPS / Questionário: 3+ alertas organizacionais (`recomendaQuestionario`).
// Da última INSPEÇÃO CONCLUÍDA (v268, escolha do usuário em 2026-10-05):
//   • Apreciação NR-12: máquina com "Necessita adequação NR-12" ou grau Alto/Crítico.
//   • Medição quantitativa: risco físico com "Necessita medição".
//   • Análise de Químicos: risco químico registrado.
//   • AEP: risco ergonômico registrado.
//   • DRPS / Questionário: risco psicossocial registrado.
//   • Treinamentos NR: treinamentos indicados na aba Treinamentos.
//
// Situação, pelo que a empresa já tem no sistema:
//   aberta    → indicada e nenhum documento do serviço existe (vender);
//   revisao   → o documento existente foi concluído ANTES da AEP/inspeção que
//               indicou o serviço (v269): vender a revisão. Vale para AET,
//               DRPS/Questionário, AEP, Apreciação NR-12 e Análise de Químicos;
//   andamento → já existe um em rascunho/andamento (provavelmente vendido).
//               Rascunho cuja ÚLTIMA EDIÇÃO é anterior à indicação não conta
//               (rascunho esquecido): a oportunidade fica aberta, com aviso;
//   realizada → já existe um concluído/enviado depois da indicação.
// Medição quantitativa não tem módulo no sistema: fica sempre "aberta".
// Treinamentos: realizada quando TODA NR indicada já tem certificado emitido
// para a empresa; andamento quando só parte tem.

import { montarSinalizacao, type AepEntregue, type EmpresaSinalizada } from "@/lib/aep/sinalizacao";
import type { MetodoTexto, PlanoDoVendedor } from "@/lib/comercial/plano";

export type SituacaoOportunidade = "aberta" | "revisao" | "andamento" | "realizada" | "vendida";

/** Situações que o comercial ainda pode vender. */
export const A_VENDER: SituacaoOportunidade[] = ["aberta", "revisao"];
export type Produto =
  | "AET"
  | "DRPS/Questionário"
  | "Apreciação NR-12"
  | "Medição quantitativa"
  | "Análise de Químicos"
  | "Treinamentos NR"
  | "Intervenção psicossocial";
export type Origem = "AEP" | "Inspeção" | "Conciliação";

/** Ordem de exibição dos produtos. A AEP não é produto do Comercial (2026-10-05):
 * ela só INDICA serviços (AET, DRPS/Questionário). */
export const PRODUTOS: Produto[] = [
  "AET",
  "DRPS/Questionário",
  "Apreciação NR-12",
  "Medição quantitativa",
  "Análise de Químicos",
  "Treinamentos NR",
  "Intervenção psicossocial",
];

export const NOME_PRODUTO: Record<Produto, string> = {
  AET: "AET – Análise Ergonômica do Trabalho",
  "DRPS/Questionário": "DRPS / Questionário Psicossocial",
  "Apreciação NR-12": "Apreciação de Máquinas (NR-12)",
  "Medição quantitativa": "Avaliação quantitativa (medição)",
  "Análise de Químicos": "Análise de Químicos",
  "Treinamentos NR": "Treinamentos NR",
  "Intervenção psicossocial": "Intervenções psicossociais",
};

export interface DocEmpresa {
  id_empresa: string;
  tipo: "AET" | "DRPS" | "QPS" | "AEP" | "APRECIACAO" | "QUIMICOS";
  status: string | null;
  /** Data do documento (v269): envio/conclusão/elaboração. */
  data?: string | null;
}

export interface CertificadoEmpresa {
  id_empresa: string;
  nr: string | null;
}

export interface InspecaoComercial {
  id_inspecao: string;
  id_empresa: string;
  concluida_em: string | null;
  responsavel: string | null;
  /** v270: quem liberou para o Comercial e quando. */
  liberado_comercial_em?: string | null;
  liberado_comercial_por?: string | null;
  empresas?: unknown;
  /** v331: `setores` da máquina, pela ligação da v160 (pode vir vazio). */
  maquinas: { nome: string | null; grau_risco: string | null; adequacao: boolean | null; setores?: string[] }[];
  medicoes: { agente: string | null; qual: string | null; setor: string | null }[];
  quimicos: string[];
  /** v330: setores dos riscos químicos e dos psicossociais da inspeção. */
  quimicos_setores?: string[];
  psicossociais_setores?: string[];
  ergonomicos: number;
  psicossociais: number;
  treinamentos: { nr: string | null; titulo: string | null }[];
}

export interface SetorAet {
  nome: string;
  expostos: number;
  cargos: number;
}

/** Venda registrada pelo vendedor (v323; por intervenção desde a v329). */
export interface VendaFeita {
  por: string;
  porEmail: string;
  em: string;
  observacao: string | null;
}

/** Uma intervenção indicada na Conciliação, em campos separados para a tabela do vendedor (0.3.246). */
export interface LinhaIntervencaoOferta {
  /** comercial_atendimento_intervencoes.id_item: chave da venda por intervenção (0.3.247). */
  idItem: string;
  setor: string;
  risco: string;
  intervencao: string;
  modalidade: string | null;
  responsavel: string | null;
  prazoDias: number | null;
  /** 0.3.328: a intervenção do catálogo (chave do método e do plano). */
  idIntervencao?: string | null;
  /** 0.3.328: forma, duração, avaliação e certificado (catálogo da modalidade + ajuste da equipe). */
  metodo?: MetodoTexto | null;
  /** 0.3.247: esta intervenção foi vendida sozinha. */
  venda?: VendaFeita;
  /** 0.3.343 (cartão do grupo): as empresas do grupo em que a intervenção está e as que já têm a venda registrada. */
  empresas?: string[];
  vendidaEm?: string[];
}

export interface Oportunidade {
  produto: Produto;
  situacao: SituacaoOportunidade;
  /** De onde veio a indicação (pode ser das duas). */
  origens: Origem[];
  /** Itens que justificam: setores, máquinas, agentes, treinamentos… */
  detalhes: string[];
  /** Para AET: setores indicados (com expostos). */
  setores: SetorAet[];
  /**
   * 0.3.248: os setores a que o serviço se refere, para a coluna Setor do vendedor. Treinamentos NR
   * valem para a empresa toda (SETOR_EMPRESA_TODA); item sem setor no cadastro vira SETOR_NAO_INFORMADO.
   */
  setoresIndicados?: string[];
  /** Intervenções psicossociais: uma linha por intervenção indicada na Conciliação (0.3.246). */
  intervencoes?: LinhaIntervencaoOferta[];
  /** 0.3.328: o Plano de intervenções que a equipe montou (planejamento e cronograma). */
  plano?: PlanoDoVendedor | null;
  /** v323: o vendedor marcou como vendido. Ainda sem documento, a situação vira "vendida". */
  venda?: VendaFeita;
  /** 0.3.343 (cartão do grupo): as empresas em que o serviço está e as que já têm a venda do serviço registrada. */
  empresas?: string[];
  vendidaEm?: string[];
}

export const SETOR_EMPRESA_TODA = "Empresa toda";
export const SETOR_NAO_INFORMADO = "Setor não informado";

/** Junta setores sem repetir, mantendo a ordem; "Empresa toda" e "Setor não informado" vão para o fim. */
export function juntarSetores(...listas: (readonly (string | null | undefined)[])[]): string[] {
  const vistos = new Set<string>();
  const nomes: string[] = [];
  for (const l of listas)
    for (const x of l) {
      const n = x?.trim();
      if (n && !vistos.has(n)) {
        vistos.add(n);
        nomes.push(n);
      }
    }
  const fim = [SETOR_EMPRESA_TODA, SETOR_NAO_INFORMADO];
  return [...nomes.filter((n) => !fim.includes(n)), ...fim.filter((n) => vistos.has(n))];
}

/** Setores de uma lista de itens; o item sem setor conta como "Setor não informado". */
const setoresDosItens = (itens: readonly { setor?: string | null }[]) =>
  juntarSetores(itens.map((x) => x.setor?.trim() || SETOR_NAO_INFORMADO));

export interface InfoInspecao {
  idInspecao: string;
  concluidaEm: string | null;
  responsavel: string | null;
  liberadoEm: string | null;
  liberadoPor: string | null;
}

export interface EmpresaComercial {
  empresa: EmpresaSinalizada;
  telefone: string | null;
  email: string | null;
  oportunidades: Oportunidade[];
  /** Trabalhadores expostos nos setores indicados para AET (base do orçamento). */
  expostosAet: number;
  /** A empresa tem AEP entregue (a base das oportunidades de AEP). */
  temAep: boolean;
  /** Última inspeção concluída usada. */
  inspecao: InfoInspecao | null;
  /** v270: liberação da AEP para o Comercial. */
  aepLiberadaEm: string | null;
  aepLiberadaPor: string | null;
  /** Parecer do atendimento concluído em Consolidação › Liberar para o Comercial (v321). */
  parecerEquipe?: string | null;
  /** v0.3.290 (banco v356): o que veio da Conciliação foi liberado pelo grupo de empresas, com este nome. */
  liberadaPeloGrupo?: string | null;
  /** 0.3.343: cartão do GRUPO (o que a Conciliação por grupo liberou, vendido ao grupo); `empresa.idEmpresa` = "grupo:<id>". */
  grupo?: { idGrupo: string; empresas: { idEmpresa: string; nome: string; cnpj: string | null }[] };
}

const FASE: Record<string, "realizada" | "andamento"> = {
  CONCLUIDO: "realizada",
  FINALIZADO: "realizada",
  ENVIADO_CLIENTE: "realizada",
  RASCUNHO: "andamento",
  EM_ANDAMENTO: "andamento",
};

/** Melhor situação entre os documentos: realizada > andamento > aberta. */
export function situacaoPorDocs(status: (string | null)[]): SituacaoOportunidade {
  const fases = status.map((s) => FASE[s ?? ""]).filter(Boolean);
  if (fases.includes("realizada")) return "realizada";
  if (fases.includes("andamento")) return "andamento";
  return "aberta";
}

/**
 * Como `situacaoPorDocs`, mas um documento concluído ANTES da indicação
 * (data da AEP entregue / inspeção concluída) vira "revisao": a indicação é
 * mais nova que o documento. Sem data em algum dos lados, fica "realizada".
 */
export function situacaoComRevisao(lista: DocEmpresa[], dataIndicacao: string | null | undefined): SituacaoOportunidade {
  // Rascunho/andamento parado desde antes da indicação não vale como "em
  // andamento" (2026-10-05): sai da conta. Sem data, continua valendo.
  const valida = dataIndicacao ? lista.filter((d) => !rascunhoAntigo(d, dataIndicacao)) : lista;
  const sit = situacaoPorDocs(valida.map((d) => d.status));
  if (sit !== "realizada" || !dataIndicacao) return sit;
  const ultimaConcluida = lista
    .filter((d) => FASE[d.status ?? ""] === "realizada")
    .map((d) => d.data)
    .filter((x): x is string => !!x)
    .sort()
    .pop();
  if (ultimaConcluida && ultimaConcluida.slice(0, 10) < dataIndicacao.slice(0, 10)) return "revisao";
  return sit;
}

/** Rascunho/andamento cuja última edição é anterior à indicação. */
export function rascunhoAntigo(d: DocEmpresa, dataIndicacao: string | null | undefined): boolean {
  return (
    FASE[d.status ?? ""] === "andamento" && !!d.data && !!dataIndicacao && d.data.slice(0, 10) < dataIndicacao.slice(0, 10)
  );
}

/** Nome do documento na frase da revisão. */
const NOME_DOC: Record<DocEmpresa["tipo"], string> = {
  AET: "AET",
  DRPS: "DRPS",
  QPS: "Questionário",
  AEP: "AEP",
  APRECIACAO: "Apreciação de Máquinas",
  QUIMICOS: "Análise de Químicos",
};

/** "2026-06-30..." → "30/06/2026". */
function dataBr(x: string | null | undefined): string {
  return x ? x.slice(0, 10).split("-").reverse().join("/") : "";
}

/** "NR-06", "NR 6" e "6" viram "6" — para casar treinamento com certificado. */
export function numeroNr(nr: string | null | undefined): string {
  const m = (nr ?? "").match(/\d+/);
  return m ? String(Number(m[0])) : (nr ?? "").trim().toLowerCase();
}

export type Cad = {
  nome_empresa?: string;
  cnpj?: string | null;
  id_unidade?: string | null;
  municipio?: string | null;
  uf?: string | null;
  telefone?: string | null;
  email?: string | null;
};

export function empresaBase(id: string, cad: Cad): EmpresaSinalizada {
  return {
    idEmpresa: id,
    nome: cad.nome_empresa ?? "Empresa sem cadastro",
    cnpj: cad.cnpj ?? null,
    avaliacoes: [],
    totalSetores: 0,
    totalAlertas: 0,
    totalAltos: 0,
    pior: null,
    ultimaData: null,
    precisaAet: false,
    precisaQuestionario: false,
    realizadaPor: null,
    enviadoPor: null,
    temInspecao: false,
    idUnidade: cad.id_unidade ?? null,
    municipio: cad.municipio ?? null,
    uf: cad.uf ?? null,
  };
}

export function montarComercial(
  aeps: (AepEntregue & { empresas?: unknown })[],
  docs: DocEmpresa[],
  inspecoes: InspecaoComercial[] = [],
  certificados: CertificadoEmpresa[] = [],
): EmpresaComercial[] {
  // ── Base das AEPs: Sinalização (empresas com fator organizacional) + as que
  // só têm AET indicada pela ergonomia física/cognitiva.
  const sinal = new Map(montarSinalizacao(aeps).map((e) => [e.idEmpresa, e]));
  const ultimaAep = new Map<string, AepEntregue & { empresas?: unknown }>();
  for (const a of aeps) {
    const atual = ultimaAep.get(a.id_empresa);
    const data = (x: AepEntregue) => x.entregue_em ?? x.data_elaboracao ?? "";
    if (!atual || data(a) > data(atual)) ultimaAep.set(a.id_empresa, a);
  }
  const inspPorEmpresa = new Map(inspecoes.map((i) => [i.id_empresa, i]));
  const ids = new Set([...ultimaAep.keys(), ...inspPorEmpresa.keys()]);

  const resultado: EmpresaComercial[] = [];
  for (const id of ids) {
    const aep = ultimaAep.get(id);
    const insp = inspPorEmpresa.get(id);
    const cad = ((aep?.empresas ?? insp?.empresas) ?? {}) as Cad;

    let empresa = sinal.get(id);
    if (!empresa) {
      empresa = empresaBase(id, cad);
      if (aep) {
        empresa.precisaAet = (aep.setores ?? []).some((s) => s.necessita_aet);
        empresa.ultimaData = aep.entregue_em ?? aep.data_elaboracao ?? null;
        empresa.realizadaPor = aep.responsavel_elaboracao || null;
        empresa.enviadoPor = aep.enviado_por?.trim() || null;
        empresa.temInspecao = !!(aep as { id_inspecao?: string | null }).id_inspecao;
      }
    }

    const docsDa = docs.filter((d) => d.id_empresa === id);
    /**
     * Situação de um serviço diante da indicação mais nova (2026-10-05): com
     * documento concluído ANTES dela, "revisao" + a frase com as duas datas.
     */
    const avaliar = (
      tipos: DocEmpresa["tipo"][],
      datasIndicacao: (string | null | undefined)[],
    ): { situacao: SituacaoOportunidade; nota: string[] } => {
      const lista = docsDa.filter((d) => tipos.includes(d.tipo));
      const dataInd = datasIndicacao.filter((x): x is string => !!x).sort().pop();
      const situacao = situacaoComRevisao(lista, dataInd);
      // Rascunhos esquecidos: não contam, mas o vendedor fica sabendo.
      const antigos = lista.filter((d) => rascunhoAntigo(d, dataInd));
      const notaAntigos =
        antigos.length > 0 && situacao === "aberta"
          ? [
              `${antigos.length === 1 ? "Há 1 rascunho" : `Há ${antigos.length} rascunhos`} de ${NOME_DOC[antigos[0].tipo]} parado${antigos.length === 1 ? "" : "s"} desde ${dataBr(
                antigos.map((d) => d.data ?? "").sort().pop(),
              )}, antes da indicação de ${dataBr(dataInd)} — não conta como em andamento`,
            ]
          : [];
      if (situacao !== "revisao") return { situacao, nota: notaAntigos };
      const ult = lista
        .filter((d) => FASE[d.status ?? ""] === "realizada")
        .sort((a, b) => (a.data ?? "").localeCompare(b.data ?? ""))
        .pop();
      return ult
        ? { situacao, nota: [`${NOME_DOC[ult.tipo]} concluído em ${dataBr(ult.data)}, antes da indicação de ${dataBr(dataInd)}`] }
        : { situacao, nota: [] };
    };
    const ops = new Map<Produto, Oportunidade>();
    const add = (
      produto: Produto,
      situacao: SituacaoOportunidade,
      origem: Origem,
      detalhes: string[],
      setoresIndicados: string[],
      setores: SetorAet[] = [],
    ) => {
      const ja = ops.get(produto);
      if (ja) {
        if (!ja.origens.includes(origem)) ja.origens.push(origem);
        ja.detalhes.push(...detalhes.filter((d) => !ja.detalhes.includes(d)));
        ja.setoresIndicados = juntarSetores(ja.setoresIndicados ?? [], setoresIndicados);
        return;
      }
      ops.set(produto, { produto, situacao, origens: [origem], detalhes: [...detalhes], setores, setoresIndicados: juntarSetores(setoresIndicados) });
    };

    // ── Da AEP entregue
    const setoresAet: SetorAet[] = (aep?.setores ?? [])
      .filter((s) => s.necessita_aet)
      .map((s) => ({
        nome: s.nome_setor || "Setor sem nome",
        expostos: Number(s.qtd_expostos) || 0,
        cargos: (s.cargos ?? []).filter((c) => c.cargo).length,
      }));
    const dataAep = aep ? (aep.entregue_em ?? aep.data_elaboracao) : null;
    const dataInsp = insp?.concluida_em ?? null;
    if (aep && empresa.precisaAet) {
      const r = avaliar(["AET"], [dataAep]);
      add("AET", r.situacao, "AEP", [...setoresAet.map((s) => s.nome), ...r.nota], setoresAet.map((s) => s.nome), setoresAet);
    }
    // DRPS/Questionário: a indicação mais nova (AEP ou inspeção) decide.
    const quest = avaliar(
      ["DRPS", "QPS"],
      [aep && empresa.precisaQuestionario ? dataAep : null, insp && insp.psicossociais > 0 ? dataInsp : null],
    );
    if (aep && empresa.precisaQuestionario) {
      add("DRPS/Questionário", quest.situacao, "AEP", [
        `${empresa.totalAlertas} fator(es) organizacional(is) na AEP`,
        ...quest.nota,
      ], (empresa.avaliacoes[0]?.setores ?? []).map((s) => s.nome));
    }

    // ── Da inspeção concluída
    if (insp) {
      if (insp.maquinas.length > 0) {
        const r = avaliar(["APRECIACAO"], [dataInsp]);
        add("Apreciação NR-12", r.situacao, "Inspeção", [
          ...insp.maquinas.map(
            (m) =>
              `${m.nome || "Máquina"}${m.grau_risco ? ` (grau ${m.grau_risco.toLowerCase()})` : ""}${m.adequacao ? " · necessita adequação" : ""}`,
          ),
          ...r.nota,
        ], setoresDosItens(insp.maquinas.flatMap((m): { setor: string | null }[] => (m.setores?.length ? m.setores.map((setor) => ({ setor })) : [{ setor: null }]))));
      }
      if (insp.medicoes.length > 0) {
        add(
          "Medição quantitativa",
          "aberta",
          "Inspeção",
          insp.medicoes.map((m) => [m.qual || m.agente || "Agente físico", m.setor].filter(Boolean).join(" · ")),
          setoresDosItens(insp.medicoes),
        );
      }
      if (insp.quimicos.length > 0) {
        const r = avaliar(["QUIMICOS"], [dataInsp]);
        add("Análise de Químicos", r.situacao, "Inspeção", [...insp.quimicos, ...r.nota], insp.quimicos_setores ?? []);
      }
      if (insp.psicossociais > 0) {
        add("DRPS/Questionário", quest.situacao, "Inspeção", [
          `${insp.psicossociais} risco(s) psicossocial(is) na inspeção`,
          ...quest.nota,
        ], insp.psicossociais_setores ?? []);
      }
      if (insp.treinamentos.length > 0) {
        const certs = new Set(certificados.filter((c) => c.id_empresa === id).map((c) => numeroNr(c.nr)));
        const comCert = insp.treinamentos.filter((t) => certs.has(numeroNr(t.nr)));
        const situacao: SituacaoOportunidade =
          comCert.length === insp.treinamentos.length ? "realizada" : comCert.length > 0 ? "andamento" : "aberta";
        add(
          "Treinamentos NR",
          situacao,
          "Inspeção",
          insp.treinamentos.map(
            (t) => `${[t.nr, t.titulo].filter(Boolean).join(" – ")}${certs.has(numeroNr(t.nr)) ? " · certificado emitido" : ""}`,
          ),
          // O treinamento é cadastrado na inspeção para a empresa, sem setor.
          [SETOR_EMPRESA_TODA],
        );
      }
    }

    const oportunidades = PRODUTOS.map((p) => ops.get(p)).filter((o): o is Oportunidade => !!o);
    if (oportunidades.length === 0) continue;
    resultado.push({
      empresa,
      telefone: cad.telefone?.trim() || null,
      email: cad.email?.trim() || null,
      oportunidades,
      expostosAet: setoresAet.reduce((n, s) => n + s.expostos, 0),
      temAep: !!aep,
      inspecao: insp
        ? {
            idInspecao: insp.id_inspecao,
            concluidaEm: insp.concluida_em,
            responsavel: insp.responsavel,
            liberadoEm: insp.liberado_comercial_em ?? null,
            liberadoPor: insp.liberado_comercial_por ?? null,
          }
        : null,
      aepLiberadaEm: (aep as { liberado_comercial_em?: string | null } | undefined)?.liberado_comercial_em ?? null,
      aepLiberadaPor: (aep as { liberado_comercial_por?: string | null } | undefined)?.liberado_comercial_por ?? null,
    });
  }

  const abertas = (c: EmpresaComercial) => c.oportunidades.filter((o) => A_VENDER.includes(o.situacao)).length;
  return resultado.sort((a, b) => abertas(b) - abertas(a) || a.empresa.nome.localeCompare(b.empresa.nome, "pt-BR"));
}

/** Uma linha por oportunidade, para exportar (CSV/Excel). */
export function linhasCsv(lista: EmpresaComercial[], nomeUnidade: (id: string | null) => string): string[][] {
  const cab = [
    "Empresa", "CNPJ", "Unidade", "Município/UF", "Telefone", "E-mail", "Produto", "Situação", "Origem",
    "Detalhes", "Trabalhadores expostos (AET)", "Nível AIHA", "AEP realizada por", "AEP enviada por", "AEP entregue em",
    "Inspeção", "Inspeção concluída em", "Parecer da equipe",
  ];
  const rot: Record<SituacaoOportunidade, string> = {
    aberta: "Aberta",
    revisao: "Revisão recomendada",
    andamento: "Em andamento",
    realizada: "Realizada",
    vendida: "Vendida",
  };
  const linhas = lista.flatMap((c) =>
    c.oportunidades.map((o) => [
      c.empresa.nome,
      c.empresa.cnpj ?? "",
      nomeUnidade(c.empresa.idUnidade),
      [c.empresa.municipio, c.empresa.uf].filter(Boolean).join("/"),
      c.telefone ?? "",
      c.email ?? "",
      NOME_PRODUTO[o.produto],
      rot[o.situacao],
      o.origens.join(" + "),
      o.detalhes.join(" | "),
      o.produto === "AET" ? String(c.expostosAet) : "",
      c.empresa.pior ?? "",
      c.temAep ? (c.empresa.realizadaPor ?? "") : "",
      c.temAep ? (c.empresa.enviadoPor ?? "") : "",
      c.temAep && c.empresa.ultimaData ? c.empresa.ultimaData.slice(0, 10) : "",
      c.inspecao?.idInspecao ?? "",
      c.inspecao?.concluidaEm ? c.inspecao.concluidaEm.slice(0, 10) : "",
      c.parecerEquipe ?? "",
    ]),
  );
  return [cab, ...linhas];
}
