"use client";

// 0.3.346 (pedido do usuário, "como a inspeção"): Copiar p/ Empresa no cabeçalho da AEP. Cria uma AEP NOVA na empresa
// escolhida, em Rascunho e sem inspeção, com os setores, o checklist de gestão e as considerações finais desta
// (useCriarAepNoModulo, `copiaDe`), o responsável desta e o endereço do cadastro da empresa destino. Abre a nova.
// 0.3.347: também na AET (useCriarAet, `copiaDe`: setores, considerações, textos, plano de ação e 13 fatores).

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Copy, Loader2 } from "lucide-react";
import toast from "react-hot-toast";
import Modal from "@/components/ui/Modal";
import EmpresaSelect from "@/components/empresas/EmpresaSelect";
import { useCriarAepNoModulo } from "@/lib/hooks/useErgonomiaInspecao";
import { useCriarAet } from "@/lib/hooks/useAet";
import { useEmpresa } from "@/lib/hooks/useEmpresas";
import { montarEnderecoEmpresa } from "@/lib/textos-padrao/variaveis";
import type { ModuloLaudo } from "@/lib/laudos/tempo";

export default function CopiarLaudoModal({
  modulo,
  idOrigem,
  idEmpresaAtual,
  responsavel,
  onClose,
}: {
  modulo: ModuloLaudo;
  idOrigem: string;
  idEmpresaAtual: string | null;
  responsavel: { nome: string | null; titulo: string | null; registro: string | null };
  onClose: () => void;
}) {
  const router = useRouter();
  const [destino, setDestino] = useState<string | null>(null);
  const { data: empresa } = useEmpresa(destino);
  const criarAep = useCriarAepNoModulo();
  const criarAet = useCriarAet();
  const criar = modulo === "aep" ? criarAep : criarAet;
  const nome = modulo === "aep" ? "AEP" : "AET";
  const oQue = modulo === "aep" ? "os setores, o checklist de gestão e as considerações finais" : "os setores, as considerações finais, o plano de ação e os 13 fatores";

  async function copiar() {
    if (!destino) return;
    const comum = {
      id_empresa: destino,
      responsavel_elaboracao: responsavel.nome ?? "",
      titulo_profissional: responsavel.titulo ?? "",
      registro_profissional: responsavel.registro ?? "",
      data_elaboracao: new Date().toISOString().slice(0, 10),
      copiaDe: idOrigem,
    };
    const endereco = montarEnderecoEmpresa(empresa) || "";
    const r =
      modulo === "aep"
        ? await criarAep.mutateAsync({ ...comum, endereco_empresa: endereco || null, vinculo: "nenhum" })
        : await criarAet.mutateAsync({ ...comum, endereco_empresa: endereco });
    if (modulo === "aet") toast.success("AET copiada");
    onClose();
    router.push(`/${modulo}/${r.id_relatorio}`);
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={`Copiar ${nome} para outra empresa`}
      size="md"
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">
            Cancelar
          </button>
          <button
            type="button"
            onClick={copiar}
            disabled={!destino || destino === idEmpresaAtual || criar.isPending}
            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-50"
          >
            {criar.isPending ? <Loader2 className="size-4 animate-spin" /> : <Copy className="size-4" />}
            Copiar
          </button>
        </div>
      }
    >
      <div className="space-y-3 text-sm text-gray-700">
        <p>
          Cria uma {nome} nova na empresa escolhida, em Rascunho e sem inspeção, com {oQue} desta. Esta {nome} não muda.
        </p>
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">Empresa destino</label>
          <EmpresaSelect value={destino} onChange={setDestino} modulo="aep" allowAll placeholder="Selecione a empresa..." />
          {destino && destino === idEmpresaAtual && (
            <p className="mt-1 text-xs text-amber-700">É a mesma empresa. Para uma nova revisão, use Nova Análise › Nova revisão.</p>
          )}
        </div>
      </div>
    </Modal>
  );
}
