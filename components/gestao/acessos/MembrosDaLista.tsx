"use client";

import AvatarPessoa from "@/components/gestao/AvatarPessoa";
import { useEquipeDaLista } from "@/lib/hooks/useGestao";

const MAX = 5;

/**
 * Os membros da lista no cabeçalho (Etapa 1 de Membros e acessos, 0.3.351; como os avatares no topo do quadro do
 * Trello e do Espaço do ClickUp): quem foi colocado na lista em Membros e acessos — por equipe ou direto, na lista, na
 * pasta ou no espaço (gestao_equipe_da_lista, v357). Administradores que veem tudo sem terem sido colocados não
 * aparecem. Para o gestor, o clique abre o Compartilhar.
 */
export default function MembrosDaLista({ idQuadro, onClick }: { idQuadro: string; onClick?: () => void }) {
  const { data: pessoas = [] } = useEquipeDaLista(idQuadro);
  if (!pessoas.length) {
    return onClick ? (
      <button type="button" onClick={onClick} className="rounded-full border border-dashed border-gray-300 px-2.5 py-1 text-xs text-gray-500 hover:border-marca-primary hover:text-marca-primary">
        Ninguém foi colocado nesta lista
      </button>
    ) : null;
  }
  const nomes = pessoas.map((p) => p.nome || p.email);
  const titulo = `Membros da lista (${pessoas.length}): ${nomes.join(", ")}`;
  const conteudo = (
    <>
      <span className="flex -space-x-1.5">
        {pessoas.slice(0, MAX).map((p) => (
          <AvatarPessoa key={p.email} nome={p.nome || p.email} className="size-7 text-[10px] ring-2 ring-white" />
        ))}
      </span>
      {pessoas.length > MAX && <span className="ml-1 text-xs font-medium text-gray-500">+{pessoas.length - MAX}</span>}
    </>
  );
  return onClick ? (
    <button type="button" onClick={onClick} title={`${titulo}. Clique para compartilhar.`} aria-label={titulo} className="flex items-center rounded-full p-0.5 hover:bg-gray-100">
      {conteudo}
    </button>
  ) : (
    <span title={titulo} aria-label={titulo} className="flex items-center">{conteudo}</span>
  );
}
