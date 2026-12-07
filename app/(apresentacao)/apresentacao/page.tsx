"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Info, SlidersHorizontal } from "lucide-react";
import BarraApresentacao from "@/components/apresentacao/BarraApresentacao";
import KpiGrande from "@/components/apresentacao/KpiGrande";
import TabelaProducao from "@/components/apresentacao/TabelaProducao";
import { ConteudoCampo, ConteudoEscritorio, ConteudoTempo } from "@/components/apresentacao/SecoesE2";
import { ConteudoAtrasos, ConteudoEvolucao, ConteudoPendencias } from "@/components/apresentacao/SecoesE3";
import { ConteudoConquistas, ConteudoRecordes, ConteudoTecnicos } from "@/components/apresentacao/SecoesE4";
import { ConteudoConclusao, ConteudoPrograma } from "@/components/apresentacao/SecoesE4b";
import BotaoGerarPdf from "@/components/ui/BotaoGerarPdf";
import PersonalizarModal from "@/components/indicadores/PersonalizarModal";
import { useIndicadoresConfig } from "@/lib/hooks/useIndicadoresConfig";
import { aplicarFerramentas, resumoVisivel, secaoVisivel, totalOcultos } from "@/lib/indicadores/config";
import Secao from "@/components/apresentacao/Secao";
import { DashboardSkeleton } from "@/components/ui/PageSkeletons";
import { useApresentacao } from "@/lib/hooks/useApresentacao";
import { useIndicadoresSeguranca } from "@/lib/hooks/useIndicadoresSeguranca";
import { useConquistas, usePodeGravarConquista } from "@/lib/hooks/useConquistas";
import { useProgramaEvolucao } from "@/lib/hooks/useProgramaEvolucao";
import { useGravarSnapshot, useIndicadoresSnapshot } from "@/lib/hooks/useIndicadoresSnapshot";
import { CATALOGO } from "@/lib/novidades/catalogo";
import { useConfiguracoes } from "@/lib/hooks/useConfiguracoes";
import { useUnidades } from "@/lib/hooks/useUnidades";
import { useUnidadeAtiva } from "@/lib/store";
import { mesAbsAgoraSP } from "@/lib/dashboard/mes";
import { conclusaoEhAproximada, mesDeConclusao } from "@/lib/dashboard/inspecoes";
import { hojeSP } from "@/lib/inspecoes/prioridade";
import {
  escreverFiltrosApresentacao,
  faixaComparacao,
  lerFiltrosApresentacao,
  noIntervalo,
  ROTULO_COMPARAR,
  rotuloFaixa,
  tituloPadrao,
  type FiltrosApresentacao,
} from "@/lib/apresentacao/periodo";
import { inspecoesParaProducao, montarResumo } from "@/lib/apresentacao/resumo";
import { faixaParaDatas, linhasProducao } from "@/lib/apresentacao/producao";
import { montarCampo, montarEscritorio, montarTempo, type EntradaSecoes } from "@/lib/apresentacao/secoes";
import { montarAtrasos, montarEvolucao, montarPendencias, type EntradaE3 } from "@/lib/apresentacao/secoesE3";
import { conquistasDoPeriodo, montarConquistas, montarRecordes, montarTecnicos, type EntradaE4 } from "@/lib/apresentacao/secoesE4";
import { itensPendencias, itensPulsoSaude, maiorReducaoPendencias, montarConclusao, montarPrograma } from "@/lib/apresentacao/secoesE4b";
import { calcularPulso, contarAcoes } from "@/lib/visao-geral/pulso";
import { cn, fmtData } from "@/lib/utils";
import { rotuloMesAbs } from "@/lib/dashboard/mes";

const SECOES = [
  { id: "capa", rotulo: "Capa" },
  { id: "resumo", rotulo: "Resumo executivo" },
  { id: "producao", rotulo: "Produção por ferramenta" },
  { id: "campo", rotulo: "Produção de campo" },
  { id: "escritorio", rotulo: "Produção do escritório" },
  { id: "tempo", rotulo: "Tempo nas atividades" },
  { id: "pendencias", rotulo: "Pendências" },
  { id: "atrasos", rotulo: "Atrasos e vencimentos" },
  { id: "evolucao", rotulo: "Evolução" },
  { id: "recordes", rotulo: "Melhor mês e recordes" },
  { id: "conquistas", rotulo: "Conquistas" },
  { id: "tecnicos", rotulo: "Indicadores técnicos" },
  { id: "programa", rotulo: "Evolução do Programa" },
  { id: "conclusao", rotulo: "Conclusão" },
] as const;

