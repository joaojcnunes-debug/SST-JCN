"use client";

// Comercial › Orçamentos › Base de custos (0.3.369, banco v389 — precificação, Fase 1). Só o gestor de preços.
// Por marca: os parâmetros (impostos, comissão, margem, desconto máximo, overhead, km, material, turma) e as funções da equipe
// (salário, encargos, benefícios, horas produtivas ou valor/hora PJ → custo da hora). Uma versão vigente por marca; "Criar
// versão nova" copia a vigente e guarda a anterior como estava (os orçamentos antigos continuam apontando para ela).
// 0.3.409 (v418): o quadro "Deslocamento" — o R$/km sai do carro (litro ÷ consumo + manutenção), a velocidade média (o tempo de
// viagem vira horas de quem vai), os extras por visita e a diária acima de X km.
// 0.3.410 (v419): cada função diz como é paga (CLT, PJ por hora ou por produção — ex.: médico por ASO) e o quadro "Fora do
// escopo" (quem faz a hora técnica avulsa e as horas de uma visita extra, com o preço de cada uma).

import { useEffect, useMemo, useState } from "react";
import { Car, Eye, History, Loader2, Lock, Plus, Save, Trash2 } from "lucide-react";
import { LISTA_MARCAS, MARCAS, type MarcaOrcamento } from "@/lib/orcamentos/marcas";
import { ROTULO_FORMA, custoHora, custoKmDoCarro, dePct, formaDaFuncao, paraPct, precoHoraTecnica, type FormaPagamento, type ParametrosCusto } from "@/lib/precificacao/calcular";
import {
  usePode,
  useExcluirFuncao,
  useFuncoesCustos,
  useNovaVersaoCustos,
  useSalvarFuncao,
  useSalvarVersao,
  useVersoesCustos,
  type FuncaoVersao,
  type VersaoCustos,
} from "@/lib/hooks/usePrecificacao";
import { fmtBRL } from "@/lib/orcamentos/modelo";
import { confirmar, ConfirmHost } from "@/components/ui/confirm";
import LoadingSkeleton from "@/components/ui/LoadingSkeleton";
import SeloEstimado from "./SeloEstimado";
import { cn } from "@/lib/utils";

const inp = "w-full rounded-md border border-gray-300 bg-white px-2 py-1.5 text-sm tabular-nums focus:border-marca-primary focus:outline-none disabled:bg-gray-50 disabled:text-gray-500";
const rot = "text-xs font-semibold text-gray-600";

/** Os parâmetros na tela: percentuais em %, o resto como está. */
const CAMPOS: { campo: keyof ParametrosCusto; rotulo: string; pct?: boolean; ajuda: string }[] = [
  { campo: "impostos_pct", rotulo: "Impostos sobre a nota (%)", pct: true, ajuda: "Alíquota efetiva da marca (pedir à contabilidade)." },
  { campo: "comissao_pct", rotulo: "Comissão de venda (%)", pct: true, ajuda: "Política interna." },
  { campo: "margem_pct", rotulo: "Margem de lucro (%)", pct: true, ajuda: "Sugestão: 20% a 30% para serviço técnico." },
  { campo: "desconto_max_pct", rotulo: "Desconto máximo sem aprovação (%)", pct: true, ajuda: "Define o piso: preço × (1 − desconto)." },
  { campo: "overhead_pct", rotulo: "Despesas fixas (overhead %)", pct: true, ajuda: "Aluguel, sistemas, carro, contador… sobre o custo da hora." },
  { campo: "material_por_participante", rotulo: "Material por participante (R$)", ajuda: "Lista, certificado, material da dinâmica." },
  { campo: "tamanho_max_turma", rotulo: "Tamanho máximo da turma", ajuda: "Pessoas por turma nos treinamentos." },
];

