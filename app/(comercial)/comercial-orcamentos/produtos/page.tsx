"use client";

// Comercial › Orçamentos › Produtos (0.3.417, banco v425 — Etapa 5 do orçamento: produtos de revenda). Só o gestor de preços.

import { Package } from "lucide-react";
import CadastroProdutos from "@/components/orcamentos/CadastroProdutos";

export default function ProdutosPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-bold text-gray-900">
          <Package className="size-5 text-amber-700" />
          Produtos
        </h1>
        <p className="mt-0.5 max-w-3xl text-sm text-gray-500">
          Os produtos que a empresa revende (EPI, extintores e recargas, placas de sinalização, kits de primeiros socorros, material de
          treinamento) e o custo de compra. O preço sugerido sai da Base de custos de cada marca (impostos na venda de produtos e margem
          de revenda). Vê quem tem “Ver custo e margem”; muda quem tem “Cadastros de custo”.
        </p>
      </div>
      <CadastroProdutos />
    </div>
  );
}
