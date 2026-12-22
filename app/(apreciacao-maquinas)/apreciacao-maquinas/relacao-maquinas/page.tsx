"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * 0.3.424 (banco v431): a Relação de Máquinas da Apreciação (lista só de leitura, vinda da aba Máquinas das inspeções)
 * deu lugar ao card Relação de Máquinas e Equipamentos (Segurança do Trabalho), que agora conversa com a Apreciação:
 * a Apreciação traz as máquinas de lá e lá cada máquina mostra a situação da apreciação. Este endereço só redireciona.
 */
export default function RelacaoMaquinasApreciacaoPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/relacao-maquinas");
  }, [router]);
  return <p className="p-6 text-sm text-gray-500">Abrindo a Relação de Máquinas e Equipamentos…</p>;
}
