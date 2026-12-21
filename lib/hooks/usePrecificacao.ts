"use client";

// Precificação (0.3.369, banco v389 — docs/precificacao/FASE1.md): base de custos por marca, ficha de composição dos itens do
// catálogo e o preço calculado. Custos, composição e etapas só o gestor de preços lê (RLS); a vendedora recebe preço e piso
// pelas funções do banco (comercial_calcular_preco / comercial_precos_referencia), sem custo nem margem.

import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { mensagemErro } from "@/lib/errors";
import { useUserStore } from "@/lib/store";
import type { MarcaOrcamento } from "@/lib/orcamentos/marcas";
import type { DadosOrcamento, ModeloOrcamento, PrecificacaoOrcamento } from "@/lib/orcamentos/modelo";
import type { ComposicaoCusto, EtapaCalculada, EtapaCusto, FuncaoCusto, ParametrosCusto } from "@/lib/precificacao/calcular";

// As tabelas da v389 ainda não estão no tipo `Database`.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const sb = () => createSupabaseBrowserClient() as any;

export interface VersaoCustos extends ParametrosCusto {
  id_versao: string;
  marca: MarcaOrcamento;
  vigente_desde: string;
  status: "estimado" | "real";
  observacao: string | null;
  vigente: boolean;
  criado_por: string | null;
  criado_em: string;
}

export interface FuncaoVersao extends FuncaoCusto {
  id_funcao: string;
  id_versao: string;
  ordem: number;
}

export interface EtapaItem extends EtapaCusto {
  id_etapa?: string;
  ordem: number;
}

/** 0.3.414 (v423): um equipamento na ficha de composição (comercial_catalogo_equipamentos). */
export interface EquipamentoDaFicha {
  id_equipamento: string;
  dias_fixos: number;
  dias_por_setor: number;
  dias_por_unidade: number;
}

const NUM_EQUIP_FICHA = ["dias_fixos", "dias_por_setor", "dias_por_unidade"] as const;

/** O resultado do banco: a vendedora recebe só modo/preço/piso/estimado; o gestor recebe também custo, margem e etapas. */
export interface PrecoCalculado {
  modo?: "calculado" | "manual";
  id_versao?: string | null;
  estimado?: boolean;
  periodicidade?: number;
  preco?: number;
  piso?: number;
  horas?: number;
  custo?: number;
  impostos?: number;
  comissao?: number;
  margem?: number;
  etapas?: EtapaCalculada[];
  erro?: string;
}

const NUM_VERSAO = ["impostos_pct", "comissao_pct", "margem_pct", "desconto_max_pct", "overhead_pct", "custo_km", "material_por_participante", "tamanho_max_turma",
  // 0.3.409 (v418): o carro e a viagem
  "km_preco_litro", "km_consumo", "km_manutencao", "velocidade_media_kmh", "extra_por_visita", "diaria_acima_km", "valor_diaria",
  // 0.3.410 (v419)
  "horas_visita_extra"] as const;
const NUM_FUNCAO = ["salario", "encargos_pct", "beneficios", "horas_produtivas_mes", "valor_hora_pj", "valor_por_producao"] as const;
const NUM_ETAPA = ["horas_fixas", "horas_por_trabalhador", "horas_por_setor", "horas_por_unidade", "horas_por_turma"] as const;
const numeros = <T extends object>(o: T, campos: readonly string[]): T => {
  const r = { ...o } as Record<string, unknown>;
  for (const c of campos) r[c] = Number(r[c] ?? 0);
  return r as T;
};

const CHAVE_GESTOR = ["comercial-eh-gestor-precos"];
const CHAVE_VERSOES = ["comercial-custos-versoes"];
const CHAVE_FUNCOES = ["comercial-custos-funcoes"];
const CHAVE_REFERENCIA = ["comercial-precos-referencia"];
const CHAVE_CATALOGO = ["comercial-catalogo-precos"];

/** 0.3.420 (v427): "gerenciar permissões" (antes: o gestor de preços único). Use usePode(chave) nas telas. */
export function useEhGestorPrecos() {
  return useQuery({
    queryKey: CHAVE_GESTOR,
    queryFn: async (): Promise<boolean> => {
      const { data, error } = await sb().rpc("comercial_eh_gestor_precos");
      if (error) throw error;
      return !!data;
    },
    staleTime: 5 * 60_000,
  });
}

