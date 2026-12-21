"use client";

// Ficha de composição de um item do catálogo (0.3.369, banco v389 — precificação, Fase 1).
// Gestor de preços: edita as etapas (quem executa e as horas fixas, por trabalhador, por setor e por unidade) e os custos
// diretos, e vê ao vivo horas, custo, impostos, comissão, margem, preço e piso (lib/precificacao/calcular.ts com a base vigente).
// Vendedora: só o preço e o piso, calculados pelo banco (comercial_calcular_preco), para o cliente de referência ou outro.
// 0.3.409 (v418): o quadro "Visitas ao cliente" (fixas, por unidade, por turma e quem vai) e o deslocamento no resultado.
// 0.3.410 (v419): etapa de função paga por produção (ex.: médico por ASO) conta atendimentos, não horas.
// 0.3.414 (v423): o quadro "Equipamentos usados" (equipamento e dias fixos, por setor e por unidade) e os equipamentos no resultado.
// 0.3.416 (v424): "Usa análises de laboratório" — o item do orçamento deste serviço pede os agentes a avaliar e as amostras.

import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { ArrowDown, ArrowUp, Car, Gauge, Loader2, Plus, Save, Trash2 } from "lucide-react";
import Modal from "@/components/ui/Modal";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { MARCAS, type MarcaOrcamento } from "@/lib/orcamentos/marcas";
import { fmtBRL, type PrecoCatalogo } from "@/lib/orcamentos/modelo";
import {
  CLIENTE_REFERENCIA,
  ErroPreco,
  ROTULO_COMPLEXIDADE,
  calcular,
  custoDiaEquipamento,
  formaDaFuncao,
  type ComposicaoCusto,
  type Complexidade,
  type Direcionadores,
  type EquipamentoUso,
  type ResultadoPreco,
} from "@/lib/precificacao/calcular";
import { useComposicao, useFuncoesCustos, useSalvarComposicao, useVersoesCustos, type EquipamentoDaFicha, type EtapaItem, type PrecoCalculado } from "@/lib/hooks/usePrecificacao";
import { useEquipamentosComercial } from "@/lib/hooks/useEquipamentosComercial";
import SeloEstimado from "./SeloEstimado";
import { cn } from "@/lib/utils";

const inp = "w-full rounded-md border border-gray-300 bg-white px-2 py-1 text-sm tabular-nums focus:border-marca-primary focus:outline-none";
const rot = "text-xs font-semibold text-gray-600";
const fmtNum = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
const fmtH = (h: number) => `${h.toLocaleString("pt-BR", { maximumFractionDigits: 2 })} h`;

// 0.3.420 (v427): `gestor` = vê o custo (“Ver custo e margem”); `podeEditar` = “Mudar preços do catálogo” (senão a ficha é só para ler).
export default function FichaComposicao({ item, marca, gestor, podeEditar = gestor, onClose }: { item: PrecoCatalogo; marca: MarcaOrcamento; gestor: boolean; podeEditar?: boolean; onClose: () => void }) {
  const [dir, setDir] = useState<Direcionadores>(CLIENTE_REFERENCIA);
  return (
    <Modal open onClose={onClose} title={`Composição · ${item.nome}`} size={gestor ? "3xl" : "md"}>
      <div className="space-y-4 text-sm">
        <ClienteSimulado dir={dir} onMudar={setDir} />
        {gestor ? <EditorGestor item={item} marca={marca} dir={dir} podeEditar={podeEditar} /> : <SoPreco item={item} marca={marca} dir={dir} />}
      </div>
    </Modal>
  );
}

