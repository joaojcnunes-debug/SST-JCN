"use client";

/**
 * 0.3.425 (banco v432, pedido do usuário): o Comercial é confidencial. Entra só quem o dono liberou ("Acessar" na tela
 * Orçamentos › Permissões) — o perfil Admin e o módulo 'comercial' da conta não bastam mais. Sem a permissão, avisa e
 * volta para Módulos. Devolve true quando pode mostrar a tela.
 */
import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { usePermissoesComercial } from "@/lib/hooks/usePrecificacao";

export function useRequireComercial(): boolean {
  const { data, isLoading } = usePermissoesComercial();
  const router = useRouter();
  const avisou = useRef(false);
  const liberado = !!data?.acessar;

  useEffect(() => {
    if (isLoading || liberado) return;
    if (!avisou.current) {
      avisou.current = true;
      toast.error("O Comercial é confidencial. Para entrar, peça acesso ao dono do Comercial.");
    }
    router.replace("/modulos");
  }, [isLoading, liberado, router]);

  return liberado;
}