/** 0.3.409 (v418): o carro e a viagem. */
const CAMPOS_CARRO: typeof CAMPOS = [
  { campo: "km_preco_litro", rotulo: "Preço do litro (R$)", ajuda: "Gasolina, etanol ou diesel, o que o carro usa." },
  { campo: "km_consumo", rotulo: "Consumo do carro (km/l)", ajuda: "Quantos km o carro faz com 1 litro. 0 = digitar o R$/km direto." },
  { campo: "km_manutencao", rotulo: "Manutenção e desgaste (R$/km)", ajuda: "Pneus, revisão, seguro, IPVA e depreciação divididos pelos km do ano." },
];
const CAMPOS_VIAGEM: typeof CAMPOS = [
  { campo: "velocidade_media_kmh", rotulo: "Velocidade média (km/h)", ajuda: "O tempo de viagem vira horas de quem vai. 0 = não cobra o tempo." },
  { campo: "extra_por_visita", rotulo: "Extras por visita (R$)", ajuda: "Alimentação, estacionamento… em cada ida ao cliente." },
  { campo: "diaria_acima_km", rotulo: "Diária acima de (km ida e volta)", ajuda: "Unidade mais longe que isso soma a diária em cada visita. 0 = sem diária." },
  { campo: "valor_diaria", rotulo: "Valor da diária (R$)", ajuda: "Hospedagem + alimentação de um dia." },
];
const TODOS_CAMPOS = [...CAMPOS, ...CAMPOS_CARRO, ...CAMPOS_VIAGEM, { campo: "custo_km" as const, rotulo: "", ajuda: "" }, { campo: "horas_visita_extra" as const, rotulo: "", ajuda: "" }];

type Forma = Pick<VersaoCustos, "id_versao" | "status" | "observacao"> & ParametrosCusto;

