"use client";

import Dica from "@/components/ui/Dica";
import { DICAS_AEP_IDENTIFICACAO } from "@/lib/dicas/aep";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Building2, ChevronRight, Copy, Save, Sparkles } from "lucide-react";
import { useAepRelatorios, STATUS_LABEL_AEP } from "@/lib/hooks/useAep";
import {
  useCriarAepNoModulo,
  useInspecoesComAep,
  type VinculoInspecao,
} from "@/lib/hooks/useErgonomiaInspecao";
import { useInspecoesByEmpresa } from "@/lib/hooks/useInspecao";
import { cn, fmtData } from "@/lib/utils";
import EmpresaSelect from "@/components/empresas/EmpresaSelect";
import ProfissionalSelect from "@/components/ui/ProfissionalSelect";
import { useEmpresa } from "@/lib/hooks/useEmpresas";
import { montarEnderecoEmpresa } from "@/lib/textos-padrao/variaveis";

// 0.3.346 (pedido do usuário): criar a AEP como a inspeção, em 3 passos — Empresa, Tipo (Em branco, Nova revisão ou Cópia
// de outra empresa) e Dados. Na revisão e na cópia, a AEP nova começa com os setores, o checklist de gestão e as
// considerações finais da AEP escolhida (useCriarAepNoModulo, `copiaDe`).
type Passo = 1 | 2 | 3;
type TipoCriacaoAep = "BRANCO" | "REVISAO" | "COPIA_EMPRESA";

const TIPOS: { valor: TipoCriacaoAep; titulo: string; texto: string; icone: typeof Sparkles }[] = [
  { valor: "BRANCO", titulo: "Em branco", texto: "Começar do zero, sem dados prévios.", icone: Sparkles },
  { valor: "REVISAO", titulo: "Nova revisão", texto: "Copia os setores, o checklist e a conclusão de uma AEP anterior desta mesma empresa.", icone: Copy },
  { valor: "COPIA_EMPRESA", titulo: "Cópia de outra empresa", texto: "Importa os setores, o checklist e a conclusão de uma AEP de outra empresa.", icone: Building2 },
];