// ── 0.3.420 (v427, pedido do usuário): permissões do comercial por pessoa ──────────────────────────────────────────────
export const CHAVES_PERMISSAO = ["ver_custos", "catalogo", "base_custos", "cadastros", "painel", "assistente_ia", "aprovar_desconto", "permissoes"] as const;
export type ChavePermissao = (typeof CHAVES_PERMISSAO)[number];
export type PermissoesComercial = Record<ChavePermissao, boolean>;
export const SEM_PERMISSAO: PermissoesComercial = Object.fromEntries(CHAVES_PERMISSAO.map((c) => [c, false])) as PermissoesComercial;

/** O que cada permissão libera (tela Permissões e Ajuda). */
export const ROTULO_PERMISSAO: Record<ChavePermissao, { nome: string; libera: string }> = {
  ver_custos: { nome: "Ver custo e margem", libera: "Custo e margem no orçamento e na composição; abre Base de custos e cadastros só para ler." },
  catalogo: { nome: "Mudar preços do catálogo", libera: "Item calculado, ficha de composição, periodicidade e serviço do plano." },
  base_custos: { nome: "Base de custos", libera: "Editar impostos, margem, deslocamento e funções da equipe." },
  cadastros: { nome: "Cadastros de custo", libera: "Editar Clínicas e exames, Equipamentos, Laboratórios e Produtos." },
  painel: { nome: "Painel do comercial", libera: "Conversão, desconto, margem e uso da IA por vendedora." },
  assistente_ia: { nome: "Configurar o Assistente IA", libera: "Assuntos e regras do assistente; uso sem o limite diário." },
  aprovar_desconto: { nome: "Aprovar desconto", libera: "Aprova ou recusa desconto abaixo do piso e recebe o aviso do pedido." },
  permissoes: { nome: "Gerenciar permissões", libera: "Mexer na tela de Permissões do comercial." },
};

/** Quem mexe em custo enxerga o custo (a mesma regra do banco, comercial_pode). */
export function comImplicacoes(p: PermissoesComercial): PermissoesComercial {
  return { ...p, ver_custos: p.ver_custos || p.catalogo || p.base_custos || p.cadastros };
}

const CHAVE_MINHAS = ["comercial-minhas-permissoes"];
export function usePermissoesComercial() {
  return useQuery({
    queryKey: CHAVE_MINHAS,
    queryFn: async (): Promise<PermissoesComercial> => {
      const { data, error } = await (sb() as any).rpc("comercial_minhas_permissoes"); // eslint-disable-line @typescript-eslint/no-explicit-any
      if (error) throw error;
      return { ...SEM_PERMISSAO, ...((data ?? {}) as Partial<PermissoesComercial>) };
    },
    staleTime: 5 * 60_000,
  });
}

/** Uma permissão, no mesmo formato de useQuery (data = boolean). */
export function usePode(chave: ChavePermissao) {
  const q = usePermissoesComercial();
  return { data: q.data ? q.data[chave] : undefined, isLoading: q.isLoading };
}

export type LinhaPermissao = PermissoesComercial & { email: string; nome: string | null; perfil: string | null; atualizado_por: string | null; atualizado_em: string | null };
const CHAVE_LISTA = ["comercial-permissoes-lista"];
export function usePermissoesLista(habilitado: boolean) {
  return useQuery({
    queryKey: CHAVE_LISTA,
    enabled: habilitado,
    queryFn: async (): Promise<LinhaPermissao[]> => {
      const { data, error } = await (sb() as any).rpc("comercial_permissoes_lista"); // eslint-disable-line @typescript-eslint/no-explicit-any
      if (error) throw error;
      return (data ?? []) as LinhaPermissao[];
    },
  });
}

export function useSalvarPermissoes() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ email, perm }: { email: string; perm: PermissoesComercial }) => {
      const { error } = await (sb() as any).rpc("comercial_salvar_permissoes", { p_email: email, p_perm: perm }); // eslint-disable-line @typescript-eslint/no-explicit-any
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: CHAVE_LISTA });
      qc.invalidateQueries({ queryKey: CHAVE_MINHAS });
      qc.invalidateQueries({ queryKey: CHAVE_GESTOR });
    },
  });
}