/**
 * Apresentação de Indicadores (E1: capa, resumo executivo e produção por ferramenta; E2: campo, escritório e tempo; E3: pendências, atrasos e evolução; E4a: recordes, conquistas e indicadores técnicos; E4b: evolução do programa, conclusão, foto mensal e PDF). Página isolada, só leitura, sem links para outras rotas.
 * Filtros na URL; modo apresentação = tela cheia, ← → passam as seções, Esc sai.
 */
export default function ApresentacaoPage() {
  const router = useRouter();
  const mesAtual = mesAbsAgoraSP();
  const unidadeAtiva = useUnidadeAtiva((s) => s.id) ?? "";
  const [filtros, setFiltros] = useState<FiltrosApresentacao | null>(null);

  // A URL só existe no navegador: lê depois de montar (evita divergência de hidratação).
  useEffect(() => {
    setFiltros(lerFiltrosApresentacao(new URLSearchParams(window.location.search), mesAtual, unidadeAtiva));
    // Só na entrada: depois a fonte da verdade é o estado (que reescreve a URL).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const mudar = useCallback(
    (f: FiltrosApresentacao) => {
      setFiltros(f);
      router.replace(`/apresentacao?${escreverFiltrosApresentacao(f).toString()}`, { scroll: false });
    },
    [router],
  );

  const { data: unidades = [] } = useUnidades();
  const { data: configs } = useConfiguracoes();
  const ap = useApresentacao(filtros?.unidade ?? unidadeAtiva);
  const hoje = hojeSP();

  // v398: todos os cards (função indicadores_seguranca, a mesma da tela Indicadores), no período e na comparação.
  const datas = filtros ? faixaParaDatas(filtros, hoje) : null;
  const compFaixa = filtros ? faixaComparacao(filtros, filtros.comparar) : null;
  const datasComp = compFaixa ? faixaParaDatas(compFaixa, hoje) : null;
  const filtroRpc = { unidade: (filtros?.unidade ?? unidadeAtiva) || null, responsavel: filtros?.colaborador || null };
  const indAtual = useIndicadoresSeguranca({ inicio: datas?.inicio ?? "", fim: datas?.fim ?? "", ...filtroRpc }, !!datas);
  const indComp = useIndicadoresSeguranca({ inicio: datasComp?.inicio ?? "", fim: datasComp?.fim ?? "", ...filtroRpc }, !!datasComp);
  // 0.3.384 (v401): o que foi escondido em Personalizar (igual para todos) sai das contas e da tela.
  const { config } = useIndicadoresConfig();
  const [personalizar, setPersonalizar] = useState(false);
  const ferramentas = useMemo(
    () =>
      indAtual.data
        ? { atual: aplicarFerramentas(indAtual.data, config), comp: indComp.data ? aplicarFerramentas(indComp.data, config) : null }
        : null,
    [indAtual.data, indComp.data, config],
  );
  const secoes = useMemo(() => SECOES.filter((s) => secaoVisivel(config, s.id)), [config]);
  const ver = (id: string) => secaoVisivel(config, id);

  const entrada = useMemo(
    () => (filtros && ap.dados ? { ...ap.dados, ferramentas, faixa: filtros, comparar: filtros.comparar, colaborador: filtros.colaborador, mesAtual, hoje, agora: Date.now() } : null),
    [filtros, ap.dados, ferramentas, mesAtual, hoje],
  );
  const resumo = useMemo(() => (entrada ? montarResumo(entrada) : null), [entrada]);

  // A linha Inspeções usa a régua do /dashboard (bate com o Resumo); as outras, a função do banco.
  const producao = useMemo(
    () =>
      filtros && ferramentas && entrada
        ? linhasProducao(ferramentas.atual, ferramentas.comp, filtros.comparar, !!filtros.colaborador, inspecoesParaProducao(entrada))
        : null,
    [filtros, ferramentas, entrada],
  );

  // E2: Campo, Escritório e Tempo (as mesmas funções do /dashboard; ver lib/apresentacao/secoes).
  const e2 = useMemo(() => {
    if (!filtros || !ap.dados) return null;
    const ent: EntradaSecoes = { ...ap.dados, faixa: filtros, colaborador: filtros.colaborador, agora: Date.now() };
    return { campo: montarCampo(ent), escritorio: montarEscritorio(ent), tempo: montarTempo(ent) };
  }, [filtros, ap.dados]);

  // E3: Pendências, Atrasos e Evolução (ver lib/apresentacao/secoesE3).
  const e3 = useMemo(() => {
    if (!filtros || !ap.dados) return null;
    const ent: EntradaE3 = { ...ap.dados, faixa: filtros, comparar: filtros.comparar, colaborador: filtros.colaborador, hoje, mesAtual, agora: Date.now(), ferramentas: ferramentas?.atual ?? null };
    return { pendencias: montarPendencias(ent), atrasos: montarAtrasos(ent), evolucao: montarEvolucao(ent) };
  }, [filtros, ap.dados, ferramentas, hoje, mesAtual]);

  // E4a: Recordes, Conquistas e Indicadores técnicos (ver lib/apresentacao/secoesE4). Conquistas manuais: tabela v399.
  const conquistas = useConquistas();
  const snapshot = useIndicadoresSnapshot();
  const podeGravar = usePodeGravarConquista();
  const e4 = useMemo(() => {
    if (!filtros || !ap.dados) return null;
    const ent: EntradaE4 = {
      ...ap.dados,
      faixa: filtros,
      comparar: filtros.comparar,
      colaborador: filtros.colaborador,
      hoje,
      mesAtual,
      agora: Date.now(),
      ferramentas: ferramentas?.atual ?? null,
      conquistas: conquistas.data ?? (conquistas.error ? [] : null),
      unidade: filtros.unidade ?? "",
    };
    const recordes = montarRecordes(ent);
    // E4b: a maior redução de pendências vem da foto mensal (v400).
    recordes.reducaoPendencias = maiorReducaoPendencias(snapshot.data ?? null, filtros.unidade ?? "");
    return { recordes, conquistas: montarConquistas(ent, recordes), tecnicos: montarTecnicos(ent) };
  }, [filtros, ap.dados, ferramentas, hoje, mesAtual, conquistas.data, conquistas.error, snapshot.data]);

  // E4b: Evolução do Programa (do 1º registro até hoje; só a unidade recorta) e Conclusão (ver lib/apresentacao/secoesE4b).
  const programaBanco = useProgramaEvolucao(filtros?.unidade ?? unidadeAtiva);
  const programa = useMemo(() => {
    if (!filtros || !ap.dados) return null;
    return montarPrograma({
      ...ap.dados,
      mesAtual,
      agora: Date.now(),
      programa: programaBanco.data ?? null,
      snapshot: snapshot.data ?? null,
      unidade: filtros.unidade ?? "",
      versao: process.env.NEXT_PUBLIC_APP_VERSION ?? "",
      novidades: CATALOGO,
    });
  }, [filtros, ap.dados, mesAtual, programaBanco.data, snapshot.data]);
  const conclusao = useMemo(() => {
    if (!filtros || !resumo || !e2 || !e3 || !e4) return null;
    const c = faixaComparacao(filtros, filtros.comparar);
    return montarConclusao({ faixa: filtros, rotuloComparacao: c ? rotuloFaixa(c) : null, resumo, campo: e2.campo, tempo: e2.tempo, pendencias: e3.pendencias, atrasos: e3.atrasos, recordes: e4.recordes });
  }, [filtros, resumo, e2, e3, e4]);

  // E4b: foto do mês que fechou (v400). Pulso e saúde: toda a carteira, como o Início. Pendências: na unidade escolhida,
  // só sem colaborador e com os outros cards carregados (é o número do cartão "Pendências abertas").
  const itensPS = useMemo(() => {
    if (!ap.dados?.saude || !ap.dados.acoesPulso) return null;
    return itensPulsoSaude(ap.dados.saude, calcularPulso(ap.dados.saude, contarAcoes(ap.dados.acoesPulso, hoje)).nota);
  }, [ap.dados, hoje]);
  useGravarSnapshot(itensPS, "", "pulso_saude");
  const itensPend = useMemo(
    // Com ferramenta escondida o total seria parcial: a foto só é gravada com todas as ferramentas.
    () => (filtros && !filtros.colaborador && !config.ferramentas.length && resumo && ferramentas && e3 ? itensPendencias(resumo, e3.pendencias.kpis.criticas) : null),
    [filtros, resumo, ferramentas, e3, config.ferramentas.length],
  );
  useGravarSnapshot(itensPend, filtros?.unidade ?? "", "pendencias");

  const estimadas = useMemo(() => {
    if (!filtros || !ap.dados) return 0;
    return ap.dados.inspecoes.filter((i) => noIntervalo(mesDeConclusao(i), filtros) && conclusaoEhAproximada(i)).length;
  }, [filtros, ap.dados]);

  // ── Modo apresentação ──
  const rolagem = useRef<HTMLDivElement>(null);
  const [apresentando, setApresentando] = useState(false);
  const [atual, setAtual] = useState(0);

  const irPara = useCallback((i: number) => {
    const alvo = rolagem.current?.querySelectorAll<HTMLElement>("[data-secao]")[i];
    alvo?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  const apresentar = useCallback(async () => {
    setApresentando(true);
    try {
      await document.documentElement.requestFullscreen?.();
    } catch {
      // Sem tela cheia (navegador recusou): o modo continua, sem a barra e com as setas.
    }
  }, []);

  const sair = useCallback(() => {
    setApresentando(false);
    if (document.fullscreenElement) void document.exitFullscreen?.();
  }, []);

  useEffect(() => {
    const aoMudarTelaCheia = () => {
      if (!document.fullscreenElement) setApresentando(false);
    };
    document.addEventListener("fullscreenchange", aoMudarTelaCheia);
    return () => document.removeEventListener("fullscreenchange", aoMudarTelaCheia);
  }, []);

  useEffect(() => {
    const aoTeclar = (e: KeyboardEvent) => {
      const alvo = e.target as HTMLElement | null;
      if (alvo && (alvo.tagName === "INPUT" || alvo.tagName === "SELECT" || alvo.tagName === "TEXTAREA" || alvo.isContentEditable)) return;
      if (e.key === "f" || e.key === "F") {
        e.preventDefault();
        if (apresentando) sair();
        else void apresentar();
        return;
      }
      if (!apresentando) return;
      if (e.key === "ArrowRight" || e.key === "PageDown" || e.key === " ") {
        e.preventDefault();
        irPara(Math.min(atual + 1, secoes.length - 1));
      } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
        e.preventDefault();
        irPara(Math.max(atual - 1, 0));
      } else if (e.key === "Escape") sair();
    };
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  }, [apresentando, atual, irPara, apresentar, sair, secoes.length]);

  // Qual seção está na tela (para as bolinhas e para as setas).
  useEffect(() => {
    const raiz = rolagem.current;
    if (!raiz) return;
    const secoes = [...raiz.querySelectorAll<HTMLElement>("[data-secao]")];
    const obs = new IntersectionObserver(
      (entradas) => {
        for (const en of entradas) if (en.isIntersecting) setAtual(secoes.indexOf(en.target as HTMLElement));
      },
      // A seção que cruza o meio da tela (funciona também com seção mais alta que a tela).
      { root: raiz, rootMargin: "-50% 0px -50% 0px", threshold: 0 },
    );
    secoes.forEach((s) => obs.observe(s));
    return () => obs.disconnect();
  }, [resumo, e2, e3, e4, producao, programa, conclusao, secoes]);

  if (!filtros) return <DashboardSkeleton />;

  const comp = faixaComparacao(filtros, filtros.comparar);
  const rotuloComp = comp ? rotuloFaixa(comp) : null;
  const titulo = filtros.titulo.trim() || tituloPadrao(filtros);
  const nomeUnidade = filtros.unidade ? (unidades.find((u) => u.id_unidade === filtros.unidade)?.nome ?? "Unidade") : "Todas as unidades";
  // E4b · PDF: a página vai para a largura do A4 paisagem, os gráficos se redesenham, e a captura usa o mecanismo de
  // sempre (BotaoGerarPdf: Electron grava e registra em /pdfs-gerados; navegador abre a impressão).
  const prepararPdf = async () => {
    const raiz = rolagem.current;
    raiz?.classList.add("apresentacao-pdf");
    window.dispatchEvent(new Event("resize"));
    await new Promise((r) => setTimeout(r, 600));
    return () => {
      raiz?.classList.remove("apresentacao-pdf");
      window.dispatchEvent(new Event("resize"));
    };
  };
  const cab = (
    <>
      <span className="font-semibold text-gray-700">{titulo}</span>
      <span>
        {rotuloFaixa(filtros)} · {nomeUnidade}
        {filtros.colaborador ? ` · ${filtros.colaborador}` : ""} · emitido em {fmtData(hoje)}
      </span>
    </>
  );
  const atualizadoEm = ap.atualizadoEm
    ? new Date(ap.atualizadoEm).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })
    : null;

  return (
    <div
      ref={rolagem}
      className={cn("h-screen overflow-y-auto print:h-auto print:overflow-visible", apresentando && "apresentando snap-y snap-mandatory bg-[var(--color-app-bg)]")}
    >
      <BarraApresentacao
        filtros={filtros}
        onChange={mudar}
        mesAtual={mesAtual}
        unidades={unidades}
        colaboradores={ap.colaboradores}
        atualizadoEm={atualizadoEm}
        atualizando={ap.atualizando}
        onAtualizar={ap.atualizar}
        onApresentar={() => void apresentar()}
        botaoPersonalizar={
          <button
            type="button"
            onClick={() => setPersonalizar(true)}
            title="Escolher os cartões, as ferramentas e as seções que aparecem (vale para todos)"
            className="flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-600 shadow-sm transition hover:bg-gray-50 active:scale-95"
          >
            <SlidersHorizontal className="size-3.5" /> Personalizar
            {totalOcultos(config) > 0 && <span className="rounded-full bg-gray-100 px-1.5 text-[10px] text-gray-500">{totalOcultos(config)} ocultos</span>}
          </button>
        }
        botaoPdf={
          <BotaoGerarPdf
            label="Exportar PDF"
            assinavel={false}
            antesDeGerar={prepararPdf}
            registrarPdf={{ modulo: "Apresentação de Indicadores", tipoDocumento: `${titulo} · ${rotuloFaixa(filtros)} · ${nomeUnidade}` }}
            title="A4 paisagem, uma seção por página. No app de desktop fica registrado em PDFs gerados."
            className="flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-600 shadow-sm transition hover:bg-gray-50 active:scale-95 disabled:opacity-50"
          />
        }
      />
      <PersonalizarModal open={personalizar} onClose={() => setPersonalizar(false)} />
      {/* PDF: A4 paisagem (só nesta página; o app de desktop respeita o tamanho do CSS). */}
      <style>{"@media print { @page { size: A4 landscape; margin: 8mm; } }"}</style>

      {/* 1 · Capa */}
      <Secao id="capa" titulo="">
        <div className="flex flex-1 flex-col items-center justify-center gap-6 py-10 text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={configs?.logo_url?.trim() || "/logo-jcn.svg"}
            alt="Logo"
            className="force-light h-24 w-auto max-w-[200px] rounded-xl bg-white object-contain p-2 shadow apresentando:h-36"
            referrerPolicy="no-referrer"
            onError={(e) => {
              const img = e.currentTarget as HTMLImageElement;
              if (!img.src.endsWith("/logo-jcn.svg")) img.src = "/logo-jcn.svg";
            }}
          />
          <h1 className="text-3xl font-black text-gray-900 md:text-5xl apresentando:text-7xl">{titulo}</h1>
          <div className="space-y-1 text-base text-gray-600 apresentando:text-2xl">
            {filtros.titulo.trim() && <p className="font-semibold first-letter:uppercase">{rotuloFaixa(filtros)}</p>}
            <p>
              {nomeUnidade}
              {filtros.colaborador ? ` · ${filtros.colaborador}` : ""}
            </p>
            <p className="text-sm text-gray-400 apresentando:text-lg">
              {comp ? `Comparado com ${rotuloComp} (${ROTULO_COMPARAR[filtros.comparar].toLowerCase()})` : "Sem comparação"} · emitido em {fmtData(hoje)}
            </p>
          </div>
        </div>
      </Secao>

      {/* 2 · Resumo executivo */}
      <Secao cabecalho={cab} oculta={!ver("resumo")}
        id="resumo"
        titulo="Resumo executivo"
        leitura={`O que a equipe produziu em ${rotuloFaixa(filtros)}${rotuloComp ? `, comparado com ${rotuloComp}` : ""}. Os cartões marcados "hoje" mostram a situação de agora.`}
      >
        {ap.erro ? (
          <div className="glass flex items-start gap-2 rounded-2xl p-5 text-sm text-red-700">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            Não foi possível carregar os números: {(ap.erro as Error).message}
          </div>
        ) : !resumo ? (
          <DashboardSkeleton />
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-6">
              {resumo.filter((k) => resumoVisivel(config, k.chave)).map((k) => (
                <KpiGrande key={k.chave} kpi={k} rotuloComparacao={rotuloComp} />
              ))}
            </div>
            {estimadas > 0 && (
              <p className="mt-4 flex items-center gap-1.5 text-xs text-amber-700 apresentando:text-base">
                <Info className="size-4 shrink-0" />
                {estimadas} {estimadas === 1 ? "inspeção concluída" : "inspeções concluídas"} no período antes de 04/08/26: nessas, a data de conclusão é estimada.
              </p>
            )}
          </>
        )}
      </Secao>

      {/* 3 · Produção por ferramenta (v398: todos os cards) */}
      <Secao cabecalho={cab} oculta={!ver("producao")}
        id="producao"
        titulo="Produção por ferramenta"
        leitura={`O que cada ferramenta concluiu em ${rotuloFaixa(filtros)}${rotuloComp ? ` e a variação contra ${rotuloComp}` : ""}; pendentes e atrasados são de hoje.`}
      >
        {indAtual.error ? (
          <div className="glass flex items-start gap-2 rounded-2xl p-5 text-sm text-red-700">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            Não foi possível carregar a produção: {(indAtual.error as Error).message}
          </div>
        ) : !producao ? (
          <DashboardSkeleton />
        ) : (
          <>
            <TabelaProducao linhas={producao} rotuloComparacao={rotuloComp} />
            <p className="mt-3 flex items-start gap-1.5 text-xs text-gray-500 apresentando:text-base">
              <Info className="mt-0.5 size-4 shrink-0" />
              Concluídos pela data do documento, com as mesmas regras da tela Indicadores de Segurança.
              {filtros.colaborador ? " Com colaborador, Químicos, EPI e Sinalização ficam sem dados (não têm responsável cadastrado)." : ""}
            </p>
          </>
        )}
      </Secao>

      {/* 4 · Produção de campo */}
      <Secao cabecalho={cab} oculta={!ver("campo")}
        id="campo" titulo="Produção de campo" leitura={`Quem foi a campo em ${rotuloFaixa(filtros)}, quanto tempo levou e como foram os últimos 12 meses.`}>
        {e2 ? <ConteudoCampo d={e2.campo} colaborador={filtros.colaborador} /> : <DashboardSkeleton />}
      </Secao>

      {/* 5 · Produção do escritório */}
      <Secao cabecalho={cab} oculta={!ver("escritorio")}
        id="escritorio" titulo="Produção do escritório" leitura={`Documentos que entraram e saíram do escritório em ${rotuloFaixa(filtros)}, quem entregou e a situação de hoje.`}>
        {e2 ? <ConteudoEscritorio d={e2.escritorio} colaborador={filtros.colaborador} /> : <DashboardSkeleton />}
      </Secao>

      {/* 6 · Tempo nas atividades */}
      <Secao cabecalho={cab} oculta={!ver("tempo")}
        id="tempo" titulo="Tempo nas atividades" leitura={`Horas apontadas, quanto leva cada documento e inspeção, e onde o documento espera (${rotuloFaixa(filtros)}).`}>
        {e2 ? <ConteudoTempo d={e2.tempo} /> : <DashboardSkeleton />}
      </Secao>

      {/* 7 · Pendências */}
      <Secao cabecalho={cab} oculta={!ver("pendencias")}
        id="pendencias" titulo="Pendências" leitura="O que está aberto hoje: no campo, no escritório, por pessoa, por ferramenta e no Plano de Ação.">
        {e3 ? <ConteudoPendencias d={e3.pendencias} colaborador={filtros.colaborador} /> : <DashboardSkeleton />}
      </Secao>

      {/* 8 · Atrasos e vencimentos */}
      <Secao cabecalho={cab} oculta={!ver("atrasos")}
        id="atrasos" titulo="Atrasos e vencimentos" leitura={`Entregas no prazo em ${rotuloFaixa(filtros)}, o que está vencido hoje e a validade dos documentos dos clientes.`}>
        {e3 ? <ConteudoAtrasos d={e3.atrasos} /> : <DashboardSkeleton />}
      </Secao>

      {/* 9 · Evolução */}
      <Secao cabecalho={cab} oculta={!ver("evolucao")}
        id="evolucao" titulo="Evolução" leitura={`Os últimos 12 meses, com a média móvel de 3 meses${rotuloComp ? ` e o total do período comparado com ${rotuloComp}` : ""}.`}>
        {e3 ? <ConteudoEvolucao d={e3.evolucao} rotuloComp={rotuloComp} /> : <DashboardSkeleton />}
      </Secao>

      {/* 10 · Melhor mês e recordes */}
      <Secao cabecalho={cab} oculta={!ver("recordes")}
        id="recordes" titulo="Melhor mês e recordes" leitura="O mês mais forte dos últimos 12, os recordes do histórico e quem se destacou no período.">
        {e4 ? <ConteudoRecordes d={e4.recordes} /> : <DashboardSkeleton />}
      </Secao>

      {/* 11 · Conquistas */}
      <Secao cabecalho={cab} oculta={!ver("conquistas")}
        id="conquistas" titulo="Conquistas" leitura={`O que a equipe alcançou em ${rotuloFaixa(filtros)}: o que o sistema mede e o que a gerência registrou.`}>
        {e4 ? <ConteudoConquistas d={e4.conquistas} podeGravar={podeGravar && !conquistas.error} faixa={filtros} unidade={filtros.unidade ?? ""} /> : <DashboardSkeleton />}
      </Secao>

      {/* 12 · Indicadores técnicos */}
      <Secao cabecalho={cab} oculta={!ver("tecnicos")}
        id="tecnicos" titulo="Indicadores técnicos" leitura={`O que as ferramentas técnicas mostraram em ${rotuloFaixa(filtros)} (só os indicadores com dados).`}>
        {indAtual.error ? (
          <div className="glass flex items-start gap-2 rounded-2xl p-5 text-sm text-red-700">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            Não foi possível carregar os indicadores: {(indAtual.error as Error).message}
          </div>
        ) : e4?.tecnicos ? (
          <ConteudoTecnicos d={e4.tecnicos} />
        ) : (
          <DashboardSkeleton />
        )}
      </Secao>

      {/* 13 · Evolução do Programa (não depende do período) */}
      <Secao cabecalho={cab} oculta={!ver("programa")}
        id="programa" titulo="Evolução do Programa" leitura="Desde quando o painel existe e o quanto ele cresceu: do 1º registro até hoje.">
        {programa ? <ConteudoPrograma d={programa} mesFechado={rotuloMesAbs(mesAtual - 1, true)} /> : <DashboardSkeleton />}
      </Secao>

      {/* 14 · Conclusão */}
      <Secao cabecalho={cab} oculta={!ver("conclusao")}
        id="conclusao" titulo="Conclusão" leitura={`O resumo de ${rotuloFaixa(filtros)}, os pontos de atenção e os próximos passos.`}>
        {conclusao && e4 ? (
          <ConteudoConclusao
            d={conclusao}
            proximos={conquistasDoPeriodo(conquistas.data ?? (conquistas.error ? [] : null), "PROXIMOS_PASSOS", filtros, filtros.unidade ?? "")}
            podeGravar={podeGravar && !conquistas.error}
            faixa={filtros}
            unidade={filtros.unidade ?? ""}
          />
        ) : (
          <DashboardSkeleton />
        )}
      </Secao>

      {/* Bolinhas: seção atual (botões, não links — a página não sai para outra rota). */}
      <nav aria-label="Seções" className="fixed bottom-3 left-1/2 z-30 flex -translate-x-1/2 items-center gap-2 rounded-full bg-black/40 px-3 py-1.5 backdrop-blur print:hidden">
        {secoes.map((s, i) => (
          <button
            key={s.id}
            type="button"
            onClick={() => irPara(i)}
            aria-label={s.rotulo}
            aria-current={atual === i ? "step" : undefined}
            title={s.rotulo}
            className={cn("size-2.5 rounded-full transition", atual === i ? "scale-125 bg-white" : "bg-white/50 hover:bg-white/80")}
          />
        ))}
        {apresentando && (
          <button type="button" onClick={sair} className="ml-2 text-[11px] font-semibold text-white/90 hover:text-white">
            Esc · sair
          </button>
        )}
      </nav>
    </div>
  );
}
