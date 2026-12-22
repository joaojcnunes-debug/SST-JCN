"use client";

// Comercial › Orçamentos (0.3.339, banco v375): criar e editar um orçamento — cliente (da empresa ou digitado), marca,
// modelo, itens (do catálogo ou das oportunidades da empresa) e o Plano Essencial com as regras das bases de
// conhecimento. Rascunho grava e gera o PDF; enviado/decidido fica só leitura (alterar = versão nova).
// Fase 2 (0.3.340, banco v376): grupo de empresas, valor por vida, inclusão do Designado CIPA e tabela de exames
// (documento próprio ou anexo dos outros modelos) — as seções estão em SecoesFase2.tsx.
// 0.3.342 (banco v377): o campo Modelo também lista os modelos prontos do Catálogo de modelos (aplicar preenche tudo,
// menos o cliente), e "Salvar como modelo" grava o orçamento da tela como modelo pronto.
// 0.3.371 (precificação, Fase 3 — docs/precificacao/FASE3.md): do cartão das Oportunidades, as intervenções entram por TEMA (um
// item por intervenção, com o preço do encontro psicossocial); do cartão do grupo, já com as empresas e os dados do cliente; o quadro
// dos meses mostra os meses do plano sem tema e os temas indicados que ficaram de fora.
// 0.3.373 (Fase 5, banco v393): o quadro Assistente IA (AssistenteIa.tsx) abaixo das Observações, no orçamento já salvo.
// 0.3.411 (banco v420): os planos vêm do cadastro (Comercial › Planos). O campo Modelo lista os planos (contrato mensal); no
// Grupo e no Valor por vida, o plano se escolhe no quadro dos serviços. O orçamento guarda a cópia do plano (dados.essencial.plano).

import { Fragment, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AlertTriangle, CalendarDays, FileDown, LayoutTemplate, Loader2, Plus, Save, Sparkles, Trash2, X } from "lucide-react";
import toast from "react-hot-toast";
import EmpresaSelect from "@/components/empresas/EmpresaSelect";
import { useEmpresas } from "@/lib/hooks/useEmpresas";
import { useComercial } from "@/lib/hooks/useComercial";
import { useCatalogoPrecos, useModelosProntos, useSalvarModeloPronto, useSalvarOrcamento } from "@/lib/hooks/useOrcamentos";
import { usePermissoesComercial } from "@/lib/hooks/usePrecificacao";
import { usePlanos } from "@/lib/hooks/usePlanos";
import { LISTA_MARCAS, MARCAS, type MarcaOrcamento } from "@/lib/orcamentos/marcas";
import {
  A_VENDER,
  NOME_PRODUTO,
} from "@/lib/comercial/oportunidades";
import {
  PAGAMENTO_PADRAO,
  PAGAMENTO_TEMAS,
  ROTULO_MODELO,
  itemDoTema,
  mesesDoOrcamento,
  soTemas,
  temasDeFora,
  totalItens,
  type OrganizarItens,
  TITULO_CIPA,
  aplicarPlano,
  exclusoesDoPlano,
  nomeDoPlano,
  planoParaOrcamento,
  planoTemCipa,
  servicosBaseDoPlano,
  type PlanoCadastrado,
  abreFaixa,
  aceitaAnexoExames,
  marcarExamesInclusos,
  CAMPOS_CONDICAO,
  condicoesComTexto,
  ehItemDeIntervencao,
  reorganizarIntervencoes,
  cipaVazia,
  dadosDoModelo,
  modeloComNome,
  ehMensal,
  essencialVazio,
  examesVazios,
  grupoVazio,
  usaServicosEssencial,
  vidaVazia,
  direcionadoresSugeridos,
  funcionariosDoGrupo,
  semaforosDaTela,
  temPrecoSugerido,
  fmtBRL,
  modeloSugerido,
  novoIdItem,
  pendencias,
  subtotalItem,
  sugerirItens,
  totalOrcamento,
  type DadosEssencial,
  type DadosOrcamento,
  type ForaDoEscopo,
  type ItemOrcamento,
  type ModeloOrcamento,
  type OpcaoCipa,
  type ModeloPronto,
  type Orcamento,
  type OportunidadeSugestao,
  detalheProduto,
} from "@/lib/orcamentos/modelo";
import { hojeSP } from "@/lib/inspecoes/prioridade";
import { cn, formatCNPJ } from "@/lib/utils";
import { inp, rot } from "./estilos";
import { empresasSemVenda } from "@/lib/comercial/grupo-vendedor";
import { CipaEditor, GrupoEditor, TabelaExamesEditor, VidaEditor } from "./SecoesFase2";
import { DadosDoCliente, PrecoDoItemLinha, QuadroForaDoEscopo, QuadroPrecoSugerido } from "./PrecoSugerido";
import AssistenteIa from "./AssistenteIa";
import AmostrasDoItem from "./AmostrasDoItem";
import { useProdutosLista } from "@/lib/hooks/useProdutosRevenda";
import { juntarObservacoes } from "@/lib/comercial/ia/prompts";
import { usePode, usePrecificarOrcamento } from "@/lib/hooks/usePrecificacao";
import type { Direcionadores } from "@/lib/precificacao/calcular";
import type { EmpresaComercial } from "@/lib/comercial/oportunidades";

/** 0.3.370: os dados do cliente a partir do cartão das Oportunidades (setores e expostos; no grupo, uma unidade por empresa). */
// Os setores das intervenções psicossociais também contam (sem expostos: no grupo, o cartão não traz a AEP de cada empresa).
const dirDoCartao = (c: EmpresaComercial | undefined): Direcionadores =>
  direcionadoresSugeridos(
    (c?.oportunidades ?? []).flatMap((o) => [o.setores ?? [], (o.intervencoes ?? []).map((i) => ({ nome: i.setor, expostos: 0 }))]),
    c?.grupo ? c.grupo.empresas.length : 1,
  );


/** 0.3.371: no grupo, os dados do cliente somam as empresas (os cartões de cada uma, com a AEP/inspeção) e as unidades são as empresas. */
function dirDoGrupo(cartao: EmpresaComercial, comercial: readonly EmpresaComercial[]): Direcionadores {
  const base = dirDoCartao(cartao);
  const membros = (cartao.grupo?.empresas ?? []).map((m) => dirDoCartao(comercial.find((x) => x.empresa.idEmpresa === m.idEmpresa)));
  const trab = membros.reduce((n, d) => n + d.trabalhadores, 0);
  const setores = membros.reduce((n, d) => n + d.setores, 0);
  return { ...base, trabalhadores: Math.max(trab, base.trabalhadores), setores: Math.max(setores, base.setores) };
}

/** 0.3.371: as empresas do cartão do grupo, para o Grupo de empresas (funcionários e valores o vendedor completa). */
const empresasDoCartao = (c: EmpresaComercial) =>
  (c.grupo?.empresas ?? []).map((x) => ({ id: novoIdItem(), idEmpresa: x.idEmpresa, nome: x.nome, cnpj: x.cnpj ? formatCNPJ(x.cnpj) : null, funcionarios: null, valorIndividual: 0 }));