function ClienteSimulado({ dir, onMudar }: { dir: Direcionadores; onMudar: (d: Direcionadores) => void }) {
  const ref = JSON.stringify(dir) === JSON.stringify(CLIENTE_REFERENCIA);
  const campo = (k: "trabalhadores" | "setores" | "unidades" | "km_por_unidade", r: string) => (
    <label className="block">
      <span className={rot}>{r}</span>
      <input type="number" min={0} value={dir[k]} onChange={(e) => onMudar({ ...dir, [k]: Number(e.target.value) })} className={cn(inp, "mt-1")} />
    </label>
  );
  return (
    <div className="rounded-lg border border-gray-200 bg-gray-50 p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-xs font-bold uppercase tracking-wide text-gray-600">{ref ? "Cliente de referência" : "Cliente simulado"}</p>
        {!ref && <button type="button" onClick={() => onMudar(CLIENTE_REFERENCIA)} className="text-xs font-medium text-marca-primary hover:underline">Voltar ao cliente de referência</button>}
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {campo("trabalhadores", "Trabalhadores")}
        {campo("setores", "Setores/GHE")}
        {campo("unidades", "Unidades/obras")}
        {campo("km_por_unidade", "Km por unidade (ida e volta)")}
        <label className="block">
          <span className={rot}>Complexidade</span>
          <select value={dir.complexidade} onChange={(e) => onMudar({ ...dir, complexidade: e.target.value as Complexidade })} className={cn(inp, "mt-1")}>
            {(Object.keys(ROTULO_COMPLEXIDADE) as Complexidade[]).map((c) => <option key={c} value={c}>{ROTULO_COMPLEXIDADE[c]}</option>)}
          </select>
        </label>
      </div>
    </div>
  );
}

/** Vendedora: preço e piso pelo banco (sem custo nem margem). */
function SoPreco({ item, marca, dir }: { item: PrecoCatalogo; marca: MarcaOrcamento; dir: Direcionadores }) {
  const { data, isFetching, error } = useQuery({
    queryKey: ["comercial-calcular-preco", item.id_preco, marca, dir],
    queryFn: async (): Promise<PrecoCalculado> => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data, error } = await (createSupabaseBrowserClient() as any).rpc("comercial_calcular_preco", { p_id_preco: item.id_preco, p_marca: marca, p_dir: dir });
      if (error) throw error;
      return data as PrecoCalculado;
    },
  });
  if (error) return <p className="rounded-md bg-red-50 p-3 text-red-800">{(error as Error).message}</p>;
  if (!data) return <p className="flex items-center gap-2 text-gray-500"><Loader2 className="size-4 animate-spin" /> Calculando…</p>;
  return (
    <div className={cn("space-y-2", isFetching && "opacity-60")}>
      {data.estimado && <SeloEstimado />}
      <div className="grid grid-cols-2 gap-3">
        <Numero rotulo={`Preço (${MARCAS[marca].nome})`} valor={fmtBRL(data.preco ?? 0)} forte />
        <Numero rotulo="Piso (desconto máximo)" valor={fmtBRL(data.piso ?? 0)} />
      </div>
      <p className="text-xs text-gray-500">Abaixo do piso, o desconto precisa de aprovação da gestão.</p>
    </div>
  );
}

function Numero({ rotulo, valor, forte }: { rotulo: string; valor: string; forte?: boolean }) {
  return (
    <div className={cn("rounded-lg border p-3", forte ? "border-marca-primary/40 bg-marca-light/40" : "border-gray-200 bg-white")}>
      <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">{rotulo}</p>
      <p className={cn("tabular-nums text-gray-900", forte ? "text-xl font-bold" : "text-base font-semibold")}>{valor}</p>
    </div>
  );
}

const ETAPA_VAZIA = (ordem: number, funcao: string): EtapaItem => ({ nome: "", funcao, horas_fixas: 0, horas_por_trabalhador: 0, horas_por_setor: 0, horas_por_unidade: 0, horas_por_turma: 0, soma_horas_encontro: false, ordem });