export default function AepNovoPage() {
  const router = useRouter();
  const criar = useCriarAepNoModulo();
  const [passo, setPasso] = useState<Passo>(1);
  const [tipo, setTipo] = useState<TipoCriacaoAep>("BRANCO");
  const [empresaOrigem, setEmpresaOrigem] = useState<string | null>(null);
  const [aepOrigem, setAepOrigem] = useState("");

  const [empresaId, setEmpresaId] = useState<string | null>(null);
  const { data: empresa } = useEmpresa(empresaId);
  const [endereco, setEndereco] = useState("");
  const [responsavel, setResponsavel] = useState("");
  const [titulo, setTitulo] = useState("");
  const [registro, setRegistro] = useState("");
  const [data, setData] = useState(() => new Date().toISOString().slice(0, 10));

  // Onde a AEP fica registrada (2026-10-05): numa inspeção já realizada, numa
  // inspeção nova criada agora, ou sem inspeção. Com inspeção, a AEP chega à
  // Sinalização Psicossocial quando o documento da inspeção é concluído pelo
  // associado; sem inspeção, quando a própria AEP é marcada Concluída.
  const [vinculo, setVinculo] = useState<VinculoInspecao>("existente");
  const [idInspecao, setIdInspecao] = useState("");
  const { data: inspecoes = [] } = useInspecoesByEmpresa(empresaId);
  const { data: comAep } = useInspecoesComAep(empresaId);
  const inspecoesAtivas = useMemo(() => inspecoes.filter((i) => i.status !== "DELETADA"), [inspecoes]);
  const proximaRevisao = useMemo(
    () => Math.max(0, ...inspecoes.map((i) => i.revisao ?? 0)) + 1,
    [inspecoes],
  );

  // O endereço mora no cadastro da empresa em campos separados (logradouro,
  // número, bairro, município, UF, CEP). A caixa aqui é uma linha só, então
  // monta com o MESMO formatador que o PDF e a AET usam — senão o laudo sairia
  // com um endereço escrito de um jeito e a tela de outro.
  const enderecoCadastro = montarEnderecoEmpresa(empresa);

  // A caixa acompanha a empresa escolhida até a pessoa digitar por cima; daí
  // o que ela escreveu manda. Trocar de empresa devolve o comando ao cadastro
  // (senão o endereço da empresa anterior ficaria colado na análise nova).
  const enderecoEditado = useRef(false);

  useEffect(() => {
    if (enderecoEditado.current) return;
    setEndereco((atual) => (atual === enderecoCadastro ? atual : enderecoCadastro));
  }, [enderecoCadastro]);

  function handleEmpresaChange(id: string | null) {
    enderecoEditado.current = false;
    setEmpresaId(id);
    setIdInspecao("");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!empresaId || !responsavel.trim()) return;
    if (vinculo === "existente" && !idInspecao) return;
    if (tipo !== "BRANCO" && !aepOrigem) return;
    const result = await criar.mutateAsync({
      copiaDe: tipo === "BRANCO" ? null : aepOrigem,
      vinculo,
      id_inspecao: vinculo === "existente" ? idInspecao : null,
      revisao_nova: proximaRevisao,
      id_empresa: empresaId,
      responsavel_elaboracao: responsavel.trim(),
      titulo_profissional: titulo.trim(),
      registro_profissional: registro.trim(),
      endereco_empresa: endereco.trim() || null,
      data_elaboracao: data || null,
    });
    router.push(`/aep/${result.id_relatorio}`);
  }

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div className="flex items-center gap-3">
        <button
          onClick={() => router.back()}
          className="rounded-lg p-2 hover:bg-gray-100"
        >
          <ArrowLeft className="size-4 text-gray-600" />
        </button>
        <div>
          <h1 className="text-xl font-bold text-gray-900">Nova Análise AEP</h1>
          <p className="text-sm text-gray-500">Análise Ergonômica Preliminar</p>
        </div>
      </div>

      <Etapas passo={passo} />

      {passo === 1 && (
        <div className="space-y-4 rounded-xl border border-gray-200 bg-white p-6 shadow-sm reveal-up">
          <div>
            <h2 className="text-base font-semibold text-gray-900">
              <Dica texto={DICAS_AEP_IDENTIFICACAO.empresa}>Empresa destino</Dica>
            </h2>
            <p className="mt-1 text-sm text-gray-600">Em qual empresa esta nova AEP será criada?</p>
          </div>
          <EmpresaSelect value={empresaId} onChange={handleEmpresaChange} modulo="aep" allowAll placeholder="Selecione a empresa..." />
          <div className="flex justify-end">
            <BotaoProximo disabled={!empresaId} onClick={() => setPasso(2)} />
          </div>
        </div>
      )}

      {passo === 2 && empresaId && (
        <EscolhaTipo
          empresaId={empresaId}
          tipo={tipo}
          setTipo={(t) => {
            setTipo(t);
            setAepOrigem("");
          }}
          empresaOrigem={empresaOrigem}
          setEmpresaOrigem={(id) => {
            setEmpresaOrigem(id);
            setAepOrigem("");
          }}
          aepOrigem={aepOrigem}
          setAepOrigem={setAepOrigem}
          voltar={() => setPasso(1)}
          avancar={() => setPasso(3)}
        />
      )}

      {passo === 3 && (
      <form onSubmit={handleSubmit} className="space-y-4 rounded-xl border border-gray-200 bg-white p-6 shadow-sm reveal-up">
        <div>
          <h2 className="text-base font-semibold text-gray-900">Dados da AEP</h2>
          <p className="mt-1 text-sm text-gray-600">
            {empresa?.nome_empresa ?? "—"}
            {tipo !== "BRANCO" && <span className="text-gray-500"> · {tipo === "REVISAO" ? "nova revisão" : "cópia de outra empresa"}</span>}
          </p>
        </div>

        {empresaId && (
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700"><Dica texto={DICAS_AEP_IDENTIFICACAO.endereco}>Endereço da empresa</Dica></label>
            <input
              type="text"
              value={endereco}
              onChange={(e) => {
                enderecoEditado.current = true;
                setEndereco(e.target.value);
              }}
              placeholder="Rua, nº, bairro — cidade/UF"
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500"
            />
            {empresa && !enderecoCadastro ? (
              <p className="mt-1 text-[11px] text-amber-700">
                O cadastro desta empresa está sem endereço. Digite aqui ou
                preencha em Empresas para que ele venha sozinho da próxima vez.
              </p>
            ) : enderecoCadastro && endereco === enderecoCadastro ? (
              <p className="mt-1 text-[11px] text-gray-500">
                Puxado do cadastro da empresa. Pode editar.
              </p>
            ) : null}
          </div>
        )}

        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700"><Dica texto={DICAS_AEP_IDENTIFICACAO.responsavel}>Responsável pela elaboração</Dica> *</label>
          <ProfissionalSelect
            value={responsavel}
            onChange={(nome, cargo, _cert, regValue) => {
              setResponsavel(nome);
              setTitulo(cargo ?? "");
              // Sem registro no cadastro do novo profissional, o do anterior não pode ficar.
              setRegistro(regValue ?? "");
            }}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700"><Dica texto={DICAS_AEP_IDENTIFICACAO.titulo}>Título profissional</Dica></label>
            <input
              type="text"
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              placeholder="Ex: Eng. de Segurança"
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700"><Dica texto={DICAS_AEP_IDENTIFICACAO.registro}>Registro profissional</Dica></label>
            <input
              type="text"
              value={registro}
              onChange={(e) => setRegistro(e.target.value)}
              placeholder="CREA / CRQ / CFT"
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700"><Dica texto={DICAS_AEP_IDENTIFICACAO.data_elaboracao}>Data de elaboração</Dica></label>
          <input
            type="date"
            value={data}
            onChange={(e) => setData(e.target.value)}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500"
          />
        </div>

        {empresaId && (
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Registrar em inspeção</label>
            <div className="grid gap-2 sm:grid-cols-3">
              {(
                [
                  ["existente", "Inspeção realizada", "Usa os setores e cargos dela"],
                  ["nova", "Criar nova inspeção", `Inspeção em branco, Rev. ${proximaRevisao}`],
                  ["nenhum", "Sem inspeção", "AEP só no módulo"],
                ] as [VinculoInspecao, string, string][]
              ).map(([v, rotulo, dica]) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setVinculo(v)}
                  className={cn(
                    "rounded-lg border px-3 py-2 text-left text-sm",
                    vinculo === v
                      ? "border-sky-500 bg-sky-50 text-sky-800 ring-1 ring-sky-500"
                      : "border-gray-300 text-gray-700 hover:bg-gray-50"
                  )}
                >
                  <div className="font-medium">{rotulo}</div>
                  <div className="text-[11px] text-gray-500">{dica}</div>
                </button>
              ))}
            </div>

            {vinculo === "existente" && (
              <div className="mt-2">
                {inspecoesAtivas.length === 0 ? (
                  <p className="text-[11px] text-amber-700">
                    Esta empresa não tem inspeção. Escolha &quot;Criar nova inspeção&quot;.
                  </p>
                ) : (
                  <select
                    value={idInspecao}
                    onChange={(e) => setIdInspecao(e.target.value)}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500"
                  >
                    <option value="">Selecione a inspeção...</option>
                    {inspecoesAtivas.map((i) => {
                      const temAep = comAep?.has(i.id_inspecao) ?? false;
                      return (
                        <option key={i.id_inspecao} value={i.id_inspecao} disabled={temAep}>
                          {i.id_inspecao} · Rev. {i.revisao ?? 0} · {fmtData(i.data_inspecao)}
                          {i.status === "CONCLUIDA" ? " · Concluída" : i.status === "RASCUNHO" ? " · Rascunho" : " · Em andamento"}
                          {temAep ? " · já tem AEP" : ""}
                        </option>
                      );
                    })}
                  </select>
                )}
                <p className="mt-1 text-[11px] text-gray-500">
                  A AEP fica na aba AEP da inspeção e já começa com os setores e cargos dela. Uma inspeção só tem uma AEP.
                </p>
              </div>
            )}
            <p className="mt-2 text-[11px] text-gray-500">
              {vinculo === "nenhum"
                ? "Sem inspeção, a AEP aparece na Sinalização Psicossocial quando for marcada como Concluída (enviada ao cliente)."
                : "A AEP aparece na Sinalização Psicossocial quando o documento da inspeção for concluído pelo associado (entregue ao cliente)."}
            </p>
            {vinculo === "nova" && (
              <p className="mt-2 text-[11px] text-gray-500">
                Será criada a inspeção em branco Rev. {proximaRevisao} desta empresa, com a data de elaboração acima, e
                a AEP fica registrada nela (aba AEP).
              </p>
            )}
          </div>
        )}

        <div className="flex items-center justify-between gap-3">
          <button type="button" onClick={() => setPasso(2)} className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50">
            Voltar
          </button>
          <button
            type="submit"
            disabled={
              !empresaId || !responsavel.trim() || (vinculo === "existente" && !idInspecao) || (tipo !== "BRANCO" && !aepOrigem) || criar.isPending
            }
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white shadow hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Save className="size-4" />
            {criar.isPending ? "Criando..." : "Criar AEP"}
          </button>
        </div>
      </form>
      )}
    </div>
  );
}