export default function BaseCustos() {
  const { data: gestor, isLoading: carregandoGestor } = usePode("ver_custos");
  // 0.3.420 (v427): editar exige “Base de custos”; com só “Ver custo e margem” a tela abre para ler.
  const { data: podeEditar = false } = usePode("base_custos");
  const { data: versoes = [], isLoading } = useVersoesCustos(!!gestor);
  const { data: funcoes = [] } = useFuncoesCustos(!!gestor);
  const [marca, setMarca] = useState<MarcaOrcamento>("chabra");
  const novaVersao = useNovaVersaoCustos();

  if (carregandoGestor || (gestor && isLoading)) return <LoadingSkeleton />;
  if (!gestor) {
    return (
      <p className="flex items-center gap-2 rounded-xl border border-gray-200 bg-white p-6 text-sm text-gray-600">
        <Lock className="size-4 text-gray-400" /> Só quem tem “Ver custo e margem” vê a base de custos.
      </p>
    );
  }

  const daMarca = versoes.filter((v) => v.marca === marca);
  const vigente = daMarca.find((v) => v.vigente) ?? null;
  const antigas = daMarca.filter((v) => !v.vigente);

  return (
    <div className="space-y-4">
      <ConfirmHost />
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-lg border border-gray-300 bg-white p-0.5 text-sm font-medium" role="group" aria-label="Marca">
          {LISTA_MARCAS.map((m) => {
            const k = (Object.keys(MARCAS) as MarcaOrcamento[]).find((x) => MARCAS[x] === m)!;
            return (
              <button key={k} type="button" onClick={() => setMarca(k)} aria-pressed={marca === k}
                className={cn("rounded-md px-3 py-1.5", marca === k ? "bg-marca-primary text-white shadow-sm" : "text-gray-600 hover:text-gray-900")}>
                {m.nome}
              </button>
            );
          })}
        </div>
        {vigente?.status === "estimado" && <SeloEstimado />}
        {vigente && podeEditar && (
          <button type="button" disabled={novaVersao.isPending}
            onClick={async () => {
              if (await confirmar({
                title: `Criar versão nova da ${MARCAS[marca].nome}?`,
                description: "A versão atual fica guardada como está (os orçamentos feitos com ela não mudam) e a nova começa como cópia dela, para você editar.",
                confirmLabel: "Criar versão nova",
              })) novaVersao.mutate({ marca });
            }}
            className="ml-auto inline-flex items-center gap-1.5 rounded-md border border-marca-primary px-3 py-1.5 text-sm font-medium text-marca-primary hover:bg-marca-light disabled:opacity-50">
            {novaVersao.isPending ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />} Criar versão nova
          </button>
        )}
      </div>

      {!vigente ? (
        <p className="rounded-xl border border-dashed border-gray-300 bg-white p-6 text-sm text-gray-500">Esta marca ainda não tem base de custos.</p>
      ) : (
        <>
          {!podeEditar && (
            <p className="flex items-center gap-2 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-sm text-sky-900">
              <Eye className="size-4 shrink-0" /> Só leitura: para editar, peça a permissão &quot;Base de custos&quot; a quem gerencia as permissões do comercial.
            </p>
          )}
          <fieldset disabled={!podeEditar} className="min-w-0 space-y-4">
            <Parametros key={vigente.id_versao} v={vigente} funcoes={funcoes.filter((f) => f.id_versao === vigente.id_versao)} />
            <Funcoes v={vigente} funcoes={funcoes.filter((f) => f.id_versao === vigente.id_versao)} />
          </fieldset>
        </>
      )}

      {antigas.length > 0 && (
        <details className="rounded-xl border border-gray-200 bg-white p-4">
          <summary className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-gray-800">
            <History className="size-4 text-gray-500" /> Versões anteriores ({antigas.length}) — guardadas como estavam
          </summary>
          <ul className="mt-3 space-y-2 text-sm">
            {antigas.map((v) => (
              <li key={v.id_versao} className="rounded-lg border border-gray-100 bg-gray-50 p-3">
                <p className="font-medium text-gray-800">
                  Desde {fmtData(v.vigente_desde)} · {v.status === "estimado" ? "estimado" : "custos reais"}
                  {v.observacao && <span className="font-normal text-gray-500"> · {v.observacao}</span>}
                </p>
                <p className="mt-1 text-xs text-gray-600">
                  Impostos {paraPct(v.impostos_pct)}% · comissão {paraPct(v.comissao_pct)}% · margem {paraPct(v.margem_pct)}% · desconto máx.{" "}
                  {paraPct(v.desconto_max_pct)}% · overhead {paraPct(v.overhead_pct)}% · km {fmtBRL(v.custo_km)}
                  {Number(v.velocidade_media_kmh) > 0 ? ` · viagem a ${v.velocidade_media_kmh} km/h` : ""}
                </p>
                <p className="mt-0.5 text-xs text-gray-500">
                  {funcoes.filter((f) => f.id_versao === v.id_versao).map((f) => formaDaFuncao(f) === "producao"
                    ? `${f.nome} ${fmtBRL(Number(f.valor_por_producao ?? 0) * (1 + v.overhead_pct))}/${f.unidade_producao?.trim() || "atendimento"}`
                    : `${f.nome} ${fmtBRL(custoHora(f, v.overhead_pct))}/h`).join(" · ")}
                </p>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

const fmtData = (iso: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? "");
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
};

function Parametros({ v, funcoes }: { v: VersaoCustos; funcoes: FuncaoVersao[] }) {
  const salvar = useSalvarVersao();
  const inicial = (): Forma => ({ ...v });
  const [f, setF] = useState<Forma>(inicial);
  useEffect(() => setF({ ...v }), [v]);
  const divisor = 1 - f.impostos_pct - f.comissao_pct - f.margem_pct;
  const mudou = TODOS_CAMPOS.some((c) => Number(f[c.campo] ?? 0) !== Number(v[c.campo] ?? 0)) || f.status !== v.status || (f.observacao ?? "") !== (v.observacao ?? "")
    || (f.hora_tecnica_funcao ?? "") !== (v.hora_tecnica_funcao ?? "")
    || (f.margem_exames_pct ?? null) !== (v.margem_exames_pct ?? null)
    || (f.impostos_produtos_pct ?? null) !== (v.impostos_produtos_pct ?? null)
    || (f.margem_produtos_pct ?? null) !== (v.margem_produtos_pct ?? null);
  // 0.3.410: o preço da hora técnica (a visita extra depende da distância do orçamento).
  const funcaoHT = funcoes.find((x) => x.nome.trim().toLowerCase() === (f.hora_tecnica_funcao ?? "").trim().toLowerCase());
  const precoHT = precoHoraTecnica(funcaoHT, f);

  return (
    <section className="space-y-3 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-gray-900">Parâmetros · vigente desde {fmtData(v.vigente_desde)}</h2>
        <label className="flex items-center gap-2 text-sm">
          <span className={rot}>Situação</span>
          <select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as Forma["status"] })} className="rounded-md border border-gray-300 bg-white px-2 py-1 text-sm">
            <option value="estimado">Estimado (valores de exemplo)</option>
            <option value="real">Custos reais</option>
          </select>
        </label>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {CAMPOS.map((c) => <Campo key={c.campo} c={c} f={f} setF={setF} />)}
        {/* 0.3.412 (v421): a margem dos exames (vazio = a mesma dos serviços) */}
        <label className="block" title="Exame costuma ter margem menor que serviço técnico.">
          <span className={rot}>Margem dos exames (%)</span>
          <input type="number" min={0} step={0.5} placeholder={`${paraPct(f.margem_pct)} (a mesma)`}
            value={f.margem_exames_pct == null ? "" : paraPct(f.margem_exames_pct)}
            onChange={(e) => setF({ ...f, margem_exames_pct: e.target.value === "" ? null : dePct(Number(e.target.value)) })}
            className={cn(inp, "mt-1")} />
          <span className="mt-0.5 block text-[11px] text-gray-500">Vazio = a mesma margem dos serviços. Usada no preço sugerido dos exames das clínicas.</span>
        </label>
        {/* 0.3.417 (v425): os produtos de revenda (mercadoria tem imposto próprio: ICMS / Simples do comércio) */}
        <label className="block" title="A venda de mercadoria não paga ISS: ICMS ou o Simples do comércio. Confira com a contabilidade.">
          <span className={rot}>Impostos na venda de produtos (%)</span>
          <input type="number" min={0} step={0.5} placeholder="Vazio"
            value={f.impostos_produtos_pct == null ? "" : paraPct(f.impostos_produtos_pct)}
            onChange={(e) => setF({ ...f, impostos_produtos_pct: e.target.value === "" ? null : dePct(Number(e.target.value)) })}
            className={cn(inp, "mt-1")} />
          <span className="mt-0.5 block text-[11px] text-gray-500">Mercadoria (ICMS / Simples do comércio). Vazio = os produtos ficam sem preço sugerido.</span>
        </label>
        <label className="block">
          <span className={rot}>Margem de revenda (%)</span>
          <input type="number" min={0} step={0.5} placeholder="Vazio"
            value={f.margem_produtos_pct == null ? "" : paraPct(f.margem_produtos_pct)}
            onChange={(e) => setF({ ...f, margem_produtos_pct: e.target.value === "" ? null : dePct(Number(e.target.value)) })}
            className={cn(inp, "mt-1")} />
          <span className="mt-0.5 block text-[11px] text-gray-500">Produto = (custo de compra + frete) ÷ (1 − impostos de produtos − comissão − margem de revenda).</span>
        </label>
      </div>
      {/* 0.3.409 (v418): o deslocamento */}
      <div className="space-y-3 rounded-lg border border-gray-200 bg-gray-50/60 p-3">
        <div>
          <h3 className="flex items-center gap-1.5 text-sm font-semibold text-gray-900"><Car className="size-4 text-gray-500" /> Deslocamento</h3>
          <p className="text-xs text-gray-500">
            Cada visita ao cliente custa: km × R$/km + pedágio + extras + diária (se for longe) + o tempo de viagem de quem vai (km ÷ velocidade × custo da hora).
            As visitas de cada serviço ficam na ficha do catálogo; a distância de cada unidade, no orçamento.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {CAMPOS_CARRO.map((c) => <Campo key={c.campo} c={c} f={f} setF={setF} />)}
          {Number(f.km_consumo) > 0 ? (
            <div className="block">
              <span className={rot}>Custo por km rodado</span>
              <p className="mt-1 rounded-md border border-marca-primary/30 bg-white px-2 py-1.5 text-sm font-semibold tabular-nums text-gray-900">
                {fmtBRL(custoKmDoCarro(f))} / km
              </p>
              <span className="mt-0.5 block text-[11px] text-gray-500">Litro ÷ consumo + manutenção (calculado).</span>
            </div>
          ) : (
            <Campo c={{ campo: "custo_km", rotulo: "Custo por km rodado (R$)", ajuda: "Digitado direto (preencha o consumo para o sistema calcular)." }} f={f} setF={setF} />
          )}
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {CAMPOS_VIAGEM.map((c) => <Campo key={c.campo} c={c} f={f} setF={setF} />)}
        </div>
      </div>
      {/* 0.3.410 (v419): o que o orçamento oferece fora do escopo */}
      <div className="space-y-2 rounded-lg border border-gray-200 bg-gray-50/60 p-3">
        <div>
          <h3 className="text-sm font-semibold text-gray-900">Fora do escopo (hora técnica e visita extra)</h3>
          <p className="text-xs text-gray-500">
            O orçamento sugere estes preços para o quadro &quot;Fora do escopo&quot; do PDF. Hora técnica = custo da hora ÷ {(1 - f.impostos_pct - f.comissao_pct - f.margem_pct).toLocaleString("pt-BR", { maximumFractionDigits: 4 })};
            visita extra = a ida média até as unidades do orçamento + as horas da visita, pelo mesmo divisor.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block">
            <span className={rot}>Quem faz a hora técnica</span>
            <select value={f.hora_tecnica_funcao ?? ""} onChange={(e) => setF({ ...f, hora_tecnica_funcao: e.target.value || null })} className={cn(inp, "mt-1")}>
              <option value="">Não oferecer</option>
              {funcoes.filter((x) => formaDaFuncao(x) !== "producao").map((x) => <option key={x.id_funcao} value={x.nome}>{x.nome}</option>)}
            </select>
          </label>
          <Campo c={{ campo: "horas_visita_extra", rotulo: "Horas de uma visita extra", ajuda: "Trabalho no cliente, além da viagem." }} f={f} setF={setF} />
          <div className="block">
            <span className={rot}>Hora técnica (preço)</span>
            <p className="mt-1 rounded-md border border-marca-primary/30 bg-white px-2 py-1.5 text-sm font-semibold tabular-nums text-gray-900">{precoHT > 0 ? `${fmtBRL(precoHT)} / hora` : "—"}</p>
            <span className="mt-0.5 block text-[11px] text-gray-500">{funcaoHT ? `Custo da hora: ${fmtBRL(custoHora(funcaoHT, f.overhead_pct))}.` : "Escolha quem faz."}</span>
          </div>
        </div>
      </div>
      <label className="block">
        <span className={rot}>Observação</span>
        <input value={f.observacao ?? ""} onChange={(e) => setF({ ...f, observacao: e.target.value })} className={cn(inp, "mt-1")} placeholder="Ex.: reajuste 2027, alíquota confirmada pela contabilidade" />
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" disabled={!mudou || salvar.isPending || divisor <= 0.2} onClick={() => salvar.mutate({ ...f, custo_km: custoKmDoCarro(f) })}
          className="inline-flex items-center gap-1.5 rounded-md bg-marca-primary px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50">
          {salvar.isPending ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />} Salvar parâmetros
        </button>
        <span className={cn("text-xs", divisor <= 0.2 ? "font-semibold text-red-700" : "text-gray-500")}>
          Preço = custo ÷ {divisor.toLocaleString("pt-BR", { maximumFractionDigits: 4 })}
          {divisor <= 0.2 && " — impostos + comissão + margem passam de 80%: o preço não fecha"}
        </span>
      </div>
    </section>
  );
}

function Campo({ c, f, setF }: { c: (typeof CAMPOS)[number]; f: Forma; setF: (f: Forma) => void }) {
  const valor = Number(f[c.campo] ?? 0);
  return (
    <label className="block" title={c.ajuda}>
      <span className={rot}>{c.rotulo}</span>
      <input type="number" min={0} step={c.pct ? 0.5 : c.campo === "tamanho_max_turma" ? 1 : 0.01}
        value={c.pct ? paraPct(valor) : valor}
        onChange={(e) => setF({ ...f, [c.campo]: c.pct ? dePct(Number(e.target.value)) : Number(e.target.value) })}
        className={cn(inp, "mt-1")} />
      <span className="mt-0.5 block text-[11px] text-gray-500">{c.ajuda}</span>
    </label>
  );
}

const NUMS: { campo: keyof FuncaoVersao; rotulo: string; pct?: boolean; formas: FormaPagamento[] }[] = [
  { campo: "salario", rotulo: "Salário bruto (R$)", formas: ["clt"] },
  { campo: "encargos_pct", rotulo: "Encargos (%)", pct: true, formas: ["clt"] },
  { campo: "beneficios", rotulo: "Benefícios (R$)", formas: ["clt"] },
  { campo: "horas_produtivas_mes", rotulo: "Horas produtivas/mês", formas: ["clt"] },
  { campo: "valor_hora_pj", rotulo: "Valor/hora (R$)", formas: ["pj", "producao"] },
  { campo: "valor_por_producao", rotulo: "Valor por atendimento (R$)", formas: ["producao"] },
];

function Funcoes({ v, funcoes }: { v: VersaoCustos; funcoes: FuncaoVersao[] }) {
  const salvar = useSalvarFuncao();
  const excluir = useExcluirFuncao();
  const [linhas, setLinhas] = useState<FuncaoVersao[]>(funcoes);
  const chave = useMemo(() => JSON.stringify(funcoes), [funcoes]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => setLinhas(funcoes), [chave]);
  const original = (id: string) => funcoes.find((x) => x.id_funcao === id);
  const mudou = (l: FuncaoVersao) => {
    const o = l.id_funcao ? original(l.id_funcao) : undefined;
    return !o || o.nome !== l.nome || formaDaFuncao(o) !== formaDaFuncao(l) || (o.unidade_producao ?? "") !== (l.unidade_producao ?? "")
      || NUMS.some((c) => Number(o[c.campo] ?? 0) !== Number(l[c.campo] ?? 0));
  };
  const mudar = (i: number, m: Partial<FuncaoVersao>) => setLinhas((ls) => ls.map((x, j) => (j === i ? { ...x, ...m } : x)));

  return (
    <section className="space-y-3 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-gray-900">Funções da equipe</h2>
          <p className="text-xs text-gray-500">
            CLT: custo da hora = (salário × (1 + encargos) + benefícios) ÷ horas produtivas × (1 + overhead). PJ: valor/hora × (1 + overhead).
            Por produção (ex.: médico por ASO): valor por atendimento × (1 + overhead); o valor/hora, se houver, é só o do tempo de viagem.
          </p>
        </div>
        <button type="button" onClick={() => setLinhas((ls) => [...ls, { id_funcao: "", id_versao: v.id_versao, nome: "", forma: "clt", salario: 0, encargos_pct: 0.8, beneficios: 0, horas_produtivas_mes: 130, valor_hora_pj: 0, valor_por_producao: 0, unidade_producao: null, ordem: ls.length + 1 }])}
          className="inline-flex items-center gap-1 rounded-md border border-gray-300 px-2.5 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50">
          <Plus className="size-3.5" /> Função
        </button>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[72rem] text-sm">
          <thead className="text-left text-xs font-semibold text-gray-500">
            <tr>
              <th className="pb-1 pr-2">Função</th>
              <th className="w-36 pb-1 pr-2">Como é paga</th>
              {NUMS.map((c) => <th key={c.campo} className="w-28 pb-1 pr-2">{c.rotulo}</th>)}
              <th className="w-28 pb-1 pr-2">Atendimento</th>
              <th className="w-28 pb-1 pr-2 text-right">Custo</th>
              <th className="w-20" />
            </tr>
          </thead>
          <tbody>
            {linhas.map((l, i) => {
              const forma = formaDaFuncao(l);
              const ch = custoHora(l, v.overhead_pct);
              const porAtendimento = Number(l.valor_por_producao ?? 0) * (1 + v.overhead_pct);
              const unidade = l.unidade_producao?.trim() || "atendimento";
              return (
                <tr key={l.id_funcao || `nova-${i}`} className="border-t border-gray-100 align-top">
                  <td className="py-1.5 pr-2"><input value={l.nome} onChange={(e) => mudar(i, { nome: e.target.value })} className={inp} placeholder="Ex.: Fonoaudiólogo(a)" aria-label="Nome da função" /></td>
                  <td className="py-1.5 pr-2">
                    <select value={forma} onChange={(e) => mudar(i, { forma: e.target.value as FormaPagamento })} className={inp} aria-label={`Como ${l.nome || "a função"} é paga`}>
                      {(Object.keys(ROTULO_FORMA) as FormaPagamento[]).map((k) => <option key={k} value={k}>{ROTULO_FORMA[k]}</option>)}
                    </select>
                  </td>
                  {NUMS.map((c) => (
                    <td key={c.campo} className="py-1.5 pr-2">
                      {c.formas.includes(forma) ? (
                        <input type="number" min={0} step={c.pct ? 1 : 0.01} aria-label={`${c.rotulo} de ${l.nome}`}
                          value={c.pct ? paraPct(Number(l[c.campo] ?? 0)) : Number(l[c.campo] ?? 0)}
                          title={forma === "producao" && c.campo === "valor_hora_pj" ? "Opcional: só o tempo de viagem" : undefined}
                          onChange={(e) => mudar(i, { [c.campo]: c.pct ? dePct(Number(e.target.value)) : Number(e.target.value) } as Partial<FuncaoVersao>)}
                          className={inp} />
                      ) : <span className="block py-1.5 text-center text-xs text-gray-300">—</span>}
                    </td>
                  ))}
                  <td className="py-1.5 pr-2">
                    {forma === "producao" ? (
                      <input value={l.unidade_producao ?? ""} onChange={(e) => mudar(i, { unidade_producao: e.target.value })} className={inp} placeholder="ASO" aria-label={`Atendimento de ${l.nome}`} />
                    ) : <span className="block py-1.5 text-center text-xs text-gray-300">—</span>}
                  </td>
                  <td className={cn("py-2.5 pr-2 text-right font-semibold tabular-nums", (forma === "producao" ? porAtendimento : ch) <= 0 && "text-amber-700")}>
                    {forma === "producao"
                      ? porAtendimento > 0 ? `${fmtBRL(porAtendimento)} / ${unidade}` : "sem valor"
                      : ch > 0 ? `${fmtBRL(ch)} / h` : "sem custo"}
                  </td>
                  <td className="py-1.5 text-right">
                    {mudou(l) && (
                      <button type="button" disabled={salvar.isPending || !l.nome.trim()} onClick={() => salvar.mutate({ ...l, id_funcao: l.id_funcao || undefined })}
                        aria-label={`Salvar ${l.nome}`} className="rounded p-1 text-marca-primary hover:bg-marca-light disabled:opacity-40">
                        <Save className="size-4" />
                      </button>
                    )}
                    <button type="button" aria-label={`Tirar ${l.nome || "a função"}`} className="rounded p-1 text-gray-400 hover:bg-red-50 hover:text-red-700"
                      onClick={async () => {
                        if (!l.id_funcao) return setLinhas((ls) => ls.filter((_, j) => j !== i));
                        if (await confirmar({ title: `Tirar ${l.nome}?`, description: "Itens do catálogo com etapas dessa função deixam de ter preço até você trocar a função da etapa.", confirmLabel: "Tirar", variant: "danger" }))
                          excluir.mutate(l.id_funcao);
                      }}>
                      <Trash2 className="size-4" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-gray-500">
        Funções &quot;sem custo&quot; impedem o preço dos itens que as usam até serem preenchidas. Médico próprio pago por consulta: escolha
        &quot;Por produção&quot;, o valor por atendimento e o nome (ex.: ASO); na ficha do serviço, a etapa dele conta atendimentos, não horas.
      </p>
    </section>
  );
}