/** Todas as versões (o gestor vê; para os outros a RLS devolve vazio). */
export function useVersoesCustos(habilitado = true) {
  return useQuery({
    queryKey: CHAVE_VERSOES,
    enabled: habilitado,
    queryFn: async (): Promise<VersaoCustos[]> => {
      const { data, error } = await sb().from("comercial_custos_versoes").select("*").order("marca").order("vigente_desde", { ascending: false }).order("criado_em", { ascending: false });
      if (error) throw error;
      return ((data ?? []) as VersaoCustos[]).map((v) => ({ ...numeros(v, NUM_VERSAO), margem_exames_pct: v.margem_exames_pct == null ? null : Number(v.margem_exames_pct),
        // 0.3.417 (v425): impostos e margem dos produtos (nulos = sem sugerido)
        impostos_produtos_pct: v.impostos_produtos_pct == null ? null : Number(v.impostos_produtos_pct),
        margem_produtos_pct: v.margem_produtos_pct == null ? null : Number(v.margem_produtos_pct) }));
    },
  });
}

export function useFuncoesCustos(habilitado = true) {
  return useQuery({
    queryKey: CHAVE_FUNCOES,
    enabled: habilitado,
    queryFn: async (): Promise<FuncaoVersao[]> => {
      const { data, error } = await sb().from("comercial_custos_funcoes").select("*").order("ordem").order("nome");
      if (error) throw error;
      return ((data ?? []) as FuncaoVersao[]).map((f) => numeros(f, NUM_FUNCAO));
    },
  });
}

/** Depois de mudar custos, composição ou equipamentos: o `valor` dos itens calculados (referência da Chabra) acompanha. */
export async function atualizarValoresCalculados(qc: ReturnType<typeof useQueryClient>) {
  await sb().rpc("comercial_atualizar_valores_calculados");
  qc.invalidateQueries({ queryKey: CHAVE_CATALOGO });
  qc.invalidateQueries({ queryKey: CHAVE_REFERENCIA });
}

export function useSalvarVersao() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: Pick<VersaoCustos, "id_versao" | "status" | "observacao"> & ParametrosCusto) => {
      const campos: Record<string, unknown> = { status: v.status, observacao: v.observacao?.trim() || null, hora_tecnica_funcao: v.hora_tecnica_funcao?.trim() || null };
      for (const c of NUM_VERSAO) campos[c] = Number(v[c] ?? 0);
      // 0.3.412 (v421): vazio = a mesma margem dos serviços
      campos.margem_exames_pct = v.margem_exames_pct == null || Number.isNaN(Number(v.margem_exames_pct)) ? null : Number(v.margem_exames_pct);
      // 0.3.417 (v425): vazio = produtos sem preço sugerido
      for (const c of ["impostos_produtos_pct", "margem_produtos_pct"] as const) campos[c] = v[c] == null || Number.isNaN(Number(v[c])) ? null : Number(v[c]);
      const { error } = await sb().from("comercial_custos_versoes").update(campos).eq("id_versao", v.id_versao);
      if (error) throw error;
      await atualizarValoresCalculados(qc);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: CHAVE_VERSOES });
      toast.success("Base de custos salva");
    },
    onError: (e: Error) => toast.error(mensagemErro(e, "Falha ao salvar a base de custos")),
  });
}

export function useNovaVersaoCustos() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ marca, observacao }: { marca: MarcaOrcamento; observacao?: string }) => {
      const { data, error } = await sb().rpc("comercial_nova_versao_custos", { p_marca: marca, p_observacao: observacao ?? null });
      if (error) throw error;
      return data as string;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: CHAVE_VERSOES });
      qc.invalidateQueries({ queryKey: CHAVE_FUNCOES });
      toast.success("Versão nova criada: a anterior ficou guardada como estava");
    },
    onError: (e: Error) => toast.error(mensagemErro(e, "Falha ao criar a versão")),
  });
}

