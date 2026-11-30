"use client";

import Dica from "@/components/ui/Dica";
import { DICAS_AET_IDENTIFICACAO } from "@/lib/dicas/aet";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ClipboardCheck, Loader2 } from "lucide-react";
import toast from "react-hot-toast";
import { mensagemErro } from "@/lib/errors";
import EmpresaSelect from "@/components/empresas/EmpresaSelect";
import ProfissionalSelect from "@/components/ui/ProfissionalSelect";
import { useAetRelatorios, useCriarAet } from "@/lib/hooks/useAet";
import { fmtData } from "@/lib/utils";
import {
  BotaoProximo,
  EscolhaTipoLaudo,
  EtapasLaudo,
  botaoVoltar,
  empresaDaOrigem,
  type PassoLaudo,
  type TipoCriacaoLaudo,
} from "@/components/laudos/AssistenteLaudo";
import { useEmpresa } from "@/lib/hooks/useEmpresas";
import { montarEnderecoEmpresa } from "@/lib/textos-padrao/variaveis";

// 0.3.347 (pedido do usuário): criar a AET como a inspeção, em 3 passos — Empresa, Tipo (Em branco, Nova revisão ou Cópia
// de outra empresa) e Dados. Na revisão e na cópia, a AET nova começa com os setores, as considerações finais, os
// textos, o plano de ação e as respostas dos 13 fatores da AET escolhida (useCriarAet, `copiaDe`).
export default function NovoAetPage() {
  const router = useRouter();
  const criar = useCriarAet();
  const [passo, setPasso] = useState<PassoLaudo>(1);
  const [tipo, setTipo] = useState<TipoCriacaoLaudo>("BRANCO");
  const [empresaOrigem, setEmpresaOrigem] = useState<string | null>(null);
  const [aetOrigem, setAetOrigem] = useState("");

  const [empresaId, setEmpresaId] = useState<string | null>(null);
  const { data: empresa } = useEmpresa(empresaId);
  // Passo Tipo: os laudos da empresa de origem (esta, na revisão; a escolhida, na cópia).
  const idOrigem = empresaId ? empresaDaOrigem(tipo, empresaId, empresaOrigem) : null;
  const { data: aetsOrigem = [], isLoading: carregandoOrigem } = useAetRelatorios(idOrigem ?? "__nenhuma__");

  const [form, setForm] = useState({
    responsavel_elaboracao: "",
    titulo_profissional: "",
    registro_profissional: "",
    endereco_empresa: "",
    data_elaboracao: "",
  });

  // O endereço mora no cadastro da empresa em campos separados (logradouro,
  // número, bairro, município, UF, CEP). A caixa aqui é uma linha só, então
  // monta com o MESMO formatador que o PDF usa — senão o laudo sairia com um
  // endereço escrito de um jeito e a tela de outro.
  const enderecoCadastro = montarEnderecoEmpresa(empresa);

  // A caixa acompanha a empresa escolhida até a pessoa digitar por cima; daí
  // o que ela escreveu manda. Trocar de empresa devolve o comando ao cadastro
  // (senão o endereço da empresa anterior ficaria colado no laudo novo).
  const enderecoEditado = useRef(false);

  useEffect(() => {
    if (enderecoEditado.current) return;
    setForm((f) =>
      f.endereco_empresa === enderecoCadastro
        ? f
        : { ...f, endereco_empresa: enderecoCadastro }
    );
  }, [enderecoCadastro]);

  function handleEmpresaChange(id: string | null) {
    enderecoEditado.current = false;
    setEmpresaId(id);
  }

  function handleChange(field: keyof typeof form, value: string) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!empresaId) {
      toast.error("Selecione uma empresa.");
      return;
    }
    if (!form.responsavel_elaboracao.trim()) {
      toast.error("Informe o responsável pela elaboração.");
      return;
    }
    if (tipo !== "BRANCO" && !aetOrigem) {
      toast.error("Escolha a AET de origem.");
      return;
    }

    criar.mutate(
      {
        id_empresa: empresaId,
        responsavel_elaboracao: form.responsavel_elaboracao.trim(),
        titulo_profissional: form.titulo_profissional.trim(),
        registro_profissional: form.registro_profissional.trim(),
        endereco_empresa: form.endereco_empresa.trim(),
        data_elaboracao: form.data_elaboracao || null,
        copiaDe: tipo === "BRANCO" ? null : aetOrigem,
      },
      {
        onSuccess: (r) => {
          toast.success(tipo === "BRANCO" ? "Laudo criado!" : "Laudo criado a partir da AET escolhida!");
          router.push(`/aet/${r.id_relatorio}`);
        },
        onError: (e: Error) => toast.error(mensagemErro(e)),
      }
    );
  }

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-semibold text-gray-900">
          <ClipboardCheck className="size-5 text-marca-primary" />
          Novo Laudo AET
        </h1>
        <p className="text-sm text-gray-500">Avaliação Ergonômica do Trabalho</p>
      </div>

      <EtapasLaudo passo={passo} />

      {passo === 1 && (
        <div className="space-y-4 rounded-xl border border-gray-200 bg-white p-6 shadow-sm reveal-up">
          <div>
            <h2 className="text-base font-semibold text-gray-900">
              <Dica texto={DICAS_AET_IDENTIFICACAO.empresa}>Empresa destino</Dica>
            </h2>
            <p className="mt-1 text-sm text-gray-600">Em qual empresa esta nova AET será criada?</p>
          </div>
          <EmpresaSelect value={empresaId} onChange={handleEmpresaChange} modulo="sst" />
          <div className="flex justify-end">
            <BotaoProximo disabled={!empresaId} onClick={() => setPasso(2)} />
          </div>
        </div>
      )}

      {passo === 2 && empresaId && (
        <EscolhaTipoLaudo
          sigla="AET"
          oQueCopia="os setores, o plano de ação, os 13 fatores e as considerações"
          opcoes={
            idOrigem
              ? aetsOrigem.map((a) => ({
                  id: a.id_relatorio,
                  rotulo: `${a.revisao ? `Rev. ${a.revisao} · ` : ""}${a.data_elaboracao ? fmtData(a.data_elaboracao) : "sem data"} · ${a.status === "CONCLUIDO" ? "Concluído" : "Rascunho"} · ${(a.setores ?? []).length} setor(es)${a.responsavel_elaboracao ? ` · ${a.responsavel_elaboracao}` : ""}`,
                }))
              : null
          }
          carregando={carregandoOrigem}
          tipo={tipo}
          setTipo={(t) => {
            setTipo(t);
            setAetOrigem("");
          }}
          empresaOrigem={empresaOrigem}
          setEmpresaOrigem={(id) => {
            setEmpresaOrigem(id);
            setAetOrigem("");
          }}
          origem={aetOrigem}
          setOrigem={setAetOrigem}
          voltar={() => setPasso(1)}
          avancar={() => setPasso(3)}
        />
      )}

      {passo === 3 && (
      <form onSubmit={handleSubmit} className="space-y-4 rounded-xl border border-gray-200 bg-white p-6 shadow-sm reveal-up">
        <div>
          <h2 className="text-base font-semibold text-gray-900">Dados da AET</h2>
          {tipo !== "BRANCO" && <p className="mt-1 text-sm text-gray-500">{tipo === "REVISAO" ? "Nova revisão" : "Cópia de outra empresa"}</p>}
        </div>

        {/* Campos do laudo */}
        {empresaId && (
          <>
            {/* Info da empresa */}
            <div className="rounded-lg border border-gray-200 bg-gray-50 px-4 py-3 text-sm">
              <p className="font-medium text-gray-800">{empresa?.nome_empresa ?? "—"}</p>
              {empresa?.cnpj && <p className="text-gray-500">CNPJ: {empresa.cnpj}</p>}
            </div>

            {/* Endereço */}
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-600">
                Endereço da Empresa
              </label>
              <input
                type="text"
                value={form.endereco_empresa}
                onChange={(e) => {
                  enderecoEditado.current = true;
                  handleChange("endereco_empresa", e.target.value);
                }}
                placeholder="Rua, nº, Bairro, Cidade – UF"
                className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-marca-primary focus:outline-none focus:ring-1 focus:ring-marca-primary"
              />
              {empresa && !enderecoCadastro ? (
                <p className="mt-1 text-[11px] text-amber-700">
                  O cadastro desta empresa está sem endereço. Digite aqui ou
                  preencha em Empresas para que ele venha sozinho da próxima vez.
                </p>
              ) : enderecoCadastro && form.endereco_empresa === enderecoCadastro ? (
                <p className="mt-1 text-[11px] text-gray-500">
                  Puxado do cadastro da empresa. Pode editar.
                </p>
              ) : null}
            </div>

            {/* Responsável */}
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-600">
                <Dica texto={DICAS_AET_IDENTIFICACAO.responsavel}>Responsável pela Elaboração</Dica> *
              </label>
              <ProfissionalSelect
                value={form.responsavel_elaboracao}
                onChange={(nome, cargo, _cert, regValue) => {
                  handleChange("responsavel_elaboracao", nome);
                  handleChange("titulo_profissional", cargo ?? "");
                  if (regValue) handleChange("registro_profissional", regValue);
                }}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-600">
                  <Dica texto={DICAS_AET_IDENTIFICACAO.titulo}>Título Profissional</Dica>
                </label>
                <input
                  type="text"
                  value={form.titulo_profissional}
                  onChange={(e) => handleChange("titulo_profissional", e.target.value)}
                  placeholder="Médico do Trabalho"
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-marca-primary focus:outline-none focus:ring-1 focus:ring-marca-primary"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-600">
                  <Dica texto={DICAS_AET_IDENTIFICACAO.registro}>Registro Profissional</Dica>
                </label>
                <input
                  type="text"
                  value={form.registro_profissional}
                  onChange={(e) => handleChange("registro_profissional", e.target.value)}
                  placeholder="277120-RJ"
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-marca-primary focus:outline-none focus:ring-1 focus:ring-marca-primary"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-gray-600">
                <Dica texto={DICAS_AET_IDENTIFICACAO.data_elaboracao}>Data de Elaboração</Dica>
              </label>
              <input
                type="date"
                value={form.data_elaboracao}
                onChange={(e) => handleChange("data_elaboracao", e.target.value)}
                className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-marca-primary focus:outline-none focus:ring-1 focus:ring-marca-primary"
              />
            </div>
          </>
        )}

        <div className="flex items-center justify-between gap-3">
          <button type="button" onClick={() => setPasso(2)} className={botaoVoltar}>
            Voltar
          </button>
          <button
            type="submit"
            disabled={criar.isPending || !empresaId || (tipo !== "BRANCO" && !aetOrigem)}
            className="flex items-center justify-center gap-2 rounded-md bg-marca-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-marca-accent disabled:opacity-50"
          >
            {criar.isPending ? <Loader2 className="size-4 animate-spin" /> : <ClipboardCheck className="size-4" />}
            {criar.isPending ? "Criando..." : "Criar AET"}
          </button>
        </div>
      </form>
      )}
    </div>
  );
}