function Etapas({ passo }: { passo: Passo }) {
  const nomes = ["Empresa", "Tipo", "Dados"];
  return (
    <ol className="flex items-center justify-center gap-3 text-sm">
      {nomes.map((n, i) => {
        const num = (i + 1) as Passo;
        const feito = num < passo;
        const atual = num === passo;
        return (
          <li key={n} className="flex items-center gap-3">
            {i > 0 && <span className="h-px w-8 bg-gray-300" aria-hidden />}
            <span className="flex items-center gap-2">
              <span
                className={cn(
                  "flex size-7 items-center justify-center rounded-full border text-xs font-bold",
                  atual ? "border-sky-600 bg-sky-600 text-white" : feito ? "border-sky-600 text-sky-700" : "border-gray-300 text-gray-400",
                )}
              >
                {num}
              </span>
              <span className={cn("font-medium", atual || feito ? "text-gray-900" : "text-gray-400")}>{n}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function BotaoProximo({ disabled, onClick }: { disabled: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white shadow hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-50"
    >
      Próximo <ChevronRight className="size-4" />
    </button>
  );
}

/** Passo 2: Em branco, Nova revisão (AEP anterior desta empresa) ou Cópia de outra empresa. */
function EscolhaTipo(p: {
  empresaId: string;
  tipo: TipoCriacaoAep;
  setTipo: (t: TipoCriacaoAep) => void;
  empresaOrigem: string | null;
  setEmpresaOrigem: (id: string | null) => void;
  aepOrigem: string;
  setAepOrigem: (id: string) => void;
  voltar: () => void;
  avancar: () => void;
}) {
  const idOrigem = p.tipo === "REVISAO" ? p.empresaId : p.tipo === "COPIA_EMPRESA" ? p.empresaOrigem : null;
  const { data: aeps = [], isLoading } = useAepRelatorios(idOrigem ?? "__nenhuma__");
  const lista = idOrigem ? aeps : [];
  return (
    <div className="space-y-4 rounded-xl border border-gray-200 bg-white p-6 shadow-sm reveal-up">
      <h2 className="text-base font-semibold text-gray-900">Como criar?</h2>
      <div className="grid gap-3 sm:grid-cols-3">
        {TIPOS.map((t) => {
          const Icone = t.icone;
          const ativo = p.tipo === t.valor;
          return (
            <button
              key={t.valor}
              type="button"
              onClick={() => p.setTipo(t.valor)}
              aria-pressed={ativo}
              className={cn(
                "rounded-xl border p-4 text-left transition",
                ativo ? "border-sky-500 bg-sky-50 ring-1 ring-sky-500" : "border-gray-200 hover:bg-gray-50",
              )}
            >
              <Icone className="size-5 text-sky-700" />
              <p className="mt-2 font-semibold text-gray-900">{t.titulo}</p>
              <p className="mt-0.5 text-xs text-gray-600">{t.texto}</p>
            </button>
          );
        })}
      </div>

      {p.tipo === "COPIA_EMPRESA" && (
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">Empresa de origem</label>
          <EmpresaSelect value={p.empresaOrigem} onChange={p.setEmpresaOrigem} modulo="aep" allowAll placeholder="De qual empresa copiar..." />
        </div>
      )}

      {p.tipo !== "BRANCO" && idOrigem && (
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">AEP de origem</label>
          {isLoading ? (
            <p className="text-sm text-gray-500">Carregando…</p>
          ) : lista.length === 0 ? (
            <p className="text-sm text-amber-700">
              {p.tipo === "REVISAO" ? "Esta empresa ainda não tem AEP. Escolha Em branco." : "Esta empresa não tem AEP para copiar."}
            </p>
          ) : (
            <select
              value={p.aepOrigem}
              onChange={(e) => p.setAepOrigem(e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500"
            >
              <option value="">Selecione a AEP...</option>
              {lista.map((a) => (
                <option key={a.id_relatorio} value={a.id_relatorio}>
                  {a.revisao ? `Rev. ${a.revisao} · ` : ""}
                  {a.data_elaboracao ? fmtData(a.data_elaboracao) : "sem data"} · {STATUS_LABEL_AEP[a.status]} · {(a.setores ?? []).length} setor(es)
                  {a.responsavel_elaboracao ? ` · ${a.responsavel_elaboracao}` : ""}
                </option>
              ))}
            </select>
          )}
        </div>
      )}

      <div className="flex items-center justify-between gap-3">
        <button type="button" onClick={p.voltar} className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50">
          Voltar
        </button>
        <BotaoProximo disabled={p.tipo !== "BRANCO" && !p.aepOrigem} onClick={p.avancar} />
      </div>
    </div>
  );
}