export function useSalvarFuncao() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (f: Partial<FuncaoVersao> & Pick<FuncaoVersao, "id_versao" | "nome">) => {
      const campos: Record<string, unknown> = {
        id_versao: f.id_versao, nome: f.nome.trim(), ordem: f.ordem ?? 0,
        // 0.3.410 (v419): como é paga
        forma: f.forma ?? (Number(f.valor_hora_pj) > 0 ? "pj" : "clt"),
        unidade_producao: f.unidade_producao?.trim() || null,
      };
      for (const c of NUM_FUNCAO) campos[c] = Number(f[c] ?? 0);
      const r = f.id_funcao
        ? await sb().from("comercial_custos_funcoes").update(campos).eq("id_funcao", f.id_funcao)
        : await sb().from("comercial_custos_funcoes").insert(campos);
      if (r.error) {
        if (String(r.error.message).includes("ux_comercial_custos_funcoes_nome")) throw new Error("Já existe uma função com esse nome nesta versão.");
        throw r.error;
      }
      await atualizarValoresCalculados(qc);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: CHAVE_FUNCOES }),
    onError: (e: Error) => toast.error(mensagemErro(e, "Falha ao salvar a função")),
  });
}

export function useExcluirFuncao() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await sb().from("comercial_custos_funcoes").delete().eq("id_funcao", id);
      if (error) throw error;
      await atualizarValoresCalculados(qc);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: CHAVE_FUNCOES }),
    onError: (e: Error) => toast.error(mensagemErro(e, "Falha ao tirar a função")),
  });
}

/** A ficha de composição de um item (só o gestor). */
export function useComposicao(idPreco: string | null) {
  return useQuery({
    queryKey: ["comercial-composicao", idPreco],
    enabled: !!idPreco,
    queryFn: async (): Promise<{ composicao: ComposicaoCusto; etapas: EtapaItem[]; equipamentos: EquipamentoDaFicha[] }> => {
      const [c, e, q] = await Promise.all([
        sb().from("comercial_catalogo_composicao").select("*").eq("id_preco", idPreco).maybeSingle(),
        sb().from("comercial_catalogo_etapas").select("*").eq("id_preco", idPreco).order("ordem").order("nome"),
        // 0.3.414 (v423)
        sb().from("comercial_catalogo_equipamentos").select("id_equipamento, dias_fixos, dias_por_setor, dias_por_unidade").eq("id_preco", idPreco).order("ordem"),
      ]);
      if (c.error) throw c.error;
      if (e.error) throw e.error;
      if (q.error) throw q.error;
      const comp = c.data ?? {};
      return {
        composicao: {
          custo_direto_fixo: Number(comp.custo_direto_fixo ?? 0),
          custo_direto_por_trabalhador: Number(comp.custo_direto_por_trabalhador ?? 0),
          usa_material: !!comp.usa_material,
          aplica_complexidade: comp.aplica_complexidade ?? true,
          // 0.3.409 (v418): as visitas (sem a linha da composição: 1 por unidade, como o banco)
          visitas_fixas: Number(comp.visitas_fixas ?? 0),
          visitas_por_unidade: Number(comp.visitas_por_unidade ?? 1),
          visitas_por_turma: Number(comp.visitas_por_turma ?? 0),
          funcao_visita: comp.funcao_visita ?? null,
        },
        etapas: ((e.data ?? []) as EtapaItem[]).map((x) => ({ ...numeros(x, NUM_ETAPA), soma_horas_encontro: !!x.soma_horas_encontro })),
        equipamentos: ((q.data ?? []) as EquipamentoDaFicha[]).map((x) => numeros(x, NUM_EQUIP_FICHA)),
      };
    },
  });
}

