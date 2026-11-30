"use client";

import Dica from "@/components/ui/Dica";
import { DICAS_AEP_IDENTIFICACAO } from "@/lib/dicas/aep";
import BotaoHistoricoDocumento from "@/components/auditoria/BotaoHistoricoDocumento";
import { EditorSkeleton } from "@/components/ui/PageSkeletons";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Loader2, Save } from "lucide-react";
import toast from "react-hot-toast";
import { useAepRelatorio, useSalvarAep } from "@/lib/hooks/useAep";
import ProfissionalSelect from "@/components/ui/ProfissionalSelect";
import { LevarParaCampo } from "@/components/ui/LevarParaCampo";
import { detectRegistroTipo, mesmoNome } from "@/lib/registro-profissional";
import { useCanEdit } from "@/lib/hooks/useUsuario";
import { useEmpresa } from "@/lib/hooks/useEmpresas";
import { montarEnderecoEmpresa } from "@/lib/textos-padrao/variaveis";
import type { StatusAEP } from "@/lib/supabase/types";

/** `embutido`: dentro da aba AEP da inspeção — sem o "voltar para a lista do módulo". */
/**
 * `naPagina` (0.3.346): dentro da página única da AEP (AepEditor). O cabeçalho dela já tem o Histórico, o Levar para o
 * campo e o Concluir/Reabrir; aqui saem esses três e o campo Status (senão um Salvar daqui, com o status antigo na tela,
 * desfaria o Concluir do topo).
 */