export default function OrcamentoEditor({ existente, empresaInicial, grupoInicial, modeloInicial, porInicial }: { existente?: Orcamento | null; empresaInicial?: string | null; grupoInicial?: string | null; modeloInicial?: string | null; porInicial?: OrganizarItens }) {
  const router = useRouter();
  // 0.3.425 (v432): sem a permissão "Editar" do Comercial, o orçamento só é visto (a RLS também recusa gravar).
  const { data: permComercial } = usePermissoesComercial();
  const semEditar = !!permComercial && !permComercial.editar;
  const somenteLeitura = (!!existente && existente.situacao !== "rascunho") || semEditar;
  const { data: empresas = [] } = useEmpresas();
  const { data: comercial = [], isLoading: carregandoComercial } = useComercial();
  const { data: catalogo = [], isLoading: carregandoCatalogo } = useCatalogoPrecos();
  const salvar = useSalvarOrcamento();
  const { data: modelosProntos = [] } = useModelosProntos();
  const { data: planos = [] } = usePlanos();
  const planoPadrao = planos.find((p) => p.padrao) ?? null;
  const salvarModelo = useSalvarModeloPronto();
  const [salvarComo, setSalvarComo] = useState<{ nome: string; descricao: string } | null>(null);

  const [idEmpresa, setIdEmpresa] = useState<string | null>(existente?.id_empresa ?? empresaInicial ?? null);
  const empresa = empresas.find((e) => e.id_empresa === idEmpresa) ?? null;
  const [cliente, setCliente] = useState(existente?.cliente_nome ?? "");
  const [cnpj, setCnpj] = useState(existente?.cliente_cnpj ?? "");
  const [marca, setMarca] = useState<MarcaOrcamento>(existente?.marca ?? "chabra");
  const [cidade, setCidade] = useState(existente?.cidade ?? MARCAS[existente?.marca ?? "chabra"].cidadePadrao);
  const [data, setData] = useState(existente?.dados.data ?? hojeSP());
  const [funcionarios, setFuncionarios] = useState<number | null>(existente?.dados.funcionarios ?? null);
  const [essencial, setEssencial] = useState<DadosEssencial>(existente?.dados.essencial ?? essencialVazio());
  const [itens, setItens] = useState<ItemOrcamento[]>(existente?.dados.itens ?? []);
  const [pagamento, setPagamento] = useState<string>(existente?.dados.pagamento ?? "");
  const [observacoes, setObservacoes] = useState(existente?.dados.observacoes ?? "");
  // 0.3.410 (v419): hora técnica e visita extra fora do escopo (no fim do PDF).
  const [fora, setFora] = useState<ForaDoEscopo | null>(existente?.dados.foraDoEscopo ?? null);
  const [grupo, setGrupo] = useState(existente?.dados.grupo ?? grupoVazio());
  const [vida, setVida] = useState(existente?.dados.vida ?? vidaVazia());
  const [cipa, setCipa] = useState(existente?.dados.cipa ?? cipaVazia());
  const [tabelaExames, setTabelaExames] = useState(existente?.dados.tabelaExames ?? examesVazios());
  const [anexarExames, setAnexarExames] = useState(!!existente?.dados.anexarExames);
  // 0.3.370 (precificação, Fase 2): os dados do cliente para o preço. Orçamento antigo abre sem (e sem semáforo) até alguém ligar.
  const [dir, setDir] = useState<Direcionadores | null>(existente ? existente.dados.direcionadores ?? null : dirDoCartao(undefined));
  const { data: gestorPrecos = false } = usePode("ver_custos"); // 0.3.420: custo e margem para quem tem “Ver custo e margem”

  // As oportunidades a vender da empresa (o que o Comercial já indicou). 0.3.343: vindo do cartão do grupo (?grupo=…), as do grupo.
  // 0.3.371: o orçamento guarda o grupo (dados.idGrupoComercial), para o quadro dos meses e a venda ao aprovar.
  const idGrupoComercial = existente ? existente.dados.idGrupoComercial ?? null : grupoInicial ?? null;
  const cartaoGrupo = idGrupoComercial ? comercial.find((x) => x.grupo?.idGrupo === idGrupoComercial) : undefined;
  const oportunidades = useMemo<OportunidadeSugestao[]>(() => {
    const c = cartaoGrupo ?? comercial.find((x) => x.empresa.idEmpresa === idEmpresa);
    return (c?.oportunidades ?? [])
      .filter((o) => A_VENDER.includes(o.situacao))
      .map((o) => ({
        produto: o.produto,
        nomeProduto: NOME_PRODUTO[o.produto],
        detalhes: o.detalhes,
        setores: o.setores,
        intervencoes: o.intervencoes?.filter((i) => (i.empresas ? empresasSemVenda(i).length > 0 : !i.venda)).map((i) => ({ idItem: i.idItem, setor: i.setor, risco: i.risco, intervencao: i.intervencao, modalidade: i.modalidade, idIntervencao: i.idIntervencao ?? null, metodo: i.metodo ?? null })),
        plano: o.plano ?? null,
      }));
  }, [comercial, idEmpresa, cartaoGrupo]);

  // 0.3.368: as intervenções psicossociais entram organizadas por setor ou por risco (escolha do cartão das Oportunidades).
  // 0.3.371: ou por tema (o padrão do cartão).
  // 0.3.406: num orçamento já gravado, a lista começa como os itens estão (tema, risco ou setor).
  const [por, setPor] = useState<OrganizarItens>(
    porInicial ??
      (existente?.dados.itens?.some((i) => i.tema) ? "tema" : existente?.dados.itens?.some((i) => i.grupo?.startsWith("Risco:")) ? "risco" : "setor"),
  );
  // 0.3.371: itens de tema recém-trazidos recebem o preço sugerido assim que a conta chega (o catálogo traz o do cliente de referência).
  const [preencher, setPreencher] = useState<string[]>([]);
  const [modelo, setModelo] = useState<ModeloOrcamento>(existente?.modelo ?? "essencial");
  // Na primeira vez que a empresa vem do cartão (Oportunidades), já sugere o modelo e os itens.
  const [sugeriu, setSugeriu] = useState(!!existente);
  if (!sugeriu && (empresaInicial || cartaoGrupo) && !carregandoComercial && !carregandoCatalogo && oportunidades.length > 0) {
    setSugeriu(true);
    if (cartaoGrupo && !cliente.trim()) setCliente(cartaoGrupo.empresa.nome);
    const porTema = por === "tema";
    const m = modeloSugerido(oportunidades, { porTema, grupo: !!cartaoGrupo });
    setModelo(m);
    const sugeridos = sugerirItens(oportunidades, catalogo, por);
    setItens(sugeridos);
    setPreencher(sugeridos.filter((i) => i.tema && i.idPreco).map((i) => i.id));
    setPagamento(porTema && sugeridos.some((i) => i.tema) ? PAGAMENTO_TEMAS : PAGAMENTO_PADRAO[m === "grupo" ? "avulso" : m]);
    // 0.3.371: do cartão do grupo, as empresas já entram (o vendedor completa funcionários e valores).
    if (m === "grupo" && cartaoGrupo?.grupo)
      setGrupo({ ...grupoVazio(), empresas: empresasDoCartao(cartaoGrupo) });
    const d = cartaoGrupo ? dirDoGrupo(cartaoGrupo, comercial) : dirDoCartao(comercial.find((x) => x.empresa.idEmpresa === idEmpresa));
    setDir(d);
    if (funcionarios == null && d.trabalhadores > 0) setFuncionarios(d.trabalhadores);
  }

  // Ao escolher a empresa, os dados do cliente vêm do cadastro (dá para editar). 0.3.370: e os setores/expostos das Oportunidades.
  const escolherEmpresa = (id: string | null) => {
    setIdEmpresa(id);
    const e = empresas.find((x) => x.id_empresa === id);
    if (e) {
      setCliente(e.razao_social || e.nome_empresa);
      setCnpj(e.cnpj ? formatCNPJ(e.cnpj) : "");
    }
    const c = comercial.find((x) => x.empresa.idEmpresa === id);
    if (c && dir && !somenteLeitura) {
      const d = dirDoCartao(c);
      setDir({ ...dir, trabalhadores: d.trabalhadores, setores: d.setores });
      if (d.trabalhadores > 0) setFuncionarios(d.trabalhadores);
    }
  };
  if (!existente && empresa && !cliente) {
    setCliente(empresa.razao_social || empresa.nome_empresa);
    setCnpj(empresa.cnpj ? formatCNPJ(empresa.cnpj) : "");
  }

  // Modelo pronto (Catálogo de modelos): preenche tipo, marca e conteúdo; o cliente e a data ficam.
  const aplicarModelo = (mp: ModeloPronto) => {
    const d = dadosDoModelo(mp, data);
    setModelo(mp.modelo);
    if (cidade === MARCAS[marca].cidadePadrao) setCidade(MARCAS[mp.marca].cidadePadrao);
    setMarca(mp.marca);
    // 0.3.411: modelo pronto de antes dos planos (sem a cópia do plano) ganha a do plano padrão, com os valores do modelo.
    const ess = d.essencial ?? essencialVazio();
    setEssencial(ess.plano || !planoPadrao ? ess : { ...ess, plano: planoParaOrcamento(planoPadrao) });
    setGrupo(d.grupo ?? grupoVazio());
    setVida(d.vida ?? vidaVazia());
    setCipa(d.cipa ?? cipaVazia());
    setTabelaExames(d.tabelaExames ?? examesVazios());
    setAnexarExames(!!d.anexarExames);
    setItens(d.itens ?? []);
    setPagamento(d.pagamento ?? "");
    setObservacoes(d.observacoes ?? "");
    setFora(d.foraDoEscopo ?? null);
    if (d.funcionarios != null) setFuncionarios(d.funcionarios);
    toast.success(`Modelo "${mp.nome}" aplicado`);
  };
  // Vindo do Catálogo de modelos (?modelo=…): aplica uma vez, quando os modelos chegam (depois do render: o aviso é um toast).
  const [aplicouInicial, setAplicouInicial] = useState(!!existente || !modeloInicial);
  const modeloInicialPronto = aplicouInicial ? undefined : modelosProntos.find((x) => x.id_modelo === modeloInicial);
  useEffect(() => {
    if (!modeloInicialPronto) return;
    setAplicouInicial(true);
    setSugeriu(true);
    aplicarModelo(modeloInicialPronto);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modeloInicialPronto]);

  // 0.3.411: orçamento novo começa com o plano padrão do cadastro (limite e excedente dele); vindo de um modelo pronto sem
  // plano, só ganha a cópia do padrão. Orçamento já gravado fica como está (sem cópia = o Plano Essencial de antes).
  const [planoIniciado, setPlanoIniciado] = useState(!!existente);
  if (!planoIniciado && planoPadrao && aplicouInicial) {
    setPlanoIniciado(true);
    if (!essencial.plano) setEssencial(modeloInicial ? { ...essencial, plano: planoParaOrcamento(planoPadrao) } : aplicarPlano(essencial, planoPadrao));
  }
  const escolherPlano = (p: PlanoCadastrado) => setEssencial(aplicarPlano(essencial, p));

  const trocarModelo = (m: ModeloOrcamento) => {
    setModelo(m);
    if ((m === "treinamentos" || m === "avulso") && !pagamento.trim()) setPagamento(soTemas(itens) ? PAGAMENTO_TEMAS : PAGAMENTO_PADRAO[m]);
    // 0.3.371: vindo do cartão do grupo, o Grupo de empresas já recebe as empresas dele.
    if (m === "grupo" && grupo.empresas.length === 0 && cartaoGrupo?.grupo)
      setGrupo({ ...grupo, empresas: empresasDoCartao(cartaoGrupo) });
  };

  // Grava só o que o modelo usa (os outros campos ficam na tela, se voltar ao modelo anterior antes de salvar).
  const comItens = modelo === "treinamentos" || modelo === "avulso";
  // 0.3.371 (Fase 3): o Grupo de empresas tem a seção dos treinamentos psicossociais (só vai para o PDF com itens).
  const itensNoGrupo = modelo === "grupo" && itens.length > 0;
  const comExames = modelo === "exames" || (aceitaAnexoExames(modelo) && anexarExames);
  const dados: DadosOrcamento = {
    data,
    funcionarios: modelo === "grupo" ? null : funcionarios,
    observacoes,
    ...(fora && temPrecoSugerido(modelo) ? { foraDoEscopo: fora } : {}),
    ...(usaServicosEssencial(modelo) ? { essencial } : {}),
    ...(modelo === "grupo" ? { grupo } : {}),
    ...(modelo === "vida" ? { vida } : {}),
    ...(modelo === "cipa" ? { cipa } : {}),
    ...(comItens || itensNoGrupo ? { itens, pagamento } : {}),
    ...(idGrupoComercial ? { idGrupoComercial } : {}),
    ...(comExames ? { tabelaExames, anexarExames: modelo !== "exames" } : {}),
    // 0.3.370: trabalhadores = o campo do quadro do cliente; no grupo, o dos dados do cliente (ou a soma das empresas).
    ...(temPrecoSugerido(modelo) && dir
      ? { direcionadores: { ...dir, trabalhadores: modelo === "grupo" ? dir.trabalhadores || funcionariosDoGrupo(grupo) : funcionarios ?? 0 } }
      : {}),
  };
  const faltam = pendencias(modelo, cliente, dados);
  const total = totalOrcamento(modelo, dados);

  // O preço sugerido: a conta do banco (prévia enquanto digita); enviado/decidido mostra o que ficou gravado.
  const comPreco = temPrecoSugerido(modelo);
  const prevPreco = usePrecificarOrcamento(marca, modelo, dados, comPreco && !somenteLeitura);
  const precificacao = somenteLeitura ? existente?.dados.precificacao : dados.direcionadores ? prevPreco.data : null;
  const sem = semaforosDaTela(modelo, dados, precificacao);
  const descontoAprovado = !!existente?.dados.precificacao?.aprovacao;
  // Os temas recém-trazidos: o valor passa a ser o sugerido assim que a conta (com os dados do cliente) chega.
  useEffect(() => {
    if (!preencher.length || !precificacao?.itens || somenteLeitura) return;
    const prontos = preencher.filter((id) => precificacao.itens?.[id]);
    if (!prontos.length) return;
    setItens((l) => l.map((i) => (prontos.includes(i.id) ? { ...i, valor: precificacao.itens![i.id].preco } : i)));
    setPreencher((l) => l.filter((id) => !prontos.includes(id)));
  }, [precificacao, preencher, somenteLeitura]);

  // O Plano de intervenções do cartão (meses e o mês de cada tema).
  const planoDoCartao = oportunidades.find((o) => o.produto === "Intervenção psicossocial" && o.plano)?.plano ?? null;
  const temaNosItens = itens.some((i) => i.tema);
  const quadroMeses = temaNosItens ? mesesDoOrcamento(planoDoCartao, itens) : null;
  const deFora = temaNosItens && !somenteLeitura ? temasDeFora(oportunidades, itens) : [];
  const incluirTema = (t: (typeof deFora)[number]) => {
    const novo = { ...itemDoTema(t, catalogo, t.produto, t.plano), mes: quadroMeses?.vazios[0] ?? null };
    setItens((l) => [...l, novo]);
    if (novo.idPreco) setPreencher((l) => [...l, novo.id]);
  };

  const usarSugerido = (v: number) => {
    if (modelo === "essencial") setEssencial({ ...essencial, valorMensal: v });
    else if (modelo === "grupo") setGrupo({ ...grupo, valorGrupo: v });
    else if (modelo === "vida") setVida({ ...vida, valorPorVida: v });
  };

  const gravar = async (gerarPdf: boolean) => {
    if (gerarPdf && faltam.length) {
      toast.error(faltam[0]);
      return;
    }
    // 0.3.372 (v392): com o desconto aprovado (salvo), o PDF tenta sair; se o conteúdo mudou, o banco tira a aprovação e a rota avisa.
    if (gerarPdf && sem.pior === "vermelho" && !descontoAprovado) {
      toast.error("O valor está abaixo do piso: salve o rascunho e peça a aprovação do desconto (no alto da página), ou suba o valor.");
      return;
    }
    // Abre a aba já no clique (o navegador bloqueia janela aberta depois de um await).
    const aba = gerarPdf ? window.open("about:blank", "_blank") : null;
    const id = await salvar
      .mutateAsync({ id_orcamento: existente?.id_orcamento ?? null, id_empresa: idEmpresa, cliente_nome: cliente, cliente_cnpj: cnpj, cidade, marca, modelo, dados })
      .catch(() => null);
    if (!id) {
      aba?.close();
      return;
    }
    toast.success("Orçamento gravado");
    if (aba) aba.location.href = `/api/pdf/orcamento/${encodeURIComponent(id)}`;
    if (!existente) router.replace(`/comercial-orcamentos/${encodeURIComponent(id)}`);
  };

  // 0.3.411: no campo Modelo, o plano mensal aparece pelo plano escolhido (o da cópia, se ainda estiver no cadastro).
  const planosAtivos = planos.filter((p) => p.ativo || p.id_plano === essencial.plano?.id);
  const planoNaLista = !!essencial.plano?.id && planosAtivos.some((p) => p.id_plano === essencial.plano?.id);
  const valorModelo = modelo === "essencial" && planoNaLista ? `plano:${essencial.plano!.id}` : modelo;

  const mudarItem = (id: string, campos: Partial<ItemOrcamento>) => setItens((l) => l.map((i) => (i.id === id ? { ...i, ...campos } : i)));
  // 0.3.417 (v425): os produtos de revenda com o preço sugerido da marca do orçamento.
  const { data: listaProdutos } = useProdutosLista(marca, !somenteLeitura);
  const produtosAtivos = listaProdutos?.produtos ?? [];
  const doCatalogo = catalogo.filter((p) => p.ativo && (modelo !== "treinamentos" || p.tipo === "treinamento"));

  return (
    <div className="space-y-5">
      {somenteLeitura && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
          {semEditar
            ? "Você só pode ver os orçamentos. Para criar ou alterar, peça a permissão Editar ao dono do Comercial."
            : existente!.situacao === "aguardando_aprovacao"
            ? "Este orçamento está aguardando a aprovação do desconto: não muda até o gestor decidir (ou o pedido ser cancelado)."
            : <>Este orçamento já foi {existente!.situacao === "enviado" ? "enviado" : existente!.situacao === "aprovado" ? "aprovado" : "recusado"}: fica como está. Para alterar, crie uma versão nova.</>}
        </p>
      )}

      {/* Cliente e marca */}
      <section className="grid gap-3 rounded-xl border border-gray-200 bg-white p-4 shadow-sm md:grid-cols-2 xl:grid-cols-4">
        {modelo !== "grupo" ? (
          <div className="md:col-span-2">
            <span className={rot}>Empresa do sistema (opcional)</span>
            <EmpresaSelect value={idEmpresa} onChange={escolherEmpresa} allowAll disabled={somenteLeitura} className="mt-1" placeholder="Escolha para preencher os dados…" />
          </div>
        ) : (
          <p className="self-end text-xs text-gray-500 md:col-span-2">No grupo, as empresas (com CNPJ e funcionários) entram na tabela abaixo; aqui vai o nome do grupo.</p>
        )}
        <label className="block">
          <span className={rot}>Marca do PDF</span>
          <select value={marca} disabled={somenteLeitura} onChange={(e) => { const m = e.target.value as MarcaOrcamento; if (cidade === MARCAS[marca].cidadePadrao) setCidade(MARCAS[m].cidadePadrao); setMarca(m); }} className={cn(inp, "mt-1")}>
            {LISTA_MARCAS.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
          </select>
        </label>
        <label className="block">
          <span className={rot}>Modelo</span>
          <select value={valorModelo} disabled={somenteLeitura} className={cn(inp, "mt-1")} onChange={(e) => {
            const v = e.target.value;
            if (v.startsWith("pronto:")) { const mp = modelosProntos.find((x) => x.id_modelo === v.slice(7)); if (mp) aplicarModelo(mp); return; }
            // 0.3.411: um plano do cadastro = contrato mensal com os serviços dele.
            if (v.startsWith("plano:")) { const p = planos.find((x) => x.id_plano === v.slice(6)); if (p) { escolherPlano(p); trocarModelo("essencial"); } return; }
            trocarModelo(v as ModeloOrcamento);
          }}>
            {planosAtivos.length > 0 ? (
              <optgroup label="Planos (contrato mensal)">
                {!planoNaLista && <option value="essencial">{nomeDoPlano(essencial)}</option>}
                {planosAtivos.map((p) => <option key={p.id_plano} value={`plano:${p.id_plano}`}>{p.nome}</option>)}
              </optgroup>
            ) : (
              <option value="essencial">{nomeDoPlano(essencial)}</option>
            )}
            {(Object.keys(ROTULO_MODELO) as ModeloOrcamento[]).filter((m) => m !== "essencial").map((m) => <option key={m} value={m}>{ROTULO_MODELO[m]}</option>)}
            {modelosProntos.some((x) => x.ativo) && (
              <optgroup label="Modelos prontos (Catálogo de modelos)">
                {modelosProntos.filter((x) => x.ativo).map((x) => <option key={x.id_modelo} value={`pronto:${x.id_modelo}`}>{x.nome} · {ROTULO_MODELO[x.modelo]}</option>)}
              </optgroup>
            )}
          </select>
        </label>
        <label className="block md:col-span-2">
          <span className={rot}>{modelo === "grupo" ? "Nome do grupo" : "Cliente (razão social)"}</span>
          <input value={cliente} disabled={somenteLeitura} onChange={(e) => setCliente(e.target.value)} placeholder={modelo === "grupo" ? "Ex.: Grupo Exemplo" : undefined} className={cn(inp, "mt-1")} />
        </label>
        {modelo !== "grupo" && (
          <>
            <label className="block">
              <span className={rot}>CNPJ</span>
              <input value={cnpj} disabled={somenteLeitura} onChange={(e) => setCnpj(e.target.value)} placeholder="Sem CNPJ: deixe em branco" className={cn(inp, "mt-1")} />
            </label>
            <label className="block">
              <span className={rot}>{modelo === "vida" ? "Trabalhadores (vidas, se não houver funções)" : temPrecoSugerido(modelo) ? "Trabalhadores" : "Funcionários (informativo)"}</span>
              <input type="number" min={0} value={funcionarios ?? ""} disabled={somenteLeitura} onChange={(e) => setFuncionarios(e.target.value ? Number(e.target.value) : null)} className={cn(inp, "mt-1")} />
            </label>
          </>
        )}
        <label className="block">
          <span className={rot}>Cidade da data</span>
          <input value={cidade} disabled={somenteLeitura} onChange={(e) => setCidade(e.target.value)} className={cn(inp, "mt-1")} />
        </label>
        <label className="block">
          <span className={rot}>Data do documento</span>
          <input type="date" value={data} disabled={somenteLeitura} onChange={(e) => setData(e.target.value || hojeSP())} className={cn(inp, "mt-1")} />
        </label>
      </section>

      {/* 0.3.370 (precificação, Fase 2): os dados do cliente e o preço sugerido. */}
      {comPreco && (
        <section className="space-y-4 rounded-xl border border-amber-200 bg-amber-50/30 p-4 shadow-sm">
          {dir ? (
            <>
              <div>
                <h2 className="text-sm font-semibold text-gray-900">Dados do cliente para o preço</h2>
                <p className="mt-0.5 text-xs text-gray-500">
                  {modelo === "grupo" ? "Trabalhadores: deixe 0 para usar a soma das empresas do grupo. " : "Trabalhadores é o campo do quadro acima. "}
                  Vêm das Oportunidades (setores e expostos da AEP/inspeção) quando há; dá para trocar.
                </p>
              </div>
              <DadosDoCliente d={dir} onMudar={setDir} comTrabalhadores={modelo === "grupo"} somenteLeitura={somenteLeitura}
                comVisitas={modelo === "treinamentos" || modelo === "avulso"} visitasCalculadas={precificacao?.deslocamento?.visitasCalculadas ?? null} />
              <QuadroPrecoSugerido modelo={modelo} p={precificacao} carregando={prevPreco.isFetching} gestor={gestorPrecos}
                semaforoTela={sem.mensal ?? (modelo === "treinamentos" || modelo === "avulso" ? sem.pior : null)}
                onUsarSugerido={usarSugerido} somenteLeitura={somenteLeitura} />
              <QuadroForaDoEscopo valor={fora} onMudar={setFora} sugerido={precificacao?.foraDoEscopo} somenteLeitura={somenteLeitura} />
            </>
          ) : somenteLeitura ? (
            <p className="text-xs text-gray-500">Orçamento feito antes do preço sugerido: sem dados do cliente para o preço.</p>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <p className="text-sm text-gray-700">Este orçamento foi feito antes do preço sugerido.</p>
              <button type="button" onClick={() => setDir(dirDoCartao(cartaoGrupo ?? comercial.find((x) => x.empresa.idEmpresa === idEmpresa)))}
                className="rounded-md border border-amber-300 bg-white px-3 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-50">
                Calcular o preço sugerido
              </button>
            </div>
          )}
        </section>
      )}

      {modelo === "grupo" && (
        <GrupoEditor g={grupo} onMudar={setGrupo} somenteLeitura={somenteLeitura} onNomeGrupo={(n) => { if (!cliente.trim()) setCliente(n); }} />
      )}
      {modelo === "vida" && <VidaEditor v={vida} onMudar={setVida} funcionarios={funcionarios} somenteLeitura={somenteLeitura} />}
      {modelo === "cipa" && <CipaEditor c={cipa} onMudar={setCipa} somenteLeitura={somenteLeitura} />}
      {modelo === "exames" && (
        <section className="space-y-3 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
          <h2 className="text-sm font-semibold text-gray-900">Tabela de exames · documento próprio (sem assinaturas)</h2>
          <TabelaExamesEditor t={tabelaExames} onMudar={setTabelaExames} catalogo={catalogo} somenteLeitura={somenteLeitura} comPlano marca={marca} />
        </section>
      )}
      {usaServicosEssencial(modelo) && (
        <PlanoEssencial e={essencial} onMudar={setEssencial} somenteLeitura={somenteLeitura} soServicos={modelo !== "essencial"}
          planos={planosAtivos} onEscolherPlano={escolherPlano} />
      )}
      {(comItens || modelo === "grupo") && (
        <section className="space-y-3 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-gray-900">
                {modelo === "grupo" ? "Treinamentos psicossociais e serviços adicionais (fora do valor mensal)" : modelo === "treinamentos" ? (soTemas(itens) ? "Treinamentos (um tema por mês)" : "Treinamentos (valor por participante)") : "Itens"}
              </h2>
              {modelo === "grupo" && <p className="text-xs text-gray-500">Opcional. Com itens, o PDF ganha uma página com eles e o total, à parte do valor mensal do grupo.</p>}
            </div>
            {!somenteLeitura && (
              <div className="flex flex-wrap gap-2">
                {oportunidades.length > 0 && (
                  <>
                    {oportunidades.some((o) => o.intervencoes?.length) && (
                      <select value={por} title="Como as intervenções psicossociais aparecem no orçamento: trocar refaz na hora os itens que vieram das oportunidades"
                        onChange={(e) => {
                          // 0.3.406 (pedido do usuário): a troca reorganiza os itens de intervenção já trazidos (os outros ficam).
                          const v = e.target.value as OrganizarItens;
                          setPor(v);
                          if (!itens.some(ehItemDeIntervencao)) return;
                          const r = reorganizarIntervencoes(itens, oportunidades, catalogo, v);
                          setItens(r.itens);
                          setPreencher((l) => [...l.filter((id) => r.itens.some((i) => i.id === id)), ...r.novos.filter((i) => i.tema && i.idPreco).map((i) => i.id)]);
                          if (v === "tema" && !pagamento.trim()) setPagamento(PAGAMENTO_TEMAS);
                        }}
                        className="rounded-md border border-amber-300 bg-white px-2 py-1 text-xs text-amber-900">
                        <option value="tema">Intervenções por tema</option>
                        <option value="setor">Intervenções por setor</option>
                        <option value="risco">Intervenções por risco</option>
                      </select>
                    )}
                    <button type="button" onClick={() => { const n = sugerirItens(oportunidades, catalogo, por); setItens((l) => [...l, ...n]); setPreencher((l) => [...l, ...n.filter((i) => i.tema && i.idPreco).map((i) => i.id)]); }}
                      className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-900 hover:bg-amber-100">
                      <Sparkles className="size-3.5" /> Trazer das oportunidades ({oportunidades.length})
                    </button>
                  </>
                )}
                <select value="" onChange={(e) => {
                  const p = catalogo.find((x) => x.id_preco === e.target.value);
                  if (p) setItens((l) => [...l, { id: novoIdItem(), descricao: p.nome, detalhe: p.descricao, quantidade: 1, unidade: p.unidade, valor: p.valor, idPreco: p.id_preco }]);
                }} className="rounded-md border border-gray-300 bg-white px-2 py-1 text-xs">
                  <option value="">+ Do catálogo…</option>
                  {doCatalogo.map((p) => <option key={p.id_preco} value={p.id_preco}>{p.nome} · {fmtBRL(p.valor)}</option>)}
                </select>
                {produtosAtivos.length > 0 && (
                  <select value="" aria-label="Adicionar produto" onChange={(e) => {
                    const p = produtosAtivos.find((x) => x.idProduto === e.target.value);
                    if (p) setItens((l) => [...l, { id: novoIdItem(), descricao: p.nome, detalhe: detalheProduto(p), quantidade: 1, unidade: p.unidade, valor: p.preco ?? 0, idProduto: p.idProduto }]);
                  }} className="rounded-md border border-gray-300 bg-white px-2 py-1 text-xs">
                    <option value="">+ Produto…</option>
                    {produtosAtivos.map((p) => <option key={p.idProduto} value={p.idProduto}>{p.nome}{p.categoria ? ` (${p.categoria})` : ""} · {p.preco != null ? fmtBRL(p.preco) : "sem sugerido"}</option>)}
                  </select>
                )}
                <button type="button" onClick={() => setItens((l) => [...l, { id: novoIdItem(), descricao: "", quantidade: 1, unidade: modelo === "treinamentos" ? "por participante" : "unidade", valor: 0 }])}
                  className="inline-flex items-center gap-1 rounded-md border border-gray-300 px-2.5 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50">
                  <Plus className="size-3.5" /> Item livre
                </button>
              </div>
            )}
          </div>
          {catalogo.length === 0 && !somenteLeitura && (
            <p className="text-xs text-gray-500">O catálogo de preços está vazio: cadastre os valores em Orçamentos › Catálogo para eles virem preenchidos.</p>
          )}
          {itens.length === 0 ? (
            <p className="rounded-lg border border-dashed border-gray-300 p-6 text-center text-sm text-gray-500">Nenhum item. Use os botões acima.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[44rem] text-sm">
                <thead className="text-left text-xs font-semibold text-gray-500">
                  <tr>
                    <th className="pb-1 pr-2">{soTemas(itens) ? "Tema" : modelo === "treinamentos" ? "Treinamento" : "Descrição"}</th>
                    <th className="w-20 pb-1 pr-2">{modelo === "treinamentos" && !soTemas(itens) ? "Part." : "Qtd."}</th>
                    <th className="w-36 pb-1 pr-2">Unidade</th>
                    <th className="w-32 pb-1 pr-2">Valor unit. (R$)</th>
                    <th className="w-28 pb-1 pr-2 text-right">Subtotal</th>
                    <th className="w-8" />
                  </tr>
                </thead>
                <tbody>
                  {itens.map((i, n) => {
                    const faixa = abreFaixa(itens, n);
                    return (
                    <Fragment key={i.id}>
                    {faixa && (
                      <tr className="border-t border-indigo-100 bg-indigo-50/60">
                        <td colSpan={6} className="px-2 py-1 text-xs font-bold text-indigo-900">{faixa}</td>
                      </tr>
                    )}
                    <tr className="border-t border-gray-100 align-top">
                      <td className="py-1.5 pr-2">
                        <input value={i.descricao} disabled={somenteLeitura} onChange={(e) => mudarItem(i.id, { descricao: e.target.value })} className={inp} placeholder="Descrição" />
                        <input value={i.detalhe ?? ""} disabled={somenteLeitura} onChange={(e) => mudarItem(i.id, { detalhe: e.target.value || null })} className={cn(inp, "mt-1 text-xs")} placeholder="Detalhe (opcional)" />
                        {i.produto && <span className="mt-0.5 block text-[11px] text-amber-700">Oportunidade: {i.produto}{i.idItens?.length ? ` · ${i.idItens.length} linha${i.idItens.length !== 1 ? "s" : ""} setor × risco` : ""}</span>}
                        {i.tema && (
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-gray-600">
                            <label className="inline-flex items-center gap-1" title="A duração de cada encontro: entra no preço sugerido">
                              Encontro de
                              <input type="number" min={0.5} step={0.5} value={i.horasEncontro ?? 2} disabled={somenteLeitura}
                                onChange={(e) => mudarItem(i.id, { horasEncontro: Number(e.target.value) || null })} className="w-14 rounded border border-gray-300 px-1 py-0.5 text-[11px]" /> h
                            </label>
                            {planoDoCartao && (
                              <label className="inline-flex items-center gap-1">
                                Mês
                                <select value={i.mes ?? ""} disabled={somenteLeitura} onChange={(e) => mudarItem(i.id, { mes: e.target.value ? Number(e.target.value) : null })}
                                  className="rounded border border-gray-300 px-1 py-0.5 text-[11px]">
                                  <option value="">sem mês</option>
                                  {quadroMeses?.meses.map((m) => <option key={m.n} value={m.n}>{m.rotulo}</option>)}
                                </select>
                              </label>
                            )}
                          </div>
                        )}
                        {/* 0.3.416 (v424): os agentes a avaliar (análises de laboratório) do serviço que usa laboratório. */}
                        {(i.amostras?.length || (i.idPreco && catalogo.find((p) => p.id_preco === i.idPreco)?.usa_laboratorio)) ? (
                          <AmostrasDoItem amostras={i.amostras ?? []} somenteLeitura={somenteLeitura} onMudar={(a) => mudarItem(i.id, { amostras: a })} />
                        ) : null}
                        {/* 0.3.406 (pedido do usuário): as condições da intervenção (o método do cartão), que saem no PDF. */}
                        {condicoesComTexto(i).length > 0 && (
                          <div className="mt-1.5 rounded-md border border-gray-200 bg-gray-50/80">
                            <div className="flex items-center justify-between border-b border-gray-200 px-2 py-0.5">
                              <span className="text-[10px] font-bold uppercase tracking-wide text-gray-500">Condições (saem no PDF)</span>
                              {!somenteLeitura && (
                                <button type="button" onClick={() => mudarItem(i.id, { condicoes: null })} className="text-[10px] text-gray-500 hover:text-red-700" title="Tirar as condições deste item (não saem no PDF)">
                                  Tirar
                                </button>
                              )}
                            </div>
                            {condicoesComTexto(i).map((c, k) => (
                              <div key={k} className="border-t border-dashed border-gray-200 first:border-t-0">
                                {(condicoesComTexto(i).length > 1 || (i.tema && c.modalidade)) && c.modalidade && (
                                  <p className="px-2 pt-1 text-[11px] font-semibold text-gray-700">{c.modalidade}</p>
                                )}
                                <dl className="grid grid-cols-2 gap-x-3 gap-y-0.5 px-2 py-1 text-[11px] lg:grid-cols-4">
                                  {CAMPOS_CONDICAO.map((x) => (
                                    <div key={x.campo}>
                                      <dt className="text-[10px] font-bold uppercase tracking-wide text-gray-500">{x.rotulo}</dt>
                                      <dd className="text-gray-800">{c[x.campo] || <span className="text-gray-400">—</span>}</dd>
                                    </div>
                                  ))}
                                </dl>
                              </div>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="py-1.5 pr-2"><input type="number" min={0} value={i.quantidade} disabled={somenteLeitura} onChange={(e) => mudarItem(i.id, { quantidade: Number(e.target.value) })} className={inp} /></td>
                      <td className="py-1.5 pr-2"><input value={i.unidade} disabled={somenteLeitura} onChange={(e) => mudarItem(i.id, { unidade: e.target.value })} className={inp} /></td>
                      <td className="py-1.5 pr-2">
                        <input type="number" min={0} step="0.01" value={i.valor} disabled={somenteLeitura} onChange={(e) => mudarItem(i.id, { valor: Number(e.target.value) })} className={cn(inp, !(i.valor > 0) && "border-amber-400 bg-amber-50")} />
                        <PrecoDoItemLinha x={precificacao?.itens?.[i.id]} s={sem.itens[i.id]} quantidade={i.quantidade} gestor={gestorPrecos}
                          onUsar={(v) => mudarItem(i.id, { valor: v })} somenteLeitura={somenteLeitura} />
                      </td>
                      <td className="py-2.5 pr-2 text-right font-semibold tabular-nums">{fmtBRL(subtotalItem(i))}</td>
                      <td className="py-1.5">
                        {!somenteLeitura && (
                          <button type="button" onClick={() => setItens((l) => l.filter((x) => x.id !== i.id))} aria-label="Tirar o item" className="rounded p-1 text-gray-400 hover:bg-red-50 hover:text-red-700">
                            <Trash2 className="size-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                    </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          {quadroMeses && (planoDoCartao || deFora.length > 0) && (
            <QuadroMeses meses={quadroMeses} deFora={deFora} onIncluir={incluirTema} somenteLeitura={somenteLeitura} />
          )}
          <label className="block">
            <span className={rot}>Forma de pagamento</span>
            <textarea rows={2} value={pagamento} disabled={somenteLeitura} onChange={(e) => setPagamento(e.target.value)} className={cn(inp, "mt-1")} />
          </label>
        </section>
      )}

      {aceitaAnexoExames(modelo) && (
        <section className="space-y-3 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
          <label className="flex items-center gap-2 text-sm font-semibold text-gray-900">
            <input type="checkbox" checked={anexarExames} disabled={somenteLeitura} onChange={(e) => setAnexarExames(e.target.checked)} />
            Anexar a tabela de exames complementares (valores unitários, faturados à parte)
          </label>
          {/* 0.3.413 (v422): os exames inclusos no plano entram como isentos (e o custo deles no sugerido do plano) */}
          {usaServicosEssencial(modelo) && (essencial.plano?.examesInclusos?.length ?? 0) > 0 && (
            <div className="flex flex-wrap items-center gap-2 rounded-md bg-marca-light/60 px-3 py-2 text-xs text-gray-700">
              <span>
                O plano inclui {essencial.plano!.examesInclusos!.length === 1 ? "1 exame" : `${essencial.plano!.examesInclusos!.length} exames`}: {essencial.plano!.examesInclusos!.map((x) => x.nome).join(", ")}.
                Na tabela eles saem &quot;Isento&quot;; com os colaboradores de cada setor, o custo deles entra no preço sugerido do plano.
              </span>
              {!somenteLeitura && (
                <button type="button" className="rounded-md border border-marca-primary/40 bg-white px-2.5 py-1 font-medium text-gray-800 hover:bg-gray-50"
                  onClick={() => { setAnexarExames(true); setTabelaExames(marcarExamesInclusos(tabelaExames, essencial.plano!.examesInclusos, novoIdItem)); }}>
                  Marcar os exames do plano na tabela
                </button>
              )}
            </div>
          )}
          {anexarExames && <TabelaExamesEditor t={tabelaExames} onMudar={setTabelaExames} catalogo={catalogo} somenteLeitura={somenteLeitura} comPlano={false} marca={marca} />}
        </section>
      )}

      <section className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
        <label className="block">
          <span className={rot}>Observações (saem no fim do documento)</span>
          <textarea rows={3} value={observacoes} disabled={somenteLeitura} onChange={(e) => setObservacoes(e.target.value)} className={cn(inp, "mt-1")} />
        </label>
      </section>

      {/* 0.3.373 (v393, Fase 5): assistente IA do orçamento salvo (textos, e-mail de envio, follow-up). */}
      {existente && <AssistenteIa o={existente} onUsarObservacoes={somenteLeitura ? undefined : (t) => setObservacoes((a) => juntarObservacoes(a, t))} />}

      {salvarComo && (() => {
        const igual = salvarComo.nome.trim() ? modeloComNome(modelosProntos, salvarComo.nome) : undefined;
        const gravarModelo = () => salvarModelo
          .mutateAsync({ id_modelo: igual?.id_modelo ?? null, nome: salvarComo.nome, descricao: salvarComo.descricao, marca, modelo, dados, ativo: true })
          .then(() => { toast.success(igual ? "Modelo substituído" : "Modelo salvo no Catálogo de modelos"); setSalvarComo(null); })
          .catch(() => undefined);
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4" role="dialog" aria-modal="true" aria-label="Salvar como modelo">
            <div className="w-full max-w-md space-y-3 rounded-xl bg-white p-5 shadow-xl">
              <div className="flex items-start justify-between gap-2">
                <h2 className="text-base font-semibold text-gray-900">Salvar como modelo</h2>
                <button type="button" onClick={() => setSalvarComo(null)} aria-label="Fechar" className="rounded p-1 text-gray-400 hover:bg-gray-100"><X className="size-4" /></button>
              </div>
              <p className="text-xs text-gray-500">
                Grava {ROTULO_MODELO[modelo]} na marca {MARCAS[marca].nome}, com os valores, serviços e textos da tela. Não guarda o cliente nem a data
                {modelo === "grupo" ? " (no grupo, as empresas ficam de fora)" : ""}.
              </p>
              <label className="block">
                <span className={rot}>Nome do modelo</span>
                <input autoFocus value={salvarComo.nome} onChange={(e) => setSalvarComo({ ...salvarComo, nome: e.target.value })} placeholder="Ex.: Essencial até 20 funcionários + NR-01" className={cn(inp, "mt-1")} />
              </label>
              <label className="block">
                <span className={rot}>Descrição (opcional)</span>
                <input value={salvarComo.descricao} onChange={(e) => setSalvarComo({ ...salvarComo, descricao: e.target.value })} className={cn(inp, "mt-1")} />
              </label>
              {igual && <p className="rounded-md bg-amber-50 px-2.5 py-1.5 text-xs text-amber-800">Já existe o modelo &quot;{igual.nome}&quot;: ele será substituído por este.</p>}
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setSalvarComo(null)} className="rounded-md px-3 py-2 text-sm text-gray-600 hover:underline">Cancelar</button>
                <button type="button" disabled={!salvarComo.nome.trim() || salvarModelo.isPending} onClick={gravarModelo}
                  className="inline-flex items-center gap-1.5 rounded-md bg-marca-primary px-3 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50">
                  {salvarModelo.isPending ? <Loader2 className="size-4 animate-spin" /> : <LayoutTemplate className="size-4" />} {igual ? "Substituir modelo" : "Salvar modelo"}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Rodapé fixo: total, pendências e ações */}
      <div className="sticky bottom-0 z-10 -mx-4 flex flex-wrap items-center gap-3 border-t border-gray-200 bg-white/95 px-4 py-3 backdrop-blur md:-mx-6 md:px-6">
        <div className="text-sm">
          {modelo === "exames" ? (
            <span className="text-gray-500">{tabelaExames.exames.length} exame(s) · {tabelaExames.setores.length} setor(es)</span>
          ) : (
            <>
              <span className="text-gray-500">{modelo === "cipa" ? "Nova mensalidade" : ehMensal(modelo) ? "Valor mensal" : "Total"}:</span>{" "}
              <strong className="tabular-nums text-gray-900">{fmtBRL(total)}</strong>
              {itensNoGrupo && <span className="ml-3 text-gray-500">Treinamentos: <strong className="tabular-nums text-gray-900">{fmtBRL(totalItens(itens))}</strong></span>}
            </>
          )}
        </div>
        {faltam.length > 0 && !somenteLeitura && (
          <span className="inline-flex items-center gap-1 text-xs text-amber-700"><AlertTriangle className="size-3.5" />{faltam.join(" ")}</span>
        )}
        <div className="ml-auto flex flex-wrap gap-2">
          {/* 0.3.428: gravar modelo pede "Editar" (o banco já recusava). */}
          {!semEditar && (
            <button type="button" onClick={() => setSalvarComo({ nome: "", descricao: "" })} title="Grava este orçamento no Catálogo de modelos (sem o cliente e sem a data)"
              className="inline-flex items-center gap-1.5 rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50">
              <LayoutTemplate className="size-4" /> Salvar como modelo
            </button>
          )}
          {existente && (
            <a href={`/api/pdf/orcamento/${encodeURIComponent(existente.id_orcamento)}`} target="_blank" rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50">
              <FileDown className="size-4" /> PDF gravado
            </a>
          )}
          {!somenteLeitura && (
            <>
              <button type="button" onClick={() => gravar(false)} disabled={salvar.isPending || !cliente.trim()}
                className="inline-flex items-center gap-1.5 rounded-md border border-marca-primary px-3 py-2 text-sm font-medium text-marca-primary hover:bg-marca-light disabled:opacity-50">
                {salvar.isPending ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />} Salvar rascunho
              </button>
              <button type="button" onClick={() => gravar(true)} disabled={salvar.isPending}
                title={sem.pior === "vermelho" && !descontoAprovado ? "Valor abaixo do piso: o PDF fica bloqueado" : undefined}
                className={cn("inline-flex items-center gap-1.5 rounded-md bg-marca-primary px-3 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50", sem.pior === "vermelho" && !descontoAprovado && "opacity-50")}>
                <FileDown className="size-4" /> Salvar e gerar PDF
              </button>
            </>
          )}
          {!existente && <Link href="/comercial-orcamentos" className="rounded-md px-3 py-2 text-sm text-gray-600 hover:underline">Cancelar</Link>}
        </div>
      </div>
    </div>
  );
}

function PlanoEssencial({ e, onMudar, somenteLeitura, soServicos, planos, onEscolherPlano }: {
  e: DadosEssencial;
  onMudar: (e: DadosEssencial) => void;
  somenteLeitura: boolean;
  soServicos: boolean;
  planos: PlanoCadastrado[];
  onEscolherPlano: (p: PlanoCadastrado) => void;
}) {
  const m = (c: Partial<DadosEssencial>) => onMudar({ ...e, ...c });
  const nome = nomeDoPlano(e);
  const temCipa = planoTemCipa(e);
  const exclusoes = exclusoesDoPlano(e);
  // 0.3.411: o plano do cadastro (no Grupo e no Valor por vida, escolhido aqui; no mensal, também pelo campo Modelo).
  const escolha = (
    <label className="block">
      <span className={rot}>Plano</span>
      <select value={e.plano?.id && planos.some((p) => p.id_plano === e.plano!.id) ? e.plano.id : ""} disabled={somenteLeitura || planos.length === 0}
        onChange={(x) => { const p = planos.find((y) => y.id_plano === x.target.value); if (p) onEscolherPlano(p); }} className={cn(inp, "mt-1")}>
        {!(e.plano?.id && planos.some((p) => p.id_plano === e.plano!.id)) && <option value="">{nome}{e.plano ? " (cópia gravada)" : ""}</option>}
        {planos.map((p) => <option key={p.id_plano} value={p.id_plano}>{p.nome}</option>)}
      </select>
    </label>
  );
  const cipa = (
    <label className="block">
      <span className={rot}>Designado CIPA</span>
      <select value={e.cipa} disabled={somenteLeitura} onChange={(x) => m({ cipa: x.target.value as OpcaoCipa })} className={cn(inp, "mt-1")}>
        <option value="quando">Quando aplicável</option>
        <option value="incluido">Incluído no plano</option>
        <option value="sem">Sem CIPA (não mencionar)</option>
      </select>
    </label>
  );
  return (
    <section className="space-y-4 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
      <h2 className="text-sm font-semibold text-gray-900">{soServicos ? `Serviços do ${nome}` : `${nome} · contrato mensal`}</h2>
      {soServicos ? <div className="grid gap-3 md:max-w-xl md:grid-cols-2">{escolha}{temCipa && cipa}</div> : (
      <div className="grid gap-3 md:grid-cols-5">
        {escolha}
        <label className="block">
          <span className={rot}>Valor mensal (R$)</span>
          <input type="number" min={0} step="0.01" value={e.valorMensal || ""} disabled={somenteLeitura} onChange={(x) => m({ valorMensal: Number(x.target.value) })} className={cn(inp, "mt-1", !(e.valorMensal > 0) && "border-amber-400 bg-amber-50")} />
        </label>
        <label className="block">
          <span className={rot}>Limite de funcionários</span>
          <input type="number" min={0} value={e.limiteFuncionarios ?? ""} disabled={somenteLeitura} onChange={(x) => m({ limiteFuncionarios: x.target.value ? Number(x.target.value) : null })} placeholder="Sem limite" className={cn(inp, "mt-1")} />
        </label>
        <label className="block">
          <span className={rot}>Por colaborador excedente (R$)</span>
          <input type="number" min={0} step="0.01" value={e.valorExcedente} disabled={somenteLeitura || !e.limiteFuncionarios} onChange={(x) => m({ valorExcedente: Number(x.target.value) })} className={cn(inp, "mt-1")} />
        </label>
        {temCipa && cipa}
      </div>
      )}
      <div>
        <p className={cn(rot, "mb-1.5")}>Serviços inclusos (desmarque o que não entra)</p>
        <div className="grid gap-1 sm:grid-cols-2 xl:grid-cols-4">
          {servicosBaseDoPlano(e).filter((s) => s.titulo !== TITULO_CIPA).map((s) => {
            const marcado = !e.servicosRemovidos.includes(s.titulo);
            return (
              <label key={s.titulo} className="flex items-start gap-2 rounded-md px-1.5 py-1 text-sm hover:bg-gray-50" title={s.descricao}>
                <input type="checkbox" checked={marcado} disabled={somenteLeitura} className="mt-0.5"
                  onChange={() => m({ servicosRemovidos: marcado ? [...e.servicosRemovidos, s.titulo] : e.servicosRemovidos.filter((x) => x !== s.titulo) })} />
                <span>{s.titulo}</span>
              </label>
            );
          })}
        </div>
      </div>
      <div>
        <p className={cn(rot, "mb-1.5")}>Serviços a mais</p>
        <ul className="space-y-1.5">
          {e.servicosExtras.map((x, k) => (
            <li key={k} className="flex gap-2">
              <input value={x.titulo} disabled={somenteLeitura} placeholder="Título (ex.: Visita técnica)" onChange={(v) => m({ servicosExtras: e.servicosExtras.map((y, j) => (j === k ? { ...y, titulo: v.target.value } : y)) })} className={cn(inp, "w-56")} />
              <input value={x.descricao} disabled={somenteLeitura} placeholder="Descrição (ex.: 1 vez ao mês)" onChange={(v) => m({ servicosExtras: e.servicosExtras.map((y, j) => (j === k ? { ...y, descricao: v.target.value } : y)) })} className={inp} />
              {!somenteLeitura && (
                <button type="button" onClick={() => m({ servicosExtras: e.servicosExtras.filter((_, j) => j !== k) })} aria-label="Tirar" className="rounded p-1 text-gray-400 hover:bg-red-50 hover:text-red-700"><Trash2 className="size-4" /></button>
              )}
            </li>
          ))}
        </ul>
        {!somenteLeitura && (
          <button type="button" onClick={() => m({ servicosExtras: [...e.servicosExtras, { titulo: "", descricao: "" }] })} className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-marca-primary hover:underline">
            <Plus className="size-3.5" /> Serviço a mais
          </button>
        )}
      </div>
      <p className="text-xs text-gray-500">
        {exclusoes.length
          ? `A página de investimento traz o que o plano não inclui (${exclusoes.map((x) => x.titulo).join(", ")})`
          : "O plano não tem exclusões cadastradas"}
        {soServicos ? "." : " e, com limite, a cláusula do excedente."} Para mudar os serviços e as exclusões do plano: Comercial › Orçamentos › Planos.
      </p>
    </section>
  );
}

/** 0.3.371 (Fase 3): os meses do plano com os temas do orçamento; os vazios destacados e os temas indicados que ficaram de fora. */
function QuadroMeses({ meses, deFora, onIncluir, somenteLeitura }: {
  meses: ReturnType<typeof mesesDoOrcamento>;
  deFora: ReturnType<typeof temasDeFora>;
  onIncluir: (t: ReturnType<typeof temasDeFora>[number]) => void;
  somenteLeitura: boolean;
}) {
  return (
    <div className="space-y-2 rounded-lg border border-indigo-100 bg-indigo-50/30 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <CalendarDays className="size-4 text-indigo-700" />
        <h3 className="text-sm font-semibold text-gray-900">Cronograma do plano</h3>
        {meses.meses.length > 0 && (
          <span className={cn("text-xs", meses.vazios.length ? "font-medium text-amber-800" : "text-gray-500")}>
            {meses.vazios.length ? `${meses.vazios.length} mês(es) sem tema` : "todos os meses com tema"}
          </span>
        )}
        <span className="ml-auto text-[11px] text-gray-500">Só na tela: o PDF não muda.</span>
      </div>
      {meses.meses.length > 0 && (
        <ol className="grid gap-1.5 sm:grid-cols-3 lg:grid-cols-6">
          {meses.meses.map((m) => (
            <li key={m.n} className={cn("rounded-md border px-2 py-1.5 text-xs", m.itens.length ? "border-gray-200 bg-white" : "border-dashed border-amber-400 bg-amber-50")}>
              <p className="font-semibold text-gray-700">{m.rotulo}</p>
              {m.itens.length ? m.itens.map((i) => <p key={i.id} className="truncate text-gray-600" title={i.descricao}>{i.descricao}</p>) : <p className="text-amber-800">vazio</p>}
            </li>
          ))}
        </ol>
      )}
      {meses.semMes.length > 0 && <p className="text-xs text-gray-600">Sem mês no plano: {meses.semMes.map((i) => i.descricao).join(", ")}.</p>}
      {deFora.length > 0 && (
        <div>
          <p className="text-xs font-semibold text-gray-700">Temas indicados que ficaram de fora ({deFora.length})</p>
          <ul className="mt-1 flex flex-wrap gap-1.5">
            {deFora.map((t) => (
              <li key={t.chave} className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-white py-0.5 pl-2.5 pr-1 text-xs text-gray-700">
                {t.nome}
                {!somenteLeitura && (
                  <button type="button" onClick={() => onIncluir(t)} title={meses.vazios.length ? "Inclui no primeiro mês vazio" : "Inclui no orçamento"}
                    className="inline-flex items-center gap-0.5 rounded-full bg-indigo-600 px-2 py-0.5 text-[11px] font-medium text-white hover:bg-indigo-700">
                    <Plus className="size-3" /> Incluir
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