/** Grava a composição e troca as etapas e os equipamentos do item (apaga os que saíram). */
export function useSalvarComposicao() {
  const qc = useQueryClient();
  const nome = useUserStore((s) => s.user?.nome ?? null);
  return useMutation({
    mutationFn: async ({ idPreco, composicao, etapas, equipamentos, usaLaboratorio }: {
      idPreco: string; composicao: ComposicaoCusto; etapas: EtapaItem[]; equipamentos?: EquipamentoDaFicha[];
      /** 0.3.416 (v424): o item do orçamento deste serviço pede os agentes a avaliar (fica no catálogo). */
      usaLaboratorio?: boolean;
    }) => {
      const c = await sb().from("comercial_catalogo_composicao").upsert({
        id_preco: idPreco,
        custo_direto_fixo: Number(composicao.custo_direto_fixo || 0),
        custo_direto_por_trabalhador: Number(composicao.custo_direto_por_trabalhador || 0),
        usa_material: !!composicao.usa_material,
        aplica_complexidade: composicao.aplica_complexidade ?? true,
        visitas_fixas: Number(composicao.visitas_fixas ?? 0),
        visitas_por_unidade: Number(composicao.visitas_por_unidade ?? 1),
        visitas_por_turma: Number(composicao.visitas_por_turma ?? 0),
        funcao_visita: composicao.funcao_visita?.trim() || null,
        atualizado_em: new Date().toISOString(),
        atualizado_por: nome,
      });
      if (c.error) throw c.error;
      const ficam = etapas.filter((e) => e.id_etapa).map((e) => e.id_etapa as string);
      let del = sb().from("comercial_catalogo_etapas").delete().eq("id_preco", idPreco);
      if (ficam.length) del = del.not("id_etapa", "in", `(${ficam.map((x) => `"${x}"`).join(",")})`);
      const d = await del;
      if (d.error) throw d.error;
      const linhas = etapas
        .filter((e) => e.nome.trim() && e.funcao.trim())
        .map((e, i) => {
          const l: Record<string, unknown> = { id_preco: idPreco, nome: e.nome.trim(), funcao: e.funcao.trim(), ordem: i + 1 };
          for (const k of NUM_ETAPA) l[k] = Number(e[k] ?? 0);
          l.soma_horas_encontro = !!e.soma_horas_encontro; // 0.3.371 (v391)
          if (e.id_etapa) l.id_etapa = e.id_etapa;
          return l;
        });
      const novas = linhas.filter((l) => !l.id_etapa);
      const velhas = linhas.filter((l) => l.id_etapa);
      if (velhas.length) {
        const u = await sb().from("comercial_catalogo_etapas").upsert(velhas);
        if (u.error) throw u.error;
      }
      if (novas.length) {
        const n = await sb().from("comercial_catalogo_etapas").insert(novas);
        if (n.error) throw n.error;
      }
      // 0.3.414 (v423): os equipamentos — troca todos (o mesmo equipamento só uma vez por serviço).
      if (equipamentos) {
        const dq = await sb().from("comercial_catalogo_equipamentos").delete().eq("id_preco", idPreco);
        if (dq.error) throw dq.error;
        const vistos = new Set<string>();
        const linhasEq = equipamentos
          .filter((q) => q.id_equipamento && !vistos.has(q.id_equipamento) && vistos.add(q.id_equipamento))
          .map((q, i) => ({
            id_preco: idPreco,
            id_equipamento: q.id_equipamento,
            ...Object.fromEntries(NUM_EQUIP_FICHA.map((k) => [k, Math.max(0, Number(q[k] ?? 0) || 0)])),
            ordem: i + 1,
          }));
        if (linhasEq.length) {
          const iq = await sb().from("comercial_catalogo_equipamentos").insert(linhasEq);
          if (iq.error) throw iq.error;
        }
      }
      if (usaLaboratorio !== undefined) {
        const u = await sb().from("comercial_catalogo_precos").update({ usa_laboratorio: usaLaboratorio }).eq("id_preco", idPreco);
        if (u.error) throw u.error;
      }
      await atualizarValoresCalculados(qc);
    },
    onSuccess: (_d, v) => {
      qc.invalidateQueries({ queryKey: ["comercial-composicao", v.idPreco] });
      toast.success("Composição salva");
    },
    onError: (e: Error) => toast.error(mensagemErro(e, "Falha ao salvar a composição")),
  });
}

/**
 * 0.3.370 (Fase 2, banco v390): o preço sugerido do orçamento da tela (comercial_precificar). A chave leva só o que muda a
 * conta (marca, modelo, dados do cliente, serviços do plano e itens com quantidade); o semáforo com o valor digitado é feito na
 * tela (`semaforosDaTela`), para não esperar o banco a cada tecla. Espera 400 ms sem mudança antes de chamar.
 */