function EditorGestor({ item, marca, dir, podeEditar }: { item: PrecoCatalogo; marca: MarcaOrcamento; dir: Direcionadores; podeEditar: boolean }) {
  const { data: versoes = [] } = useVersoesCustos();
  const { data: todasFuncoes = [] } = useFuncoesCustos();
  const { data: ficha, isLoading } = useComposicao(item.id_preco);
  const salvar = useSalvarComposicao();
  const { data: cadastro = [] } = useEquipamentosComercial();
  const versao = versoes.find((v) => v.marca === marca && v.vigente) ?? null;
  const funcoes = useMemo(() => todasFuncoes.filter((f) => f.id_versao === versao?.id_versao), [todasFuncoes, versao]);

  const [etapas, setEtapas] = useState<EtapaItem[]>([]);
  const [equips, setEquips] = useState<EquipamentoDaFicha[]>([]);
  const [usaLab, setUsaLab] = useState(!!item.usa_laboratorio);
  const [comp, setComp] = useState<ComposicaoCusto>({ custo_direto_fixo: 0, custo_direto_por_trabalhador: 0, usa_material: false, aplica_complexidade: true, visitas_fixas: 0, visitas_por_unidade: 1, visitas_por_turma: 0, funcao_visita: null });
  useEffect(() => {
    if (!ficha) return;
    setEtapas(ficha.etapas);
    setComp(ficha.composicao);
    setEquips(ficha.equipamentos);
  }, [ficha]);

  // 0.3.414 (v423): os equipamentos da ficha com o nome e o custo do dia do cadastro.
  const usos = useMemo((): EquipamentoUso[] => equips.flatMap((q) => {
    const c = cadastro.find((x) => x.id_equipamento === q.id_equipamento);
    return c ? [{ nome: c.nome, custo_dia: custoDiaEquipamento(c), dias_fixos: q.dias_fixos, dias_por_setor: q.dias_por_setor, dias_por_unidade: q.dias_por_unidade }] : [];
  }), [equips, cadastro]);

  const resultado = useMemo((): ResultadoPreco | string | null => {
    if (!versao) return null;
    try {
      return calcular({ etapas, composicao: comp, funcoes, parametros: versao, dir, equipamentos: usos });
    } catch (e) {
      return e instanceof ErroPreco ? e.message : String(e);
    }
  }, [etapas, comp, funcoes, versao, dir, usos]);

  if (isLoading || !ficha) return <p className="flex items-center gap-2 text-gray-500"><Loader2 className="size-4 animate-spin" /> Carregando a composição…</p>;
  const mudar = (i: number, m: Partial<EtapaItem>) => setEtapas((ls) => ls.map((x, j) => (j === i ? { ...x, ...m } : x)));
  const mover = (i: number, d: -1 | 1) => setEtapas((ls) => { const n = [...ls]; const j = i + d; if (j < 0 || j >= n.length) return ls; [n[i], n[j]] = [n[j], n[i]]; return n; });
  const mudouLab = usaLab !== !!item.usa_laboratorio;
  const mudou = mudouLab || JSON.stringify({ etapas, comp, equips }) !== JSON.stringify({ etapas: ficha.etapas, comp: ficha.composicao, equips: ficha.equipamentos });
  const mudarEq = (i: number, m: Partial<EquipamentoDaFicha>) => setEquips((ls) => ls.map((x, j) => (j === i ? { ...x, ...m } : x)));
  const livres = cadastro.filter((c) => c.ativo && !equips.some((q) => q.id_equipamento === c.id_equipamento));
  const calc = typeof resultado === "object" && resultado ? resultado : null;
  const quemPadrao = etapas[0]?.funcao || "";
  // A etapa "Deslocamento" antiga cobraria a viagem duas vezes (agora o tempo de viagem é automático).
  const etapaViagem = etapas.find((e) => /^(deslocamento|viagem|tempo de viagem)$/i.test(e.nome.trim()));

  return (
    <div className="space-y-3">
      {item.modo !== "calculado" && (
        <p className="rounded-md border border-amber-200 bg-amber-50 p-2 text-xs text-amber-900">
          Este item está com valor <b>manual</b>: a composição fica guardada, mas o catálogo só usa o cálculo quando o modo for &quot;Calculado&quot;.
        </p>
      )}
      {versao?.status === "estimado" && <SeloEstimado />}

      <div className="overflow-x-auto">
        <table className="w-full min-w-[60rem] text-sm">
          <thead className="text-left text-xs font-semibold text-gray-500">
            <tr>
              <th className="pb-1 pr-2">Etapa</th>
              <th className="w-44 pb-1 pr-2">Quem executa</th>
              <th className="w-20 pb-1 pr-2">Horas fixas</th>
              <th className="w-24 pb-1 pr-2">Por trabalhador</th>
              <th className="w-20 pb-1 pr-2">Por setor</th>
              <th className="w-20 pb-1 pr-2">Por unidade</th>
              <th className="w-28 pb-1 pr-2" title="Turmas = máx(unidades, trabalhadores ÷ tamanho máximo da turma). Marque '+ encontro' para cada turma somar também as horas do encontro (padrão 2 h; o orçamento pode mudar).">Por turma</th>
              <th className="w-20 pb-1 pr-2 text-right">Horas</th>
              <th className="w-24 pb-1 pr-2 text-right">Custo</th>
              <th className="w-24" />
            </tr>
          </thead>
          <tbody>
            {etapas.map((e, i) => {
              const c = calc?.etapas[i];
              const fn = funcoes.find((f) => f.nome.trim().toLowerCase() === e.funcao.trim().toLowerCase());
              const funcaoExiste = !!fn;
              const producao = !!fn && formaDaFuncao(fn) === "producao";
              return (
                <tr key={e.id_etapa ?? `n${i}`} className="border-t border-gray-100 align-top">
                  <td className="py-1 pr-2"><input value={e.nome} onChange={(x) => mudar(i, { nome: x.target.value })} className={inp} aria-label="Nome da etapa" placeholder="Ex.: Visita técnica" /></td>
                  <td className="py-1 pr-2">
                    <select value={e.funcao} onChange={(x) => mudar(i, { funcao: x.target.value })} className={cn(inp, !funcaoExiste && "border-amber-400 bg-amber-50")} aria-label="Quem executa">
                      {!funcaoExiste && <option value={e.funcao}>{e.funcao || "Escolha"} (não está na base)</option>}
                      {funcoes.map((f) => <option key={f.id_funcao} value={f.nome}>{f.nome}</option>)}
                    </select>
                    {producao && (
                      <span className="mt-0.5 block text-[11px] text-sky-700" title="A função é paga por produção: os números desta linha são atendimentos (sem a complexidade), não horas.">
                        conta {fn?.unidade_producao?.trim() || "atendimentos"}, não horas
                      </span>
                    )}
                  </td>
                  {(["horas_fixas", "horas_por_trabalhador", "horas_por_setor", "horas_por_unidade"] as const).map((k) => (
                    <td key={k} className="py-1 pr-2">
                      <input type="number" min={0} step={k === "horas_por_trabalhador" ? 0.01 : 0.25} value={e[k]} onChange={(x) => mudar(i, { [k]: Number(x.target.value) })} className={inp} aria-label={`${k} de ${e.nome}`} />
                    </td>
                  ))}
                  <td className="py-1 pr-2">
                    <input type="number" min={0} step={0.25} value={e.horas_por_turma ?? 0} onChange={(x) => mudar(i, { horas_por_turma: Number(x.target.value) })} className={inp} aria-label={`horas_por_turma de ${e.nome}`} />
                    <label className="mt-0.5 flex items-center gap-1 text-[11px] text-gray-600" title="Cada turma soma também as horas do encontro">
                      <input type="checkbox" checked={!!e.soma_horas_encontro} onChange={(x) => mudar(i, { soma_horas_encontro: x.target.checked })} /> + encontro
                    </label>
                  </td>
                  <td className="py-1.5 pr-2 text-right tabular-nums text-gray-700">{c ? (c.producao != null ? `${fmtNum(c.producao)} ${c.unidade}` : fmtH(c.horas)) : "—"}</td>
                  <td className="py-1.5 pr-2 text-right font-medium tabular-nums">{c ? fmtBRL(c.custo) : "—"}</td>
                  <td className="py-1 text-right whitespace-nowrap">
                    <button type="button" onClick={() => mover(i, -1)} aria-label="Subir" className="rounded p-1 text-gray-400 hover:bg-gray-100"><ArrowUp className="size-3.5" /></button>
                    <button type="button" onClick={() => mover(i, 1)} aria-label="Descer" className="rounded p-1 text-gray-400 hover:bg-gray-100"><ArrowDown className="size-3.5" /></button>
                    <button type="button" onClick={() => setEtapas((ls) => ls.filter((_, j) => j !== i))} aria-label={`Tirar ${e.nome}`} className="rounded p-1 text-gray-400 hover:bg-red-50 hover:text-red-700"><Trash2 className="size-3.5" /></button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <button type="button" onClick={() => setEtapas((ls) => [...ls, ETAPA_VAZIA(ls.length + 1, funcoes[0]?.nome ?? "")])}
        className="inline-flex items-center gap-1 rounded-md border border-gray-300 px-2.5 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50">
        <Plus className="size-3.5" /> Etapa
      </button>

      {etapaViagem && (
        <p className="rounded-md border border-amber-200 bg-amber-50 p-2 text-xs text-amber-900">
          A etapa &quot;{etapaViagem.nome}&quot; cobra a viagem em horas, mas o tempo de viagem agora é calculado sozinho pelas visitas abaixo
          (km ÷ velocidade). Tire a etapa para não cobrar duas vezes.
        </p>
      )}

      {/* 0.3.409 (v418): as visitas ao cliente */}
      <div className="space-y-2 rounded-lg border border-gray-200 bg-gray-50/60 p-3">
        <div>
          <h3 className="flex items-center gap-1.5 text-sm font-semibold text-gray-900"><Car className="size-4 text-gray-500" /> Visitas ao cliente</h3>
          <p className="text-xs text-gray-500">
            Quantas idas o serviço precisa. Cada visita soma o deslocamento da base de custos (km, pedágio, extras, diária e o tempo de viagem de quem vai).
            Ex.: laudo = 1 por unidade; treinamento = 1 por turma; entrega do relatório = 1 fixa.
          </p>
        </div>
        <div className="grid gap-2 sm:grid-cols-4">
          {([["visitas_por_unidade", "Por unidade/obra"], ["visitas_por_turma", "Por turma"], ["visitas_fixas", "Fixas"]] as const).map(([k, r]) => (
            <label key={k} className="block">
              <span className={rot}>{r}</span>
              <input type="number" min={0} step={0.5} value={comp[k] ?? (k === "visitas_por_unidade" ? 1 : 0)}
                onChange={(e) => setComp({ ...comp, [k]: Number(e.target.value) })} className={cn(inp, "mt-1")} aria-label={`Visitas ${r.toLowerCase()}`} />
            </label>
          ))}
          <label className="block">
            <span className={rot}>Quem vai</span>
            <select value={comp.funcao_visita ?? ""} onChange={(e) => setComp({ ...comp, funcao_visita: e.target.value || null })} className={cn(inp, "mt-1")} aria-label="Quem vai às visitas">
              <option value="">{quemPadrao ? `Quem faz a 1ª etapa (${quemPadrao})` : "Quem faz a 1ª etapa"}</option>
              {funcoes.map((f) => <option key={f.id_funcao} value={f.nome}>{f.nome}</option>)}
              {comp.funcao_visita && !funcoes.some((f) => f.nome === comp.funcao_visita) && <option value={comp.funcao_visita}>{comp.funcao_visita} (não está na base)</option>}
            </select>
          </label>
        </div>
      </div>

      {/* 0.3.414 (v423): os equipamentos de medição */}
      <div className="space-y-2 rounded-lg border border-gray-200 bg-gray-50/60 p-3">
        <div>
          <h3 className="flex items-center gap-1.5 text-sm font-semibold text-gray-900"><Gauge className="size-4 text-gray-500" /> Equipamentos usados</h3>
          <p className="text-xs text-gray-500">
            Quantos dias de uso de cada equipamento o serviço precisa: fixos, por setor/GHE e por unidade/obra (a complexidade não muda os dias).
            O custo de 1 dia vem do cadastro de <Link href="/comercial-orcamentos/equipamentos" className="font-medium text-marca-primary hover:underline">Equipamentos</Link>.
            Ex.: dosimetria de ruído = 1 dia de dosímetro por setor.
          </p>
        </div>
        {equips.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[44rem] text-sm">
              <thead className="text-left text-xs font-semibold text-gray-500">
                <tr>
                  <th className="pb-1 pr-2">Equipamento</th>
                  <th className="w-20 pb-1 pr-2">Dias fixos</th>
                  <th className="w-20 pb-1 pr-2">Por setor</th>
                  <th className="w-20 pb-1 pr-2">Por unidade</th>
                  <th className="w-20 pb-1 pr-2 text-right">Dias</th>
                  <th className="w-24 pb-1 pr-2 text-right">Custo do dia</th>
                  <th className="w-24 pb-1 pr-2 text-right">Custo</th>
                  <th className="w-8" />
                </tr>
              </thead>
              <tbody>
                {equips.map((q, i) => {
                  const c = cadastro.find((x) => x.id_equipamento === q.id_equipamento);
                  const r = calc?.equipamentos.find((x) => x.nome === c?.nome);
                  return (
                    <tr key={q.id_equipamento || `n${i}`} className="border-t border-gray-100 align-top">
                      <td className="py-1 pr-2">
                        <select value={q.id_equipamento} onChange={(x) => mudarEq(i, { id_equipamento: x.target.value })} className={inp} aria-label="Equipamento">
                          {!c && <option value={q.id_equipamento}>Escolha</option>}
                          {c && <option value={c.id_equipamento}>{c.nome}{c.ativo ? "" : " (inativo)"}</option>}
                          {livres.map((l) => <option key={l.id_equipamento} value={l.id_equipamento}>{l.nome}</option>)}
                        </select>
                      </td>
                      {(["dias_fixos", "dias_por_setor", "dias_por_unidade"] as const).map((k) => (
                        <td key={k} className="py-1 pr-2">
                          <input type="number" min={0} step={0.5} value={q[k]} onChange={(x) => mudarEq(i, { [k]: Number(x.target.value) })} className={inp} aria-label={`${k} de ${c?.nome ?? "equipamento"}`} />
                        </td>
                      ))}
                      <td className="py-1.5 pr-2 text-right tabular-nums text-gray-700">{r ? fmtNum(r.dias) : "—"}</td>
                      <td className="py-1.5 pr-2 text-right tabular-nums text-gray-700">{c ? fmtBRL(custoDiaEquipamento(c)) : "—"}</td>
                      <td className="py-1.5 pr-2 text-right font-medium tabular-nums">{r ? fmtBRL(r.custo) : "—"}</td>
                      <td className="py-1 text-right">
                        <button type="button" onClick={() => setEquips((ls) => ls.filter((_, j) => j !== i))} aria-label={`Tirar ${c?.nome ?? "equipamento"}`} className="rounded p-1 text-gray-400 hover:bg-red-50 hover:text-red-700"><Trash2 className="size-3.5" /></button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {cadastro.length === 0 ? (
          <p className="text-xs text-gray-500">Nenhum equipamento cadastrado ainda.</p>
        ) : livres.length > 0 && (
          <button type="button" onClick={() => setEquips((ls) => [...ls, { id_equipamento: livres[0].id_equipamento, dias_fixos: 0, dias_por_setor: 0, dias_por_unidade: 0 }])}
            className="inline-flex items-center gap-1 rounded-md border border-gray-300 bg-white px-2.5 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50">
            <Plus className="size-3.5" /> Equipamento
          </button>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className={rot}>Custo direto fixo (R$)</span>
          <input type="number" min={0} step={0.01} value={comp.custo_direto_fixo} onChange={(e) => setComp({ ...comp, custo_direto_fixo: Number(e.target.value) })} className={cn(inp, "mt-1")} />
          <span className="mt-0.5 block text-[11px] text-gray-500">Terceiros por serviço (ex.: laudo de laboratório).</span>
        </label>
        <label className="block">
          <span className={rot}>Custo direto por trabalhador (R$)</span>
          <input type="number" min={0} step={0.01} value={comp.custo_direto_por_trabalhador} onChange={(e) => setComp({ ...comp, custo_direto_por_trabalhador: Number(e.target.value) })} className={cn(inp, "mt-1")} />
          <span className="mt-0.5 block text-[11px] text-gray-500">Ex.: exame ou clínica por pessoa.</span>
        </label>
        {/* 0.3.371 (Fase 3): as duas opções que o encontro psicossocial usa (já existiam no banco desde a v389). */}
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" className="mt-1" checked={!!comp.usa_material} onChange={(e) => setComp({ ...comp, usa_material: e.target.checked })} />
          <span>Material por participante<span className="block text-[11px] text-gray-500">Soma trabalhadores × material por participante da base de custos.</span></span>
        </label>
        {/* 0.3.416 (v424) */}
        <label className="flex items-start gap-2 text-sm sm:col-span-2">
          <input type="checkbox" className="mt-1" checked={usaLab} onChange={(e) => setUsaLab(e.target.checked)} />
          <span>
            Usa análises de laboratório
            <span className="block text-[11px] text-gray-500">
              No orçamento, o item deste serviço pede os agentes a avaliar e as amostras. Cada amostra soma a análise e o meio de coleta do
              laboratório e 1 dia do equipamento de coleta (cadastro em <Link href="/comercial-orcamentos/laboratorios" className="font-medium text-marca-primary hover:underline">Laboratórios e análises</Link>).
            </span>
          </span>
        </label>
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" className="mt-1" checked={comp.aplica_complexidade !== false} onChange={(e) => setComp({ ...comp, aplica_complexidade: e.target.checked })} />
          <span>Aplica a complexidade<span className="block text-[11px] text-gray-500">Desmarcado, a complexidade do cliente não muda as horas (ex.: encontro psicossocial).</span></span>
        </label>
      </div>

      {!versao ? (
        <p className="rounded-md bg-amber-50 p-3 text-amber-900">A marca {MARCAS[marca].nome} não tem base de custos vigente.</p>
      ) : typeof resultado === "string" ? (
        <p className="rounded-md bg-red-50 p-3 text-red-800">{resultado}</p>
      ) : calc ? (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Numero rotulo="Horas" valor={fmtH(calc.horas)} />
          <Numero rotulo="Custo" valor={fmtBRL(calc.custo)} />
          <Numero rotulo={`Preço (${MARCAS[marca].nome})`} valor={fmtBRL(calc.preco)} forte />
          <Numero rotulo="Piso" valor={fmtBRL(calc.piso)} />
          <Numero rotulo="Impostos" valor={fmtBRL(calc.impostos)} />
          <Numero rotulo="Comissão" valor={fmtBRL(calc.comissao)} />
          <Numero rotulo="Margem (lucro)" valor={fmtBRL(calc.margem)} />
          <Numero rotulo="Custo da hora média" valor={calc.horas ? fmtBRL((calc.etapas.filter((x) => x.producao == null).reduce((s, x) => s + x.custo, 0)) / calc.horas) : "—"} />
          <div className="col-span-2 sm:col-span-4">
            <Numero rotulo="Deslocamento (dentro do custo)"
              valor={`${fmtBRL(calc.deslocamento.custo)} · ${fmtNum(calc.deslocamento.visitas)} visita(s) · ${fmtNum(calc.deslocamento.km)} km · ${fmtH(calc.deslocamento.horas_viagem)} de viagem`} />
          </div>
          {calc.equipamentos.length > 0 && (
            <div className="col-span-2 sm:col-span-4">
              <Numero rotulo="Equipamentos (dentro do custo)"
                valor={`${fmtBRL(calc.custo_equipamentos)} · ${fmtNum(calc.equipamentos.reduce((s, x) => s + x.dias, 0))} dia(s) de uso`} />
            </div>
          )}
        </div>
      ) : null}

      <div className="flex items-center justify-between gap-2 border-t border-gray-100 pt-3">
        <p className="text-xs text-gray-500">O valor do catálogo (usado nos orçamentos por enquanto) é o preço da Chabra para o cliente de referência.</p>
        <button type="button" disabled={!podeEditar || !mudou || salvar.isPending} title={podeEditar ? undefined : "Só leitura: precisa da permissão “Mudar preços do catálogo”"} onClick={() => salvar.mutate({ idPreco: item.id_preco, composicao: comp, etapas, equipamentos: equips, ...(mudouLab ? { usaLaboratorio: usaLab } : {}) })}
          className="inline-flex items-center gap-1.5 rounded-md bg-marca-primary px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50">
          {salvar.isPending ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />} Salvar composição
        </button>
      </div>
    </div>
  );
}