export default function AepDadosPage({ idRelatorio, embutido = false, naPagina = false }: { idRelatorio: string; embutido?: boolean; naPagina?: boolean }) {
  const router = useRouter();
  const { data: rel, isLoading } = useAepRelatorio(idRelatorio);
  const salvar  = useSalvarAep();
  const canEdit = useCanEdit();
  const { data: empresaFull } = useEmpresa(
    (rel as { id_empresa?: string } | undefined)?.id_empresa ?? null,
  );

  const [responsavel, setResponsavel] = useState("");
  const [titulo,      setTitulo]      = useState("");
  const [registro,    setRegistro]    = useState("");
  const [data,        setData]        = useState("");
  const [validade,    setValidade]    = useState("");
  const [endereco,    setEndereco]    = useState("");
  const [conclusao,   setConclusao]   = useState("");
  const [status,      setStatus]      = useState<StatusAEP>("RASCUNHO");

  // 0.3.345: na página única da AEP esta aba fica montada enquanto as outras salvam. Cada Salvar recarrega o relatório;
  // antes, isso repunha os campos daqui e apagava o que ainda não tinha sido salvo. Agora só recarrega quando não há
  // edição pendente (o que está na tela é o que veio do banco da última vez, ou o que esta aba acabou de salvar).
  const atual = JSON.stringify([responsavel, titulo, registro, data, validade, endereco, conclusao, status]);
  const atualRef = useRef(atual);
  atualRef.current = atual;
  const ultimoCarregado = useRef<string | null>(null);

  useEffect(() => {
    if (!rel) return;
    if (ultimoCarregado.current !== null && ultimoCarregado.current !== atualRef.current) return;
    ultimoCarregado.current = JSON.stringify([
      rel.responsavel_elaboracao ?? "", rel.titulo_profissional ?? "", rel.registro_profissional ?? "", rel.data_elaboracao ?? "",
      rel.data_validade ?? "", rel.endereco_empresa ?? "", rel.conclusao ?? "", rel.status,
    ]);
    setResponsavel(rel.responsavel_elaboracao ?? "");
    setTitulo(rel.titulo_profissional     ?? "");
    setRegistro(rel.registro_profissional ?? "");
    setData(rel.data_elaboracao           ?? "");
    setValidade(rel.data_validade         ?? "");
    setEndereco(rel.endereco_empresa      ?? "");
    setConclusao(rel.conclusao            ?? "");
    setStatus(rel.status);
  }, [rel]);

  async function handleSalvar(e: React.FormEvent) {
    e.preventDefault();
    // Na criação ele já é obrigatório; aqui também, senão a assinatura do laudo sai vazia (0.3.215).
    if (!responsavel.trim()) {
      toast.error("Escolha o responsável pela elaboração antes de salvar.");
      return;
    }
    try {
      await salvar.mutateAsync({
        id: idRelatorio,
        responsavel_elaboracao: responsavel.trim(),
        titulo_profissional:    titulo.trim(),
        registro_profissional:  registro.trim(),
        data_elaboracao:        data || null,
        data_validade:          validade || null,
        endereco_empresa:       endereco.trim() || null,
        conclusao:              conclusao.trim(),
        ...(naPagina ? {} : { status }),
      });
      // Salvo: a tela não tem mais edição pendente, então o relatório recarregado pode repor os campos.
      ultimoCarregado.current = atualRef.current;
    } catch {
      // erro já tratado pelo hook
    }
  }

  const empresa = rel?.empresas as { nome_empresa?: string; cnpj?: string | null } | null;

  /* O endereço do laudo é uma linha só; o cadastro guarda em campos separados.
     `montarEnderecoEmpresa` é o MESMO formatador do PDF e da AET — um segundo
     formatador faria a tela e o papel divergirem. As análises criadas antes do
     preenchimento automático (198 das 274 em 22/09/2026) ficaram com a coluna
     vazia: o botão traz o endereço sem obrigar a redigitar, e some quando já
     está igual. */
  const enderecoCadastro = montarEnderecoEmpresa(empresaFull);

  if (isLoading) return <EditorSkeleton />;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center gap-3">
        {!embutido && (
          <button
            onClick={() => router.push("/aep")}
            className="rounded-lg p-2 hover:bg-gray-100"
          >
            <ArrowLeft className="size-4 text-gray-600" />
          </button>
        )}
        <div>
          <h1 className="text-xl font-bold text-gray-900">Dados da Análise</h1>
          <p className="text-sm text-gray-500">{empresa?.nome_empresa ?? "—"}</p>
        </div>
        {!naPagina && <BotaoHistoricoDocumento docTabela="aep_relatorios" docId={idRelatorio} className="ml-auto" />}
      </div>

      {/* Levar para o campo — tela de entrada da análise. A coleta acontece na
          aba Setores, já sem sinal. */}
      {!naPagina && <LevarParaCampo idDocumento={idRelatorio} dados={rel} rotulo="AEP" />}

      <form onSubmit={handleSalvar} className="space-y-5 rounded-xl border border-gray-200 bg-white p-6 shadow-sm">

        {/* Empresa (read-only) */}
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">Empresa</label>
          <input
            type="text"
            readOnly
            value={empresa?.nome_empresa ?? "—"}
            className="w-full rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-500 cursor-default"
          />
        </div>

        {/* Status (fora da página única: lá é o Concluir/Reabrir do topo) */}
        {!naPagina && (
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Status</label>
            <div className="flex gap-2">
              {(["RASCUNHO", "EM_ANDAMENTO", "CONCLUIDO"] as StatusAEP[]).map((s) => (
                <button
                  key={s}
                  type="button"
                  disabled={!canEdit}
                  onClick={() => setStatus(s)}
                  className={[
                    "rounded-lg border px-4 py-2 text-sm font-semibold transition",
                    status === s
                      ? s === "CONCLUIDO"
                        ? "border-emerald-500 bg-emerald-600 text-white"
                        : s === "EM_ANDAMENTO"
                          ? "border-yellow-400 bg-yellow-50 text-yellow-800"
                          : "border-gray-400 bg-gray-100 text-gray-800"
                      : "border-gray-300 bg-white text-gray-600 hover:bg-gray-50 disabled:opacity-50",
                  ].join(" ")}
                >
                  {s === "RASCUNHO" ? "Rascunho" : s === "EM_ANDAMENTO" ? "Em andamento" : "Concluído"}
                </button>
              ))}
            </div>
            <p className="mt-1 text-[11px] text-gray-500">
              Rascunho = aberta; Em andamento = em elaboração; Concluído = enviado ao cliente. AEP sem inspeção entra na Sinalização Psicossocial ao ser concluída; com
              inspeção, quando o documento da inspeção for concluído pelo associado.
            </p>
          </div>
        )}

        {/* Responsável */}
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700"><Dica texto={DICAS_AEP_IDENTIFICACAO.responsavel}>Responsável pela elaboração</Dica></label>
          <ProfissionalSelect
            value={responsavel}
            onChange={(nome, cargo, _cert, regValue) => {
              setResponsavel(nome);
              setTitulo(cargo ?? "");
              // Sem registro no cadastro do novo profissional, o do anterior não pode ficar.
              setRegistro(regValue ?? "");
            }}
            // Análise ANTIGA: nasceu antes do preenchimento automático e ficou
            // sem registro. Aqui a gente só SUGERE — em campo vazio, nunca
            // sobrescrevendo — e nada vai para o banco sem clicar em Salvar.
            onMatchFound={({ nome, cargo, registro }) => {
              // Visualizador não salva: mostrar valor que não está na análise
              // seria mentir sobre o documento.
              if (!canEdit) return;
              // Ver mesmoNome(): o match do select é difuso e não serve para
              // decidir de quem é o registro.
              if (!mesmoNome(nome, responsavel)) return;
              setTitulo((prev) => prev || cargo || "");
              setRegistro((prev) => prev || registro || "");
            }}
            className={!canEdit ? "pointer-events-none opacity-60" : ""}
          />
        </div>

        {/* Título + Registro */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700"><Dica texto={DICAS_AEP_IDENTIFICACAO.titulo}>Título profissional</Dica></label>
            <input
              type="text"
              value={titulo}
              disabled={!canEdit}
              onChange={(e) => setTitulo(e.target.value)}
              placeholder="Ex: Eng. de Segurança"
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500 disabled:bg-gray-50"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700"><Dica texto={DICAS_AEP_IDENTIFICACAO.registro}>{detectRegistroTipo(titulo).label}</Dica></label>
            <input
              type="text"
              value={registro}
              disabled={!canEdit}
              onChange={(e) => setRegistro(e.target.value)}
              placeholder={detectRegistroTipo(titulo).placeholder}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500 disabled:bg-gray-50"
            />
          </div>
        </div>

        {/* Data */}
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700"><Dica texto={DICAS_AEP_IDENTIFICACAO.data_elaboracao}>Data de elaboração</Dica></label>
          <input
            type="date"
            value={data}
            disabled={!canEdit}
            onChange={(e) => setData(e.target.value)}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500 disabled:bg-gray-50"
          />
        </div>

        {/* Validade do documento */}
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700"><Dica texto={DICAS_AEP_IDENTIFICACAO.validade}>Validade do documento</Dica></label>
          <input
            type="date"
            value={validade}
            disabled={!canEdit}
            onChange={(e) => setValidade(e.target.value)}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500 disabled:bg-gray-50"
          />
        </div>

        {/* Endereço */}
        <div>
          <div className="mb-1 flex items-center justify-between gap-2">
            <label className="block text-sm font-medium text-gray-700"><Dica texto={DICAS_AEP_IDENTIFICACAO.endereco}>Endereço da empresa</Dica></label>
            {canEdit && enderecoCadastro && endereco !== enderecoCadastro && (
              <button
                type="button"
                onClick={() => setEndereco(enderecoCadastro)}
                className="text-[11px] font-medium text-sky-700 hover:underline"
              >
                Puxar do cadastro
              </button>
            )}
          </div>
          <input
            type="text"
            value={endereco}
            disabled={!canEdit}
            onChange={(e) => setEndereco(e.target.value)}
            placeholder="Rua, nº, bairro — cidade/UF"
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500 disabled:bg-gray-50"
          />
          {empresaFull && !enderecoCadastro ? (
            <p className="mt-1 text-[11px] text-amber-700">
              O cadastro desta empresa está sem endereço. Digite aqui ou preencha
              em Empresas para que ele venha sozinho da próxima vez.
            </p>
          ) : null}
        </div>

        {/* Considerações finais */}
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">Considerações finais</label>
          <p className="mb-1.5 text-xs text-gray-500">
            Texto livre que aparece no laudo após a análise dos setores. Se ficar
            em branco, o laudo imprime uma conclusão gerada automaticamente a
            partir dos setores avaliados, dos riscos classificados e dos setores
            que exigem AET.
          </p>
          <textarea
            value={conclusao}
            disabled={!canEdit}
            onChange={(e) => setConclusao(e.target.value)}
            rows={5}
            placeholder="Conclusões gerais, encaminhamentos, observações..."
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm leading-relaxed focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500 disabled:bg-gray-50"
          />
        </div>

        {canEdit && (
          <button
            type="submit"
            disabled={salvar.isPending}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white shadow hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {salvar.isPending
              ? <><Loader2 className="size-4 animate-spin" /> Salvando…</>
              : <><Save className="size-4" /> Salvar alterações</>
            }
          </button>
        )}
      </form>
    </div>
  );
}