export function usePrecificarOrcamento(marca: MarcaOrcamento, modelo: ModeloOrcamento, dados: DadosOrcamento, habilitado: boolean) {
  const chave = JSON.stringify({
    marca,
    modelo,
    dir: dados.direcionadores ?? null,
    // 0.3.411 (v420): os serviços do plano escolhido também mudam a conta.
    e: dados.essencial
      ? { r: dados.essencial.servicosRemovidos, x: dados.essencial.servicosExtras.map((s) => s.titulo), c: dados.essencial.cipa, p: dados.essencial.plano?.servicos.map((s) => s.titulo) ?? null }
      : null,
    // 0.3.413 (v422): com exames inclusos no plano, a tabela de exames anexada (projeção) também muda a conta.
    x: dados.essencial?.plano?.examesInclusos?.length
      ? {
          a: !!dados.anexarExames,
          inc: dados.essencial.plano.examesInclusos.map((e) => e.idPreco),
          t: dados.tabelaExames
            ? [dados.tabelaExames.idPrestador ?? null, dados.tabelaExames.rotatividadePct ?? 0,
               dados.tabelaExames.exames.map((e) => [e.id, e.idPreco ?? null, e.isento, e.categoria, e.periodicidadeMeses ?? null, e.admissional ?? null, e.demissional ?? null]),
               dados.tabelaExames.setores.map((s) => [s.exames, s.colaboradores ?? 0])]
            : null,
        }
      : null,
    // 0.3.371: a duração do encontro de cada tema muda o preço do item.
    // 0.3.416 (v424): as amostras de laboratório do item também mudam o preço dele.
    i: (dados.itens ?? []).filter((i) => i.idPreco).map((i) => [i.id, i.idPreco, i.quantidade, i.horasEncontro ?? null, ...(i.amostras?.length ? [i.amostras.map((a) => [a.idAnalise, a.amostras])] : [])]),
    // 0.3.417 (v425): os produtos de revenda (produto e quantidade); só quando há.
    ...((dados.itens ?? []).some((i) => i.idProduto) ? { pr: (dados.itens ?? []).filter((i) => i.idProduto).map((i) => [i.id, i.idProduto, i.quantidade]) } : {}),
  });
  const [atrasada, setAtrasada] = useState(chave);
  useEffect(() => {
    const t = setTimeout(() => setAtrasada(chave), 400);
    return () => clearTimeout(t);
  }, [chave]);
  const ultimo = useRef(dados);
  ultimo.current = dados;
  return useQuery({
    queryKey: ["comercial-precificar", atrasada],
    enabled: habilitado && !!dados.direcionadores,
    placeholderData: (anterior) => anterior,
    queryFn: async (): Promise<PrecificacaoOrcamento | null> => {
      const { data, error } = await sb().rpc("comercial_precificar", { p_marca: marca, p_modelo: modelo, p_dados: ultimo.current });
      if (error) throw error;
      return (data ?? null) as PrecificacaoOrcamento | null;
    },
  });
}

/** O preço de todos os itens calculados para o cliente de referência (id_preco → resultado). */
export function usePrecosReferencia(marca: MarcaOrcamento) {
  return useQuery({
    queryKey: [...CHAVE_REFERENCIA, marca],
    queryFn: async (): Promise<Record<string, PrecoCalculado>> => {
      const { data, error } = await sb().rpc("comercial_precos_referencia", { p_marca: marca });
      if (error) throw error;
      return (data ?? {}) as Record<string, PrecoCalculado>;
    },
  });
}

/**
 * 0.3.372 (Fase 4): a tabela por porte — o Plano Essencial padrão de cada faixa (lib/orcamentos/porte.ts) pela mesma conta do
 * orçamento (comercial_precificar; a vendedora recebe só preço e piso).
 */
export function useTabelaPorte(marca: MarcaOrcamento) {
  return useQuery({
    queryKey: ["comercial-tabela-porte", marca],
    queryFn: async () => {
      const { FAIXAS_PORTE, dadosDaFaixa } = await import("@/lib/orcamentos/porte");
      const { planoParaOrcamento } = await import("@/lib/orcamentos/modelo");
      // 0.3.411 (v420): o plano padrão do cadastro (sem ele, o Plano Essencial fixo).
      const pp = await sb().from("comercial_planos_orcamento").select("*").eq("padrao", true).maybeSingle();
      const plano = pp.data ? planoParaOrcamento(pp.data) : null;
      const resultados = await Promise.all(
        FAIXAS_PORTE.map(async (f) => {
          const { data, error } = await sb().rpc("comercial_precificar", { p_marca: marca, p_modelo: "essencial", p_dados: dadosDaFaixa(f, plano) });
          if (error) throw error;
          return (data ?? null) as PrecificacaoOrcamento | null;
        }),
      );
      return { plano, resultados };
    },
  });
}
